// ===== ตัวเชื่อม API จริง: ทดสอบคีย์, แชท AI, GitHub, ปลั๊กอิน, MCP =====
import type { CustomAction, CustomPluginDef, McpServerEntry, ProviderDef } from './types';

// แทนค่า string แบบรองรับทุก browser (ไม่ใช้ replaceAll)
const rep = (s: string, a: string, b: string) => s.split(a).join(b);

async function httpFetch(url: string, init: RequestInit = {}, timeoutMs = 25000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e: unknown) {
    const err = e as { name?: string };
    if (err?.name === 'AbortError') throw new Error('หมดเวลาเชื่อมต่อ · Timeout');
    throw new Error('เชื่อมต่อไม่ได้ — อาจติด CORS, เครือข่าย หรือเซิร์ฟเวอร์ไม่ตอบสนอง (Connection failed / CORS)');
  } finally {
    clearTimeout(t);
  }
}

async function errFromRes(res: Response): Promise<Error> {
  let detail = '';
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      detail = j?.error?.message ?? j?.message ?? text.slice(0, 200);
    } catch {
      detail = text.slice(0, 200);
    }
  } catch { /* ignore */ }
  return new Error(`HTTP ${res.status}${detail ? ' — ' + detail : ''}`);
}

export interface TestResult {
  ok: boolean;
  message: string;
  models?: string[];
}

// ---------- ทดสอบ API Key + ดึงรายชื่อโมเดล ----------
export async function testProviderKey(p: ProviderDef, key: string, baseUrlOverride?: string): Promise<TestResult> {
  const base = (baseUrlOverride || p.baseUrl || '').replace(/\/+$/, '');
  if (!base) return { ok: false, message: 'ยังไม่ได้ตั้งค่า Base URL · Base URL is not set' };
  if (!key && !p.local) return { ok: false, message: 'ยังไม่ได้ใส่ API Key · API key is empty' };
  try {
    let res: Response;
    if (p.kind === 'anthropic') {
      res = await httpFetch(`${base}/v1/models`, {
        headers: {
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      });
    } else if (p.kind === 'gemini') {
      res = await httpFetch(`${base}/v1beta/models?key=${encodeURIComponent(key)}`);
    } else {
      res = await httpFetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` } });
    }
    if (!res.ok) {
      if (res.status === 401 || res.status === 403)
        return { ok: false, message: `คีย์ไม่ถูกต้องหรือไม่มีสิทธิ์ (${res.status}) · Invalid API key` };
      return { ok: false, message: (await errFromRes(res)).message };
    }
    const j = await res.json();
    let models: string[] = [];
    if (p.kind === 'gemini') {
      models = (j.models ?? []).map((m: { name: string }) => rep(m.name ?? '', 'models/', '')).filter(Boolean);
    } else {
      models = (j.data ?? []).map((m: { id: string }) => m.id).filter(Boolean);
    }
    return { ok: true, message: `เชื่อมต่อสำเร็จ · Connected (${models.length} โมเดล)`, models: models.slice(0, 100) };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

// ---------- แชท AI (รองรับ streaming สำหรับ OpenAI-compatible) ----------
export interface ChatParams {
  provider: ProviderDef;
  key: string;
  baseUrl?: string;
  model: string;
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[];
  temperature?: number;
}

export async function chatStream(p: ChatParams, onDelta: (t: string) => void): Promise<string> {
  const base = (p.baseUrl || p.provider.baseUrl || '').replace(/\/+$/, '');
  if (!base) throw new Error('ยังไม่ได้ตั้งค่า Base URL');

  if (p.provider.kind === 'anthropic') {
    const sys = p.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
    const msgs = p.messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content }));
    const res = await httpFetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': p.key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({ model: p.model, max_tokens: 4096, system: sys || undefined, messages: msgs }),
    }, 120000);
    if (!res.ok) throw await errFromRes(res);
    const j = await res.json();
    const text = (j.content ?? []).map((c: { text?: string }) => c.text ?? '').join('');
    onDelta(text);
    return text;
  }

  if (p.provider.kind === 'gemini') {
    const sys = p.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
    const contents = p.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const res = await httpFetch(
      `${base}/v1beta/models/${encodeURIComponent(p.model)}:generateContent?key=${encodeURIComponent(p.key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          ...(sys ? { systemInstruction: { parts: [{ text: sys }] } } : {}),
          generationConfig: { temperature: p.temperature ?? 0.7 },
        }),
      },
      120000,
    );
    if (!res.ok) throw await errFromRes(res);
    const j = await res.json();
    const text = (j.candidates?.[0]?.content?.parts ?? []).map((x: { text?: string }) => x.text ?? '').join('');
    onDelta(text);
    return text;
  }

  // OpenAI-compatible + streaming
  const res = await httpFetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.key}` },
    body: JSON.stringify({ model: p.model, messages: p.messages, temperature: p.temperature ?? 0.7, stream: true }),
  }, 120000);
  if (!res.ok) throw await errFromRes(res);

  const ct = res.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) {
    const j = await res.json();
    const text = j.choices?.[0]?.message?.content ?? '';
    onDelta(text);
    return text;
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('สตรีมข้อมูลไม่สำเร็จ');
  const decoder = new TextDecoder();
  let full = '';
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const data = t.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const j = JSON.parse(data);
        const d = j.choices?.[0]?.delta?.content ?? '';
        if (d) {
          full += d;
          onDelta(d);
        }
      } catch { /* ข้ามบรรทัดที่ไม่ใช่ JSON */ }
    }
  }
  return full;
}

// ---------- GitHub ----------
export async function ghGet(path: string, token?: string): Promise<any> {
  const res = await httpFetch(`https://api.github.com${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw await errFromRes(res);
  return res.json();
}
export const ghUser = (token: string) => ghGet('/user', token);
export const ghRepos = (token?: string, username?: string) =>
  token ? ghGet('/user/repos?per_page=30&sort=updated', token) : ghGet(`/users/${username}/repos?per_page=30&sort=updated`);

// ---------- รัน Action ของปลั๊กอิน ----------
export interface ActionResult {
  ok: boolean;
  status: number;
  timeMs: number;
  body: string;
}

export async function runPluginAction(
  def: CustomPluginDef,
  config: Record<string, string>,
  action: CustomAction,
  input: string,
): Promise<ActionResult> {
  const token = config.token ?? '';
  const rawPath = rep(action.path, '{{token}}', token);
  let url: string;
  if (/^https?:\/\//.test(rawPath)) {
    url = rep(rawPath, '{input}', encodeURIComponent(input));
  } else {
    const p2 = rep(rep(action.path, '{{token}}', token), '{input}', encodeURIComponent(input));
    url = def.baseUrl.replace(/\/+$/, '') + (p2.startsWith('/') ? p2 : '/' + p2);
  }
  const headers: Record<string, string> = {};
  (def.headers ?? []).filter((h) => h.key).forEach((h) => (headers[h.key] = h.value));
  if (def.authType === 'bearer' && token) headers['Authorization'] = `Bearer ${token}`;
  if (def.authType === 'header' && def.authHeaderName && token) headers[def.authHeaderName] = token;
  let body: string | undefined;
  if (action.body && action.method !== 'GET') {
    body = rep(rep(action.body, '{input}', input), '{{token}}', token);
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
  }
  const t0 = performance.now();
  const res = await httpFetch(url, { method: action.method, headers, body }, 30000);
  const text = await res.text();
  return { ok: res.ok, status: res.status, timeMs: Math.round(performance.now() - t0), body: text };
}

// ---------- MCP (Model Context Protocol) ----------
export interface McpProbeResult {
  ok: boolean;
  message: string;
  serverName?: string;
  sessionId?: string;
}

async function parseJsonRpc(res: Response): Promise<any> {
  const text = await res.text();
  const ct = res.headers.get('content-type') ?? '';
  if (ct.includes('text/event-stream') || /^(event|data):/m.test(text)) {
    for (const line of text.split('\n')) {
      const t = line.trim();
      if (t.startsWith('data:')) {
        try {
          return JSON.parse(t.slice(5).trim());
        } catch { /* try next */ }
      }
    }
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const mcpHeaders = (s: Pick<McpServerEntry, 'headers'>, sessionId?: string): Record<string, string> => {
  const h: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  s.headers.filter((x) => x.key).forEach((x) => (h[x.key] = x.value));
  if (sessionId) h['mcp-session-id'] = sessionId;
  return h;
};

export async function mcpInitialize(s: Pick<McpServerEntry, 'url' | 'headers'>): Promise<McpProbeResult> {
  try {
    const res = await httpFetch(s.url, {
      method: 'POST',
      headers: mcpHeaders(s),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'AI Key Vault', version: '1.0.0' },
        },
      }),
    }, 20000);
    if (!res.ok) return { ok: false, message: `HTTP ${res.status} — เซิร์ฟเวอร์ตอบกลับผิดพลาด` };
    const sessionId = res.headers.get('mcp-session-id') ?? undefined;
    const j = await parseJsonRpc(res);
    if (j?.result) {
      const info = j.result.serverInfo;
      return {
        ok: true,
        message: 'เชื่อมต่อ MCP สำเร็จ · Connected',
        serverName: info ? `${info.name} ${info.version ?? ''}`.trim() : undefined,
        sessionId,
      };
    }
    return { ok: false, message: j?.error?.message ?? 'การตอบกลับไม่ใช่ JSON-RPC ที่ถูกต้อง' };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export async function mcpListTools(
  s: Pick<McpServerEntry, 'url' | 'headers'>,
  sessionId?: string,
): Promise<{ ok: boolean; message: string; tools?: { name: string; description?: string }[] }> {
  try {
    // แจ้ง initialized แบบ best-effort ตามสเปก Streamable HTTP
    try {
      await httpFetch(s.url, {
        method: 'POST',
        headers: mcpHeaders(s, sessionId),
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      }, 8000);
    } catch { /* บางเซิร์ฟเวอร์ไม่ต้องการ */ }
    const res = await httpFetch(s.url, {
      method: 'POST',
      headers: mcpHeaders(s, sessionId),
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    }, 20000);
    if (!res.ok) return { ok: false, message: `HTTP ${res.status}` };
    const j = await parseJsonRpc(res);
    const tools = j?.result?.tools;
    if (Array.isArray(tools))
      return { ok: true, message: `พบ ${tools.length} tools`, tools };
    return { ok: false, message: j?.error?.message ?? 'อ่านรายการ tools ไม่สำเร็จ' };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}
