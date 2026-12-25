// ===== ตัวเชื่อม API จริง: ทดสอบคีย์, แชท AI (AI Studio params), GitHub, ปลั๊กอิน, MCP, Pollinations =====
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type { CustomAction, CustomPluginDef, GenParams, McpServerEntry, ProviderDef } from './types';
import { DEFAULT_GEN_PARAMS } from './types';

const rep = (s: string, a: string, b: string) => s.split(a).join(b);

// ยิงผ่าน native HTTP ของ Capacitor — ไม่ติด CORS เพราะไม่ได้วิ่งผ่าน WebView
async function nativeFetch(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const headers: Record<string, string> = {};
  const h = init.headers as Record<string, string> | undefined;
  if (h) for (const k of Object.keys(h)) headers[k] = h[k];
  let data: unknown = undefined;
  if (typeof init.body === 'string') {
    try { data = JSON.parse(init.body); } catch { data = init.body; }
  }
  const r = await CapacitorHttp.request({
    url,
    method: (init.method ?? 'GET').toUpperCase(),
    headers,
    data,
    connectTimeout: timeoutMs,
    readTimeout: timeoutMs,
  });
  const bodyText = typeof r.data === 'string' ? r.data : JSON.stringify(r.data ?? '');
  return new Response(bodyText, { status: r.status, headers: (r.headers ?? {}) as Record<string, string> });
}

async function httpFetch(url: string, init: RequestInit = {}, timeoutMs = 25000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e: unknown) {
    const err = e as { name?: string };
    if (err?.name === 'AbortError') throw new Error('หมดเวลาเชื่อมต่อ · Timeout');
    // fetch แรกพลาด (มักเพราะ CORS) → ในแอป Android ยิงซ้ำผ่าน native HTTP ซึ่งไม่ติด CORS เลย
    if (Capacitor.isNativePlatform()) {
      try {
        return await nativeFetch(url, init, timeoutMs);
      } catch (e2: unknown) {
        const err2 = e2 as { message?: string };
        throw new Error('เชื่อมต่อไม่ได้ — เครือข่ายขัดข้องหรือเซิร์ฟเวอร์ไม่ตอบสนอง (' + (err2?.message ?? 'network error') + ')');
      }
    }
    throw new Error('เชื่อมต่อไม่ได้ — อาจติด CORS, เครือข่าย หรือเซิร์ฟเวอร์ไม่ตอบสนอง (Connection failed / CORS)');
  } finally {
    clearTimeout(t);
  }
}

// headers พิเศษของ custom provider (ที่ผู้ใช้ตั้งเอง) แนบไปด้วยทุก request
function customHeaders(p: ProviderDef): Record<string, string> {
  const out: Record<string, string> = {};
  for (const h of p.headers ?? []) {
    if (h.key.trim()) out[h.key.trim()] = h.value;
  }
  return out;
}

async function errFromRes(res: Response): Promise<Error> {
  if (res.status === 429) {
    return new Error('ติด Rate Limit / โควตา Free Tier (429) — รอสักครู่แล้วลองใหม่ หรือเปลี่ยนคีย์/โมเดล · Rate limit / quota exceeded');
  }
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
  if (p.keyless) {
    try {
      const res = await httpFetch(`${base}/models`);
      if (!res.ok) return { ok: false, message: `HTTP ${res.status}` };
      const j = await res.json();
      const models = (Array.isArray(j) ? j : j.data ?? []).map((m: { name?: string; id?: string }) => m.id ?? m.name).filter(Boolean);
      return { ok: true, message: `พร้อมใช้งาน · Ready (${models.length} โมเดล, ไม่ต้องใช้คีย์)`, models };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }
  if (!key && !p.local) return { ok: false, message: 'ยังไม่ได้ใส่ API Key · API key is empty' };
  try {
    let res: Response;
    const ch = customHeaders(p);
    if (p.kind === 'anthropic') {
      res = await httpFetch(`${base}/v1/models`, {
        headers: {
          ...ch,
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      });
    } else if (p.kind === 'gemini') {
      res = await httpFetch(`${base}/v1beta/models?key=${encodeURIComponent(key)}`, { headers: ch });
    } else {
      res = await httpFetch(`${base}/models`, { headers: { ...ch, Authorization: `Bearer ${key}` } });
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

// ---------- แชท AI (รองรับค่าแบบ AI Studio เต็มรูปแบบ) ----------
export interface ChatParams {
  provider: ProviderDef;
  key: string;
  baseUrl?: string;
  model: string;
  // content เป็น string ปกติ หรือ array แบบ OpenAI multipart สำหรับแนบรูป (vision)
  messages: { role: 'user' | 'assistant' | 'system'; content: string | any[] }[];
  gen?: GenParams;
}

export interface Grounding {
  title: string;
  uri: string;
}

const safetyMap = (preset: string) => {
  const threshold = preset === 'relaxed' ? 'BLOCK_ONLY_HIGH' : 'BLOCK_LOW_AND_ABOVE';
  return ['HARM_CATEGORY_HARASSMENT', 'HARM_CATEGORY_HATE_SPEECH', 'HARM_CATEGORY_SEXUALLY_EXPLICIT', 'HARM_CATEGORY_DANGEROUS_CONTENT'].map(
    (category) => ({ category, threshold }),
  );
};

export async function chatStream(
  p: ChatParams,
  onDelta: (t: string) => void,
  onGroundings?: (g: Grounding[]) => void,
  onModel?: (model: string) => void,
  onThought?: (t: string) => void,
  onUsage?: (tokens: number) => void,
): Promise<string> {
  const gen = p.gen ?? DEFAULT_GEN_PARAMS;
  const base = (p.baseUrl || p.provider.baseUrl || '').replace(/\/+$/, '');
  if (!base) throw new Error('ยังไม่ได้ตั้งค่า Base URL');

  // ----- Pollinations: ฟรี ไม่ต้องใช้คีย์ + โมเดล auto (fallback chain อัตโนมัติ) -----
  if (p.provider.keyless) {
    const chain =
      !p.model || p.model === 'auto'
        ? ['openai-fast', 'openai', 'mistral', 'llama', 'deepseek']
        : [p.model, 'openai-fast', 'mistral'];
    let lastErr: Error | null = null;
    for (const m of chain) {
      try {
        const res = await httpFetch(`${base}/openai`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: m, messages: p.messages, stream: true, ...(gen.jsonMode ? { jsonMode: true } : {}) }),
        }, 120000);
        if (!res.ok) { lastErr = await errFromRes(res); continue; }
        const ct = res.headers.get('content-type') ?? '';
        if (ct.includes('application/json')) {
          const j = await res.json();
          const text = j.choices?.[0]?.message?.content ?? '';
          if (text) { onModel?.(m); onDelta(text); return text; }
          continue;
        }
        const text = await readOpenAISse(res, onDelta);
        if (text) { onModel?.(m); return text; }
      } catch (e) {
        if ((e as Error).name === 'AbortError') throw e;
        lastErr = e as Error;
      }
    }
    // วิธีสำรองสุดท้าย: GET แบบง่าย (ไม่รองรับรูปภาพ)
    const flatten = (c: string | any[]) => (typeof c === 'string' ? c : c.filter((x) => x.type === 'text').map((x) => x.text).join('\n'));
    const lastUser = [...p.messages].reverse().find((m) => m.role === 'user');
    const sys = p.messages.filter((m) => m.role === 'system').map((m) => flatten(m.content)).join('\n');
    const prompt = (sys ? sys + '\n\n' : '') + (lastUser ? flatten(lastUser.content) : '');
    const res2 = await httpFetch(`${base}/${encodeURIComponent(prompt)}?model=openai`, {}, 120000);
    if (!res2.ok) throw lastErr ?? (await errFromRes(res2));
    const text = await res2.text();
    onModel?.('openai (fallback)');
    onDelta(text);
    return text;
  }

  // ----- Anthropic Claude -----
  if (p.provider.kind === 'anthropic') {
    const flatA = (c: string | any[]) => (typeof c === 'string' ? c : c.filter((x) => x.type === 'text').map((x) => x.text).join('\n'));
    const sysParts = p.messages.filter((m) => m.role === 'system').map((m) => flatA(m.content));
    if (gen.jsonMode) sysParts.push('Respond ONLY with valid JSON, no markdown, no explanation.');
    const msgs = p.messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: flatA(m.content) }));
    const clampT = Math.min(1, Math.max(0, gen.temperature));
    const body: Record<string, unknown> = {
      model: p.model,
      messages: msgs,
      max_tokens: gen.maxTokens,
    };
    if (sysParts.length) body.system = sysParts.join('\n');
    if (gen.stop.length) body.stop_sequences = gen.stop;
    if (gen.thinking !== 'default') {
      const budget = gen.thinking === 'low' ? 1024 : gen.thinking === 'medium' ? 4096 : 16384;
      body.thinking = { type: 'enabled', budget_tokens: budget };
      body.max_tokens = Math.max(gen.maxTokens, budget + 2048);
    } else {
      body.temperature = clampT;
      if (gen.topP < 1) body.top_p = gen.topP;
    }
    const res = await httpFetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: {
        ...customHeaders(p.provider),
        'Content-Type': 'application/json',
        'x-api-key': p.key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify(body),
    }, 180000);
    if (!res.ok) throw await errFromRes(res);
    const j = await res.json();
    const thinkText = (j.content ?? []).filter((c: { type?: string }) => c.type === 'thinking').map((c: { thinking?: string }) => c.thinking ?? '').join('');
    if (thinkText) onThought?.(thinkText);
    const text = (j.content ?? []).filter((c: { type?: string }) => c.type !== 'thinking').map((c: { text?: string }) => c.text ?? '').join('');
    if (j.usage && onUsage) onUsage((j.usage.input_tokens ?? 0) + (j.usage.output_tokens ?? 0));
    onDelta(text);
    return text;
  }

  // ----- Google Gemini -----
  if (p.provider.kind === 'gemini') {
    const flat = (c: string | any[]) => (typeof c === 'string' ? c : c.filter((x) => x.type === 'text').map((x) => x.text).join('\n'));
    const toGeminiParts = (c: string | any[]): Record<string, unknown>[] => {
      if (typeof c === 'string') return [{ text: c }];
      const parts: Record<string, unknown>[] = [];
      for (const part of c) {
        if (part.type === 'text') parts.push({ text: part.text });
        else if (part.type === 'image_url' && typeof part.image_url?.url === 'string') {
          const mm = part.image_url.url.match(/^data:(.+?);base64,(.*)$/);
          if (mm) parts.push({ inlineData: { mimeType: mm[1], data: mm[2] } });
        }
      }
      return parts.length ? parts : [{ text: '' }];
    };
    const sys = p.messages.filter((m) => m.role === 'system').map((m) => flat(m.content)).join('\n');
    const contents = p.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: toGeminiParts(m.content) }));
    const generationConfig: Record<string, unknown> = {
      temperature: gen.temperature,
      topP: gen.topP,
      maxOutputTokens: gen.maxTokens,
    };
    if (gen.stop.length) generationConfig.stopSequences = gen.stop;
    if (gen.jsonMode) generationConfig.responseMimeType = 'application/json';
    if (gen.thinking !== 'default') {
      generationConfig.thinkingConfig = {
        thinkingBudget: gen.thinking === 'low' ? 1024 : gen.thinking === 'medium' ? 8192 : 24576,
        includeThoughts: true, // ขอสรุปความคิดของโมเดลมาโชว์แบบ AI Studio
      };
    }
    const body: Record<string, unknown> = { contents, generationConfig };
    if (sys) body.systemInstruction = { parts: [{ text: sys }] };
    if (gen.groundSearch) body.tools = [{ google_search: {} }];
    if (gen.safety !== 'default') body.safetySettings = safetyMap(gen.safety);
    const collectGroundings = (chunks: { web?: { uri?: string; title?: string }; retrievedContext?: { uri?: string; title?: string } }[]): Grounding[] =>
      chunks
        .map((c) => ({
          title: c.web?.title ?? c.retrievedContext?.title ?? '',
          uri: c.web?.uri ?? c.retrievedContext?.uri ?? '',
        }))
        .filter((g: Grounding) => g.uri);

    // ----- สตรีมจริงทีละ token แบบ AI Studio (SSE) + ความคิด + จำนวน token จริง -----
    let streamedText = '';
    const streamGroundings: Grounding[] = [];
    try {
      const sres = await httpFetch(
        `${base}/v1beta/models/${encodeURIComponent(p.model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(p.key)}`,
        { method: 'POST', headers: { ...customHeaders(p.provider), 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
        180000,
      );
      if (!sres.ok) throw await errFromRes(sres);
      const reader = sres.body?.getReader();
      if (!reader) throw new Error('สตรีมข้อมูลไม่สำเร็จ');
      const decoder = new TextDecoder();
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
          if (!data) continue;
          try {
            const j = JSON.parse(data);
            for (const part of j.candidates?.[0]?.content?.parts ?? []) {
              const tx: string = part.text ?? '';
              if (!tx) continue;
              if (part.thought) onThought?.(tx);
              else { streamedText += tx; onDelta(tx); }
            }
            const chunks = j.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
            if (chunks.length) streamGroundings.push(...collectGroundings(chunks));
            if (j.usageMetadata?.totalTokenCount && onUsage) onUsage(j.usageMetadata.totalTokenCount);
          } catch { /* ข้ามบรรทัดที่ไม่ใช่ JSON */ }
        }
      }
      if (streamedText) {
        if (streamGroundings.length && onGroundings) onGroundings(streamGroundings);
        return streamedText;
      }
      throw new Error('empty stream');
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      if (streamedText) { // สตรีมไปแล้วบางส่วน — ส่งเท่าที่ได้ ไม่ยิงซ้ำ
        if (streamGroundings.length && onGroundings) onGroundings(streamGroundings);
        return streamedText;
      }
      // โมเดล/คีย์นี้ไม่รองรับ SSE → ใช้แบบไม่สตรีมแทน (ได้ความคิด+token ครบเหมือนกัน)
      const res = await httpFetch(
        `${base}/v1beta/models/${encodeURIComponent(p.model)}:generateContent?key=${encodeURIComponent(p.key)}`,
        { method: 'POST', headers: { ...customHeaders(p.provider), 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
        180000,
      );
      if (!res.ok) throw await errFromRes(res);
      const j = await res.json();
      const parts = j.candidates?.[0]?.content?.parts ?? [];
      const thoughtText = parts.filter((x: { thought?: boolean }) => x.thought).map((x: { text?: string }) => x.text ?? '').join('');
      if (thoughtText) onThought?.(thoughtText);
      const text = parts
        .filter((x: { thought?: boolean }) => !x.thought)
        .map((x: { text?: string }) => x.text ?? '')
        .join('');
      const groundings2 = collectGroundings(j.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []);
      if (groundings2.length && onGroundings) onGroundings(groundings2);
      if (j.usageMetadata?.totalTokenCount && onUsage) onUsage(j.usageMetadata.totalTokenCount);
      onDelta(text);
      return text;
    }
  }

  // ----- OpenAI-compatible (OpenAI, Groq, OpenRouter, DeepSeek, ...) -----
  const isReasoning = /^(o\d|gpt-5)/.test(p.model);
  const body: Record<string, unknown> = { model: p.model, messages: p.messages, stream: true };
  if (isReasoning) {
    body.max_completion_tokens = gen.maxTokens;
    if (gen.thinking !== 'default') body.reasoning_effort = gen.thinking === 'medium' ? 'medium' : gen.thinking;
  } else {
    body.temperature = gen.temperature;
    if (gen.topP < 1) body.top_p = gen.topP;
    body.max_tokens = gen.maxTokens;
  }
  if (gen.stop.length) body.stop = gen.stop;
  if (gen.jsonMode) body.response_format = { type: 'json_object' };
  const res = await httpFetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { ...customHeaders(p.provider), 'Content-Type': 'application/json', Authorization: `Bearer ${p.key}` },
    body: JSON.stringify(body),
  }, 180000);
  if (!res.ok) throw await errFromRes(res);
  const ct = res.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) {
    const j = await res.json();
    const reasoning = j.choices?.[0]?.message?.reasoning_content ?? j.choices?.[0]?.message?.reasoning ?? '';
    if (reasoning) onThought?.(reasoning);
    const text = j.choices?.[0]?.message?.content ?? '';
    if (j.usage?.total_tokens && onUsage) onUsage(j.usage.total_tokens);
    onDelta(text);
    return text;
  }
  return readOpenAISse(res, onDelta, onThought, onUsage);
}

async function readOpenAISse(res: Response, onDelta: (t: string) => void, onThought?: (t: string) => void, onUsage?: (n: number) => void): Promise<string> {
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
        const r = j.choices?.[0]?.delta?.reasoning_content ?? j.choices?.[0]?.delta?.reasoning ?? '';
        if (r && onThought) onThought(r);
        const d = j.choices?.[0]?.delta?.content ?? '';
        if (d) {
          full += d;
          onDelta(d);
        }
        if (j.usage?.total_tokens && onUsage) onUsage(j.usage.total_tokens);
      } catch { /* ข้ามบรรทัดที่ไม่ใช่ JSON */ }
    }
  }
  return full;
}

// เรียกแบบไม่สตรีม (ใช้โดยเอเจนต์)
export async function chatComplete(p: ChatParams): Promise<string> {
  return chatStream(p, () => {});
}

// ----- Native function calling สำหรับ Haru Agent 2.0 (OpenAI-compatible) -----
export interface ToolCallReq { id: string; type: 'function'; function?: { name?: string; arguments?: string } }

// เวอร์ชันสตรีมของ chatToolsComplete — เห็นตัวอักษร/ความคิดไหลสด ๆ ระหว่างโมเดลทำงาน (ไม่ค้าง spinner)
export async function chatToolsStream(
  p: ChatParams,
  tools: unknown[],
  onText: (delta: string) => void,
  onThought?: (delta: string) => void,
  toolChoice: 'auto' | 'required' = 'auto',
): Promise<{ content: string; toolCalls: ToolCallReq[]; rawMessage: Record<string, unknown> }> {
  const gen = p.gen ?? DEFAULT_GEN_PARAMS;
  const base = (p.baseUrl || p.provider.baseUrl || '').replace(/\/+$/, '');
  if (!base) throw new Error('ยังไม่ได้ตั้งค่า Base URL');
  const body: Record<string, unknown> = {
    model: p.model,
    messages: p.messages,
    ...(tools.length ? { tools, tool_choice: toolChoice } : {}),
    temperature: Math.min(0.3, gen.temperature),
    max_tokens: gen.maxTokens,
    stream: true,
  };
  const res = await httpFetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { ...customHeaders(p.provider), 'Content-Type': 'application/json', Authorization: `Bearer ${p.key}` },
    body: JSON.stringify(body),
  }, 180000);
  if (!res.ok) throw await errFromRes(res);
  // บางผู้ให้บริการไม่สตรีมจริง (คืน JSON ก้อนเดียว) → อ่านแบบปกติแทน
  const ct = res.headers.get('content-type') ?? '';
  if (!res.body || ct.includes('application/json')) {
    const j = await res.json();
    const msg = (j.choices?.[0]?.message ?? {}) as Record<string, unknown>;
    const content = typeof msg.content === 'string' ? msg.content : '';
    if (content) onText(content);
    return { content, toolCalls: (msg.tool_calls ?? []) as ToolCallReq[], rawMessage: msg };
  }
  // อ่าน SSE: สะสม content + tool_calls ที่มาทีละชิ้น (delta.tool_calls[].index)
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let content = '';
  const calls: { id: string; name: string; args: string }[] = [];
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
        const delta = j.choices?.[0]?.delta ?? {};
        const r = delta.reasoning_content ?? delta.reasoning ?? '';
        if (r) onThought?.(r);
        if (delta.content) { content += delta.content; onText(delta.content); }
        if (Array.isArray(delta.tool_calls)) {
          for (const tc of delta.tool_calls) {
            const idx = typeof tc.index === 'number' ? tc.index : calls.length;
            if (!calls[idx]) calls[idx] = { id: '', name: '', args: '' };
            if (tc.id) calls[idx].id = tc.id;
            if (tc.function?.name) calls[idx].name += tc.function.name;
            if (tc.function?.arguments) calls[idx].args += tc.function.arguments;
          }
        }
      } catch { /* บรรทัดไม่ใช่ JSON ข้ามไป */ }
    }
  }
  const toolCalls: ToolCallReq[] = calls
    .filter((c) => c && (c.name || c.args))
    .map((c) => ({ id: c.id || 'call_' + Math.random().toString(36).slice(2, 10), type: 'function' as const, function: { name: c.name, arguments: c.args || '{}' } }));
  const rawMessage: Record<string, unknown> = {
    role: 'assistant',
    content: content || null,
    ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
  };
  return { content, toolCalls, rawMessage };
}
export async function chatToolsComplete(
  p: ChatParams,
  tools: unknown[],
  toolChoice: 'auto' | 'required' = 'auto',
): Promise<{ content: string; toolCalls: ToolCallReq[]; rawMessage: Record<string, unknown> }> {
  const gen = p.gen ?? DEFAULT_GEN_PARAMS;
  const base = (p.baseUrl || p.provider.baseUrl || '').replace(/\/+$/, '');
  if (!base) throw new Error('ยังไม่ได้ตั้งค่า Base URL');
  const body: Record<string, unknown> = {
    model: p.model,
    messages: p.messages,
    ...(tools.length ? { tools, tool_choice: toolChoice } : {}), // อาเรย์ว่าง = ไม่ส่ง tools เลย → โมเดลต้องตอบเป็นข้อความ (ใช้ตอนบังคับสรุป)
    temperature: Math.min(0.3, gen.temperature), // ต่ำเพื่อความแม่นยำในการเรียกเครื่องมือ
    max_tokens: gen.maxTokens,
  };
  const res = await httpFetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { ...customHeaders(p.provider), 'Content-Type': 'application/json', Authorization: `Bearer ${p.key}` },
    body: JSON.stringify(body),
  }, 180000);
  if (!res.ok) throw await errFromRes(res);
  const j = await res.json();
  const msg = (j.choices?.[0]?.message ?? {}) as Record<string, unknown>;
  return {
    content: typeof msg.content === 'string' ? msg.content : '',
    toolCalls: (msg.tool_calls ?? []) as ToolCallReq[],
    rawMessage: msg,
  };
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

async function ghSend(method: string, path: string, token: string, body: unknown): Promise<any> {
  const res = await httpFetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  }, 30000);
  if (!res.ok) throw await errFromRes(res);
  return res.status === 204 ? null : res.json();
}

export const ghUser = (token: string) => ghGet('/user', token);
export const ghRepos = (token?: string, username?: string) =>
  token ? ghGet('/user/repos?per_page=30&sort=updated', token) : ghGet(`/users/${username}/repos?per_page=30&sort=updated`);
export const ghCreateRepo = (token: string, d: { name: string; description?: string; private?: boolean; auto_init?: boolean; gitignore_template?: string; license_template?: string }) =>
  ghSend('POST', '/user/repos', token, { auto_init: true, ...d });
export const ghBranches = (token: string, owner: string, repo: string) =>
  ghGet(`/repos/${owner}/${repo}/branches?per_page=50`, token);
export const ghCreateIssue = (token: string, owner: string, repo: string, title: string, body?: string) =>
  ghSend('POST', `/repos/${owner}/${repo}/issues`, token, { title, body });
export const ghCreateGist = (token: string, desc: string, filename: string, content: string, isPublic = true) =>
  ghSend('POST', '/gists', token, { description: desc, public: isPublic, files: { [filename]: { content } } });
// ----- GitHub Actions / Release / Branch / Search (v5.5.0 — ชุดเครื่องมือครบมืออาชีพ) -----
export const ghListWorkflows = (token: string, owner: string, repo: string) =>
  ghGet(`/repos/${owner}/${repo}/actions/workflows?per_page=20`, token);
export const ghDispatchWorkflow = (token: string, owner: string, repo: string, workflowId: string, ref: string) =>
  ghSend('POST', `/repos/${owner}/${repo}/actions/workflows/${encodeURIComponent(workflowId)}/dispatches`, token, { ref });
export const ghListRuns = (token: string, owner: string, repo: string) =>
  ghGet(`/repos/${owner}/${repo}/actions/runs?per_page=6`, token);
export const ghRunJobs = (token: string, owner: string, repo: string, runId: string) =>
  ghGet(`/repos/${owner}/${repo}/actions/runs/${runId}/jobs?per_page=10`, token);
// ----- ตรวจสิทธิ์ token + OAuth Device Flow แบบแอพอื่น (v5.6.0 — ไม่ต้องใช้ client_secret) -----
export async function ghTokenInfo(token: string): Promise<{ login: string; scopes: string | null; canWrite: boolean }> {
  const res = await httpFetch('https://api.github.com/user', {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
  }, 20000);
  if (!res.ok) throw await errFromRes(res);
  const j = await res.json();
  const scopes = res.headers.get('x-oauth-scopes'); // classic token จะส่ง header นี้มา / fine-grained ไม่ส่ง (null)
  const canWrite = scopes === null ? true : /(^|,\s*)repo(,|$)/.test(scopes);
  return { login: j.login ?? '', scopes, canWrite };
}
export async function ghDeviceStart(clientId: string): Promise<{ device_code: string; user_code: string; verification_uri: string; interval: number }> {
  const res = await httpFetch('https://github.com/login/device/code', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: clientId, scope: 'repo workflow' }),
  }, 20000);
  if (!res.ok) throw await errFromRes(res);
  const j = await res.json();
  if (!j.device_code) throw new Error(j.error_description ?? j.error ?? 'เริ่ม Device Flow ไม่สำเร็จ');
  return { device_code: j.device_code, user_code: j.user_code, verification_uri: j.verification_uri ?? 'https://github.com/login/device', interval: j.interval ?? 5 };
}
export async function ghDevicePoll(clientId: string, deviceCode: string): Promise<{ token?: string; pending?: boolean; error?: string }> {
  const res = await httpFetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: clientId, device_code: deviceCode, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }),
  }, 20000);
  const j = await res.json();
  if (j.access_token) return { token: j.access_token };
  if (j.error === 'authorization_pending' || j.error === 'slow_down') return { pending: true };
  if (j.error === 'expired_token') return { error: 'รหัสหมดอายุ (15 นาที) — กดเริ่มเชื่อมต่อใหม่ได้เลย' };
  if (j.error === 'access_denied') return { error: 'การอนุญาตถูกยกเลิก' };
  if (j.error === 'device_flow_disabled') return { error: 'ยังไม่ได้เปิด Enable Device Flow ในหน้าตั้งค่า OAuth App' };
  if (j.error === 'incorrect_client_credentials') return { error: 'Client ID ไม่ถูกต้อง — ตรวจอีกครั้ง' };
  return { error: j.error_description ?? j.error ?? 'ไม่ทราบสาเหตุ' };
}
export const ghListArtifacts = (token: string, owner: string, repo: string) =>
  ghGet(`/repos/${owner}/${repo}/actions/artifacts?per_page=8`, token);
export const ghCreateRelease = (token: string, owner: string, repo: string, tag: string, name: string, body?: string) =>
  ghSend('POST', `/repos/${owner}/${repo}/releases`, token, { tag_name: tag, name, body });
export async function ghCreateBranch(token: string, owner: string, repo: string, branch: string, fromBranch?: string): Promise<any> {
  const base = fromBranch || 'main';
  let sha = '';
  try {
    const r = await ghGet(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(base)}`, token);
    sha = r?.object?.sha ?? '';
  } catch { /* repo ว่าง */ }
  if (!sha) throw new Error('repo ยังไม่มี commit แรก — ใช้ github_write_file สร้างไฟล์แรกก่อน แล้วค่อยสร้าง branch');
  return ghSend('POST', `/repos/${owner}/${repo}/git/refs`, token, { ref: `refs/heads/${branch}`, sha });
}
export const ghSearchRepos = (token: string, query: string) =>
  ghGet(`/search/repositories?q=${encodeURIComponent(query)}&per_page=6&sort=stars`, token);
// ดึง JSON จากเว็บทั่วไป (ผ่าน httpFetch ที่มี native fallback — ไม่ติด CORS บนมือถือ)
export async function webGetJson(url: string): Promise<any> {
  const res = await httpFetch(url, {}, 20000);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
export const ghRepoContents = (token: string, owner: string, repo: string, path: string) =>
  ghGet(`/repos/${owner}/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`, token);
export async function ghDeleteFile(token: string, owner: string, repo: string, path: string, message?: string): Promise<any> {
  const existing = await ghRepoContents(token, owner, repo, path);
  return ghSend('DELETE', `/repos/${owner}/${repo}/contents/${path}`, token, {
    message: message ?? `Delete ${path} via Haru AI`,
    sha: existing?.sha,
  });
}

function utf8ToB64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export async function ghWriteFile(token: string, owner: string, repo: string, path: string, content: string, message?: string, branch?: string): Promise<any> {
  let sha: string | undefined;
  try {
    const existing = await ghRepoContents(token, owner, repo, path);
    sha = existing?.sha;
  } catch { /* ไฟล์ใหม่ */ }
  const body: Record<string, unknown> = {
    message: message ?? `Add/update ${path} via Haru AI`,
    content: utf8ToB64(content),
    ...(sha ? { sha } : {}),
  };
  if (branch) body.branch = branch;
  return ghSend('PUT', `/repos/${owner}/${repo}/contents/${path}`, token, body);
}

export async function ghReadFile(token: string, owner: string, repo: string, path: string): Promise<{ content: string; sha: string; htmlUrl: string }> {
  const j = await ghRepoContents(token, owner, repo, path);
  const bin = atob((j.content ?? '').replace(/\n/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { content: new TextDecoder().decode(bytes), sha: j.sha, htmlUrl: j.html_url };
}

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
        params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'Haru AI', version: '6.0.1' } },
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
    try {
      await httpFetch(s.url, {
        method: 'POST',
        headers: mcpHeaders(s, sessionId),
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      }, 8000);
    } catch { /* best-effort */ }
    const res = await httpFetch(s.url, {
      method: 'POST',
      headers: mcpHeaders(s, sessionId),
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    }, 20000);
    if (!res.ok) return { ok: false, message: `HTTP ${res.status}` };
    const j = await parseJsonRpc(res);
    const tools = j?.result?.tools;
    if (Array.isArray(tools)) return { ok: true, message: `พบ ${tools.length} tools`, tools };
    return { ok: false, message: j?.error?.message ?? 'อ่านรายการ tools ไม่สำเร็จ' };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export async function mcpCallTool(s: McpServerEntry, toolName: string, args: Record<string, unknown>): Promise<string> {
  const init = await mcpInitialize(s);
  if (!init.ok) return 'MCP error: ' + init.message;
  try {
    await httpFetch(s.url, {
      method: 'POST',
      headers: mcpHeaders(s, init.sessionId),
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    }, 8000);
  } catch { /* best-effort */ }
  const res = await httpFetch(s.url, {
    method: 'POST',
    headers: mcpHeaders(s, init.sessionId),
    body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: toolName, arguments: args } }),
  }, 30000);
  if (!res.ok) return `MCP error: HTTP ${res.status}`;
  const j = await parseJsonRpc(res);
  if (j?.error) return 'MCP error: ' + (j.error.message ?? 'unknown');
  const content = j?.result?.content;
  if (Array.isArray(content)) {
    return content.map((c: { text?: string }) => c.text ?? JSON.stringify(c)).join('\n').slice(0, 3000);
  }
  return JSON.stringify(j?.result ?? j).slice(0, 3000);
}

// ---------- รายชื่อโมเดลฟรีแบบสด ๆ จาก Pollinations ----------
export interface KeylessModelInfo {
  id: string;
  description?: string;
  vision?: boolean;
  reasoning?: boolean;
}

export async function fetchKeylessModels(): Promise<KeylessModelInfo[]> {
  const res = await httpFetch('https://text.pollinations.ai/models');
  if (!res.ok) throw await errFromRes(res);
  const j = await res.json();
  const arr: any[] = Array.isArray(j) ? j : j.data ?? [];
  return arr
    .map((m: any) => ({
      id: m.id ?? m.name ?? '',
      description: m.description,
      vision: !!(m.vision || m.input_modalities?.includes?.('image')),
      reasoning: !!m.reasoning,
    }))
    .filter((m) => m.id);
}

// ---------- Image Studio: เจนภาพฟรีไม่ใช้คีย์ (Pollinations) ----------
export function pollinationsImageUrl(prompt: string, opts?: { width?: number; height?: number; seed?: number; model?: string }): string {
  const w = opts?.width ?? 1024;
  const h = opts?.height ?? 1024;
  const seed = opts?.seed ?? Math.floor(Math.random() * 1e9);
  const model = opts?.model ?? 'flux';
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${w}&height=${h}&seed=${seed}&model=${model}&nologo=true`;
}
