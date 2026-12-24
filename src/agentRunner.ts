// ===== เครื่องยนต์ Agent กลาง (OpenAI/อื่น ๆ) — ส่วน Gemini ย้ายไป src/agent/geminiAgent.ts แล้ว =====
// ไฟล์นี้ทำหน้าที่: เลือกเส้นทางตามผู้ให้บริการ + คง API เดิม (runAgent/execTool) ให้หน้า AgentsPage เรียกใช้ได้เหมือนเดิม
import type { AgentDef, AgentStep, GenParams, ProviderDef } from './types';
import { DEFAULT_GEN_PARAMS } from './types';
import { TOOL_SPECS } from './agentsCatalog';
import * as api from './api';
import { runGeminiAgentLoop } from './agent/geminiAgent';
import { executeToolByName, type AgentCtx } from './agent/tools';
import type { GeminiThinking } from './gemini/client';

// re-export เพื่อให้ไฟล์เดิมที่ import จากที่นี่ใช้ได้ต่อ (จุดเชื่อมต่อเดิม)
export type { AgentCtx } from './agent/tools';
export type StepEmitter = (s: Omit<AgentStep, 'id' | 'ts'>) => void;
export type ConfirmFn = (toolName: string, argsJson: string) => Promise<boolean>;

// ---------- รันเครื่องมือจริง (ตอนนี้ delegate ไปที่ registry กลางใน src/agent/tools.ts) ----------
export async function execTool(name: string, args: Record<string, any>, ctx: AgentCtx): Promise<string> {
  return executeToolByName(name, args, ctx);
}

// ---------- ระบบสิทธิ์ (สำหรับผู้ให้บริการอื่นที่ไม่ใช่ Gemini) ----------
async function permitted(agent: AgentDef, name: string, argsJson: string, confirm: ConfirmFn): Promise<'ok' | 'denied' | 'disabled'> {
  if (!agent.tools.includes(name)) return 'disabled';
  if (agent.permission === 'auto') return 'ok';
  if (agent.permission === 'custom' && agent.allowedTools.includes(name)) return 'ok';
  return (await confirm(name, argsJson)) ? 'ok' : 'denied';
}

function buildSystemPrompt(agent: AgentDef, toolLines: string, reactMode: boolean): string {
  return [
    agent.systemPrompt,
    '',
    'Today: ' + new Date().toString(),
    reactMode
      ? `You can use these tools:\n${toolLines}\n\nTo call a tool, reply with ONLY a fenced block exactly like:\n\`\`\`tool\n{"name": "tool_name", "args": {...}}\n\`\`\`\nAfter you receive TOOL RESULT, continue. When you know the answer, reply normally without a tool block. Answer in the user's language.`
      : 'You have tools available. Use them when they help. Answer in the user\'s language (ไทยเป็นหลักถ้าผู้ใช้พิมพ์ไทย).',
  ].join('\n');
}

export interface RunAgentOpts {
  agent: AgentDef;
  provider: ProviderDef;
  key: string;
  baseUrl?: string;
  model: string;
  input: string;
  gen?: GenParams;
  ctx: AgentCtx;
  onStep: StepEmitter;
  confirm: ConfirmFn;
  maxIters?: number; // = max_steps (ค่าเริ่มต้น 8)
  signal?: AbortSignal; // ผู้ใช้กดหยุดได้
}

export async function runAgent(o: RunAgentOpts): Promise<string> {
  const specs = TOOL_SPECS.filter((t) => o.agent.tools.includes(t.name));
  const gen = o.gen ?? { ...DEFAULT_GEN_PARAMS, temperature: 0.3, maxTokens: 4096 };
  const maxIters = o.maxIters ?? 8;

  // ----- Gemini: ใช้โมดูลใหม่ที่แยกส่วนแล้ว (src/agent/geminiAgent.ts) -----
  if (o.provider.kind === 'gemini' && !o.provider.keyless) {
    const thinkingMap: Record<string, GeminiThinking> = { default: 'default', low: 'low', medium: 'medium', high: 'high' };
    const r = await runGeminiAgentLoop({
      input: o.input,
      key: o.key,
      model: o.model,
      baseUrl: o.baseUrl,
      system: buildSystemPrompt(o.agent, '', false),
      thinking: thinkingMap[gen.thinking] ?? 'default',
      maxSteps: maxIters,
      toolNames: o.agent.tools,
      ctx: o.ctx,
      signal: o.signal,
      approve: o.confirm,
      autoApproveTools:
        o.agent.permission === 'auto' ? o.agent.tools : o.agent.permission === 'custom' ? o.agent.allowedTools : [],
      onEvent: (e) => {
        // แปลง event ของลูปใหม่ → step trace แบบเดิมของ AgentsPage
        if (e.kind === 'thinking') o.onStep({ kind: 'thought', text: e.text.slice(0, 2000) });
        else if (e.kind === 'tool_call') o.onStep({ kind: 'tool', text: e.text, toolName: e.toolName });
        else if (e.kind === 'tool_result') o.onStep({ kind: 'obs', text: e.text.slice(0, 1500), toolName: e.toolName });
        else if (e.kind === 'retry' || e.kind === 'status' || e.kind === 'stopped') o.onStep({ kind: 'info', text: e.text });
        else if (e.kind === 'error') o.onStep({ kind: 'error', text: e.text });
      },
    });
    return r.answer;
  }

  if (o.provider.kind === 'openai' && !o.provider.keyless) return runOpenAIAgent(o, specs, gen, maxIters);
  return runReactAgent(o, specs, gen, maxIters);
}

// ----- OpenAI native function calling -----
async function runOpenAIAgent(o: RunAgentOpts, specs: typeof TOOL_SPECS, gen: GenParams, maxIters: number): Promise<string> {
  const base = (o.baseUrl || o.provider.baseUrl || '').replace(/\/+$/, '');
  const messages: any[] = [
    { role: 'system', content: buildSystemPrompt(o.agent, '', false) },
    { role: 'user', content: o.input },
  ];
  const tools = specs.map((s) => ({ type: 'function', function: { name: s.name, description: s.description, parameters: s.parameters } }));
  const isReasoning = /^(o\d|gpt-5)/.test(o.model);

  for (let i = 0; i < maxIters; i++) {
    if (o.signal?.aborted) return 'ผู้ใช้กดหยุดการทำงาน';
    const body: Record<string, unknown> = { model: o.model, messages, ...(tools.length ? { tools, tool_choice: 'auto' } : {}) };
    if (!isReasoning) body.temperature = gen.temperature;
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.key}` },
      body: JSON.stringify(body),
      signal: o.signal,
    });
    if (!res.ok) {
      const t = await res.text();
      if (res.status === 429) throw new Error('ติด Rate Limit / โควตา (429) — รอสักครู่แล้วลองใหม่');
      throw new Error(`HTTP ${res.status} — ${t.slice(0, 200)}`);
    }
    const j = await res.json();
    const msg = j.choices?.[0]?.message;
    if (!msg) throw new Error('ไม่มีคำตอบจากโมเดล');
    if (msg.content) o.onStep({ kind: 'thought', text: String(msg.content).slice(0, 2000) });
    if (!msg.tool_calls?.length) return msg.content ?? '(ไม่มีคำตอบ)';
    messages.push(msg);
    for (const tc of msg.tool_calls) {
      const name = tc.function?.name;
      let args: Record<string, any> = {};
      try { args = JSON.parse(tc.function?.arguments || '{}'); } catch { /* args ว่าง */ }
      o.onStep({ kind: 'tool', text: JSON.stringify(args), toolName: name });
      const perm = await permitted(o.agent, name, JSON.stringify(args, null, 2), o.confirm);
      let result: string;
      if (perm === 'disabled') result = 'Error: เครื่องมือนี้ถูกปิดใช้งานสำหรับเอเจนต์นี้';
      else if (perm === 'denied') result = 'ผู้ใช้ไม่อนุญาตให้ใช้เครื่องมือนี้';
      else result = await executeToolByName(name, args, o.ctx);
      o.onStep({ kind: 'obs', text: result.slice(0, 1500), toolName: name });
      messages.push({ role: 'tool', tool_call_id: tc.id, content: result });
    }
  }
  return 'หยุดการทำงาน: ถึงจำนวนรอบสูงสุด (max iterations)';
}

// ----- ReAct แบบ prompt (ใช้ได้กับทุกค่าย รวม Claude และ Pollinations) -----
async function runReactAgent(o: RunAgentOpts, specs: typeof TOOL_SPECS, gen: GenParams, maxIters: number): Promise<string> {
  const toolLines = specs.map((s) => `- ${s.name}: ${s.description} args schema: ${JSON.stringify(s.parameters)}`).join('\n');
  const sys = buildSystemPrompt(o.agent, toolLines, true);
  const history: { role: 'user' | 'assistant' | 'system'; content: string }[] = [
    { role: 'system', content: sys },
    { role: 'user', content: o.input },
  ];

  for (let i = 0; i < maxIters; i++) {
    if (o.signal?.aborted) return 'ผู้ใช้กดหยุดการทำงาน';
    const reply = await api.chatComplete({
      provider: o.provider,
      key: o.key,
      baseUrl: o.baseUrl,
      model: o.model,
      messages: history,
      gen: { ...gen, jsonMode: false, groundSearch: false },
    });
    const m = reply.match(/```tool\s*([\s\S]*?)```/);
    if (!m) {
      o.onStep({ kind: 'thought', text: reply.slice(0, 2000) });
      return reply;
    }
    const before = reply.slice(0, m.index ?? 0).trim();
    if (before) o.onStep({ kind: 'thought', text: before.slice(0, 1500) });
    let name = '';
    let args: Record<string, any> = {};
    try {
      const parsed = JSON.parse(m[1].trim());
      name = parsed.name;
      args = parsed.args ?? {};
    } catch {
      history.push({ role: 'assistant', content: reply });
      history.push({ role: 'user', content: 'TOOL RESULT: รูปแบบ tool block ไม่ถูกต้อง (JSON parse error) กรุณาลองใหม่' });
      continue;
    }
    o.onStep({ kind: 'tool', text: JSON.stringify(args), toolName: name });
    const perm = await permitted(o.agent, name, JSON.stringify(args, null, 2), o.confirm);
    let result: string;
    if (perm === 'disabled') result = 'Error: เครื่องมือนี้ถูกปิดใช้งานสำหรับเอเจนต์นี้';
    else if (perm === 'denied') result = 'ผู้ใช้ไม่อนุญาตให้ใช้เครื่องมือนี้';
    else result = await executeToolByName(name, args, o.ctx);
    o.onStep({ kind: 'obs', text: result.slice(0, 1500), toolName: name });
    history.push({ role: 'assistant', content: reply });
    history.push({ role: 'user', content: `TOOL RESULT (${name}):\n${result}` });
  }
  return 'หยุดการทำงาน: ถึงจำนวนรอบสูงสุด (max iterations)';
}
