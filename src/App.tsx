// ===== Haru AI v4.0 — แชทเต็มจอ + ลิ้นชักจัดการบทสนทนา + ธีมดาวขยับ + น้องฮารุเดินเล่น =====
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot, Blocks, Check, Download, Github, Image as ImageIcon, KeyRound, LayoutDashboard, Lock,
  Menu, MessageSquarePlus, MessagesSquare, MoreHorizontal, Network, Pencil, Pin, Search as SearchIcon,
  Settings as SettingsIcon, Sun, Moon, Trash2, UserCircle2, UsersRound, X,
} from 'lucide-react';
import { useVault, uid } from './store';
import { useT } from './i18n';
import { ACCENTS } from './providers';
import { Spinner, ToastProvider, useToast, downloadFile, type PageId } from './components/ui';
import CommandPalette from './components/CommandPalette';
import { checkForUpdate } from './haruFeatures';
import LockScreen from './components/LockScreen';
import StarField from './components/StarField';
import MascotBuddy from './components/MascotBuddy';
import ThemePicker from './components/ThemePicker';
import AccountSheet, { GoogleG } from './components/AccountSheet';
import type { Conversation } from './types';

// โหลดหน้าแบบ lazy — เปิดแอปเร็วขึ้นมาก
const Dashboard = lazy(() => import('./pages/Dashboard'));
const KeysPage = lazy(() => import('./pages/KeysPage'));
const PluginsPage = lazy(() => import('./pages/PluginsPage'));
const McpPage = lazy(() => import('./pages/McpPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const TeamChatPage = lazy(() => import('./pages/TeamChatPage'));
const AgentsPage = lazy(() => import('./pages/AgentsPage'));
const GitHubStudioPage = lazy(() => import('./pages/GitHubStudioPage'));
const ImageStudioPage = lazy(() => import('./pages/ImageStudioPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

// แจ้งเตือนเมื่อมี APK เวอร์ชันใหม่ (เช็กวันละครั้ง เงียบ ๆ)
function UpdateNotifier() {
  const toast = useToast();
  const t = useT();
  useEffect(() => {
    const st = useVault.getState();
    if (Date.now() - st.lastUpdateCheck < 86400000) return;
    useVault.setState({ lastUpdateCheck: Date.now() });
    checkForUpdate(st.installedAt)
      .then((u) => { if (u.available) toast(t('มี Haru AI เวอร์ชันใหม่แล้ว — ดาวน์โหลดได้ที่หน้า Settings', 'A new Haru AI version is available — download it in Settings'), 'info'); })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

const NAV: { id: PageId; icon: typeof LayoutDashboard; th: string; en: string; group: number }[] = [
  { id: 'chat', icon: MessagesSquare, th: 'แชท AI', en: 'AI Chat', group: 0 },
  { id: 'team', icon: UsersRound, th: 'ทีม AI', en: 'AI Team', group: 0 },
  { id: 'dashboard', icon: LayoutDashboard, th: 'ภาพรวม', en: 'Overview', group: 0 },
  { id: 'agents', icon: Bot, th: 'เอเจนต์', en: 'Agents', group: 1 },
  { id: 'imagestudio', icon: ImageIcon, th: 'สตูดิโอภาพ', en: 'Image Studio', group: 1 },
  { id: 'githubstudio', icon: Github, th: 'GitHub Studio', en: 'GitHub Studio', group: 1 },
  { id: 'keys', icon: KeyRound, th: 'API Keys', en: 'API Keys', group: 2 },
  { id: 'plugins', icon: Blocks, th: 'ปลั๊กอิน', en: 'Plugins', group: 2 },
  { id: 'mcp', icon: Network, th: 'MCP', en: 'MCP', group: 2 },
  { id: 'settings', icon: SettingsIcon, th: 'ตั้งค่า', en: 'Settings', group: 2 },
];
const NAV_GROUPS: { th: string; en: string }[] = [
  { th: 'แชท & ผู้ช่วย', en: 'Chat & assistants' },
  { th: 'สร้างสรรค์ & เอเจนต์', en: 'Create & agents' },
  { th: 'เชื่อมต่อ & ตั้งค่า', en: 'Connections & settings' },
];

// ===== รายการบทสนทนาในลิ้นชัก: ค้นหา + กดค้าง/3 จุด (เปลี่ยนชื่อ/ปักหมุด/เลือกหลาย/ส่งออก/ลบ) =====
function RecentsSection({ go }: { go: (p: PageId) => void }) {
  const t = useT();
  const toast = useToast();
  const conversations = useVault((s) => s.conversations);
  const updateConversation = useVault((s) => s.updateConversation);
  const deleteConversation = useVault((s) => s.deleteConversation);
  const [q, setQ] = useState('');
  const [menuFor, setMenuFor] = useState<Conversation | null>(null);
  const [renaming, setRenaming] = useState<Conversation | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDel, setConfirmDel] = useState<Conversation | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    const filtered = kw
      ? conversations.filter((c) => c.title.toLowerCase().includes(kw) || c.messages.some((m) => m.content.toLowerCase().includes(kw)))
      : conversations;
    return [...filtered]
      .sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false) || b.updatedAt - a.updatedAt)
      .slice(0, 40);
  }, [conversations, q]);

  const toggleSel = (id: string) =>
    setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const exportConv = (c: Conversation) => {
    const md = `# ${c.title}\n\n` + c.messages.map((m) => `**${m.role === 'user' ? 'คุณ' : 'AI'}:**\n\n${m.content}`).join('\n\n---\n\n');
    downloadFile(`${c.title.replace(/[^\w\u0E00-\u0E7F -]/g, '').slice(0, 30) || 'chat'}.md`, md, 'text/markdown');
    toast(t('ส่งออกแชทแล้ว', 'Chat exported'));
  };

  const openMenu = (c: Conversation) => setMenuFor(c);
  const closeMenu = () => setMenuFor(null);

  if (conversations.length === 0) return null;

  return (
    <div className="px-2">
      <div className="px-3 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wide flex items-center justify-between" style={{ color: 'var(--text2)' }}>
        <span>{t('ล่าสุด', 'Recents')}</span>
        {conversations.length > 1 && (
          <button
            onClick={() => { setSelectMode((v) => !v); setSelected(new Set()); setConfirmBulk(false); }}
            className="text-[10px] px-2 py-0.5 rounded-md hover:bg-white/5"
            style={selectMode ? { color: 'var(--acc1)' } : undefined}
          >
            {selectMode ? t('ยกเลิก', 'Cancel') : t('เลือกหลายอัน', 'Select')}
          </button>
        )}
      </div>

      {conversations.length > 4 && (
        <div className="px-2 pb-1.5">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('ค้นหาบทสนทนา...', 'Search conversations...')}
            className="field !py-2 !text-xs w-full"
          />
        </div>
      )}

      {selectMode && (
        <div className="px-2 pb-1.5 flex items-center gap-1.5">
          <button
            onClick={() => setSelected(selected.size === list.length ? new Set() : new Set(list.map((c) => c.id)))}
            className="text-[10px] px-2 py-1 rounded-lg glass"
          >
            {selected.size === list.length ? t('ยกเลิกทั้งหมด', 'Select none') : t('เลือกทั้งหมด', 'Select all')}
          </button>
          <div className="flex-1" />
          {confirmBulk ? (
            <button
              onClick={() => { selected.forEach((id) => deleteConversation(id)); setSelected(new Set()); setConfirmBulk(false); setSelectMode(false); toast(t('ลบแล้ว', 'Deleted')); }}
              className="text-[10px] px-2 py-1 rounded-lg font-semibold"
              style={{ background: 'color-mix(in srgb, var(--err) 18%, transparent)', color: 'var(--err)' }}
            >
              {t(`ยืนยันลบ ${selected.size} แชท`, `Confirm delete ${selected.size}`)}
            </button>
          ) : (
            <button
              onClick={() => selected.size && setConfirmBulk(true)}
              className="text-[10px] px-2 py-1 rounded-lg flex items-center gap-1"
              style={{ color: selected.size ? 'var(--err)' : 'var(--text2)', border: '1px solid var(--border)' }}
            >
              <Trash2 size={10} /> {t(`ลบ (${selected.size})`, `Delete (${selected.size})`)}
            </button>
          )}
        </div>
      )}

      <div className="space-y-0.5 mb-3">
        {list.map((c) => (
          <div key={c.id} className="group relative flex items-center">
            <button
              onClick={() => {
                if (selectMode) { toggleSel(c.id); return; }
                useVault.setState({ activeConvId: c.id });
                go('chat');
              }}
              onContextMenu={(e) => { e.preventDefault(); if (!selectMode) openMenu(c); }}
              className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-white/5 transition"
              style={{ color: 'var(--text2)' }}
            >
              {selectMode ? (
                <span
                  className="w-4 h-4 rounded shrink-0 flex items-center justify-center"
                  style={{ border: '1.5px solid var(--border)', background: selected.has(c.id) ? 'var(--acc1)' : 'transparent' }}
                >
                  {selected.has(c.id) && <Check size={11} color="#fff" />}
                </span>
              ) : c.pinned ? (
                <Pin size={13} className="shrink-0" style={{ color: 'var(--acc1)' }} />
              ) : (
                <MessagesSquare size={13} className="shrink-0 opacity-70" />
              )}
              <span className="flex-1 min-w-0">
                <span className="truncate block text-[13px]">{c.title}</span>
                <span className="block text-[9px] opacity-70">
                  {new Date(c.updatedAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} · {c.messages.length} {t('ข้อความ', 'msgs')}
                </span>
              </span>
            </button>
            {!selectMode && (
              <button onClick={() => openMenu(c)} className="p-2 rounded-lg opacity-60 hover:opacity-100 hover:bg-white/5 transition shrink-0">
                <MoreHorizontal size={15} />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* เมนูจัดการบทสนทนา (กดค้าง / 3 จุด) */}
      <AnimatePresence>
        {menuFor && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="sheet-overlay !z-[98]" onClick={closeMenu} />
            <motion.div
              initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 320 }}
              className="sheet-panel !z-[99] max-w-md mx-auto"
            >
              <div className="sheet-grab" />
              <div className="text-sm font-semibold mb-3 truncate px-1">{menuFor.title}</div>
              <div className="space-y-1">
                {[
                  { icon: Pencil, label: t('เปลี่ยนชื่อ', 'Rename'), act: () => { setRenaming(menuFor); setRenameText(menuFor.title); closeMenu(); } },
                  { icon: Pin, label: menuFor.pinned ? t('เลิกปักหมุด', 'Unpin') : t('ปักหมุดไว้บนสุด', 'Pin to top'), act: () => { updateConversation(menuFor.id, { pinned: !menuFor.pinned }); closeMenu(); } },
                  { icon: Download, label: t('ส่งออกเป็นไฟล์ Markdown', 'Export as Markdown'), act: () => { exportConv(menuFor); closeMenu(); } },
                  { icon: Check, label: t('เลือกหลายอันเพื่อลบ', 'Select multiple'), act: () => { setSelectMode(true); setSelected(new Set([menuFor.id])); closeMenu(); } },
                  { icon: Trash2, label: t('ลบแชทนี้', 'Delete this chat'), danger: true, act: () => { setConfirmDel(menuFor); closeMenu(); } },
                ].map((a) => (
                  <button
                    key={a.label}
                    onClick={a.act}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm hover:bg-white/5 transition"
                    style={'danger' in a && a.danger ? { color: 'var(--err)' } : undefined}
                  >
                    <a.icon size={16} /> {a.label}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* เปลี่ยนชื่อ */}
      <AnimatePresence>
        {renaming && (
          <div className="fixed inset-0 z-[99] flex items-center justify-center px-6" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={() => setRenaming(null)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass rounded-2xl p-4 w-full max-w-sm" style={{ background: 'var(--card-solid)' }} onClick={(e) => e.stopPropagation()}>
              <div className="text-sm font-semibold mb-2">{t('เปลี่ยนชื่อบทสนทนา', 'Rename conversation')}</div>
              <input value={renameText} onChange={(e) => setRenameText(e.target.value)} className="field w-full" autoFocus onKeyDown={(e) => { if (e.key === 'Enter' && renameText.trim()) { updateConversation(renaming.id, { title: renameText.trim() }); setRenaming(null); } }} />
              <div className="flex gap-2 mt-3 justify-end">
                <button onClick={() => setRenaming(null)} className="px-4 py-2 rounded-xl text-xs" style={{ color: 'var(--text2)' }}>{t('ยกเลิก', 'Cancel')}</button>
                <button onClick={() => { if (renameText.trim()) { updateConversation(renaming.id, { title: renameText.trim() }); setRenaming(null); } }} className="px-4 py-2 rounded-xl text-xs btn-grad font-semibold">{t('บันทึก', 'Save')}</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ยืนยันลบทีละอัน */}
      <AnimatePresence>
        {confirmDel && (
          <div className="fixed inset-0 z-[99] flex items-center justify-center px-6" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={() => setConfirmDel(null)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass rounded-2xl p-4 w-full max-w-sm" style={{ background: 'var(--card-solid)' }} onClick={(e) => e.stopPropagation()}>
              <div className="text-sm font-semibold mb-1">{t('ลบแชทนี้?', 'Delete this chat?')}</div>
              <div className="text-xs mb-3" style={{ color: 'var(--text2)' }}>{confirmDel.title}</div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setConfirmDel(null)} className="px-4 py-2 rounded-xl text-xs" style={{ color: 'var(--text2)' }}>{t('ยกเลิก', 'Cancel')}</button>
                <button onClick={() => { deleteConversation(confirmDel.id); setConfirmDel(null); toast(t('ลบแล้ว', 'Deleted')); }} className="px-4 py-2 rounded-xl text-xs font-semibold" style={{ background: 'color-mix(in srgb, var(--err) 18%, transparent)', color: 'var(--err)' }}>{t('ลบเลย', 'Delete')}</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  const t = useT();
  const [page, setPage] = useState<PageId>('chat'); // แชทเป็นหน้าหลัก เปิดมาเจอฮารุเลย
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((v) => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const locked = useVault((s) => s.locked);
  const conversations = useVault((s) => s.conversations);
  const pin = useVault((s) => s.pin);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    const a = ACCENTS[settings.accent] ?? ACCENTS.violet;
    root.style.setProperty('--acc1', a.a);
    root.style.setProperty('--acc2', a.b);
    root.lang = settings.lang;
  }, [settings]);

  useEffect(() => {
    if (useVault.getState().pin) useVault.setState({ locked: true });
  }, []);

  // ----- สำรองอัตโนมัติวันละครั้งในเครื่อง (กันข้อมูลหาย) -----
  useEffect(() => {
    if (locked) return;
    const st = useVault.getState();
    if (Date.now() - st.settings.autoBackupAt < 20 * 3600 * 1000) return;
    if (st.conversations.length === 0 && st.keys.length === 0) return;
    const tm = window.setTimeout(() => {
      try {
        localStorage.setItem('haru.autobackup', useVault.getState().exportVault());
        setSettings({ autoBackupAt: Date.now() });
      } catch { /* พื้นที่ไม่พอ — ข้าม */ }
    }, 4000);
    return () => window.clearTimeout(tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  const go = useCallback((p: PageId) => {
    setPage(p);
    setDrawerOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const pages: Record<PageId, JSX.Element> = {
    dashboard: <Dashboard go={go} />,
    keys: <KeysPage />,
    plugins: <PluginsPage />,
    mcp: <McpPage />,
    chat: <ChatPage go={go} />,
    team: <TeamChatPage />,
    agents: <AgentsPage />,
    githubstudio: <GitHubStudioPage go={go} />,
    imagestudio: <ImageStudioPage />,
    settings: <SettingsPage />,
  };

  const currentNav = NAV.find((n) => n.id === page);
  const showThemePicker = !locked && !settings.themePicked;

  return (
    <ToastProvider>
      <div className={`min-h-screen relative ${settings.bgEffect === 'glow' ? 'bg-glow' : ''}`}>
        {settings.bgEffect === 'stars' && settings.theme === 'dark' && <StarField />}
        <UpdateNotifier />
        <CommandPalette open={paletteOpen && !locked} onClose={() => setPaletteOpen(false)} go={go} />
        {locked ? (
          <LockScreen />
        ) : (
          <div className="relative z-10">
            {/* ===== Header บางเฉียบ: 3 ขีดซ้าย + ชื่อหน้า + ปุ่มลัด ===== */}
            <header
              className="sticky top-0 z-40 px-3 py-2.5 flex items-center gap-2"
              style={{ background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}
            >
              <button onClick={() => setDrawerOpen(true)} className="p-2.5 rounded-xl hover:bg-white/5 transition" title={t('เมนู', 'Menu')}>
                <Menu size={20} />
              </button>
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <img src="./img/app-icon.png" alt="" className="w-6 h-6 rounded-[30%]" />
                <span className="font-bold text-sm truncate">{currentNav ? t(currentNav.th, currentNav.en) : 'Haru AI'}</span>
              </div>
              <button onClick={() => setPaletteOpen(true)} className="p-2.5 rounded-xl hover:bg-white/5 transition" title={t('ค้นหาคำสั่ง (Ctrl+K)', 'Command palette (Ctrl+K)')}>
                <SearchIcon size={17} />
              </button>
              <button
                onClick={() => setSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
                className="p-2.5 rounded-xl hover:bg-white/5 transition"
                title={t('สลับธีม', 'Toggle theme')}
              >
                {settings.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </header>

            {/* ===== เนื้อหาเต็มจอ — หน้าแชทไม่ต้องเลื่อนทั้งหน้า ===== */}
            {page === 'chat' ? (
              <main className="h-[calc(100dvh-53px)] px-3 pt-2 pb-2">
                <Suspense fallback={<div className="py-24 flex justify-center"><Spinner size={26} /></div>}>
                  {pages[page]}
                </Suspense>
              </main>
            ) : (
              <main className="max-w-4xl mx-auto px-4 pt-4 pb-10">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={page}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                  >
                    <Suspense fallback={<div className="py-24 flex justify-center"><Spinner size={26} /></div>}>
                      {pages[page]}
                    </Suspense>
                  </motion.div>
                </AnimatePresence>
              </main>
            )}

            {/* ===== ลิ้นชักเมนู 3 ขีด (สไตล์ Claude) ===== */}
            <AnimatePresence>
              {drawerOpen && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-[95] bg-black/60"
                    onClick={() => setDrawerOpen(false)}
                  />
                  <motion.aside
                    initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }}
                    transition={{ type: 'spring', damping: 32, stiffness: 350 }}
                    className="fixed left-0 top-0 bottom-0 z-[96] w-[290px] max-w-[85vw] flex flex-col"
                    style={{ background: 'var(--bg2)', borderRight: '1px solid var(--border)' }}
                  >
                    {/* แบรนด์ */}
                    <div className="flex items-center gap-2.5 px-4 pt-5 pb-4">
                      <img src="./img/app-icon.png" alt="" className="w-9 h-9 rounded-[30%]" />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold grad-text leading-tight">Haru AI</div>
                        <div className="text-[10px]" style={{ color: 'var(--text2)' }}>v6.0.1 · {t('ผู้ช่วย AI ส่วนตัว', 'Personal AI')}</div>
                      </div>
                      <button onClick={() => setDrawerOpen(false)} className="p-2 rounded-xl hover:bg-white/5 transition"><X size={16} /></button>
                    </div>

                    {/* แชทใหม่ */}
                    <div className="px-4 pb-3">
                      <button
                        onClick={() => { useVault.getState().newConversation(); go('chat'); }}
                        className="w-full btn-grad rounded-2xl px-4 py-3 text-sm font-semibold flex items-center justify-center gap-2"
                      >
                        <MessageSquarePlus size={16} /> {t('แชทใหม่', 'New chat')}
                      </button>
                    </div>

                    {/* ล่าสุด — จัดการได้เต็มรูปแบบ */}
                    <div className="flex-1 min-h-0 overflow-y-auto">
                      <RecentsSection go={go} />

                      {/* เมนูทั้งหมด — จัดกลุ่มเป็นระเบียบ พร้อมหัวข้อแต่ละหมวด */}
                      <div className="px-2 pb-2">
                        {NAV_GROUPS.map((g, gi) => (
                          <div key={gi}>
                            <div className="px-3 pt-2.5 pb-1.5 section-title">
                              {t(g.th, g.en)}
                            </div>
                            <div className="space-y-0.5">
                              {NAV.filter((n) => n.group === gi).map((n) => {
                                const active = page === n.id;
                                return (
                                  <button
                                    key={n.id}
                                    onClick={() => go(n.id)}
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition press ${active ? 'btn-grad font-semibold' : 'hover:bg-white/5'}`}
                                    style={active ? undefined : { color: 'var(--text2)' }}
                                  >
                                    <n.icon size={16} className="shrink-0" />
                                    <span className="flex-1 text-left">{t(n.th, n.en)}</span>
                                    {active && <span className="w-1.5 h-1.5 rounded-full bg-white/90 shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* ท้ายลิ้นชัก: บัญชี/ล็อกอิน Google + ภาษา + ล็อกแอป */}
                    <div className="px-3 py-3 flex items-center gap-2" style={{ borderTop: '1px solid var(--border)' }}>
                      {settings.profileName ? (
                        <button onClick={() => { setAccountOpen(true); setDrawerOpen(false); }} className="flex-1 min-w-0 flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 hover:bg-white/5 transition text-left">
                          <span className="w-9 h-9 rounded-full btn-grad flex items-center justify-center text-white text-xs font-bold shrink-0">
                            {settings.profileName.slice(0, 2)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold truncate">{settings.profileName}</span>
                            <span className="block text-[9px] truncate" style={{ color: 'var(--text2)' }}>{settings.profileEmail}</span>
                          </span>
                        </button>
                      ) : (
                        <button
                          onClick={() => { setAccountOpen(true); setDrawerOpen(false); }}
                          className="flex-1 min-w-0 flex items-center gap-2.5 rounded-xl px-2.5 py-2 hover:bg-white/5 transition text-left"
                          style={{ border: '1px solid var(--border)' }}
                        >
                          <GoogleG size={18} />
                          <span className="text-xs font-semibold truncate">{t('เข้าสู่ระบบด้วย Google (เลือกจากบัญชีในเครื่อง)', 'Sign in with Google (pick from device)')}</span>
                        </button>
                      )}
                      <button
                        onClick={() => setSettings({ lang: settings.lang === 'th' ? 'en' : 'th' })}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-white/5 transition shrink-0"
                        style={{ border: '1px solid var(--border)' }}
                      >
                        {settings.lang === 'th' ? 'TH' : 'EN'}
                      </button>
                      {pin && (
                        <button onClick={() => { useVault.getState().lockNow(); setDrawerOpen(false); }} className="p-2 rounded-lg hover:bg-white/5 transition shrink-0" title={t('ล็อกแอป', 'Lock app')}>
                          <Lock size={15} />
                        </button>
                      )}
                    </div>
                  </motion.aside>
                </>
              )}
            </AnimatePresence>

            {/* น้องฮารุเดินเล่น */}
            <MascotBuddy />

            {/* บัญชี Haru AI */}
            <AnimatePresence>
              {accountOpen && <AccountSheet onClose={() => setAccountOpen(false)} go={go} />}
            </AnimatePresence>

            {/* เลือกธีมต้อนรับเข้าแอปครั้งแรก */}
            {showThemePicker && <ThemePicker />}
          </div>
        )}
      </div>
    </ToastProvider>
  );
}
