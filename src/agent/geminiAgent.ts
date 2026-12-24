// ===== Gemini Agent Loop (Function Calling Loop — แยกจาก UI โดยสิ้นเชิง) =====
// ลูป: รับคำสั่ง → ส่ง Gemini พร้อม tools → ได้ functionCall → รัน tool → ส่ง functionResponse กลับ → วนจนได้คำตอบ
import {
  buildGeminiBody, geminiGenerate,
  type GeminiContent, type GeminiThinking,
} from '../gemini/client';
import { executeToolByName, isDangerousTool, toGeminiDeclarations, type AgentCtx } from './tools';

export type AgentEventKind =
  | 'status' // สถานะทั่วไป เช่น กำลังคิด...
  | 'thinking' // ข้อความที่โมเดลคิด/ตอบระหว่างทาง
  | 'tool_call' // กำลังเรียก tool (toolName + args ใน text)
  | 'tool_result' // ผลลัพธ์จาก tool
  | 'live' // ข้อความสดระหว่างสตรีม (แทนที่บรรทัดเดิม ไม่เพิ่มบรรทัดใหม่)
  | 'answer' // คำตอบสุดท้าย
  | 'retry' // ติด rate limit กำลัง retry/backoff
  | 'error'
  | 'stopped'; // ผู้ใช้กดหยุด

export interface AgentEvent {
  kind: AgentEventKind;
  text: string;
  toolName?: string;
}

export interface GeminiAgentOptions {
  input: string; // คำสั่งจากผู้ใช้
  key: string; // API Key จาก Settings/คลังคีย์ของแอป (ไม่ hardcode)
  model: string; // เช่น gemini-helium (ปรับได้)
  baseUrl?: string;
  system?: string;
  thinking?: GeminiThinking; // Low / Medium / High
  maxSteps?: number; // ค่าเริ่มต้น 8 — กันวนลูปไม่รู้จบ + ประหยัดโควตา RPD ของ Free Tier
  toolNames?: string[]; // จำกัดเฉพาะ tool ที่อนุญาต (ไม่ใส่ = ทั้งหมด)
  ctx: AgentCtx;
  onEvent: (e: AgentEvent) => void; // callback ส่งสถานะให้ UI (หน้าแชท ฯลฯ)
  approve?: (toolName: string, argsJson: string) => Promise<boolean>; // Approve/Reject ก่อนรัน tool อันตราย
  autoApproveTools?: string[]; // tool ที่อนุญาตอัตโนมัติ (ไม่ต้องถาม)
  signal?: AbortSignal; // ผู้ใช้กดหยุดได้ทุกเมื่อ
  retries?: number; // retry เมื่อเจอ 429 (ค่าเริ่มต้น 3)
}

export interface GeminiAgentResult {
  answer: string;
  steps: number;
  stopped: boolean;
}

const SUMMON_PROMPT =
  'เครื่องมือที่เรียกไปทำงานเสร็จแล้ว จงตอบคำตอบสุดท้ายเป็นข้อความภาษาของผู้ใช้ให้ครบถ้วน: สรุปสิ่งที่ทำ ผลลัพธ์ที่ได้ และสิ่งที่ยังไม่ได้ทำ ห้ามตอบว่างเปล่า';

export async function runGeminiAgentLoop(opts: GeminiAgentOptions): Promise<GeminiAgentResult> {
  const maxSteps = Math.max(1, Math.min(20, opts.maxSteps ?? 8));
  const decls = toGeminiDeclarations(opts.toolNames);
  const contents: GeminiContent[] = [{ role: 'user', parts: [{ text: opts.input }] }];
  const emit = (e: AgentEvent) => opts.onEvent(e);

  let emptyRetry = 0;
  for (let step = 1; step <= maxSteps; step++) {
    // ผู้ใช้กดหยุด?
    if (opts.signal?.aborted) {
      emit({ kind: 'stopped', text: 'ผู้ใช้กดหยุดการทำงาน' });
      return { answer: '', steps: step - 1, stopped: true };
    }

    emit({ kind: 'status', text: `กำลังคิด... (รอบที่ ${step}/${maxSteps})` });

    const body = buildGeminiBody({
      contents,
      system: opts.system,
      tools: decls,
      thinking: opts.thinking ?? 'default',
      temperature: 0.3,
    });

    let j: any;
    try {
      j = await geminiGenerate(
        {
          key: opts.key,
          model: opts.model,
          baseUrl: opts.baseUrl,
          signal: opts.signal,
          retries: opts.retries,
          onRetry: (info) =>
            emit({
              kind: 'retry',
              text: `ติด Rate Limit/โควตา (${info.status || 'network'}) — กำลังลองใหม่ครั้งที่ ${info.attempt}/${info.maxRetries} ใน ${(info.delayMs / 1000).toFixed(1)} วินาที`,
            }),
        },
        body,
      );
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        emit({ kind: 'stopped', text: 'ผู้ใช้กดหยุดการทำงาน' });
        return { answer: '', steps: step - 1, stopped: true };
      }
      emit({ kind: 'error', text: (e as Error).message });
      throw e;
    }

    const parts: any[] = j.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');
    const fnCalls = parts.filter((p) => p.functionCall);

    if (text) emit({ kind: 'thinking', text });

    // ไม่มี functionCall → ควรเป็นคำตอบสุดท้าย
    if (!fnCalls.length) {
      const finalText = (text || '').trim();
      if (finalText) {
        emit({ kind: 'answer', text: finalText });
        return { answer: finalText, steps: step, stopped: false };
      }
      // โมเดลตอบว่างเปล่า! ถ้าเพิ่งรันเครื่องมือมา → ทวงคำตอบแล้ววนต่อ (ไม่เกิน 2 ครั้ง)
      emptyRetry++;
      if (emptyRetry <= 2 && step < maxSteps) {
        contents.push({ role: 'user', parts: [{ text: SUMMON_PROMPT }] });
        emit({ kind: 'status', text: 'กำลังเรียบเรียงคำตอบ...' });
        continue;
      }
      break; // ว่างซ้ำ/หมดรอบ → ไปบังคับสรุปด้านล่าง
    }

    // เก็บคำตอบของโมเดล (ที่มี functionCall) ลงประวัติ แล้วรัน tool ตามที่ขอ
    contents.push({ role: 'model', parts });

    const responseParts: Record<string, unknown>[] = [];
    for (const fc of fnCalls) {
      if (opts.signal?.aborted) {
        emit({ kind: 'stopped', text: 'ผู้ใช้กดหยุดการทำงาน' });
        return { answer: '', steps: step, stopped: true };
      }
      const name: string = fc.functionCall?.name ?? '';
      const args: Record<string, any> = fc.functionCall?.args ?? {};
      const argsJson = JSON.stringify(args);
      emit({ kind: 'tool_call', text: argsJson, toolName: name });

      let result: string;
      const needsApproval = isDangerousTool(name) && !(opts.autoApproveTools?.includes(name));
      if (needsApproval && opts.approve) {
        const ok = await opts.approve(name, JSON.stringify(args, null, 2));
        if (!ok) {
          result = 'ผู้ใช้กด Reject — ไม่อนุญาตให้รันเครื่องมือนี้';
          emit({ kind: 'tool_result', text: result, toolName: name });
          responseParts.push({ functionResponse: { name, response: { result } } });
          continue;
        }
      }
      emit({ kind: 'status', text: `กำลังรัน ${name}...` });
      result = await executeToolByName(name, args, opts.ctx);
      emit({ kind: 'tool_result', text: result.slice(0, 1500), toolName: name });
      responseParts.push({ functionResponse: { name, response: { result } } });
    }
    contents.push({ role: 'user', parts: responseParts });
  }

  // ครบ max_steps/คำตอบว่างซ้ำ — บังคับสรุปรอบสุดท้ายโดยไม่ส่งเครื่องมือ (การันตีไม่จบว่าง)
  if (!opts.signal?.aborted) {
    try {
      contents.push({ role: 'user', parts: [{ text: SUMMON_PROMPT }] });
      emit({ kind: 'status', text: 'กำลังสรุปผลลัพธ์...' });
      const jf = await geminiGenerate(
        { key: opts.key, model: opts.model, baseUrl: opts.baseUrl, signal: opts.signal, retries: opts.retries },
        buildGeminiBody({ contents, system: opts.system, tools: [], thinking: 'default', temperature: 0.3 }),
      );
      const partsF: any[] = jf.candidates?.[0]?.content?.parts ?? [];
      const textF = partsF.filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
      const finalMsg =
        textF ||
        `ฮารุทำงานครบ ${maxSteps} รอบแล้ว — ผลลัพธ์จากเครื่องมือแสดงอยู่ด้านบน แต่โมเดลไม่ยอมสรุปเป็นข้อความ กด Continue ให้ฮารุทำงานหรือสรุปต่อได้เลย`;
      emit({ kind: 'answer', text: finalMsg });
      return { answer: finalMsg, steps: maxSteps, stopped: false };
    } catch { /* ตกไปข้อความคงที่ด้านล่าง */ }
  }
  const msg = `ฮารุทำงานครบ ${maxSteps} รอบแล้ว — ผลลัพธ์จากเครื่องมือแสดงอยู่ด้านบน กด Continue ให้ทำงานต่อได้เลย`;
  emit({ kind: 'answer', text: msg });
  return { answer: msg, steps: maxSteps, stopped: false };
}
