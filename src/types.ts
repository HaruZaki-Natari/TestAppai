// ===== Types หลักของแอป AI Key Vault =====

export type ProviderKind = 'openai' | 'anthropic' | 'gemini';

export interface ProviderDef {
  id: string;
  name: string;
  vendor: string;
  kind: ProviderKind;
  color: string;
  gradient: string;
  emoji: string;
  keyHint: string;
  keyPrefix?: string;
  baseUrl: string;
  docsUrl?: string;
  models: string[];
  editableBaseUrl?: boolean;
  local?: boolean;
  custom?: boolean; // ผู้ใช้สร้างเอง
}

export interface ApiKeyEntry {
  id: string;
  providerId: string;
  label: string;
  key?: string; // เก็บ plaintext เมื่อยังไม่เปิด PIN
  keyEnc?: string; // เก็บแบบเข้ารหัส AES-GCM เมื่อเปิด PIN
  baseUrl?: string; // override base URL
  models?: string[]; // โมเดลที่ผู้ใช้เพิ่มเอง
  note?: string;
  favorite?: boolean;
  createdAt: number;
  lastTest?: { at: number; ok: boolean; message: string };
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface CustomAction {
  id: string;
  name: string;
  method: HttpMethod;
  path: string; // รองรับ {input} และ {{token}}
  body?: string;
  needsInput?: boolean;
  inputHint?: string;
}

export interface CustomPluginDef {
  id: string;
  name: string;
  emoji: string;
  color: string;
  description?: string;
  baseUrl: string;
  authType: 'none' | 'bearer' | 'header';
  authHeaderName?: string;
  headers?: { key: string; value: string }[];
  actions: CustomAction[];
  docsUrl?: string;
  builtin?: boolean;
}

export interface PluginInstance {
  id: string;
  defId: string;
  name?: string; // ชื่อที่ผู้ใช้ตั้งเอง
  config: Record<string, string>; // เช่น token
  enabled: boolean;
  addedAt: number;
}

export interface McpServerEntry {
  id: string;
  name: string;
  transport: 'http' | 'sse';
  url: string;
  headers: { key: string; value: string }[];
  note?: string;
  createdAt: number;
  lastProbe?: { at: number; ok: boolean; message: string; serverName?: string };
}

export type Lang = 'th' | 'en';

export interface Settings {
  lang: Lang;
  theme: 'dark' | 'light';
  accent: string; // violet | cyan | emerald | rose | amber
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  providerName?: string;
  ts: number;
  error?: boolean;
}

export interface ToastMsg {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}
