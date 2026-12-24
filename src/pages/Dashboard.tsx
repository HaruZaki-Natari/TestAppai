import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Blocks, KeyRound, MessagesSquare, Network, ShieldCheck, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import { useVault } from '../store';
import { useT } from '../i18n';
import { PROVIDERS } from '../providers';
import { Btn, Card, SectionTitle, type PageId } from '../components/ui';

export default function Dashboard({ go }: { go: (p: PageId) => void }) {
  const t = useT();
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const pluginInstances = useVault((s) => s.pluginInstances);
  const mcpServers = useVault((s) => s.mcpServers);
  const pin = useVault((s) => s.pin);
  const settings = useVault((s) => s.settings);

  const allProviders = useMemo(() => [...PROVIDERS, ...customProviders], [customProviders]);
  const okCount = keys.filter((k) => k.lastTest?.ok).length;
  const favCount = keys.filter((k) => k.favorite).length;

  const stats = [
    { icon: KeyRound, label: t('API Keys ในคลัง', 'API Keys'), value: keys.length, sub: t(`ใช้ได้ ${okCount} · บันทึก ${favCount}`, `${okCount} verified · ${favCount} favorites`), page: 'keys' as PageId },
    { icon: Blocks, label: t('ปลั๊กอินที่ต่อ', 'Plugins'), value: pluginInstances.length, sub: t('GitHub และอื่น ๆ', 'GitHub & more'), page: 'plugins' as PageId },
    { icon: Network, label: t('MCP Servers', 'MCP Servers'), value: mcpServers.length, sub: t('Model Context Protocol', 'Model Context Protocol'), page: 'mcp' as PageId },
    { icon: MessagesSquare, label: t('ข้อความแชท', 'Chat messages'), value: 0, sub: t('พร้อมคุยกับ AI', 'Ready to chat'), page: 'chat' as PageId },
  ];
  const chatCount = useVault((s) => s.chat.length);
  stats[3].value = chatCount;

  return (
    <div className="space-y-5">
      {/* ===== Hero ===== */}
      <motion.div
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl p-6 sm:p-8 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--acc1) 28%, transparent), color-mix(in srgb, var(--acc2) 22%, transparent))', border: '1px solid var(--border)' }}
      >
        <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full floaty" style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--acc2) 40%, transparent), transparent 70%)' }} />
        <div className="flex items-center gap-2 text-xs font-medium mb-2" style={{ color: 'var(--text2)' }}>
          <Sparkles size={14} /> AI KEY VAULT · v1.0.0
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold leading-snug">
          {t('สวัสดี 👋 คลัง AI ของคุณ', 'Hello 👋 Your AI Vault')} <br />
          <span className="grad-text">{t('พร้อมใช้งานแล้ว', 'is ready to go')}</span>
        </h1>
        <p className="text-sm mt-2 max-w-lg" style={{ color: 'var(--text2)' }}>
          {t(
            'เก็บ API Key ของ AI ทุกค่ายไว้ในที่เดียว ต่อปลั๊กอินอย่าง GitHub เพิ่มปลั๊กอินเอง เชื่อมต่อ MCP และแชทกับ AI ได้ในแอปเดียว — ข้อมูลทั้งหมดเก็บในเครื่องคุณ 100%',
            'All your AI API keys in one place. Connect plugins like GitHub, build your own, hook up MCP servers and chat with AI — everything stays on your device.',
          )}
        </p>
        <div className="flex flex-wrap gap-2 mt-5">
          <Btn onClick={() => go('keys')}><KeyRound size={16} /> {t('เพิ่ม API Key', 'Add API Key')}</Btn>
          <Btn variant="soft" onClick={() => go('chat')}><MessagesSquare size={16} /> {t('แชทกับ AI', 'Chat with AI')}</Btn>
          <Btn variant="soft" onClick={() => go('plugins')}><Zap size={16} /> {t('ต่อปลั๊กอิน', 'Connect plugins')}</Btn>
        </div>
      </motion.div>

      {/* ===== Stats ===== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
            <Card className="p-4" onClick={() => go(s.page)}>
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-xl btn-grad w-fit"><s.icon size={16} /></div>
                <ArrowRight size={15} style={{ color: 'var(--text2)' }} />
              </div>
              <div className="text-2xl font-bold mt-3">{s.value}</div>
              <div className="text-xs font-medium">{s.label}</div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text2)' }}>{s.sub}</div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* ===== ผู้ให้บริการ AI ===== */}
      <div>
        <SectionTitle right={<Btn small variant="ghost" onClick={() => go('keys')}>{t('จัดการ', 'Manage')} <ArrowRight size={13} /></Btn>}>
          {t('ผู้ให้บริการ AI ที่รองรับ', 'Supported AI Providers')}
        </SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {allProviders.map((p) => {
            const count = keys.filter((k) => k.providerId === p.id).length;
            const ok = keys.some((k) => k.providerId === p.id && k.lastTest?.ok);
            return (
              <Card key={p.id} className="p-3 flex items-center gap-3" onClick={() => go('keys')}>
                <div className="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0" style={{ background: p.gradient }}>{p.emoji}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{p.name}</div>
                  <div className="text-[10px]" style={{ color: 'var(--text2)' }}>
                    {count > 0 ? t(`${count} คีย์`, `${count} key(s)`) : t('ยังไม่มีคีย์', 'No key yet')}
                  </div>
                </div>
                <div className="w-2 h-2 rounded-full shrink-0" style={{ background: ok ? 'var(--ok)' : count > 0 ? 'var(--warn)' : 'var(--border)' }} />
              </Card>
            );
          })}
        </div>
      </div>

      {/* ===== ความปลอดภัย + เคล็ดลับ ===== */}
      <div className="grid sm:grid-cols-2 gap-3">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            {pin ? <ShieldCheck className="text-emerald-400" size={26} /> : <ShieldAlert className="text-amber-400" size={26} />}
            <div>
              <div className="font-semibold text-sm">
                {pin ? t('เปิดการล็อกด้วย PIN แล้ว', 'PIN lock enabled') : t('ยังไม่ได้ตั้ง PIN', 'PIN lock is off')}
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                {pin
                  ? t('คีย์ถูกเข้ารหัส AES-GCM 256 และต้องใส่ PIN ทุกครั้งที่เปิดแอป', 'Keys are AES-GCM 256 encrypted and locked on every launch')
                  : t('ตั้ง PIN เพื่อเข้ารหัสคีย์ของคุณด้วย AES-GCM 256', 'Set a PIN to encrypt your keys with AES-GCM 256')}
              </div>
            </div>
          </div>
          <Btn small variant="soft" className="mt-4" onClick={() => go('settings')}>
            {pin ? t('จัดการความปลอดภัย', 'Manage security') : t('ตั้ง PIN เลย', 'Set PIN now')} <ArrowRight size={13} />
          </Btn>
        </Card>
        <Card className="p-5">
          <div className="font-semibold text-sm mb-2">💡 {t('เคล็ดลับการใช้งาน', 'Tips')}</div>
          <ul className="text-xs space-y-1.5" style={{ color: 'var(--text2)' }}>
            <li>• {t('กด "ทดสอบ" ที่การ์ดคีย์เพื่อเช็กว่าคีย์ใช้ได้จริง', 'Press "Test" on a key card to verify it works')}</li>
            <li>• {t('ลองติดตั้งปลั๊กอิน CoinGecko หรือ DeepWiki MCP ได้โดยไม่ต้องใช้คีย์', 'Try CoinGecko plugin or DeepWiki MCP — no key needed')}</li>
            <li>• {t('ส่งออก config MCP ไปใช้กับ Claude Desktop / Cursor ได้ทันที', 'Export MCP config for Claude Desktop / Cursor instantly')}</li>
            <li>• {t('ธีมและภาษาปัจจุบัน: ', 'Current theme/lang: ')}{settings.theme} / {settings.lang.toUpperCase()}</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
