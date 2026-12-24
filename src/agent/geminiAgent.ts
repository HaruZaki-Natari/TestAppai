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

export async function runGeminiAgentLoop(opts: GeminiAgentOptions): Promise<GeminiAgentResult> {
  const maxSteps = Math.max(1, Math.min(20, opts.maxSteps ?? 8));
  const decls = toGeminiDeclarations(opts.toolNames);
  const contents: GeminiContent[] = [{ role: 'user', parts: [{ text: opts.input }] }];
  const emit = (e: AgentEvent) => opts.onEvent(e);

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

    // ไม่มี functionCall → ได้คำตอบสุดท้ายแล้ว จบลูป
    if (!fnCalls.length) {
      emit({ kind: 'answer', text: text || '(ไม่มีข้อความตอบกลับ)' });
      return { answer: text, steps: step, stopped: false };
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

  // ครบ max_steps — หยุดเพื่อกันวนลูปไม่รู้จบและประหยัดโควตา Free Tier (RPD)
  const msg = `หยุดการทำงาน: ครบจำนวนรอบสูงสุด (max_steps = ${maxSteps})`;
  emit({ kind: 'answer', text: msg });
  return { answer: msg, steps: maxSteps, stopped: false };
}
