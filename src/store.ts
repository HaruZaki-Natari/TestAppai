// ===== Zustand store: เก็บข้อมูลทั้งหมดลง localStorage อัตโนมัติ =====
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ApiKeyEntry, ChatMessage, CustomPluginDef, McpServerEntry,
  PluginInstance, ProviderDef, Settings,
} from './types';
import { PROVIDERS } from './providers';
import * as C from './crypto';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const providerById = (id: string, customProviders: ProviderDef[]): ProviderDef | undefined =>
  PROVIDERS.find((p) => p.id === id) || customProviders.find((p) => p.id === id);

interface VaultStore {
  keys: ApiKeyEntry[];
  customProviders: ProviderDef[];
  customPlugins: CustomPluginDef[];
  pluginInstances: PluginInstance[];
  mcpServers: McpServerEntry[];
  settings: Settings;
  chat: ChatMessage[];
  pin?: { hash: string; salt: string };
  locked: boolean;
  unlockedKeys: Record<string, string>; // id -> plaintext (อยู่ในหน่วยความจำเท่านั้น)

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
  pushChat: (m: ChatMessage) => void;
  updateChat: (id: string, patch: Partial<ChatMessage>) => void;
  clearChat: () => void;

  enablePin: (pin: string) => Promise<void>;
  unlock: (pin: string) => Promise<boolean>;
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
      settings: { lang: 'th', theme: 'dark', accent: 'violet' },
      chat: [],
      pin: undefined,
      locked: false,
      unlockedKeys: {},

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
        let extra: Partial<ApiKeyEntry> = { ...patch };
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

      // ---------- SETTINGS / CHAT ----------
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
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
          version: 1,
          exportedAt: new Date().toISOString(),
          keys: s.keys.map((k) => ({ ...k, key: s.getKeyValue(k.id) })),
          customProviders: s.customProviders,
          customPlugins: s.customPlugins,
          pluginInstances: s.pluginInstances,
          mcpServers: s.mcpServers,
          settings: s.settings,
        };
        return JSON.stringify(data, null, 2);
      },
      importVault: (json) => {
        try {
          const d = JSON.parse(json);
          if (d.app !== 'ai-key-vault') return { ok: false, message: 'ไฟล์นี้ไม่ใช่ไฟล์ AI Key Vault' };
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
          mcpServers: [], chat: [], pin: undefined, locked: false, unlockedKeys: {},
        });
      },
    }),
    {
      name: 'ai-key-vault-v1',
      partialize: (s) => ({
        keys: s.keys,
        customProviders: s.customProviders,
        customPlugins: s.customPlugins,
        pluginInstances: s.pluginInstances,
        mcpServers: s.mcpServers,
        settings: s.settings,
        pin: s.pin,
        chat: s.chat.slice(-60),
      }),
    },
  ),
);
