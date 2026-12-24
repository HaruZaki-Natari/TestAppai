// ===== Haru Agent 2.0 — Native Function Calling Loop สำหรับผู้ให้บริการ OpenAI-compatible =====
// เร็วและแม่นกว่าโปรโตคอลข้อความเดิม เพราะใช้ tools ของ API โดยตรง:
// - native tool_calls (ไม่ต้องเดา ```tool block)
// - เรียกหลายเครื่องมือพร้อมกันได้ (parallel) เมื่อไม่ใช่อันตราย
// - validate arguments + ป้อน error กลับให้โมเดลแก้ตัวเอง
// - temperature ต่ำตอนเรียกเครื่องมือ + กันวน error ซ้ำ
import type { ProviderDef } from '../types';
import { DEFAULT_GEN_PARAMS } from '../types';
import { chatToolsComplete } from '../api';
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
}

export interface OpenAIAgentResult {
  answer: string;
  steps: number;
  stopped: boolean;
}

export async function runOpenAIAgentLoop(opts: OpenAIAgentOptions): Promise<OpenAIAgentResult> {
  const maxSteps = Math.max(1, Math.min(12, opts.maxSteps ?? 8));
  const specs = TOOL_SPECS.filter((t) => !opts.toolNames || opts.toolNames.includes(t.name));
  const tools = specs.map((t) => ({
    type: 'function',
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));

  const messages: Record<string, unknown>[] = [];
  if (opts.system) messages.push({ role: 'system', content: opts.system });
  for (const h of (opts.history ?? []).slice(-10)) {
    messages.push({ role: h.role, content: (h.content ?? '').slice(0, 2000) });
  }
  messages.push({ role: 'user', content: opts.input });

  const emit = opts.onEvent;
  let lastErrSig = '';
  let sameErrCount = 0;

  for (let step = 1; step <= maxSteps; step++) {
    if (opts.signal?.aborted) {
      emit({ kind: 'stopped', text: 'ผู้ใช้กดหยุดการทำงาน' });
      return { answer: '', steps: step - 1, stopped: true };
    }
    emit({ kind: 'status', text: `รอบที่ ${step}/${maxSteps} — กำลังคิด...` });

    const r = await chatToolsComplete(
      {
        provider: opts.provider,
        key: opts.key,
        baseUrl: opts.baseUrl,
        model: opts.model,
        messages: messages as never,
        gen: { ...DEFAULT_GEN_PARAMS, temperature: 0.2, maxTokens: 4096 },
      },
      tools,
    );

    // ไม่มี tool call → ได้คำตอบสุดท้าย
    if (!r.toolCalls.length) {
      const answer = (r.content ?? '').trim();
      emit({ kind: 'answer', text: answer });
      return { answer, steps: step, stopped: false };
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
      if (!result) result = await executeToolByName(name, args, opts.ctx);
      result = (result ?? '').slice(0, 2200);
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
        const answer = 'ฮารุหยุดก่อนเพราะเครื่องมือผิดพลาดซ้ำ ๆ — ' + results[0].content.slice(0, 300) + '\nลองตรวจชื่อ repo/สิทธิ์ แล้วสั่งใหม่ได้เลย';
        emit({ kind: 'error', text: answer });
        return { answer, steps: step, stopped: false };
      }
    } else {
      sameErrCount = 0;
      lastErrSig = looksErr ? sig : '';
    }
  }

  emit({ kind: 'error', text: 'ทำงานครบจำนวนรอบสูงสุดแล้ว' });
  return { answer: '', steps: maxSteps, stopped: false };
}
