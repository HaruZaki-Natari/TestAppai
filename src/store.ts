// ===== Zustand store: เก็บข้อมูลทั้งหมดลง localStorage อัตโนมัติ =====
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AgentDef, AgentRun, ApiKeyEntry, ChatMessage, Conversation, CustomPluginDef,
  GeneratedImage, McpServerEntry, MemoryItem, NoteItem, PluginInstance, ProviderDef, Settings, UsageStat,
  TeamMember, TeamMessage, TeamRoom,
} from './types';
import { DEFAULT_AGENT_SETTINGS, DEFAULT_GEN_PARAMS } from './types';
import { PROVIDERS, KEYLESS_PROVIDER } from './providers';
import { DEFAULT_AGENTS } from './agentsCatalog';
import * as C from './crypto';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const providerById = (id: string, customProviders: ProviderDef[]): ProviderDef | undefined => {
  if (id === KEYLESS_PROVIDER.id) return KEYLESS_PROVIDER;
  return PROVIDERS.find((p) => p.id === id) || customProviders.find((p) => p.id === id);
};

interface VaultStore {
  keys: ApiKeyEntry[];
  customProviders: ProviderDef[];
  customPlugins: CustomPluginDef[];
  pluginInstances: PluginInstance[];
  mcpServers: McpServerEntry[];
  settings: Settings;
  chat: ChatMessage[]; // legacy (เวอร์ชันก่อน) — เก็บไว้ไม่ให้ข้อมูลหาย
  conversations: Conversation[];
  activeConvId: string | null;
  agents: AgentDef[];
  runs: AgentRun[];
  images: GeneratedImage[];
  notes: NoteItem[];
  pin?: { hash: string; salt: string };
  locked: boolean;
  unlockedKeys: Record<string, string>; // id -> plaintext (อยู่ในหน่วยความจำเท่านั้น)
  memories: MemoryItem[]; // สิ่งที่ฮารุจำเกี่ยวกับผู้ใช้ (เก็บในเครื่องเท่านั้น)
  usage: Record<string, UsageStat>; // สถิติการใช้งานต่อคีย์ ('free' = โหมดไม่ใช้คีย์)
  installedAt: number; // เวลาที่ติดตั้ง/เริ่มใช้เวอร์ชันนี้ (ใช้เช็กอัปเดต)
  lastUpdateCheck: number;
  teamRooms: TeamRoom[]; // ห้องทีม AI — หลายโมเดลคุยกันเอง
  activeTeamRoomId: string | null;

  // keys
  addKey: (e: Omit<ApiKeyEntry, 'id' | 'createdAt'>) => Promise<string>;
  updateKey: (id: string, patch: Partial<ApiKeyEntry>, newPlain?: string) => Promise<void>;
  deleteKey: (id: string) => void;
  setKeyTest: (id: string, ok: boolean, message: string) => void;
  toggleFav: (id: string) => void;
  getKeyValue: (id: string) => string;

  addCustomProvider: (p: Omit<ProviderDef, 'id' | 'custom'>) => string;
  deleteCustomProvider: (id: string) => void;

  upsertCustomPlugin: (d: CustomPluginDef) => void;
  deleteCustomPlugin: (id: string) => void;
  installPlugin: (defId: string, config?: Record<string, string>) => string;
  updatePluginInstance: (id: string, patch: Partial<PluginInstance>) => void;
  uninstallPlugin: (id: string) => void;

  addMcp: (m: Omit<McpServerEntry, 'id' | 'createdAt'>) => string;
  updateMcp: (id: string, patch: Partial<McpServerEntry>) => void;
  deleteMcp: (id: string) => void;

  setSettings: (patch: Partial<Settings>) => void;
  setAgentSettings: (patch: Partial<import('./types').AgentSettings>) => void;

  // conversations (แชทหลายบทสนทนา)
  newConversation: (init?: Partial<Conversation>) => string;
  updateConversation: (id: string, patch: Partial<Conversation>) => void;
  deleteConversation: (id: string) => void;
  pushConvMessage: (convId: string, msg: ChatMessage) => void;
  updateConvMessage: (convId: string, msgId: string, patch: Partial<ChatMessage>) => void;

  // team rooms (ทีม AI)
  newTeamRoom: (init?: Partial<TeamRoom>) => string;
  updateTeamRoom: (id: string, patch: Partial<TeamRoom>) => void;
  deleteTeamRoom: (id: string) => void;
  pushTeamMessage: (roomId: string, msg: TeamMessage) => void;
  updateTeamMessage: (roomId: string, msgId: string, patch: Partial<TeamMessage>) => void;

  // agents
  upsertAgent: (a: AgentDef) => void;
  deleteAgent: (id: string) => void;
  upsertRun: (r: AgentRun) => void;
  clearRuns: () => void;

  // images & notes
  addImage: (img: GeneratedImage) => void;
  deleteImage: (id: string) => void;
  upsertNote: (n: Omit<NoteItem, 'id' | 'updatedAt'> & { id?: string }) => string;
  deleteNote: (id: string) => void;

  // legacy chat (คง type เดิมไว้)
  pushChat: (m: ChatMessage) => void;
  updateChat: (id: string, patch: Partial<ChatMessage>) => void;
  clearChat: () => void;

  enablePin: (pin: string) => Promise<void>;
  unlock: (pin: string) => Promise<boolean>;
  unlockBiometric: () => void;
  addMemory: (text: string) => void;
  removeMemory: (id: string) => void;
  bumpUsage: (keyId: string, chars: number) => void;
  removePin: (pin: string) => Promise<boolean>;
  lockNow: () => void;

  exportVault: () => string;
  importVault: (json: string) => { ok: boolean; message: string };
  clearAll: () => void;
}

export const useVault = create<VaultStore>()(
  persist(
    (set, get) => ({
      keys: [],
      customProviders: [],
      customPlugins: [],
      pluginInstances: [],
      mcpServers: [],
      settings: { lang: 'th', theme: 'dark', accent: 'violet', agent: { ...DEFAULT_AGENT_SETTINGS }, useBiometric: false, bgEffect: 'stars', showMascot: true, themePicked: false, googleClientId: '', userEmail: '', lastBackupAt: 0, profileName: '', profileEmail: '', autoBackupAt: 0, autoFallbackOnLimit: false, quickPrompts: [], alwaysAllowTools: [] },
      chat: [],
      conversations: [],
      activeConvId: null,
      agents: DEFAULT_AGENTS,
      runs: [],
      images: [],
      notes: [],
      pin: undefined,
      locked: false,
      unlockedKeys: {},
      memories: [],
      usage: {},
      installedAt: Date.now(),
      teamRooms: [],
      activeTeamRoomId: null,
      lastUpdateCheck: 0,
      unlockBiometric: () => set({ locked: false }),
      addMemory: (text) =>
        set((s) => (s.memories.some((mm) => mm.text === text)
          ? {}
          : { memories: [{ id: uid(), text, createdAt: Date.now() }, ...s.memories].slice(0, 50) })),
      removeMemory: (id) => set((s) => ({ memories: s.memories.filter((mm) => mm.id !== id) })),
      bumpUsage: (keyId, chars) =>
        set((s) => {
          const u = s.usage[keyId] ?? { requests: 0, chars: 0, last: 0 };
          return { usage: { ...s.usage, [keyId]: { requests: u.requests + 1, chars: u.chars + chars, last: Date.now() } } };
        }),

      // ---------- API KEYS ----------
      addKey: async (e) => {
        const id = uid();
        const st = get();
        let entry: ApiKeyEntry = { ...e, id, createdAt: Date.now() };
        let plain = e.key ?? '';
        const sk = C.getSessionKey();
        if (st.pin && sk) {
          plain = e.key ?? '';
          entry = { ...entry, keyEnc: await C.encryptWithKey(sk, plain) };
          delete entry.key;
        }
        set((s) => ({ keys: [...s.keys, entry], unlockedKeys: { ...s.unlockedKeys, [id]: plain } }));
        return id;
      },
      updateKey: async (id, patch, newPlain) => {
        const st = get();
        const sk = C.getSessionKey();
        const extra: Partial<ApiKeyEntry> = { ...patch };
        const unlocked = { ...st.unlockedKeys };
        if (newPlain !== undefined) {
          if (st.pin && sk) {
            extra.keyEnc = await C.encryptWithKey(sk, newPlain);
            extra.key = undefined;
          } else {
            extra.key = newPlain;
            extra.keyEnc = undefined;
          }
          unlocked[id] = newPlain;
        }
        set((s) => ({
          keys: s.keys.map((k) => (k.id === id ? { ...k, ...extra } : k)),
          unlockedKeys: unlocked,
        }));
      },
      deleteKey: (id) =>
        set((s) => {
          const u = { ...s.unlockedKeys };
          delete u[id];
          return { keys: s.keys.filter((k) => k.id !== id), unlockedKeys: u };
        }),
      setKeyTest: (id, ok, message) =>
        set((s) => ({
          keys: s.keys.map((k) => (k.id === id ? { ...k, lastTest: { at: Date.now(), ok, message } } : k)),
        })),
      toggleFav: (id) =>
        set((s) => ({ keys: s.keys.map((k) => (k.id === id ? { ...k, favorite: !k.favorite } : k)) })),
      getKeyValue: (id) => {
        const s = get();
        const e = s.keys.find((k) => k.id === id);
        if (!e) return '';
        return e.key ?? s.unlockedKeys[id] ?? '';
      },

      // ---------- CUSTOM PROVIDERS ----------
      addCustomProvider: (p) => {
        const id = 'custom-' + uid();
        set((s) => ({ customProviders: [...s.customProviders, { ...p, id, custom: true }] }));
        return id;
      },
      deleteCustomProvider: (id) =>
        set((s) => ({ customProviders: s.customProviders.filter((p) => p.id !== id) })),

      // ---------- PLUGINS ----------
      upsertCustomPlugin: (d) =>
        set((s) => {
          const exists = s.customPlugins.some((p) => p.id === d.id);
          return {
            customPlugins: exists ? s.customPlugins.map((p) => (p.id === d.id ? d : p)) : [...s.customPlugins, d],
          };
        }),
      deleteCustomPlugin: (id) =>
        set((s) => ({
          customPlugins: s.customPlugins.filter((p) => p.id !== id),
          pluginInstances: s.pluginInstances.filter((i) => i.defId !== id),
        })),
      installPlugin: (defId, config = {}) => {
        const existing = get().pluginInstances.find((i) => i.defId === defId);
        if (existing) return existing.id;
        const id = uid();
        set((s) => ({
          pluginInstances: [...s.pluginInstances, { id, defId, config, enabled: true, addedAt: Date.now() }],
        }));
        return id;
      },
      updatePluginInstance: (id, patch) =>
        set((s) => ({ pluginInstances: s.pluginInstances.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      uninstallPlugin: (id) => set((s) => ({ pluginInstances: s.pluginInstances.filter((i) => i.id !== id) })),

      // ---------- MCP ----------
      addMcp: (m) => {
        const id = uid();
        set((s) => ({ mcpServers: [...s.mcpServers, { ...m, id, createdAt: Date.now() }] }));
        return id;
      },
      updateMcp: (id, patch) =>
        set((s) => ({ mcpServers: s.mcpServers.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      deleteMcp: (id) => set((s) => ({ mcpServers: s.mcpServers.filter((m) => m.id !== id) })),

      // ---------- SETTINGS ----------
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setAgentSettings: (patch) =>
        set((s) => ({
          settings: {
            ...s.settings,
            agent: { ...DEFAULT_AGENT_SETTINGS, ...(s.settings.agent ?? {}), ...patch },
          },
        })),

      // ---------- CONVERSATIONS ----------
      newConversation: (init) => {
        const id = uid();
        const now = Date.now();
        const conv: Conversation = {
          id,
          title: init?.title ?? 'บทสนทนาใหม่',
          messages: init?.messages ?? [],
          keyId: init?.keyId ?? '',
          model: init?.model ?? KEYLESS_PROVIDER.models[0],
          systemPrompt: init?.systemPrompt ?? '',
          params: init?.params ?? { ...DEFAULT_GEN_PARAMS },
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ conversations: [conv, ...s.conversations], activeConvId: id }));
        return id;
      },
      updateConversation: (id, patch) =>
        set((s) => ({
          conversations: s.conversations.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c)),
        })),
      deleteConversation: (id) =>
        set((s) => {
          const rest = s.conversations.filter((c) => c.id !== id);
          return {
            conversations: rest,
            activeConvId: s.activeConvId === id ? (rest[0]?.id ?? null) : s.activeConvId,
          };
        }),
      pushConvMessage: (convId, msg) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === convId
              ? { ...c, messages: [...c.messages, msg].slice(-100), updatedAt: Date.now() }
              : c,
          ),
        })),
      updateConvMessage: (convId, msgId, patch) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === convId
              ? { ...c, messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)) }
              : c,
          ),
        })),

      // ---------- AGENTS ----------
      newTeamRoom: (init) => {
        const id = uid();
        const now = Date.now();
        const room: TeamRoom = {
          id,
          title: init?.title ?? 'ห้องทีมใหม่',
          members: init?.members ?? [],
          messages: init?.messages ?? [],
          rounds: init?.rounds ?? 1,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ teamRooms: [room, ...s.teamRooms], activeTeamRoomId: id }));
        return id;
      },
      updateTeamRoom: (id, patch) =>
        set((s) => ({ teamRooms: s.teamRooms.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: Date.now() } : r)) })),
      deleteTeamRoom: (id) =>
        set((s) => {
          const rest = s.teamRooms.filter((r) => r.id !== id);
          return { teamRooms: rest, activeTeamRoomId: s.activeTeamRoomId === id ? rest[0]?.id ?? null : s.activeTeamRoomId };
        }),
      pushTeamMessage: (roomId, msg) =>
        set((s) => ({
          teamRooms: s.teamRooms.map((r) => (r.id === roomId ? { ...r, messages: [...r.messages, msg].slice(-200), updatedAt: Date.now() } : r)),
        })),
      updateTeamMessage: (roomId, msgId, patch) =>
        set((s) => ({
          teamRooms: s.teamRooms.map((r) =>
            r.id === roomId ? { ...r, messages: r.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)) } : r,
          ),
        })),

      upsertAgent: (a) =>
        set((s) => {
          const exists = s.agents.some((x) => x.id === a.id);
          return { agents: exists ? s.agents.map((x) => (x.id === a.id ? a : x)) : [...s.agents, a] };
        }),
      deleteAgent: (id) => set((s) => ({ agents: s.agents.filter((a) => a.id !== id) })),
      upsertRun: (r) =>
        set((s) => {
          const exists = s.runs.some((x) => x.id === r.id);
          const runs = exists ? s.runs.map((x) => (x.id === r.id ? r : x)) : [r, ...s.runs];
          return { runs: runs.slice(0, 25) };
        }),
      clearRuns: () => set({ runs: [] }),

      // ---------- IMAGES & NOTES ----------
      addImage: (img) => set((s) => ({ images: [img, ...s.images].slice(0, 40) })),
      deleteImage: (id) => set((s) => ({ images: s.images.filter((i) => i.id !== id) })),
      upsertNote: (n) => {
        const id = n.id ?? uid();
        set((s) => {
          const item: NoteItem = { id, title: n.title, content: n.content, updatedAt: Date.now() };
          const exists = s.notes.some((x) => x.id === id);
          return { notes: exists ? s.notes.map((x) => (x.id === id ? item : x)) : [item, ...s.notes] };
        });
        return id;
      },
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),

      // ---------- LEGACY CHAT ----------
      pushChat: (m) => set((s) => ({ chat: [...s.chat, m].slice(-80) })),
      updateChat: (id, patch) =>
        set((s) => ({ chat: s.chat.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      clearChat: () => set({ chat: [] }),

      // ---------- PIN / ENCRYPTION ----------
      enablePin: async (pin) => {
        const salt = C.genSalt();
        const key = await C.deriveKey(pin, salt);
        const hash = await C.sha256hex(pin + ':' + salt);
        const st = get();
        const newKeys: ApiKeyEntry[] = [];
        const unlocked: Record<string, string> = {};
        for (const k of st.keys) {
          const plain = k.key ?? st.unlockedKeys[k.id] ?? '';
          const { key: _drop, ...rest } = k;
          newKeys.push({ ...rest, keyEnc: await C.encryptWithKey(key, plain) });
          unlocked[k.id] = plain;
        }
        C.setSessionKey(key);
        set({ pin: { hash, salt }, keys: newKeys, unlockedKeys: unlocked, locked: false });
      },
      unlock: async (pin) => {
        const p = get().pin;
        if (!p) return true;
        const hash = await C.sha256hex(pin + ':' + p.salt);
        if (hash !== p.hash) return false;
        const key = await C.deriveKey(pin, p.salt);
        C.setSessionKey(key);
        const unlocked: Record<string, string> = {};
        for (const k of get().keys) {
          if (k.keyEnc) {
            try {
              unlocked[k.id] = await C.decryptWithKey(key, k.keyEnc);
            } catch {
              unlocked[k.id] = '';
            }
          }
        }
        set({ locked: false, unlockedKeys: unlocked });
        return true;
      },
      removePin: async (pin) => {
        const ok = await get().unlock(pin);
        if (!ok) return false;
        const st = get();
        const newKeys = st.keys.map((k) => {
          const { keyEnc: _e, ...rest } = k;
          return { ...rest, key: st.unlockedKeys[k.id] ?? '' } as ApiKeyEntry;
        });
        C.setSessionKey(null);
        set({ pin: undefined, keys: newKeys, locked: false });
        return true;
      },
      lockNow: () => {
        C.setSessionKey(null);
        set({ locked: true, unlockedKeys: {} });
      },

      // ---------- EXPORT / IMPORT ----------
      exportVault: () => {
        const s = get();
        const data = {
          app: 'ai-key-vault',
          version: 2,
          exportedAt: new Date().toISOString(),
          keys: s.keys.map((k) => ({ ...k, key: s.getKeyValue(k.id) })),
          customProviders: s.customProviders,
          customPlugins: s.customPlugins,
          pluginInstances: s.pluginInstances,
          mcpServers: s.mcpServers,
          agents: s.agents,
        teamRooms: s.teamRooms.slice(0, 20).map((r) => ({ ...r, messages: r.messages.slice(-120) })),
        activeTeamRoomId: s.activeTeamRoomId,
          notes: s.notes,
          settings: s.settings,
        };
        return JSON.stringify(data, null, 2);
      },
      importVault: (json) => {
        try {
          const d = JSON.parse(json);
          if (d.app !== 'ai-key-vault') return { ok: false, message: 'ไฟล์นี้ไม่ใช่ไฟล์ Haru AI' };
          const s = get();
          const provMap = new Map<string, string>();
          const newProviders = (d.customProviders ?? []).map((p: ProviderDef) => {
            const nid = 'custom-' + uid();
            provMap.set(p.id, nid);
            return { ...p, id: nid, custom: true };
          });
          const defMap = new Map<string, string>();
          const newDefs = (d.customPlugins ?? []).map((p: CustomPluginDef) => {
            const nid = uid();
            defMap.set(p.id, nid);
            return { ...p, id: nid };
          });
          const newKeys = (d.keys ?? []).map((k: ApiKeyEntry) => ({
            ...k,
            id: uid(),
            providerId: provMap.get(k.providerId) ?? k.providerId,
            key: k.key ?? '',
            keyEnc: undefined,
            createdAt: Date.now(),
          }));
          const newInstances = (d.pluginInstances ?? []).map((i: PluginInstance) => ({
            ...i,
            id: uid(),
            defId: defMap.get(i.defId) ?? i.defId,
          }));
          const newMcp = (d.mcpServers ?? []).map((m: McpServerEntry) => ({ ...m, id: uid(), createdAt: Date.now() }));
          set({
            customProviders: [...s.customProviders, ...newProviders],
            customPlugins: [...s.customPlugins, ...newDefs],
            keys: [...s.keys, ...newKeys],
            pluginInstances: [...s.pluginInstances, ...newInstances],
            mcpServers: [...s.mcpServers, ...newMcp],
            unlockedKeys: {
              ...s.unlockedKeys,
              ...Object.fromEntries(newKeys.map((k: ApiKeyEntry) => [k.id, k.key ?? ''])),
            },
          });
          const n = newKeys.length + newInstances.length + newMcp.length;
          return { ok: true, message: `นำเข้าสำเร็จ (${n} รายการ)` };
        } catch {
          return { ok: false, message: 'อ่านไฟล์ไม่สำเร็จ — รูปแบบไม่ถูกต้อง' };
        }
      },
      clearAll: () => {
        C.setSessionKey(null);
        set({
          keys: [], customProviders: [], customPlugins: [], pluginInstances: [],
          mcpServers: [], chat: [], conversations: [], activeConvId: null,
          agents: DEFAULT_AGENTS, runs: [], images: [], notes: [],
          pin: undefined, locked: false, unlockedKeys: {},
        });
      },
    }),
    {
      name: 'ai-key-vault-v1',
      // merge ลึก settings.agent เพื่อให้ผู้ใช้เดิมที่เคยบันทึก state เก่าไม่พัง
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<VaultStore>;
        return {
          ...current,
          ...p,
          settings: {
            ...current.settings,
            ...(p.settings ?? {}),
            agent: { ...DEFAULT_AGENT_SETTINGS, ...(p.settings?.agent ?? {}) },
          },
        };
      },
      partialize: (s) => ({
        keys: s.keys,
        customProviders: s.customProviders,
        customPlugins: s.customPlugins,
        pluginInstances: s.pluginInstances,
        mcpServers: s.mcpServers,
        settings: s.settings,
        pin: s.pin,
        chat: s.chat.slice(-60),
        conversations: s.conversations.slice(-40).map((c) => ({
          ...c,
          // ตัดรูป base64 ออกจากการบันทึก (ตัวการแล็กอันดับหนึ่ง) — รูปยังแสดงในแชทระหว่างเปิดแอป
          messages: c.messages.slice(-60).map((mm) => (mm.images ? { ...mm, images: undefined } : mm)),
        })),
        memories: s.memories,
        usage: s.usage,
        installedAt: s.installedAt,
        lastUpdateCheck: s.lastUpdateCheck,
        activeConvId: s.activeConvId,
        agents: s.agents,
        teamRooms: s.teamRooms.slice(0, 20).map((r) => ({ ...r, messages: r.messages.slice(-120) })),
        activeTeamRoomId: s.activeTeamRoomId,
        runs: s.runs.slice(0, 10).map((r) => ({ ...r, steps: r.steps.slice(-30), status: r.status === 'running' ? 'cancelled' : r.status })),
        images: s.images.slice(0, 24),
        notes: s.notes,
      }),
    },
  ),
);
