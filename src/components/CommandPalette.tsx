// ===== Command Palette — กด Ctrl+K หรือปุ่มค้นหา แล้วสั่งได้ทุกอย่างในไม่กี่ตัวอักษร =====
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot, FileJson, Image as ImageIcon, KeyRound, LayoutDashboard, Lock, MessageSquarePlus,
  MessagesSquare, Moon, Network, Plug, Search, Settings as SettingsIcon, Sun, Blocks,
} from 'lucide-react';
import type { PageId } from './ui';
import { useVault } from '../store';
import { useT } from '../i18n';

interface PaletteItem {
  id: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
  run: () => void;
}

export default function CommandPalette({ open, onClose, go }: { open: boolean; onClose: () => void; go: (p: PageId) => void }) {
  const t = useT();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const newConversation = useVault((s) => s.newConversation);
  const lockNow = useVault((s) => s.lockNow);

  useEffect(() => {
    if (open) {
      setQ('');
      setSel(0);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const goTo = (p: PageId) => () => { go(p); onClose(); };
    return [
      {
        id: 'newchat', icon: <MessageSquarePlus size={16} />,
        label: t('แชทใหม่', 'New chat'), hint: t('เริ่มบทสนทนาใหม่กับฮารุ', 'Start a fresh conversation with Haru'),
        run: () => { newConversation(); go('chat'); onClose(); },
      },
      { id: 'dash', icon: <LayoutDashboard size={16} />, label: t('ภาพรวม', 'Overview'), hint: 'Dashboard', run: goTo('dashboard') },
      { id: 'keys', icon: <KeyRound size={16} />, label: t('คลัง API Keys', 'API Keys'), hint: t('จัดการคีย์ทั้งหมด', 'Manage all keys'), run: goTo('keys') },
      { id: 'chat', icon: <MessagesSquare size={16} />, label: t('แชท AI', 'AI Chat'), hint: t('คุยกับฮารุ', 'Talk to Haru'), run: goTo('chat') },
      { id: 'agents', icon: <Bot size={16} />, label: t('เอเจนต์', 'Agents'), hint: t('โปรไฟล์เอเจนต์ + ประวัติการรัน', 'Agent profiles + run history'), run: goTo('agents') },
      { id: 'plugins', icon: <Blocks size={16} />, label: t('ปลั๊กอิน', 'Plugins'), hint: 'Marketplace', run: goTo('plugins') },
      { id: 'mcp', icon: <Network size={16} />, label: 'MCP', hint: t('เซิร์ฟเวอร์ + สิทธิ์เครื่องมือ', 'Servers + tool permissions'), run: goTo('mcp') },
      { id: 'github', icon: <FileJson size={16} />, label: 'GitHub Studio', hint: t('สร้างโปรเจกต์ด้วย AI', 'Build projects with AI'), run: goTo('githubstudio') },
      { id: 'image', icon: <ImageIcon size={16} />, label: 'Image Studio', hint: t('เจนภาพฟรีไม่ใช้คีย์', 'Free keyless images'), run: goTo('imagestudio') },
      { id: 'settings', icon: <SettingsIcon size={16} />, label: t('ตั้งค่า', 'Settings'), hint: t('PIN, เอเจนต์, ความจำ, อัปเดต', 'PIN, agent, memory, update'), run: goTo('settings') },
      {
        id: 'theme', icon: settings.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />,
        label: t('สลับธีม', 'Toggle theme'), hint: settings.theme === 'dark' ? 'Dark → Light' : 'Light → Dark',
        run: () => { setSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' }); onClose(); },
      },
      {
        id: 'lang', icon: <Plug size={16} />,
        label: t('สลับภาษา', 'Toggle language'), hint: settings.lang === 'th' ? 'TH → EN' : 'EN → TH',
        run: () => { setSettings({ lang: settings.lang === 'th' ? 'en' : 'th' }); onClose(); },
      },
      {
        id: 'lock', icon: <Lock size={16} />, label: t('ล็อกแอปตอนนี้', 'Lock app now'), hint: t('กลับไปหน้าใส่ PIN', 'Back to PIN screen'),
        run: () => { lockNow(); onClose(); },
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, settings, t]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return items;
    return items.filter((i) => (i.label + ' ' + i.hint).toLowerCase().includes(query));
  }, [items, q]);

  useEffect(() => { setSel(0); }, [q]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[105] flex items-start justify-center pt-[12vh] px-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60" onClick={onClose} />
          <motion.div
            initial={{ y: -16, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 340 }}
            className="relative w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl"
            style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center gap-2.5 px-4 py-3.5" style={{ borderBottom: '1px solid var(--border)' }}>
              <Search size={17} style={{ color: 'var(--acc2)' }} />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, filtered.length - 1)); }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
                  if (e.key === 'Enter') { filtered[sel]?.run(); }
                  if (e.key === 'Escape') onClose();
                }}
                placeholder={t('พิมพ์คำสั่ง... เช่น "แชทใหม่" หรือ "MCP"', 'Type a command... e.g. "new chat" or "MCP"')}
                className="flex-1 bg-transparent outline-none text-sm"
                style={{ color: 'var(--text)' }}
              />
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md" style={{ background: 'var(--card)', color: 'var(--text2)' }}>ESC</span>
            </div>
            <div className="max-h-[46vh] overflow-y-auto p-2">
              {filtered.length === 0 && (
                <div className="text-center text-xs py-8" style={{ color: 'var(--text2)' }}>{t('ไม่พบคำสั่งที่ค้นหา', 'No matching commands')}</div>
              )}
              {filtered.map((item, i) => (
                <button
                  key={item.id}
                  onClick={item.run}
                  onMouseEnter={() => setSel(i)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${i === sel ? 'btn-grad' : ''}`}
                >
                  <span className="shrink-0" style={i === sel ? undefined : { color: 'var(--acc2)' }}>{item.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium truncate">{item.label}</span>
                    <span className="block text-[11px] truncate" style={i === sel ? { opacity: 0.85 } : { color: 'var(--text2)' }}>{item.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
