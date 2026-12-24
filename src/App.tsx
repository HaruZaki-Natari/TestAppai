// ===== Haru AI v3.1 — โครงใหม่: แชทเต็มจอ + ลิ้นชักเมนู 3 ขีดซ้ายสไตล์ Claude (โทนเข้มพรีเมี่ยม) =====
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot, Blocks, Github, Image as ImageIcon, KeyRound, LayoutDashboard, Lock, Menu,
  MessageSquarePlus, MessagesSquare, Moon, Network, Search as SearchIcon,
  Settings as SettingsIcon, Sun, X,
} from 'lucide-react';
import { useVault } from './store';
import { useT } from './i18n';
import { ACCENTS } from './providers';
import { Spinner, ToastProvider, useToast, type PageId } from './components/ui';
import CommandPalette from './components/CommandPalette';
import { checkForUpdate } from './haruFeatures';
import LockScreen from './components/LockScreen';

// โหลดหน้าแบบ lazy — เปิดแอปเร็วขึ้นมาก
const Dashboard = lazy(() => import('./pages/Dashboard'));
const KeysPage = lazy(() => import('./pages/KeysPage'));
const PluginsPage = lazy(() => import('./pages/PluginsPage'));
const McpPage = lazy(() => import('./pages/McpPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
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

const NAV: { id: PageId; icon: typeof LayoutDashboard; th: string; en: string }[] = [
  { id: 'chat', icon: MessagesSquare, th: 'แชท AI', en: 'AI Chat' },
  { id: 'dashboard', icon: LayoutDashboard, th: 'ภาพรวม', en: 'Overview' },
  { id: 'keys', icon: KeyRound, th: 'API Keys', en: 'API Keys' },
  { id: 'agents', icon: Bot, th: 'เอเจนต์', en: 'Agents' },
  { id: 'imagestudio', icon: ImageIcon, th: 'สตูดิโอภาพ', en: 'Image Studio' },
  { id: 'githubstudio', icon: Github, th: 'GitHub Studio', en: 'GitHub Studio' },
  { id: 'plugins', icon: Blocks, th: 'ปลั๊กอิน', en: 'Plugins' },
  { id: 'mcp', icon: Network, th: 'MCP', en: 'MCP' },
  { id: 'settings', icon: SettingsIcon, th: 'ตั้งค่า', en: 'Settings' },
];

export default function App() {
  const t = useT();
  const [page, setPage] = useState<PageId>('chat'); // แชทเป็นหน้าหลัก เปิดมาเจอฮารุเลย
  const [drawerOpen, setDrawerOpen] = useState(false);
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
    agents: <AgentsPage />,
    githubstudio: <GitHubStudioPage go={go} />,
    imagestudio: <ImageStudioPage />,
    settings: <SettingsPage />,
  };

  const currentNav = NAV.find((n) => n.id === page);

  return (
    <ToastProvider>
      <div className="min-h-screen relative">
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
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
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
                        <div className="text-[10px]" style={{ color: 'var(--text2)' }}>v3.1.0 · {t('ผู้ช่วย AI ส่วนตัว', 'Personal AI')}</div>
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

                    {/* เล่นล่าสุด */}
                    <div className="px-2 flex-1 min-h-0 overflow-y-auto">
                      {conversations.length > 0 && (
                        <>
                          <div className="px-3 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text2)' }}>
                            {t('ล่าสุด', 'Recents')}
                          </div>
                          <div className="space-y-0.5 mb-3">
                            {conversations.slice(0, 8).map((c) => (
                              <button
                                key={c.id}
                                onClick={() => { useVault.setState({ activeConvId: c.id }); go('chat'); }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-[13px] hover:bg-white/5 transition"
                                style={{ color: 'var(--text2)' }}
                              >
                                <MessagesSquare size={13} className="shrink-0 opacity-70" />
                                <span className="truncate">{c.title}</span>
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      {/* เมนูทั้งหมด */}
                      <div className="px-3 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text2)' }}>
                        {t('ทุกอย่างในแอป', 'Everything')}
                      </div>
                      <div className="space-y-0.5">
                        {NAV.map((n) => {
                          const active = page === n.id;
                          return (
                            <button
                              key={n.id}
                              onClick={() => go(n.id)}
                              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${active ? 'btn-grad font-semibold' : 'hover:bg-white/5'}`}
                              style={active ? undefined : { color: 'var(--text2)' }}
                            >
                              <n.icon size={16} className="shrink-0" />
                              {t(n.th, n.en)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* ท้ายลิ้นชัก: ฮารุ + ปุ่มลัด */}
                    <div className="px-4 py-3 flex items-center gap-2" style={{ borderTop: '1px solid var(--border)' }}>
                      <img src="./img/haru-sleep.png" alt="" className="w-9 h-9 rounded-xl object-cover" />
                      <div className="flex-1 min-w-0 text-[10px] leading-tight" style={{ color: 'var(--text2)' }}>
                        {t('ฮารุพร้อมช่วยเสมอ', 'Haru is always here')}
                      </div>
                      <button
                        onClick={() => setSettings({ lang: settings.lang === 'th' ? 'en' : 'th' })}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-white/5 transition"
                        style={{ border: '1px solid var(--border)' }}
                      >
                        {settings.lang === 'th' ? 'TH' : 'EN'}
                      </button>
                      {pin && (
                        <button onClick={() => { useVault.getState().lockNow(); setDrawerOpen(false); }} className="p-2 rounded-lg hover:bg-white/5 transition" title={t('ล็อกแอป', 'Lock app')}>
                          <Lock size={15} />
                        </button>
                      )}
                    </div>
                  </motion.aside>
                </>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </ToastProvider>
  );
}
