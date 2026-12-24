// ===== เครื่องยนต์ Agent: tool-calling loop จริง + ระบบสิทธิ์แบบ Default/Turbo/Custom =====
import type { AgentDef, AgentStep, GenParams, McpServerEntry, NoteItem, ProviderDef } from './types';
import { DEFAULT_GEN_PARAMS } from './types';
import { TOOL_SPECS } from './agentsCatalog';
import * as api from './api';

export interface AgentCtx {
  githubToken?: string;
  mcpServers: McpServerEntry[];
  notes: NoteItem[];
  upsertNote: (title: string, content: string) => void;
}

export type StepEmitter = (s: Omit<AgentStep, 'id' | 'ts'>) => void;
export type ConfirmFn = (toolName: string, argsJson: string) => Promise<boolean>;

// ---------- รันเครื่องมือจริง ----------
export async function execTool(name: string, args: Record<string, any>, ctx: AgentCtx): Promise<string> {
  try {
    switch (name) {
      case 'calculator': {
        const expr = String(args.expression ?? '');
        if (!/^[\d\s+\-*/%^().,eE]*$/.test(expr)) return 'Error: นิพจน์มีอักขระที่ไม่อนุญาต';
        const val = Function('"use strict"; return (' + expr.replace(/\^/g, '**') + ')')();
        return String(val);
      }
      case 'get_datetime':
        return `${new Date().toString()} | ISO: ${new Date().toISOString()}`;
      case 'run_js':
        return await runJsSandbox(String(args.code ?? ''));
      case 'http_request': {
        const method = String(args.method ?? 'GET');
        const res = await fetch(String(args.url), {
          method,
          headers: (args.headers as Record<string, string>) ?? {},
          body: method === 'GET' || !args.body ? undefined : String(args.body),
        });
        const text = await res.text();
        return `HTTP ${res.status}\n${text.slice(0, 2000)}`;
      }
      case 'notes_read': {
        const q = args.title ? String(args.title).toLowerCase() : null;
        const list = q ? ctx.notes.filter((n) => n.title.toLowerCase().includes(q)) : ctx.notes;
        if (!list.length) return 'ยังไม่มีโน้ต';
        return list.map((n) => `# ${n.title}\n${n.content}`).join('\n\n').slice(0, 3000);
      }
      case 'notes_write': {
        ctx.upsertNote(String(args.title ?? 'Untitled'), String(args.content ?? ''));
        return `บันทึกโน้ตแล้ว: ${args.title}`;
      }
      case 'github_list_repos': {
        if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
        const r = await api.ghRepos(ctx.githubToken);
        return r.slice(0, 15).map((x: any) => `${x.full_name} ★${x.stargazers_count} — ${x.description ?? ''}`).join('\n');
      }
      case 'github_create_repo': {
        if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
        const r = await api.ghCreateRepo(ctx.githubToken, {
          name: String(args.name), description: args.description ? String(args.description) : undefined, private: !!args.private,
        });
        return `สร้าง repo สำเร็จ: ${r.html_url}`;
      }
      case 'github_write_file': {
        if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
        const r = await api.ghWriteFile(ctx.githubToken, String(args.owner), String(args.repo), String(args.path), String(args.content), args.message ? String(args.message) : undefined);
        return `commit สำเร็จ: ${r.content?.html_url ?? args.path}`;
      }
      case 'github_create_issue': {
        if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
        const r = await api.ghCreateIssue(ctx.githubToken, String(args.owner), String(args.repo), String(args.title), args.body ? String(args.body) : undefined);
        return `สร้าง issue สำเร็จ: ${r.html_url}`;
      }
      case 'mcp_list_tools': {
        if (!ctx.mcpServers.length) return 'ยังไม่ได้ตั้งค่า MCP server';
        const out: string[] = [];
        for (const s of ctx.mcpServers.slice(0, 4)) {
          const init = await api.mcpInitialize(s);
          const r = await api.mcpListTools(s, init.sessionId);
          out.push(`${s.name}: ${r.tools?.map((t) => t.name).join(', ') || r.message}`);
        }
        return out.join('\n');
      }
      case 'mcp_call_tool': {
        const q = String(args.server ?? '').toLowerCase();
        const s = ctx.mcpServers.find((m) => m.name.toLowerCase().includes(q));
        if (!s) return `ไม่พบ MCP server: ${args.server}`;
        return await api.mcpCallTool(s, String(args.tool), (args.arguments as Record<string, unknown>) ?? {});
      }
      default:
        return `ไม่รู้จักเครื่องมือ: ${name}`;
    }
  } catch (e) {
    return 'Tool error: ' + (e as Error).message;
  }
}

// ---------- รัน JavaScript ใน sandbox (Web Worker + timeout) ----------
function runJsSandbox(code: string): Promise<string> {
  return new Promise((resolve) => {
    const workerSrc = `
      self.onmessage = function() {
        const logs = [];
        const console = { log: (...a) => logs.push(a.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')) };
        try {
          const result = (function(console){
${code}
          })(console);
          self.postMessage(logs.join('\\n') + (result !== undefined && result !== null ? '\\n=> ' + (typeof result === 'object' ? JSON.stringify(result) : String(result)) : ''));
        } catch (e) { self.postMessage('Error: ' + String(e)); }
      };`;
    let url = '';
    try {
      url = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));
      const w = new Worker(url);
      const timer = setTimeout(() => { w.terminate(); URL.revokeObjectURL(url); resolve('Error: หมดเวลารันโค้ด (3 วินาที)'); }, 3000);
      w.onmessage = (e) => { clearTimeout(timer); w.terminate(); URL.revokeObjectURL(url); resolve(String(e.data ?? '(ไม่มี output)').slice(0, 2000) || '(ไม่มี output)'); };
      w.onerror = (e) => { clearTimeout(timer); w.terminate(); URL.revokeObjectURL(url); resolve('Error: ' + e.message); };
      w.postMessage(1);
    } catch (e) {
      if (url) URL.revokeObjectURL(url);
      resolve('Error: ' + (e as Error).message);
    }
  });
}

// ---------- ระบบสิทธิ์ ----------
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
      : `You have tools available. Use them when they help. Answer in the user's language (${'ไทยเป็นหลักถ้าผู้ใช้พิมพ์ไทย'}).`,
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
  maxIters?: number;
}

export async function runAgent(o: RunAgentOpts): Promise<string> {
  const specs = TOOL_SPECS.filter((t) => o.agent.tools.includes(t.name));
  const gen = o.gen ?? { ...DEFAULT_GEN_PARAMS, temperature: 0.3, maxTokens: 4096 };
  const maxIters = o.maxIters ?? 8;

  if (o.provider.kind === 'gemini' && !o.provider.keyless) return runGeminiAgent(o, specs, gen, maxIters);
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
    const body: Record<string, unknown> = { model: o.model, messages, ...(tools.length ? { tools, tool_choice: 'auto' } : {}) };
    if (!isReasoning) body.temperature = gen.temperature;
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.key}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const t = await res.text();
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
      else result = await execTool(name, args, o.ctx);
      o.onStep({ kind: 'obs', text: result.slice(0, 1500), toolName: name });
      messages.push({ role: 'tool', tool_call_id: tc.id, content: result });
    }
  }
  return 'หยุดการทำงาน: ถึงจำนวนรอบสูงสุด (max iterations)';
}

// ----- Gemini function calling -----
async function runGeminiAgent(o: RunAgentOpts, specs: typeof TOOL_SPECS, gen: GenParams, maxIters: number): Promise<string> {
  const base = (o.baseUrl || o.provider.baseUrl || '').replace(/\/+$/, '');
  const contents: any[] = [{ role: 'user', parts: [{ text: o.input }] }];
  const tools = specs.length
    ? [{ functionDeclarations: specs.map((s) => ({ name: s.name, description: s.description, parameters: s.parameters })) }]
    : undefined;

  for (let i = 0; i < maxIters; i++) {
    const body: Record<string, unknown> = {
      contents,
      systemInstruction: { parts: [{ text: buildSystemPrompt(o.agent, '', false) }] },
      generationConfig: { temperature: gen.temperature },
      ...(tools ? { tools } : {}),
    };
    const res = await fetch(`${base}/v1beta/models/${encodeURIComponent(o.model)}:generateContent?key=${encodeURIComponent(o.key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`HTTP ${res.status} — ${t.slice(0, 200)}`);
    }
    const j = await res.json();
    const parts: any[] = j.candidates?.[0]?.content?.parts ?? [];
    const textParts = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');
    const fnCalls = parts.filter((p) => p.functionCall);
    if (textParts) o.onStep({ kind: 'thought', text: textParts.slice(0, 2000) });
    if (!fnCalls.length) return textParts || '(ไม่มีคำตอบ)';
    contents.push({ role: 'model', parts });
    const responseParts: any[] = [];
    for (const fc of fnCalls) {
      const name = fc.functionCall.name;
      const args = fc.functionCall.args ?? {};
      o.onStep({ kind: 'tool', text: JSON.stringify(args), toolName: name });
      const perm = await permitted(o.agent, name, JSON.stringify(args, null, 2), o.confirm);
      let result: string;
      if (perm === 'disabled') result = 'Error: เครื่องมือนี้ถูกปิดใช้งานสำหรับเอเจนต์นี้';
      else if (perm === 'denied') result = 'ผู้ใช้ไม่อนุญาตให้ใช้เครื่องมือนี้';
      else result = await execTool(name, args, o.ctx);
      o.onStep({ kind: 'obs', text: result.slice(0, 1500), toolName: name });
      responseParts.push({ functionResponse: { name, response: { result } } });
    }
    contents.push({ role: 'user', parts: responseParts });
  }
  return 'หยุดการทำงาน: ถึงจำนวนรอบสูงสุด (max iterations)';
}

// ----- ReActแบบ prompt (ใช้ได้กับทุกค่าย รวม Claude และ Pollinations) -----
async function runReactAgent(o: RunAgentOpts, specs: typeof TOOL_SPECS, gen: GenParams, maxIters: number): Promise<string> {
  const toolLines = specs.map((s) => `- ${s.name}: ${s.description} args schema: ${JSON.stringify(s.parameters)}`).join('\n');
  const sys = buildSystemPrompt(o.agent, toolLines, true);
  const history: { role: 'user' | 'assistant' | 'system'; content: string }[] = [
    { role: 'system', content: sys },
    { role: 'user', content: o.input },
  ];

  for (let i = 0; i < maxIters; i++) {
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
    else result = await execTool(name, args, o.ctx);
    o.onStep({ kind: 'obs', text: result.slice(0, 1500), toolName: name });
    history.push({ role: 'assistant', content: reply });
    history.push({ role: 'user', content: `TOOL RESULT (${name}):\n${result}` });
  }
  return 'หยุดการทำงาน: ถึงจำนวนรอบสูงสุด (max iterations)';
}
