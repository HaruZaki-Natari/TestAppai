import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot, Blocks, Github, Grid3x3, Image as ImageIcon, KeyRound, LayoutDashboard,
  MessagesSquare, Moon, Network, Search as SearchIcon, Settings as SettingsIcon, Sun,
} from 'lucide-react';
import { useVault } from './store';
import { useT } from './i18n';
import { ACCENTS } from './providers';
import { Modal, Spinner, ToastProvider, useToast, type PageId } from './components/ui';
import CommandPalette from './components/CommandPalette';
import { checkForUpdate } from './haruFeatures';
import LockScreen from './components/LockScreen';

// โหลดหน้าแบบ lazy — เปิดแอปเร็วขึ้นมาก (แต่ละหน้าโหลดเมื่อเปิดใช้จริงเท่านั้น)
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
  { id: 'dashboard', icon: LayoutDashboard, th: 'ภาพรวม', en: 'Overview' },
  { id: 'keys', icon: KeyRound, th: 'API Keys', en: 'API Keys' },
  { id: 'chat', icon: MessagesSquare, th: 'แชท AI', en: 'AI Chat' },
  { id: 'agents', icon: Bot, th: 'เอเจนต์', en: 'Agents' },
  { id: 'plugins', icon: Blocks, th: 'ปลั๊กอิน', en: 'Plugins' },
  { id: 'mcp', icon: Network, th: 'MCP', en: 'MCP' },
  { id: 'githubstudio', icon: Github, th: 'GitHub Studio', en: 'GitHub Studio' },
  { id: 'imagestudio', icon: ImageIcon, th: 'สตูดิโอภาพ', en: 'Image Studio' },
];

const BOTTOM_NAV: PageId[] = ['dashboard', 'keys', 'chat', 'agents', 'plugins'];

export default function App() {
  const t = useT();
  const [page, setPage] = useState<PageId>('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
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

  const go = (p: PageId) => {
    setPage(p);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  };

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
  // (หน้าทั้งหมดโหลดแบบ lazy — เปิดแอปเร็วขึ้นมาก)

  const Logo = ({ compact }: { compact?: boolean }) => (
    <div className="flex items-center gap-3">
      <img src="./img/app-icon.png" alt="logo" className={`${compact ? 'w-8 h-8' : 'w-10 h-10'} rounded-[30%] shadow-lg`} />
      {!compact && (
        <div>
          <div className="font-bold leading-tight grad-text text-lg">Haru AI</div>
          <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
            ผู้ช่วย AI ส่วนตัว · Keys · Agents
          </div>
        </div>
      )}
    </div>
  );

  const quickToggles = (
    <div className="flex items-center gap-1">
      <button
        onClick={() => setSettings({ lang: settings.lang === 'th' ? 'en' : 'th' })}
        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold glass hover:border-[var(--acc1)] transition"
        title="ภาษา / Language"
      >
        {settings.lang === 'th' ? 'TH' : 'EN'}
      </button>
      <button
        onClick={() => setSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
        className="p-2 rounded-lg glass hover:border-[var(--acc1)] transition"
        title={t('สลับธีม', 'Toggle theme')}
      >
        {settings.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
      </button>
    </div>
  );

  return (
    <ToastProvider>
      <div className="min-h-screen relative overflow-x-hidden">
        <div className="orb w-80 h-80 -top-28 -left-20" style={{ background: 'var(--acc1)' }} />
        <div className="orb w-80 h-80 top-1/3 -right-28" style={{ background: 'var(--acc2)' }} />
        <div className="orb w-72 h-72 -bottom-20 left-1/4" style={{ background: 'var(--acc1)', opacity: 0.14 }} />

        <UpdateNotifier />
        <CommandPalette open={paletteOpen && !locked} onClose={() => setPaletteOpen(false)} go={go} />
        {locked ? (
          <LockScreen />
        ) : (
          <div className="relative z-10 flex">
            {/* ===== Sidebar (เดสก์ท็อป) ===== */}
            <aside className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0 p-5 gap-1">
              <div className="mb-4 px-2 pt-1">
                <Logo />
              </div>
              {NAV.map((n) => {
                const active = page === n.id;
                return (
                  <button
                    key={n.id}
                    onClick={() => go(n.id)}
                    className={`relative flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active ? '' : 'hover:bg-white/5'
                    }`}
                    style={active ? undefined : { color: 'var(--text2)' }}
                  >
                    {active && (
                      <motion.div
                        layoutId="navPill"
                        className="absolute inset-0 rounded-xl btn-grad"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      />
                    )}
                    <span className={`relative z-10 flex items-center gap-3 ${active ? 'text-white' : ''}`}>
                      <n.icon size={17} /> {t(n.th, n.en)}
                    </span>
                  </button>
                );
              })}
              <div className="mt-auto space-y-3">
                <button
                  onClick={() => go('settings')}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition w-full ${
                    page === 'settings' ? 'btn-grad' : 'hover:bg-white/5'
                  }`}
                  style={page === 'settings' ? undefined : { color: 'var(--text2)' }}
                >
                  <SettingsIcon size={17} /> {t('ตั้งค่า', 'Settings')}
                </button>
                <div className="px-2 flex items-center justify-between">
                  {quickToggles}
                  <span className="text-[10px]" style={{ color: 'var(--text2)' }}>v3.0.0</span>
                </div>
              </div>
            </aside>

            {/* ===== เนื้อหาหลัก ===== */}
            <div className="flex-1 min-w-0">
              <header className="lg:hidden sticky top-0 z-40 glass border-x-0 border-t-0 rounded-none px-4 py-3 flex items-center justify-between" style={{ background: 'color-mix(in srgb, var(--bg) 82%, transparent)' }}>
                <Logo compact />
                <div className="font-bold grad-text">Haru AI</div>
                <div className="flex items-center gap-1.5">
                  {quickToggles}
                  <button onClick={() => setPaletteOpen(true)} className="p-2 rounded-lg glass" title={t('ค้นหาคำสั่ง (Ctrl+K)', 'Command palette (Ctrl+K)')}>
                    <SearchIcon size={15} />
                  </button>
                  <button onClick={() => setMenuOpen(true)} className="p-2 rounded-lg glass" title={t('เมนูทั้งหมด', 'All pages')}>
                    <Grid3x3 size={15} />
                  </button>
                </div>
              </header>

              <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-12">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={page}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                  >
                    <Suspense fallback={<div className="py-24 flex justify-center"><Spinner size={26} /></div>}>
                      {pages[page]}
                    </Suspense>
                  </motion.div>
                </AnimatePresence>
              </main>
            </div>

            {/* ===== Bottom Nav (มือถือ / APK) ===== */}
            <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 glass border-x-0 border-b-0 rounded-none safe-bottom" style={{ background: 'color-mix(in srgb, var(--bg) 88%, transparent)' }}>
              <div className="flex items-center justify-around px-2 py-2">
                {BOTTOM_NAV.map((id) => {
                  const n = NAV.find((x) => x.id === id)!;
                  const active = page === n.id;
                  return (
                    <button key={n.id} onClick={() => go(n.id)} className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition">
                      <div className={`p-1.5 rounded-xl transition ${active ? 'btn-grad' : ''}`} style={active ? undefined : { color: 'var(--text2)' }}>
                        <n.icon size={18} />
                      </div>
                      <span className="text-[10px] font-medium" style={{ color: active ? 'var(--text)' : 'var(--text2)' }}>
                        {t(n.th, n.en)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* ===== เมนูทั้งหมด (มือถือ) ===== */}
            <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title={t('ไปที่หน้า...', 'Go to...')}>
              <div className="grid grid-cols-3 gap-2.5">
                {[...NAV, { id: 'settings' as PageId, icon: SettingsIcon, th: 'ตั้งค่า', en: 'Settings' }].map((n) => (
                  <button
                    key={n.id}
                    onClick={() => go(n.id)}
                    className={`rounded-2xl p-4 flex flex-col items-center gap-2 text-xs font-medium transition ${page === n.id ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
                  >
                    <n.icon size={20} />
                    {t(n.th, n.en)}
                  </button>
                ))}
              </div>
            </Modal>
          </div>
        )}
      </div>
    </ToastProvider>
  );
}
