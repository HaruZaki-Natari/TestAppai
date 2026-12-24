import type { ProviderDef } from './types';

// ===== คลังผู้ให้บริการ AI ทั้งหมดที่รองรับ =====
// kind: 'openai' = OpenAI-compatible API (chat/completions + /models)
export const PROVIDERS: ProviderDef[] = [
  {
    id: 'openai', name: 'OpenAI', vendor: 'OpenAI', kind: 'openai',
    color: '#10a37f', gradient: 'linear-gradient(135deg,#10a37f,#0d8a6a)', emoji: '◎',
    keyHint: 'ขึ้นต้นด้วย sk-', keyPrefix: 'sk-',
    baseUrl: 'https://api.openai.com/v1', docsUrl: 'https://platform.openai.com/api-keys',
    models: ['gpt-5', 'gpt-5-mini', 'gpt-4.1', 'gpt-4.1-mini', 'gpt-4o', 'gpt-4o-mini', 'o4-mini', 'o3'],
  },
  {
    id: 'anthropic', name: 'Anthropic Claude', vendor: 'Anthropic', kind: 'anthropic',
    color: '#d97757', gradient: 'linear-gradient(135deg,#d97757,#b45309)', emoji: '✳',
    keyHint: 'ขึ้นต้นด้วย sk-ant-', keyPrefix: 'sk-ant-',
    baseUrl: 'https://api.anthropic.com', docsUrl: 'https://console.anthropic.com/settings/keys',
    models: ['claude-opus-4-1', 'claude-sonnet-4-5', 'claude-haiku-4-5'],
  },
  {
    id: 'gemini', name: 'Google Gemini', vendor: 'Google', kind: 'gemini',
    color: '#4285f4', gradient: 'linear-gradient(135deg,#4285f4,#8b5cf6)', emoji: '✦',
    keyHint: 'ขึ้นต้นด้วย AIza', keyPrefix: 'AIza',
    baseUrl: 'https://generativelanguage.googleapis.com', docsUrl: 'https://aistudio.google.com/app/apikey',
    models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
  },
  {
    id: 'openrouter', name: 'OpenRouter', vendor: 'OpenRouter', kind: 'openai',
    color: '#8b5cf6', gradient: 'linear-gradient(135deg,#6366f1,#8b5cf6)', emoji: '🌐',
    keyHint: 'ขึ้นต้นด้วย sk-or-', keyPrefix: 'sk-or-',
    baseUrl: 'https://openrouter.ai/api/v1', docsUrl: 'https://openrouter.ai/keys',
    models: ['openai/gpt-4o', 'anthropic/claude-sonnet-4-5', 'google/gemini-2.5-flash', 'meta-llama/llama-3.3-70b-instruct'],
  },
  {
    id: 'groq', name: 'Groq', vendor: 'Groq', kind: 'openai',
    color: '#f55036', gradient: 'linear-gradient(135deg,#f55036,#f59e0b)', emoji: '⚡',
    keyHint: 'ขึ้นต้นด้วย gsk_', keyPrefix: 'gsk_',
    baseUrl: 'https://api.groq.com/openai/v1', docsUrl: 'https://console.groq.com/keys',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b'],
  },
  {
    id: 'deepseek', name: 'DeepSeek', vendor: 'DeepSeek', kind: 'openai',
    color: '#4d6bfe', gradient: 'linear-gradient(135deg,#4d6bfe,#22d3ee)', emoji: '🐋',
    keyHint: 'ขึ้นต้นด้วย sk-', keyPrefix: 'sk-',
    baseUrl: 'https://api.deepseek.com/v1', docsUrl: 'https://platform.deepseek.com/api_keys',
    models: ['deepseek-chat', 'deepseek-reasoner'],
  },
  {
    id: 'xai', name: 'xAI Grok', vendor: 'xAI', kind: 'openai',
    color: '#e2e8f0', gradient: 'linear-gradient(135deg,#334155,#0f172a)', emoji: '𝕏',
    keyHint: 'ขึ้นต้นด้วย xai-', keyPrefix: 'xai-',
    baseUrl: 'https://api.x.ai/v1', docsUrl: 'https://console.x.ai',
    models: ['grok-4', 'grok-3', 'grok-3-mini'],
  },
  {
    id: 'mistral', name: 'Mistral AI', vendor: 'Mistral', kind: 'openai',
    color: '#fa520f', gradient: 'linear-gradient(135deg,#fa520f,#fbbf24)', emoji: '🌊',
    keyHint: 'API Key จาก Mistral Console',
    baseUrl: 'https://api.mistral.ai/v1', docsUrl: 'https://console.mistral.ai/api-keys',
    models: ['mistral-large-latest', 'mistral-small-latest', 'codestral-latest'],
  },
  {
    id: 'perplexity', name: 'Perplexity', vendor: 'Perplexity', kind: 'openai',
    color: '#20808d', gradient: 'linear-gradient(135deg,#20808d,#22d3ee)', emoji: '🔎',
    keyHint: 'ขึ้นต้นด้วย pplx-', keyPrefix: 'pplx-',
    baseUrl: 'https://api.perplexity.ai', docsUrl: 'https://www.perplexity.ai/settings/api',
    models: ['sonar', 'sonar-pro'],
  },
  {
    id: 'together', name: 'Together AI', vendor: 'Together', kind: 'openai',
    color: '#0f6fff', gradient: 'linear-gradient(135deg,#0f6fff,#8b5cf6)', emoji: '🤝',
    keyHint: 'API Key จาก Together',
    baseUrl: 'https://api.together.xyz/v1', docsUrl: 'https://api.together.ai/settings/api-keys',
    models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-72B-Instruct-Turbo'],
  },
  {
    id: 'fireworks', name: 'Fireworks AI', vendor: 'Fireworks', kind: 'openai',
    color: '#7c3aed', gradient: 'linear-gradient(135deg,#7c3aed,#ec4899)', emoji: '🎆',
    keyHint: 'ขึ้นต้นด้วย fw_', keyPrefix: 'fw_',
    baseUrl: 'https://api.fireworks.ai/inference/v1', docsUrl: 'https://fireworks.ai/account/api-keys',
    models: ['accounts/fireworks/models/llama-v3p3-70b-instruct'],
  },
  {
    id: 'cohere', name: 'Cohere', vendor: 'Cohere', kind: 'openai',
    color: '#39594d', gradient: 'linear-gradient(135deg,#39594d,#10b981)', emoji: '🧶',
    keyHint: 'API Key จาก Cohere Dashboard',
    baseUrl: 'https://api.cohere.ai/compatibility/v1', docsUrl: 'https://dashboard.cohere.com/api-keys',
    models: ['command-a-03-2025', 'command-r-plus'],
  },
  {
    id: 'huggingface', name: 'HuggingFace', vendor: 'HuggingFace', kind: 'openai',
    color: '#ffbd45', gradient: 'linear-gradient(135deg,#f59e0b,#ffbd45)', emoji: '🤗',
    keyHint: 'ขึ้นต้นด้วย hf_', keyPrefix: 'hf_',
    baseUrl: 'https://router.huggingface.co/v1', docsUrl: 'https://huggingface.co/settings/tokens',
    models: ['meta-llama/Llama-3.3-70B-Instruct', 'Qwen/Qwen2.5-72B-Instruct'],
  },
  {
    id: 'azure', name: 'Azure OpenAI', vendor: 'Microsoft', kind: 'openai',
    color: '#0078d4', gradient: 'linear-gradient(135deg,#0078d4,#22d3ee)', emoji: '☁️',
    keyHint: 'API Key จาก Azure Portal',
    baseUrl: '', editableBaseUrl: true, docsUrl: 'https://portal.azure.com',
    models: ['gpt-4o'],
  },
  {
    id: 'ollama', name: 'Ollama (ในเครื่อง)', vendor: 'Ollama', kind: 'openai',
    color: '#a3e635', gradient: 'linear-gradient(135deg,#65a30d,#a3e635)', emoji: '🦙',
    keyHint: 'ไม่ต้องใช้คีย์ก็ได้ (ใส่ข้อความอะไรก็ได้เช่น ollama)',
    baseUrl: 'http://localhost:11434/v1', editableBaseUrl: true, local: true,
    models: ['llama3.2', 'qwen2.5', 'gemma3'],
  },
];

export const ACCENTS: Record<string, { a: string; b: string; label: string }> = {
  violet: { a: '#8b5cf6', b: '#22d3ee', label: 'Violet' },
  cyan: { a: '#06b6d4', b: '#3b82f6', label: 'Cyan' },
  emerald: { a: '#10b981', b: '#a3e635', label: 'Emerald' },
  rose: { a: '#f43f5e', b: '#fb923c', label: 'Rose' },
  amber: { a: '#f59e0b', b: '#ef4444', label: 'Amber' },
};
