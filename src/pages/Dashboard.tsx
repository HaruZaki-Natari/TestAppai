import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight, Bot, Blocks, Github, Image as ImageIcon, KeyRound, MessagesSquare,
  Network, ShieldCheck, ShieldAlert, Sparkles,
} from 'lucide-react';
import { useVault } from '../store';
import { useT } from '../i18n';
import { IN_APP_AI, KEYLESS_PROVIDER, PROVIDERS } from '../providers';
import { ProviderMark } from '../components/icons';
import { Btn, Card, SectionTitle, type PageId } from '../components/ui';

export default function Dashboard({ go }: { go: (p: PageId) => void }) {
  const t = useT();
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const pluginInstances = useVault((s) => s.pluginInstances);
  const mcpServers = useVault((s) => s.mcpServers);
  const pin = useVault((s) => s.pin);
  const runs = useVault((s) => s.runs);
  const images = useVault((s) => s.images);
  const conversations = useVault((s) => s.conversations);

  const allProviders = useMemo(() => [...PROVIDERS, ...customProviders], [customProviders]);
  const okCount = keys.filter((k) => k.lastTest?.ok).length;

  const stats = [
    { icon: KeyRound, label: t('API Keys ในคลัง', 'API Keys'), value: keys.length, sub: t(`ทดสอบผ่าน ${okCount}`, `${okCount} verified`), page: 'keys' as PageId },
    { icon: MessagesSquare, label: t('บทสนทนา', 'Conversations'), value: conversations.length, sub: t('แชทได้แม้ไม่ใช้คีย์', 'Chat even without keys'), page: 'chat' as PageId },
    { icon: Bot, label: t('เอเจนต์', 'Agent runs'), value: runs.length, sub: t('ผู้ช่วยทำงานอัตโนมัติ', 'Automated helpers'), page: 'agents' as PageId },
    { icon: Blocks, label: t('ปลั๊กอินที่ต่อ', 'Plugins'), value: pluginInstances.length, sub: 'GitHub · Marketplace', page: 'plugins' as PageId },
  ];

  const features: { icon: typeof Bot; img: string; title: string; desc: string; page: PageId }[] = [
    {
      icon: Bot, img: './img/agent-code.png', page: 'agents',
      title: t('ระบบเอเจนต์', 'Agent system'),
      desc: t('สั่งงานเอเจนต์ให้ใช้เครื่องมือจริง — รันโค้ด ยิง API สร้าง GitHub repo พร้อมระบบสิทธิ์ Default/Turbo/Custom', 'Agents that really use tools — run code, call APIs, create GitHub repos, with Default/Turbo/Custom permissions'),
    },
    {
      icon: Github, img: './img/agent-github.png', page: 'githubstudio',
      title: 'GitHub Studio',
      desc: t('ให้ AI สร้างโปรเจกต์แล้ว push ขึ้น GitHub จริง + แก้ไขไฟล์/สร้าง issue จากในแอป', 'Let AI build a project & push it to GitHub + edit files/create issues in-app'),
    },
    {
      icon: ImageIcon, img: './img/hero-imagegen.png', page: 'imagestudio',
      title: t('สตูดิโอเจนภาพ', 'Image studio'),
      desc: t('เจนภาพด้วย AI ฟรีไม่จำกัด ไม่ต้องใช้ API key พร้อมแกลเลอรีส่วนตัว', 'Unlimited free AI images, no API key needed, with personal gallery'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* ===== Hero ===== */}
      <motion.div
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl p-6 sm:p-8 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--acc1) 28%, transparent), color-mix(in srgb, var(--acc2) 22%, transparent))', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <img src="./img/mascot.png" alt="" className="w-24 h-24 rounded-3xl floaty shrink-0 shadow-2xl" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium mb-1.5" style={{ color: 'var(--text2)' }}>
              <Sparkles size={14} /> HARU AI · v6.0
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold leading-snug flex items-center gap-3">
              <img src="./img/haru-hello.png" alt="Haru" className="w-16 h-16 rounded-2xl floaty shrink-0" />
              <span>{t('สวัสดี! ผมฮารุ', 'Hi, I am Haru')} <span className="grad-text">{t('ผู้ช่วย AI ส่วนตัวของคุณ', 'your personal AI')}</span></span>
            </h1>
            <p className="text-sm mt-2 max-w-xl" style={{ color: 'var(--text2)' }}>
              {t(
                'ฮารุพร้อมช่วยทุกอย่าง — แชท AI ทุกค่าย (ฟรีไม่ใช้คีย์ก็ได้) · เอเจนต์ทำงานอัตโนมัติ · GitHub Studio สร้างโปรเจกต์ · ตลาดปลั๊กอิน · MCP · เจนภาพฟรี — ข้อมูลทั้งหมดอยู่ในเครื่องคุณ ปลอดภัยและเป็นส่วนตัว',
                'Haru is ready for anything — chat with every AI provider (free, keyless available) · autonomous agents · GitHub Studio that builds projects · plugin marketplace · MCP · free image generation — everything stays private on your device',
              )}
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              <Btn onClick={() => go('chat')}><MessagesSquare size={16} /> {t('แชทเลย (ฟรีไม่ใช้คีย์)', 'Chat now (free, no key)')}</Btn>
              <Btn variant="soft" onClick={() => go('agents')}><Bot size={16} /> {t('สั่งงานเอเจนต์', 'Run an agent')}</Btn>
              <Btn variant="soft" onClick={() => go('imagestudio')}><ImageIcon size={16} /> {t('เจนภาพฟรี', 'Free images')}</Btn>
              <Btn variant="soft" onClick={() => go('keys')}><KeyRound size={16} /> {t('เพิ่ม API Key', 'Add API key')}</Btn>
            </div>
          </div>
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

      {/* ===== ฟีเจอร์ใหม่ ===== */}
      <div>
        <SectionTitle>{t('ระบบใหม่ใน v2', 'New in v2')}</SectionTitle>
        <div className="grid sm:grid-cols-3 gap-3">
          {features.map((f, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i }}>
              <Card className="overflow-hidden h-full flex flex-col" onClick={() => go(f.page)}>
                <div className="h-28 overflow-hidden">
                  <img src={f.img} alt="" className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="font-semibold text-sm flex items-center gap-2"><f.icon size={15} style={{ color: 'var(--acc2)' }} /> {f.title}</div>
                  <p className="text-xs mt-1 flex-1" style={{ color: 'var(--text2)' }}>{f.desc}</p>
                  <div className="text-[11px] mt-2 flex items-center gap-1 font-medium" style={{ color: 'var(--acc2)' }}>
                    {t('เปิดใช้งาน', 'Open')} <ArrowRight size={11} />
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ===== ผู้ให้บริการ AI ===== */}
      <div>
        <SectionTitle right={<Btn small variant="ghost" onClick={() => go('keys')}>{t('จัดการ', 'Manage')} <ArrowRight size={13} /></Btn>}>
          {t('ผู้ให้บริการ AI ที่รองรับ', 'Supported AI providers')}
        </SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          <Card className="p-3 flex items-center gap-3" onClick={() => go('chat')}>
            <ProviderMark provider={KEYLESS_PROVIDER} size={36} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate">Pollinations</div>
              <div className="text-[10px]" style={{ color: 'var(--ok)' }}>{t('ฟรี · ไม่ใช้คีย์', 'Free · keyless')}</div>
            </div>
          </Card>
          {allProviders.map((p) => {
            const count = keys.filter((k) => k.providerId === p.id).length;
            const ok = keys.some((k) => k.providerId === p.id && k.lastTest?.ok);
            return (
              <Card key={p.id} className="p-3 flex items-center gap-3" onClick={() => go('keys')}>
                <ProviderMark provider={p} size={36} />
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

      {/* ===== AI ในแอป — คุยได้เลยไม่ต้องออกเว็บ ===== */}
      <div>
        <SectionTitle>{t('AI ตัวท็อป — คุยในแอปได้เลย ไม่ต้องออกเว็บ', 'Top AI — right inside the app, no websites')}</SectionTitle>
        <Card className="p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {IN_APP_AI.map((l) => (
              <button key={l.name} onClick={() => go('keys')} className="glass rounded-xl p-3 hover:border-[var(--acc1)] transition block text-left">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: l.color }} />
                  <span className="text-xs font-semibold truncate">{l.name}</span>
                </div>
                <div className="text-[10px] mt-1 line-clamp-2" style={{ color: 'var(--text2)' }}>{l.desc}</div>
                {l.free && (
                  <span className="inline-block text-[9px] mt-1.5 px-1.5 py-0.5 rounded-full" style={{ background: 'color-mix(in srgb, var(--ok) 15%, transparent)', color: 'var(--ok)' }}>
                    {t('มีคีย์ฟรี', 'Free key')}
                  </span>
                )}
              </button>
            ))}
          </div>
          <p className="text-[11px] mt-3" style={{ color: 'var(--text2)' }}>
            {t(
              'ทุกตัวคุยจบในแอป 100% — บันทึกแชทด้วยระบบเราเอง และใช้ MCP / ปลั๊กอิน / เอเจนต์ของแอปได้ครบทุกเจ้า กดใบไหนจะพาไปหน้า API Keys เพื่อใส่คีย์ (หลายเจ้ามีคีย์ฟรี) ส่วน Pollinations ใช้ได้เลยไม่ต้องมีคีย์',
              'Every one runs 100% in-app — chats saved by our system, with full MCP / plugins / agent support for all. Tap any card to add its key in API Keys (many are free). Pollinations works with no key at all.',
            )}
          </p>
        </Card>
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
          <div className="font-semibold text-sm mb-2 flex items-center gap-2"><Network size={15} /> {t('ลองเล่นดู', 'Things to try')}</div>
          <ul className="text-xs space-y-1.5" style={{ color: 'var(--text2)' }}>
            <li>• {t('แชทกับ Pollinations ได้เลยโดยไม่ต้องมีคีย์สักตัว', 'Chat with Pollinations without a single key')}</li>
            <li>• {t('สั่ง GitHub Builder Agent: "สร้าง repo เว็บ portfolio ให้หน่อย"', 'Tell the GitHub Builder Agent: "create a portfolio website repo"')}</li>
            <li>• {t('เปิด Grounding with Google Search ในแชท (ใช้คีย์ Gemini)', 'Enable Grounding with Google Search in chat (Gemini key)')}</li>
            <li>• {t('เจนภาพใน Image Studio แล้วดาวน์โหลดเก็บไว้', 'Generate images in Image Studio and download them')}</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
