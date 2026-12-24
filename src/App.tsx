import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Blocks, KeyRound, LayoutDashboard, MessagesSquare, Moon, Network,
  Settings as SettingsIcon, Sun,
} from 'lucide-react';
import { useVault } from './store';
import { useT } from './i18n';
import { ACCENTS } from './providers';
import { ToastProvider, type PageId } from './components/ui';
import LockScreen from './components/LockScreen';
import Dashboard from './pages/Dashboard';
import KeysPage from './pages/KeysPage';
import PluginsPage from './pages/PluginsPage';
import McpPage from './pages/McpPage';
import ChatPage from './pages/ChatPage';
import SettingsPage from './pages/SettingsPage';

const NAV: { id: PageId; icon: typeof LayoutDashboard; th: string; en: string }[] = [
  { id: 'dashboard', icon: LayoutDashboard, th: 'ภาพรวม', en: 'Overview' },
  { id: 'keys', icon: KeyRound, th: 'API Keys', en: 'API Keys' },
  { id: 'plugins', icon: Blocks, th: 'ปลั๊กอิน', en: 'Plugins' },
  { id: 'mcp', icon: Network, th: 'MCP', en: 'MCP' },
  { id: 'chat', icon: MessagesSquare, th: 'แชท AI', en: 'AI Chat' },
];

export default function App() {
  const t = useT();
  const [page, setPage] = useState<PageId>('dashboard');
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const locked = useVault((s) => s.locked);

  // apply theme / accent / lang
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    const a = ACCENTS[settings.accent] ?? ACCENTS.violet;
    root.style.setProperty('--acc1', a.a);
    root.style.setProperty('--acc2', a.b);
    root.lang = settings.lang;
  }, [settings]);

  // ล็อกอัตโนมัติทุกครั้งที่เปิดแอป ถ้าตั้ง PIN ไว้
  useEffect(() => {
    if (useVault.getState().pin) useVault.setState({ locked: true });
  }, []);

  const go = (p: PageId) => setPage(p);

  const pages: Record<PageId, JSX.Element> = {
    dashboard: <Dashboard go={go} />,
    keys: <KeysPage />,
    plugins: <PluginsPage />,
    mcp: <McpPage />,
    chat: <ChatPage go={go} />,
    settings: <SettingsPage />,
  };

  const Logo = ({ compact }: { compact?: boolean }) => (
    <div className="flex items-center gap-3">
      <img src="./icon.svg" alt="logo" className={compact ? 'w-8 h-8' : 'w-10 h-10'} />
      {!compact && (
        <div>
          <div className="font-bold leading-tight grad-text text-lg">AI Key Vault</div>
          <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
            Keys · Plugins · MCP · Chat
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
        {/* พื้นหลังตกแต่ง */}
        <div className="orb w-96 h-96 -top-32 -left-24" style={{ background: 'var(--acc1)' }} />
        <div className="orb w-96 h-96 top-1/3 -right-32" style={{ background: 'var(--acc2)' }} />
        <div className="orb w-80 h-80 -bottom-24 left-1/4" style={{ background: 'var(--acc1)', opacity: 0.2 }} />

        {locked ? (
          <LockScreen />
        ) : (
          <div className="relative z-10 flex">
            {/* ===== Sidebar (เดสก์ท็อป) ===== */}
            <aside className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0 p-5 gap-2">
              <div className="mb-4 px-2 pt-1">
                <Logo />
              </div>
              {NAV.map((n) => {
                const active = page === n.id;
                return (
                  <button
                    key={n.id}
                    onClick={() => go(n.id)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
                      active ? 'btn-grad' : 'hover:bg-white/5'
                    }`}
                    style={active ? undefined : { color: 'var(--text2)' }}
                  >
                    <n.icon size={18} /> {t(n.th, n.en)}
                  </button>
                );
              })}
              <div className="mt-auto space-y-3">
                <button
                  onClick={() => go('settings')}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition w-full ${
                    page === 'settings' ? 'btn-grad' : 'hover:bg-white/5'
                  }`}
                  style={page === 'settings' ? undefined : { color: 'var(--text2)' }}
                >
                  <SettingsIcon size={18} /> {t('ตั้งค่า', 'Settings')}
                </button>
                <div className="px-2 flex items-center justify-between">
                  {quickToggles}
                  <span className="text-[10px]" style={{ color: 'var(--text2)' }}>v1.0.0</span>
                </div>
              </div>
            </aside>

            {/* ===== เนื้อหาหลัก ===== */}
            <div className="flex-1 min-w-0">
              {/* Header (มือถือ) */}
              <header className="lg:hidden sticky top-0 z-40 glass border-x-0 border-t-0 rounded-none px-4 py-3 flex items-center justify-between" style={{ background: 'color-mix(in srgb, var(--bg) 80%, transparent)' }}>
                <Logo compact />
                <div className="font-bold grad-text">AI Key Vault</div>
                <div className="flex items-center gap-1.5">
                  {quickToggles}
                  <button onClick={() => go('settings')} className="p-2 rounded-lg glass">
                    <SettingsIcon size={15} />
                  </button>
                </div>
              </header>

              <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-12">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={page}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                  >
                    {pages[page]}
                  </motion.div>
                </AnimatePresence>
              </main>
            </div>

            {/* ===== Bottom Nav (มือถือ / APK) ===== */}
            <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 glass border-x-0 border-b-0 rounded-none safe-bottom" style={{ background: 'color-mix(in srgb, var(--bg) 88%, transparent)' }}>
              <div className="flex items-center justify-around px-2 py-2">
                {NAV.map((n) => {
                  const active = page === n.id;
                  return (
                    <button key={n.id} onClick={() => go(n.id)} className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition">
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
          </div>
        )}
      </div>
    </ToastProvider>
  );
}
