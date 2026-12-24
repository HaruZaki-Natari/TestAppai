// ===== Gemini API Client (แยกจาก UI โดยสิ้นเชิง) =====
// ยิง Google Gemini REST API โดยตรง + thinkingConfig + retry/backoff เมื่อติด Free Tier (429)

export type GeminiThinking = 'default' | 'low' | 'medium' | 'high';

export interface GeminiContent {
  role: 'user' | 'model';
  parts: Record<string, unknown>[];
}

export interface GeminiToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export class GeminiApiError extends Error {
  status: number;
  isQuota: boolean;
  constructor(message: string, status: number, isQuota: boolean) {
    super(message);
    this.name = 'GeminiApiError';
    this.status = status;
    this.isQuota = isQuota;
  }
}

export interface RetryInfo {
  attempt: number;
  maxRetries: number;
  delayMs: number;
  status: number;
}

export interface GeminiCallConfig {
  key: string; // API Key — ส่งเข้ามาจาก Settings/คลังคีย์ของแอปเท่านั้น ไม่ hardcode
  model: string; // เช่น gemini-helium (ปรับได้)
  baseUrl?: string; // ค่าเริ่มต้น https://generativelanguage.googleapis.com
  thinking?: GeminiThinking;
  temperature?: number;
  maxOutputTokens?: number;
  retries?: number; // จำนวน retry เมื่อเจอ 429/503 (ค่าเริ่มต้น 3)
  signal?: AbortSignal; // สำหรับปุ่มกดหยุด
  onRetry?: (info: RetryInfo) => void; // แจ้ง UI ว่ากำลัง retry
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(t);
        reject(new DOMException('aborted', 'AbortError'));
      },
      { once: true },
    );
  });

// exponential backoff + jitter: ~1.5s, 3s, 6s (สูงสุด 16s)
const backoff = (attempt: number) => Math.min(16000, 1500 * Math.pow(2, attempt)) + Math.floor(Math.random() * 400);

export function thinkingBudgetOf(thinking: GeminiThinking): number | null {
  switch (thinking) {
    case 'low':
      return 1024;
    case 'medium':
      return 8192;
    case 'high':
      return 24576;
    default:
      return null;
  }
}

// สร้าง request body (แยกไว้ให้เทสง่าย)
export function buildGeminiBody(opts: {
  contents: GeminiContent[];
  system?: string;
  tools?: GeminiToolDeclaration[];
  thinking?: GeminiThinking;
  temperature?: number;
  maxOutputTokens?: number;
  jsonMode?: boolean;
  groundSearch?: boolean;
}): Record<string, unknown> {
  const generationConfig: Record<string, unknown> = {};
  if (opts.temperature !== undefined) generationConfig.temperature = opts.temperature;
  if (opts.maxOutputTokens) generationConfig.maxOutputTokens = opts.maxOutputTokens;
  if (opts.jsonMode) generationConfig.responseMimeType = 'application/json';
  const budget = thinkingBudgetOf(opts.thinking ?? 'default');
  if (budget !== null) generationConfig.thinkingConfig = { thinkingBudget: budget };

  const body: Record<string, unknown> = { contents: opts.contents, generationConfig };
  if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };
  const tools: unknown[] = [];
  if (opts.tools?.length) tools.push({ functionDeclarations: opts.tools });
  if (opts.groundSearch) tools.push({ google_search: {} });
  if (tools.length) body.tools = tools;
  return body;
}

// เรียก generateContent พร้อม retry/backoff อัตโนมัติเมื่อติด rate limit (429/503)
export async function geminiGenerate(cfg: GeminiCallConfig, body: Record<string, unknown>): Promise<any> {
  const base = (cfg.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
  const url = `${base}/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.key)}`;
  const maxRetries = cfg.retries ?? 3;
  let attempt = 0;

  for (;;) {
    if (cfg.signal?.aborted) throw new DOMException('aborted', 'AbortError');
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: cfg.signal,
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      // เครือข่ายมีปัญหา → retry แบบเดียวกัน
      if (attempt < maxRetries) {
        const delay = backoff(attempt);
        cfg.onRetry?.({ attempt: attempt + 1, maxRetries, delayMs: delay, status: 0 });
        attempt++;
        await sleep(delay, cfg.signal);
        continue;
      }
      throw new GeminiApiError('เชื่อมต่อ Gemini ไม่ได้ — ตรวจสอบเครือข่ายของคุณ', 0, false);
    }

    if (res.ok) return res.json();

    let text = '';
    try {
      text = await res.text();
    } catch { /* ignore */ }
    const isQuota = res.status === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(text);

    if ((res.status === 429 || res.status === 503 || isQuota) && attempt < maxRetries) {
      const delay = backoff(attempt);
      cfg.onRetry?.({ attempt: attempt + 1, maxRetries, delayMs: delay, status: res.status });
      attempt++;
      await sleep(delay, cfg.signal);
      continue;
    }
    if (isQuota) {
      throw new GeminiApiError(
        'ติดลิมิต Free Tier ของ Gemini (429 Rate Limit / Quota Exceeded) — รอสักครู่แล้วลองใหม่ หรือเปลี่ยนคีย์/โมเดลในการตั้งค่า',
        res.status,
        true,
      );
    }
    let detail = text.slice(0, 200);
    try {
      detail = JSON.parse(text)?.error?.message ?? detail;
    } catch { /* ignore */ }
    throw new GeminiApiError(`Gemini HTTP ${res.status} — ${detail}`, res.status, false);
  }
}
