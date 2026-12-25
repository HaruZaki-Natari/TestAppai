// ===== Types หลักของแอป AI Key Vault =====

export type ProviderKind = 'openai' | 'anthropic' | 'gemini';

export interface ProviderDef {
  id: string;
  name: string;
  vendor: string;
  kind: ProviderKind;
  color: string;
  gradient: string;
  icon: string; // ชื่อไอคอน lucide ที่ใช้แทนอิโมจิ
  keyHint: string;
  keyPrefix?: string;
  baseUrl: string;
  docsUrl?: string;
  models: string[];
  editableBaseUrl?: boolean;
  local?: boolean;
  keyless?: boolean; // ใช้ได้โดยไม่ต้องมี API key เช่น Pollinations
  freeTier?: boolean; // มีโควตาใช้ฟรี (ต้องสมัครคีย์ฟรี)
  custom?: boolean; // ผู้ใช้สร้างเอง
  headers?: { key: string; value: string }[]; // headers พิเศษที่แนบไปทุก request (custom provider)
  contextWindow?: number; // ขนาด context window ของโมเดล (ไว้แสดงผล)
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
  emoji?: string; // เลิกใช้แล้ว — เก็บไว้เพื่อ backward compat
  icon?: string; // ชื่อไอคอน lucide
  color: string;
  category?: string;
  description?: string;
  baseUrl: string;
  authType: 'none' | 'bearer' | 'header';
  authHeaderName?: string;
  headers?: { key: string; value: string }[];
  actions: CustomAction[];
  docsUrl?: string;
  featured?: boolean;
  needsOAuthNote?: boolean;
}

export interface PluginInstance {
  id: string;
  defId: string;
  name?: string;
  config: Record<string, string>;
  enabled: boolean;
  addedAt: number;
}

export type McpToolPermission = 'ask' | 'always' | 'block';

export interface McpServerEntry {
  id: string;
  name: string;
  transport: 'http' | 'sse';
  url: string;
  headers: { key: string; value: string }[];
  note?: string;
  createdAt: number;
  enabled?: boolean; // เปิดใช้งานอยู่ไหม (ค่าเริ่มต้น true)
  toolPerms?: Record<string, McpToolPermission>; // สิทธิ์รายเครื่องมือ: ถามก่อน / เสมอ / ปิด
  toolsCache?: { name: string; description?: string; readOnly: boolean }[]; // แคชรายการเครื่องมือ
  lastProbe?: { at: number; ok: boolean; message: string; serverName?: string };
}

export type Lang = 'th' | 'en';

export interface AgentSettings {
  keyId: string; // id ของคีย์ Gemini ในคลัง ('' = ใช้คีย์ Gemini แรกที่พบอัตโนมัติ)
  model: string; // ค่าเริ่มต้น gemini-helium — ปรับเปลี่ยนได้
  thinking: ThinkingLevel; // Low / Medium / High
  maxSteps: number; // ค่าเริ่มต้น 8 — กันวนลูป + ประหยัดโควตา RPD ของ Free Tier
}

export const DEFAULT_AGENT_SETTINGS: AgentSettings = {
  keyId: '',
  model: 'gemini-2.5-flash', // ค่าเริ่มต้นโควตาฟรีสูง — แรงและติด limit น้อยกว่า
  thinking: 'default',
  maxSteps: 12,
};

export interface Settings {
  lang: Lang;
  theme: 'dark' | 'light';
  accent: string; // violet | cyan | emerald | rose | amber
  agent: AgentSettings;
  useBiometric: boolean; // ปลดล็อกด้วยลายนิ้วมือ/ใบหน้า (แทน PIN)
  bgEffect: 'stars' | 'plain' | 'glow'; // ลูกเล่นพื้นหลัง: ดาวขยับ / เรียบ / แสงเรือง
  showMascot: boolean; // แสดงน้องฮารุเดินเล่นบนจอ
  themePicked: boolean; // เคยเลือกธีมตอนเข้าแอปครั้งแรกหรือยัง
  googleClientId: string; // OAuth Client ID (ถ้ามี) สำหรับซิงก์ Google Drive
  userEmail: string; // อีเมลที่ล็อกอิน (แสดงสถานะ)
  profileName: string; // ชื่อที่แสดงของโปรไฟล์บัญชี (ว่าง = ยังไม่ล็อกอิน)
  profileEmail: string; // อีเมลบัญชี Google
  lastBackupAt: number; // สำรองข้อมูลล่าสุดเมื่อไหร่
  autoBackupAt: number; // สำรองอัตโนมัติในเครื่องล่าสุดเมื่อไหร่
  autoFallbackOnLimit: boolean; // อนุญาตสลับโมเดลสำรองอัตโนมัติเมื่อติด limit (ค่าเริ่มต้น: ปิด)
  alwaysAllowTools: string[]; // เครื่องมือที่ผู้ใช้กด "อนุญาตเสมอ" — ทำงานทันทีไม่ต้องถามอีก
  quickPrompts: string[]; // คลังคำสั่งลัดที่ใช้บ่อย
}

export interface AgentTraceLine {
  kind: string; // status | thinking | tool_call | tool_result | retry | stopped | error
  text: string;
  toolName?: string;
}

export interface CompareSide { label: string; model: string; text: string; error?: boolean }
export interface CompareData { a: CompareSide; b: CompareSide; vote?: 'a' | 'b' }
export interface MemoryItem { id: string; text: string; createdAt: number }
export interface UsageStat { requests: number; chars: number; last: number }

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  providerName?: string;
  ts: number;
  error?: boolean;
  groundings?: { title: string; uri: string }[]; // แหล่งอ้างอิงจาก Google Search grounding
  images?: string[]; // รูปที่แนบไปกับข้อความ (data URL) สำหรับโมเดล vision
  fileNames?: string[]; // ชื่อไฟล์ที่แนบ (ข้อความ/PDF)
  imageUrl?: string; // รูปที่ AI เจนให้ในแชท
  compare?: CompareData; // ผลเทียบ 2 โมเดล
  agentTrace?: AgentTraceLine[]; // สถานะระหว่างทำงานของเอเจนต์ (แสดงในหน้าแชท)
  tps?: number; // ความเร็วในการตอบ (token/วินาที โดยประมาณ)
  thought?: string; // ความคิดของโมเดล (Thinking) — พับเก็บได้แบบ AI Studio
  fallbackNote?: string; // ป้ายบอกว่าคำตอบนี้มาจากโมเดลสำรอง (เพราะตัวที่เลือกติด limit)
  tokens?: number; // จำนวน token จริงจาก API (ถ้ามี) ใช้นับรวมทั้งแชท
}

// ===== พารามิเตอร์แบบ AI Studio =====
export type ThinkingLevel = 'default' | 'low' | 'medium' | 'high';
export type SafetyPreset = 'default' | 'relaxed' | 'strict';

export interface GenParams {
  temperature: number;
  topP: number;
  maxTokens: number;
  stop: string[];
  jsonMode: boolean; // structured outputs (JSON)
  thinking: ThinkingLevel;
  groundSearch: boolean; // Grounding with Google Search (Gemini)
  safety: SafetyPreset;
}

export const DEFAULT_GEN_PARAMS: GenParams = {
  temperature: 0.7,
  topP: 1,
  maxTokens: 8192,
  stop: [],
  jsonMode: false,
  thinking: 'default',
  groundSearch: false,
  safety: 'default',
};

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  keyId: string; // '' = ใช้ผู้ให้บริการแบบไม่ต้องใช้คีย์ (Pollinations)
  model: string;
  systemPrompt: string;
  params: GenParams;
  agentMode?: boolean; // true = แชทนี้รันผ่าน Agent Loop (function calling)
  agentDefId?: string; // เลือกเอเจนต์จากโปรไฟล์ (ว่าง = ฮารุเอเจนต์หลัก)
  agentSpeed?: 'ask' | 'auto'; // โหมดรัน: ถามก่อน / รันอัตโนมัติ
  githubRepo?: { owner: string; repo: string; branch: string }; // repo เป้าหมายของแชทนี้ (เลือกแบบ Arena)
  pinned?: boolean; // ปักหมุดไว้บนสุดของลิ้นชัก
  disabledConnections?: string[]; // การเชื่อมต่อที่ปิดในแชทนี้ เช่น 'mcp:<id>', 'plugin:<id>', 'github'
  createdAt: number;
  updatedAt: number;
}

// ===== ระบบ Agent =====
export type PermissionMode = 'ask' | 'auto' | 'custom';

export interface AgentDef {
  id: string;
  name: string;
  description: string;
  avatar: string; // path รูปภาพ เช่น ./img/agent-code.png
  color: string;
  systemPrompt: string;
  tools: string[]; // ชื่อเครื่องมือที่เปิดใช้
  permission: PermissionMode;
  allowedTools: string[]; // ใช้เมื่อ permission = custom
  builtIn?: boolean;
}

export interface AgentStep {
  id: string;
  kind: 'thought' | 'tool' | 'obs' | 'answer' | 'error' | 'info';
  text: string;
  toolName?: string;
  ts: number;
}

export interface AgentRun {
  id: string;
  agentId: string;
  agentName: string;
  input: string;
  steps: AgentStep[];
  status: 'running' | 'done' | 'error' | 'cancelled';
  startedAt: number;
}

// ===== อื่น ๆ =====
export interface GeneratedImage {
  id: string;
  prompt: string;
  url: string;
  createdAt: number;
  seed: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface ToastMsg {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}

// ===== ทีม AI — หลายโมเดลคุยกันเอง แบ่งงานกัน ร่วมมือกันทำงาน =====
export interface TeamMember {
  id: string;
  name: string; // ชื่อในทีม เช่น "น้องโค้ด"
  keyId: string; // '' = Pollinations (ฟรี ไม่ใช้คีย์)
  model: string;
  role: 'leader' | 'coder' | 'reviewer' | 'researcher' | 'free'; // บทบาทในทีม
  color: string;
}

export interface TeamMessage {
  id: string;
  authorId: string; // 'user' | id สมาชิก
  authorName: string;
  color?: string;
  role: 'user' | 'member' | 'system';
  content: string;
  ts: number;
  error?: boolean;
}

export interface TeamRoom {
  id: string;
  title: string;
  members: TeamMember[];
  messages: TeamMessage[];
  rounds: number; // ให้ทีมคุยกันเองกี่รอบต่อ 1 คำสั่ง (1-3)
  createdAt: number;
  updatedAt: number;
}
