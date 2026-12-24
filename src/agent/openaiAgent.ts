// ===== Haru Agent 2.0 — Native Function Calling Loop สำหรับผู้ให้บริการ OpenAI-compatible =====
// เร็วและแม่นกว่าโปรโตคอลข้อความเดิม เพราะใช้ tools ของ API โดยตรง:
// - native tool_calls (ไม่ต้องเดา ```tool block)
// - เรียกหลายเครื่องมือพร้อมกันได้ (parallel) เมื่อไม่ใช่อันตราย
// - validate arguments + ป้อน error กลับให้โมเดลแก้ตัวเอง
// - temperature ต่ำตอนเรียกเครื่องมือ + กันวน error ซ้ำ
// - การันตีคำตอบไม่ว่าง: ทวงเมื่อโมเดลเงียบ + บังคับสรุปรอบสุดท้ายแบบไม่ส่ง tools (v5.3)
import type { ProviderDef } from '../types';
import { DEFAULT_GEN_PARAMS } from '../types';
import { chatToolsComplete, chatToolsStream } from '../api';
import { TOOL_SPECS } from '../agentsCatalog';
import { executeToolByName, isDangerousTool, type AgentCtx } from './tools';
import type { AgentEvent } from './geminiAgent';

export interface OpenAIAgentOptions {
  input: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
  provider: ProviderDef;
  key: string;
  baseUrl?: string;
  model: string;
  system?: string;
  maxSteps?: number;
  toolNames?: string[];
  ctx: AgentCtx;
  onEvent: (e: AgentEvent) => void;
  approve?: (toolName: string, argsJson: string) => Promise<boolean>;
  autoApproveTools?: string[];
  signal?: AbortSignal;
  forceWork?: boolean; // ผู้ใช้สั่ง "ลงมือทำ" — ถ้ารอบแรกโมเดลตอบลอยไม่เรียกเครื่องมือ จะบังคับรอบถัดไป (tool_choice: required)
}

export interface OpenAIAgentResult {
  answer: string;
  steps: number;
  stopped: boolean;
}

const SUMMON_PROMPT =
  'เครื่องมือที่เรียกไปทำงานเสร็จแล้ว จงตอบคำตอบสุดท้ายเป็นข้อความภาษาของผู้ใช้ให้ครบถ้วน: สรุปสิ่งที่ทำ ผลลัพธ์ที่ได้ และสิ่งที่ยังไม่ได้ทำ ห้ามตอบว่างเปล่า';

export async function runOpenAIAgentLoop(opts: OpenAIAgentOptions): Promise<OpenAIAgentResult> {
  const maxSteps = Math.max(1, Math.min(14, opts.maxSteps ?? 8));
  const specs = TOOL_SPECS.filter((t) => !opts.toolNames || opts.toolNames.includes(t.name));
  const tools = specs.map((t) => ({
    type: 'function',
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));

  const messages: Record<string, unknown>[] = [];
  if (opts.system) messages.push({ role: 'system', content: opts.system });
  for (const h of (opts.history ?? []).slice(-6)) {
    messages.push({ role: h.role, content: (h.content ?? '').slice(0, 1500) });
  }
  messages.push({ role: 'user', content: opts.input });

  const emit = opts.onEvent;
  let lastErrSig = '';
  let sameErrCount = 0;
  let emptyRetry = 0;
  let workNudged = false;
  let nextToolChoice: 'auto' | 'required' = 'auto';

  // บังคับสรุปรอบสุดท้าย "แบบไม่ส่งเครื่องมือ" — วิธีที่ชัวร์สุดตามงานวิจัย (บางโมเดลตอบว่างถ้าส่ง tool_choice:none แต่ถ้าไม่ส่ง tools เลยจะตอบเป็นข้อความเสมอ)
  const forcedSummary = async (): Promise<string> => {
    try {
      messages.push({ role: 'user', content: SUMMON_PROMPT });
      const r = await chatToolsComplete(
        {
          provider: opts.provider,
          key: opts.key,
          baseUrl: opts.baseUrl,
          model: opts.model,
          messages: messages as never,
          gen: { ...DEFAULT_GEN_PARAMS, temperature: 0.3, maxTokens: 4096 },
        },
        [], // ไม่ส่ง tools → โมเดลต้องตอบเป็นข้อความเท่านั้น
      );
      return (r.content ?? '').trim();
    } catch {
      return '';
    }
  };

  for (let step = 1; step <= maxSteps; step++) {
    if (opts.signal?.aborted) {
      emit({ kind: 'stopped', text: 'ผู้ใช้กดหยุดการทำงาน' });
      return { answer: '', steps: step - 1, stopped: true };
    }
    const roundStart = Date.now();
    emit({ kind: 'status', text: `รอบที่ ${step}/${maxSteps} — กำลังคิด...` });

    // สตรีมมิ่งสด: เห็นความคิด/ตัวอักษรไหลทันทีที่โมเดลเริ่มพิมพ์ (ไม่ค้าง spinner)
    let liveThought = '';
    let liveText = '';
    const pushLive = () => {
      const combined = (liveThought + (liveThought && liveText ? '\n' : '') + liveText).trim();
      if (!combined) return;
      const tail = combined.length > 260 ? '…' + combined.slice(-260) : combined;
      const secs = Math.round((Date.now() - roundStart) / 1000);
      emit({ kind: 'live', text: `กำลังคิด (${secs} วิ): ${tail}` });
    };
    const callParams = {
      provider: opts.provider,
      key: opts.key,
      baseUrl: opts.baseUrl,
      model: opts.model,
      messages: messages as never,
      gen: { ...DEFAULT_GEN_PARAMS, temperature: 0.2, maxTokens: 4096 },
    };
    let r: { content: string; toolCalls: import('../api').ToolCallReq[]; rawMessage: Record<string, unknown> };
    try {
      r = await chatToolsStream(
        callParams,
        tools,
        (d) => { liveText += d; pushLive(); },
        (d) => { liveThought += d; pushLive(); },
        nextToolChoice,
      );
    } catch (e) {
      const msg = (e as Error).message;
      if (/429|rate limit|quota|โควตา/i.test(msg)) throw e; // ลิมิตจริง → ให้ flow หลักจัดการ
      // ไม่รองรับสตรีมหรือ tool_choice บางแบบ → ตกไปโหมดปลอดภัยเงียบ ๆ (งานต้องไม่พัง)
      try {
        r = await chatToolsComplete(callParams, tools, nextToolChoice);
      } catch {
        r = await chatToolsComplete(callParams, tools, 'auto');
      }
    }
    nextToolChoice = 'auto';

    // ไม่มี tool call → ควรเป็นคำตอบสุดท้าย
    if (!r.toolCalls.length) {
      const answer = (r.content ?? '').trim();
      // ----- Work mode: ผู้ใช้สั่งให้ลงมือทำจริง แต่โมเดลตอบลอยไม่ยอมเรียกเครื่องมือ → บังคับรอบถัดไป -----
      if (opts.forceWork && !workNudged && step < maxSteps && tools.length) {
        workNudged = true;
        messages.push({ role: 'assistant', content: answer || '(ไม่มีข้อความ)' });
        messages.push({ role: 'user', content: 'อย่าเพิ่งตอบเป็นข้อความอย่างเดียว — ผู้ใช้สั่งให้ลงมือทำจริง ให้เรียกเครื่องมือที่เหมาะสมเดี๋ยวนี้ (เช่น github_write_file) และห้ามพูดว่าทำแล้วทั้งที่ยังไม่ได้เรียกเครื่องมือ' });
        nextToolChoice = 'required'; // บังคับเรียกเครื่องมืออย่างน้อย 1 ตัว
        emit({ kind: 'status', text: 'สั่งงานลงมือจริง — กำลังบังคับให้เรียกเครื่องมือ...' });
        continue;
      }
      if (answer) {
        emit({ kind: 'answer', text: answer });
        return { answer, steps: step, stopped: false };
      }
      // โมเดลตอบว่างเปล่า! ถ้าเพิ่งรันเครื่องมือมา → ทวงคำตอบแล้ววนต่อ (ไม่เกิน 2 ครั้ง)
      emptyRetry++;
      if (emptyRetry <= 2 && step < maxSteps) {
        messages.push({ role: 'user', content: SUMMON_PROMPT });
        emit({ kind: 'status', text: 'กำลังเรียบเรียงคำตอบ...' });
        continue;
      }
      break; // ว่างซ้ำ/หมดรอบ → ไปบังคับสรุปด้านล่าง
    }

    if (r.content?.trim()) emit({ kind: 'thinking', text: r.content.trim().slice(0, 300) });
    // เก็บข้อความ assistant ทั้งก้อน (มี tool_calls) ลงประวัติตามกติกา API
    messages.push(r.rawMessage);

    const hasDangerous = r.toolCalls.some((c) => isDangerousTool(c.function?.name ?? ''));

    const runOne = async (call: { id: string; function?: { name?: string; arguments?: string } }) => {
      const name = call.function?.name ?? '';
      const argsJson = call.function?.arguments ?? '{}';
      emit({ kind: 'tool_call', text: argsJson.slice(0, 200), toolName: name });
      let args: Record<string, unknown> = {};
      let result = '';
      try {
        args = JSON.parse(argsJson || '{}');
      } catch {
        result = 'Argument JSON ไม่ถูกต้อง — ส่งอาร์กิวเมนต์เป็น JSON ที่แก้แล้วมาใหม่ (รอบนี้ไม่นับ)';
      }
      if (!result && !specs.some((sp) => sp.name === name)) {
        result = `ไม่รู้จักเครื่องมือ ${name} — ใช้ได้เฉพาะ: ${specs.map((sp) => sp.name).join(', ')}`;
      }
      if (!result && isDangerousTool(name) && !(opts.autoApproveTools ?? []).includes(name) && opts.approve) {
        const ok = await opts.approve(name, argsJson);
        if (!ok) result = 'ผู้ใช้ไม่อนุญาตให้ใช้เครื่องมือนี้ — ทำอย่างอื่นแทนหรืออธิบายให้ผู้ใช้ฟัง';
      }
      if (!result) {
        emit({ kind: 'status', text: `กำลังรัน ${name}...` });
        result = await executeToolByName(name, args, opts.ctx);
      }
      result = (result ?? '').slice(0, 1400); // กระชับลง = โมเดลอ่านเร็วขึ้นในรอบถัดไป (ใจความครบ ฉลาดเท่าเดิม)
      emit({ kind: 'tool_result', text: result.slice(0, 220), toolName: name });
      return { role: 'tool', tool_call_id: call.id, content: result };
    };

    // อันตราย → ทำทีละอัน (มี modal อนุมัติ) / ปลอดภัย → ยิงพร้อมกัน เร็วขึ้น
    let results: { role: string; tool_call_id: string; content: string }[];
    if (hasDangerous) {
      results = [];
      for (const call of r.toolCalls) results.push(await runOne(call));
    } else {
      results = await Promise.all(r.toolCalls.map((c) => runOne(c)));
    }
    for (const m of results) messages.push(m);

    // กันวน error ซ้ำ: ผลลัพธ์หน้าตาเดิมและเป็น error ซ้ำ 2 รอบติด → หยุดพร้อมสรุป
    const sig = results.map((x) => x.content.slice(0, 60)).join('|');
    const looksErr = /error|ไม่ถูกต้อง|ไม่รู้จัก|404/i.test(sig);
    if (looksErr && sig === lastErrSig) {
      sameErrCount++;
      if (sameErrCount >= 2) {
        const base = 'ฮารุหยุดก่อนเพราะเครื่องมือผิดพลาดซ้ำ ๆ — ' + results[0].content.slice(0, 300);
        const sum = await forcedSummary();
        const answer = sum ? base + '\n\n' + sum : base + '\nลองตรวจชื่อ repo/สิทธิ์ แล้วสั่งใหม่ได้เลย';
        emit({ kind: 'answer', text: answer });
        return { answer, steps: step, stopped: false };
      }
    } else {
      sameErrCount = 0;
      lastErrSig = looksErr ? sig : '';
    }
  }

  // ครบจำนวนรอบ/คำตอบว่างซ้ำ → บังคับสรุปรอบสุดท้าย (การันตีไม่จบว่างแบบ "(empty response)")
  emit({ kind: 'status', text: 'กำลังสรุปผลลัพธ์...' });
  const sum = await forcedSummary();
  const finalAns =
    sum ||
    `ฮารุทำงานครบ ${maxSteps} รอบแล้ว — ผลลัพธ์จากเครื่องมือแสดงอยู่ด้านบน แต่โมเดลไม่ยอมสรุปเป็นข้อความ กด Continue ให้ฮารุทำงานหรือสรุปต่อได้เลย`;
  emit({ kind: 'answer', text: finalAns });
  return { answer: finalAns, steps: maxSteps, stopped: false };
}
