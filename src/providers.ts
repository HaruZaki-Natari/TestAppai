import type { ProviderDef } from './types';

// ===== คลังผู้ให้บริการ AI ทั้งหมดที่รองรับ =====
// kind: 'openai' = OpenAI-compatible API (chat/completions + /models)
// icon = ชื่อไอคอนในชุด ProviderMark (SVG ของเราเอง คมชัดทุกขนาด)
export const PROVIDERS: ProviderDef[] = [
  {
    id: 'openai', name: 'OpenAI', vendor: 'OpenAI', kind: 'openai',
    color: '#10a37f', gradient: 'linear-gradient(135deg,#10a37f,#0d8a6a)', icon: 'aperture',
    keyHint: 'ขึ้นต้นด้วย sk-', keyPrefix: 'sk-',
    baseUrl: 'https://api.openai.com/v1', docsUrl: 'https://platform.openai.com/api-keys',
    models: ['gpt-5', 'gpt-5-mini', 'gpt-4.1', 'gpt-4.1-mini', 'gpt-4o', 'gpt-4o-mini', 'o4-mini', 'o3'],
  },
  {
    id: 'anthropic', name: 'Anthropic Claude', vendor: 'Anthropic', kind: 'anthropic',
    color: '#d97757', gradient: 'linear-gradient(135deg,#d97757,#b45309)', icon: 'asterisk',
    keyHint: 'ขึ้นต้นด้วย sk-ant-', keyPrefix: 'sk-ant-',
    baseUrl: 'https://api.anthropic.com', docsUrl: 'https://console.anthropic.com/settings/keys',
    models: ['claude-opus-4-1', 'claude-sonnet-4-5', 'claude-haiku-4-5'],
  },
  {
    id: 'gemini', name: 'Google Gemini', vendor: 'Google', kind: 'gemini',
    color: '#4285f4', gradient: 'linear-gradient(135deg,#4285f4,#8b5cf6)', icon: 'sparkle',
    keyHint: 'ขึ้นต้นด้วย AIza', keyPrefix: 'AIza',
    baseUrl: 'https://generativelanguage.googleapis.com', docsUrl: 'https://aistudio.google.com/app/apikey',
    models: ['gemini-helium', 'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
    freeTier: true,
  },
  {
    id: 'openrouter', name: 'OpenRouter', vendor: 'OpenRouter', kind: 'openai',
    color: '#8b5cf6', gradient: 'linear-gradient(135deg,#6366f1,#8b5cf6)', icon: 'globe',
    keyHint: 'ขึ้นต้นด้วย sk-or-', keyPrefix: 'sk-or-',
    baseUrl: 'https://openrouter.ai/api/v1', docsUrl: 'https://openrouter.ai/keys',
    models: ['openai/gpt-4o', 'anthropic/claude-sonnet-4-5', 'google/gemini-2.5-flash', 'meta-llama/llama-3.3-70b-instruct'],
    freeTier: true,
  },
  {
    id: 'tokenrouter', name: 'TokenRouter', vendor: 'TokenRouter', kind: 'openai',
    color: '#22d3ee', gradient: 'linear-gradient(135deg,#06b6d4,#8b5cf6)', icon: 'route',
    keyHint: 'API Key จากหน้า console/token ของ TokenRouter (สมัครแล้วมีเครดิตฟรี)',
    baseUrl: 'https://api.tokenrouter.com/v1', docsUrl: 'https://www.tokenrouter.com/console/token',
    models: ['MiniMax-M3', 'openai/gpt-5.4-mini', 'openai/gpt-5.5-pro', 'anthropic/claude-opus-4.8', 'google/gemini-3.5-flash', 'deepseek/deepseek-v4-pro', 'qwen/qwen3.7-plus', 'x-ai/grok-4.3'],
    freeTier: true,
  },
  {
    id: 'groq', name: 'Groq', vendor: 'Groq', kind: 'openai',
    color: '#f55036', gradient: 'linear-gradient(135deg,#f55036,#f59e0b)', icon: 'bolt',
    keyHint: 'ขึ้นต้นด้วย gsk_', keyPrefix: 'gsk_',
    baseUrl: 'https://api.groq.com/openai/v1', docsUrl: 'https://console.groq.com/keys',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b'],
    freeTier: true,
  },
  {
    id: 'deepseek', name: 'DeepSeek', vendor: 'DeepSeek', kind: 'openai',
    color: '#4d6bfe', gradient: 'linear-gradient(135deg,#4d6bfe,#22d3ee)', icon: 'waves',
    keyHint: 'ขึ้นต้นด้วย sk-', keyPrefix: 'sk-',
    baseUrl: 'https://api.deepseek.com/v1', docsUrl: 'https://platform.deepseek.com/api_keys',
    models: ['deepseek-chat', 'deepseek-reasoner'],
  },
  {
    id: 'xai', name: 'xAI Grok', vendor: 'xAI', kind: 'openai',
    color: '#e2e8f0', gradient: 'linear-gradient(135deg,#334155,#0f172a)', icon: 'xmark',
    keyHint: 'ขึ้นต้นด้วย xai-', keyPrefix: 'xai-',
    baseUrl: 'https://api.x.ai/v1', docsUrl: 'https://console.x.ai',
    models: ['grok-4', 'grok-3', 'grok-3-mini'],
  },
  {
    id: 'mistral', name: 'Mistral AI', vendor: 'Mistral', kind: 'openai',
    color: '#fa520f', gradient: 'linear-gradient(135deg,#fa520f,#fbbf24)', icon: 'mountain',
    keyHint: 'API Key จาก Mistral Console',
    baseUrl: 'https://api.mistral.ai/v1', docsUrl: 'https://console.mistral.ai/api-keys',
    models: ['mistral-large-latest', 'mistral-small-latest', 'codestral-latest'],
    freeTier: true,
  },
  {
    id: 'perplexity', name: 'Perplexity', vendor: 'Perplexity', kind: 'openai',
    color: '#20808d', gradient: 'linear-gradient(135deg,#20808d,#22d3ee)', icon: 'telescope',
    keyHint: 'ขึ้นต้นด้วย pplx-', keyPrefix: 'pplx-',
    baseUrl: 'https://api.perplexity.ai', docsUrl: 'https://www.perplexity.ai/settings/api',
    models: ['sonar', 'sonar-pro'],
  },
  {
    id: 'together', name: 'Together AI', vendor: 'Together', kind: 'openai',
    color: '#0f6fff', gradient: 'linear-gradient(135deg,#0f6fff,#8b5cf6)', icon: 'handshake',
    keyHint: 'API Key จาก Together',
    baseUrl: 'https://api.together.xyz/v1', docsUrl: 'https://api.together.ai/settings/api-keys',
    models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-72B-Instruct-Turbo'],
    freeTier: true,
  },
  {
    id: 'fireworks', name: 'Fireworks AI', vendor: 'Fireworks', kind: 'openai',
    color: '#7c3aed', gradient: 'linear-gradient(135deg,#7c3aed,#ec4899)', icon: 'party',
    keyHint: 'ขึ้นต้นด้วย fw_', keyPrefix: 'fw_',
    baseUrl: 'https://api.fireworks.ai/inference/v1', docsUrl: 'https://fireworks.ai/account/api-keys',
    models: ['accounts/fireworks/models/llama-v3p3-70b-instruct'],
    freeTier: true,
  },
  {
    id: 'cohere', name: 'Cohere', vendor: 'Cohere', kind: 'openai',
    color: '#39594d', gradient: 'linear-gradient(135deg,#39594d,#10b981)', icon: 'layers',
    keyHint: 'API Key จาก Cohere Dashboard',
    baseUrl: 'https://api.cohere.ai/compatibility/v1', docsUrl: 'https://dashboard.cohere.com/api-keys',
    models: ['command-a-03-2025', 'command-r-plus'],
  },
  {
    id: 'huggingface', name: 'HuggingFace', vendor: 'HuggingFace', kind: 'openai',
    color: '#ffbd45', gradient: 'linear-gradient(135deg,#f59e0b,#ffbd45)', icon: 'smile',
    keyHint: 'ขึ้นต้นด้วย hf_', keyPrefix: 'hf_',
    baseUrl: 'https://router.huggingface.co/v1', docsUrl: 'https://huggingface.co/settings/tokens',
    models: ['meta-llama/Llama-3.3-70B-Instruct', 'Qwen/Qwen2.5-72B-Instruct'],
    freeTier: true,
  },
  {
    id: 'cerebras', name: 'Cerebras', vendor: 'Cerebras', kind: 'openai',
    color: '#f15a29', gradient: 'linear-gradient(135deg,#f15a29,#f59e0b)', icon: 'bolt',
    keyHint: 'ขึ้นต้นด้วย csk-', keyPrefix: 'csk-',
    baseUrl: 'https://api.cerebras.ai/v1', docsUrl: 'https://cloud.cerebras.ai',
    models: ['llama-3.3-70b', 'llama3.1-8b', 'qwen-3-32b'],
    freeTier: true,
  },
  {
    id: 'azure', name: 'Azure OpenAI', vendor: 'Microsoft', kind: 'openai',
    color: '#0078d4', gradient: 'linear-gradient(135deg,#0078d4,#22d3ee)', icon: 'cloud',
    keyHint: 'API Key จาก Azure Portal',
    baseUrl: '', editableBaseUrl: true, docsUrl: 'https://portal.azure.com',
    models: ['gpt-4o'],
  },
  {
    id: 'ollama', name: 'Ollama (ในเครื่อง)', vendor: 'Ollama', kind: 'openai',
    color: '#a3e635', gradient: 'linear-gradient(135deg,#65a30d,#a3e635)', icon: 'box',
    keyHint: 'ไม่ต้องใช้คีย์ก็ได้ (ใส่ข้อความอะไรก็ได้เช่น ollama)',
    baseUrl: 'http://localhost:11434/v1', editableBaseUrl: true, local: true,
    models: ['llama3.2', 'qwen2.5', 'gemma3'],
  },
];

// ผู้ให้บริการแบบ "ไม่ต้องใช้ API key" — ใช้ได้ทันทีจากในแอป (Pollinations: ฟรี 100%)
export const KEYLESS_PROVIDER: ProviderDef = {
  id: 'pollinations',
  name: 'Pollinations (ฟรี · ไม่ใช้คีย์)',
  vendor: 'Pollinations.ai',
  kind: 'openai',
  color: '#34d399',
  gradient: 'linear-gradient(135deg,#10b981,#22d3ee)',
  icon: 'gift',
  keyHint: 'ไม่ต้องใช้ API key — ใช้ได้ทันที',
  baseUrl: 'https://text.pollinations.ai',
  docsUrl: 'https://pollinations.ai',
  models: ['auto', 'openai-fast', 'openai', 'mistral', 'llama', 'deepseek', 'qwen-coder', 'searchgpt'],
  keyless: true,
};

// AI ตัวท็อปที่คุย "ในแอป" ได้จริง 100% ผ่าน API — ไม่ต้องเปิดเว็บ (ทุกเจ้าใช้ MCP/ปลั๊กอิน/เอเจนต์ของเราได้)
export const IN_APP_AI: { name: string; providerId: string; desc: string; color: string; free?: boolean }[] = [
  { name: 'TokenRouter — 300+ โมเดลในคีย์เดียว', providerId: 'tokenrouter', desc: 'เกตเวย์รวมทุกค่าย GPT/Claude/Gemini/DeepSeek/Qwen — สมัครรับเครดิตฟรี แล้ววางคีย์จากหน้า console/token ใช้ได้ทันที', color: '#22d3ee', free: true },
  { name: 'Meta Llama 3.3 70B', providerId: 'groq', desc: 'Llama ของ Meta ผ่าน Groq — คีย์ฟรีและเร็วมากชนิดติดจรวด', color: '#a3e635', free: true },
  { name: 'Claude', providerId: 'anthropic', desc: 'ตระกูล Claude จาก Anthropic — ใส่คีย์แล้วคุยในแอปได้เลย', color: '#d97757' },
  { name: 'ChatGPT', providerId: 'openai', desc: 'GPT-4o / GPT รุ่นต่าง ๆ จาก OpenAI คุยในแอป', color: '#10a37f' },
  { name: 'Google Gemini', providerId: 'gemini', desc: 'มีคีย์ฟราย tier จาก Google AI Studio — แรงและฟรี', color: '#4285f4', free: true },
  { name: 'DeepSeek', providerId: 'deepseek', desc: 'เก่งโค้ดมาก ราคาถูก หรือเวอร์ชันฟรีบน OpenRouter', color: '#4d6bfe' },
  { name: 'Llama / โมเดลฟรีรวมมิตร', providerId: 'openrouter', desc: 'OpenRouter รวมโมเดลฟรีหลายสิบตัว (Llama, Qwen, Gemma...) ในคีย์เดียว', color: '#8b5cf6', free: true },
  { name: 'Grok', providerId: 'xai', desc: 'Grok จาก xAI — สายฮา ตอบตรง', color: '#e5e7eb' },
  { name: 'Mistral / Qwen / อื่น ๆ', providerId: 'together', desc: 'Together, Cerebras, Mistral และอีกเพียบ — เลือกได้หมดในแอป', color: '#f59e0b' },
];

// คู่มือรับคีย์ฟรี — ฟรีและแรงกว่าโมเดลไม่ใช้คีย์มาก
export interface FreeKeyGuide {
  providerId: string;
  name: string;
  color: string;
  url: string;
  th: string;
  en: string;
}

export const FREE_KEY_GUIDES: FreeKeyGuide[] = [
  {
    providerId: 'tokenrouter', name: 'TokenRouter', color: '#22d3ee', url: 'https://www.tokenrouter.com/console/token',
    th: 'สมัครแล้วรับเครดิตฟรี — คีย์เดียวใช้ได้ 300+ โมเดลดัง (GPT, Claude, Gemini, DeepSeek, Qwen) ไม่มีค่าธรรมเนียมแพลตฟอร์ม ข้อมูลไม่ถูกเก็บ (zero retention)',
    en: 'Free credits on signup — one key for 300+ top models (GPT, Claude, Gemini, DeepSeek, Qwen), no platform fee, zero data retention.',
  },
  {
    providerId: 'gemini', name: 'Google Gemini', color: '#4285f4', url: 'https://aistudio.google.com/app/apikey',
    th: 'ฟรีและแรงที่สุดในกลุ่ม Free Tier — ได้โควตา Gemini 2.5 Flash ใช้ทุกวัน แค่ล็อกอิน Google แล้วกด Create API Key',
    en: 'Strongest free tier — daily Gemini 2.5 Flash quota. Sign in with Google and click Create API Key.',
  },
  {
    providerId: 'groq', name: 'Groq', color: '#f55036', url: 'https://console.groq.com/keys',
    th: 'ฟรีและเร็วสุดขีด (หลายร้อย token/วินาที) ใช้ Llama 3.3 70B ได้ สมัครด้วย Google ได้เลย',
    en: 'Free and extremely fast (hundreds of tokens/sec) with Llama 3.3 70B. Sign in with Google.',
  },
  {
    providerId: 'openrouter', name: 'OpenRouter', color: '#8b5cf6', url: 'https://openrouter.ai/keys',
    th: 'คีย์เดียวใช้ได้ร้อยโมเดล รวมโมเดล :free หลายตัว เช่น Llama, DeepSeek, Qwen',
    en: 'One key for hundreds of models, including many :free ones (Llama, DeepSeek, Qwen).',
  },
  {
    providerId: 'cerebras', name: 'Cerebras', color: '#f15a29', url: 'https://cloud.cerebras.ai',
    th: 'Free Tier ความเร็วระดับพัน token/วินาที บน Llama 3.3 70B — สมัครแล้วสร้างคีย์ได้ทันที',
    en: 'Free tier running Llama 3.3 70B at thousands of tokens/sec — sign up and create a key instantly.',
  },
  {
    providerId: 'huggingface', name: 'HuggingFace', color: '#ffbd45', url: 'https://huggingface.co/settings/tokens',
    th: 'เครดิต inference ฟรีรายเดือน ใช้โมเดลโอเพนซอร์สได้หลากหลาย',
    en: 'Free monthly inference credit across many open models.',
  },
  {
    providerId: 'mistral', name: 'Mistral', color: '#fa520f', url: 'https://console.mistral.ai/api-keys',
    th: 'มี Free plan สำหรับทดสอบโมเดล Mistral รวม Codestral สายเขียนโค้ด',
    en: 'Free plan to try Mistral models, including Codestral for coding.',
  },
];

export const ACCENTS: Record<string, { a: string; b: string; label: string }> = {
  violet: { a: '#7d7ff6', b: '#5aa7c7', label: 'Violet' },
  cyan: { a: '#4fa3c4', b: '#5d7fd6', label: 'Cyan' },
  emerald: { a: '#4cae8c', b: '#7fb069', label: 'Emerald' },
  rose: { a: '#d66a80', b: '#c98a6b', label: 'Rose' },
  amber: { a: '#cf9a4a', b: '#c76a5a', label: 'Amber' },
};
