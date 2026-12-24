// ===== ThemePicker — เลือกธีมต้อนรับตอนเข้าแอป + เรียกซ้ำได้จากตั้งค่า =====
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Check } from 'lucide-react';
import { useVault } from '../store';
import { useT } from '../i18n';
import { ACCENTS } from '../providers';
import { Btn } from './ui';
import { hapticOk } from '../haruFeatures';

export default function ThemePicker({ embedded, onDone }: { embedded?: boolean; onDone?: () => void }) {
  const t = useT();
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const [accent, setAccent] = useState(settings.accent in ACCENTS ? settings.accent : 'violet');
  const [bgEffect, setBgEffect] = useState(settings.bgEffect);
  const [showMascot, setShowMascot] = useState(settings.showMascot);

  const save = () => {
    hapticOk();
    setSettings({ accent, bgEffect, showMascot, themePicked: true, theme: 'dark' });
    onDone?.();
  };

  const body = (
    <div className="space-y-4">
      {!embedded && (
        <div className="text-center pt-1">
          <img src="./img/mascot-idle.png" alt="" className="haru-sprite w-20 h-20 object-contain mx-auto haru-bob" />
          <div className="font-bold text-lg mt-1">{t('ยินดีต้อนรับสู่ Haru AI', 'Welcome to Haru AI')}</div>
          <div className="text-xs mt-1" style={{ color: 'var(--text2)' }}>
            {t('แต่งร้านในแบบที่คุณชอบก่อนเริ่มใช้ — แก้ทีหลังได้ในตั้งค่าเสมอ', 'Make it yours before we start — change anytime in Settings')}
          </div>
        </div>
      )}

      <div>
        <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text2)' }}>{t('สีธีม (โทนเข้มพรีเมี่ยมทุกสี)', 'Accent color (premium dark tones)')}</div>
        <div className="grid grid-cols-5 gap-2">
          {Object.entries(ACCENTS).map(([id, a]) => (
            <button
              key={id}
              onClick={() => { setAccent(id); setSettings({ accent: id }); }}
              className="rounded-2xl py-3 flex flex-col items-center gap-1.5 transition"
              style={{ border: accent === id ? '2px solid var(--acc1)' : '1px solid var(--border)' }}
            >
              <span className="w-7 h-7 rounded-full" style={{ background: `linear-gradient(135deg, ${a.a}, ${a.b})` }} />
              {accent === id && <Check size={12} />}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text2)' }}>{t('ลูกเล่นพื้นหลัง', 'Background effect')}</div>
        <div className="grid grid-cols-3 gap-2">
          {([
            ['stars', t('ดาวขยับ', 'Moving stars')],
            ['glow', t('แสงเรือง', 'Soft glow')],
            ['plain', t('เรียบหรู', 'Clean')],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => { setBgEffect(id); setSettings({ bgEffect: id }); }}
              className={`rounded-xl py-3 text-xs font-medium transition ${bgEffect === id ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text2)' }}>{t('น้องฮารุเดินเล่นบนจอ', 'Haru mascot walking around')}</div>
        <div className="grid grid-cols-2 gap-2">
          {([[true, t('เปิด — น่ารักมีชีวิต', 'On — lively & cute')], [false, t('ปิด — เงียบ ๆ', 'Off — quiet')]] as const).map(([v, label]) => (
            <button
              key={String(v)}
              onClick={() => { setShowMascot(v); setSettings({ showMascot: v }); }}
              className={`rounded-xl py-3 text-xs font-medium transition ${showMascot === v ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Btn onClick={save} className="w-full">
        <Sparkles size={15} /> {embedded ? t('บันทึกธีมนี้', 'Save this theme') : t('เริ่มใช้ Haru AI เลย', 'Start using Haru AI')}
      </Btn>
    </div>
  );

  if (embedded) return body;

  return (
    <div className="fixed inset-0 z-[99] flex items-end sm:items-center justify-center" style={{ background: 'rgba(0,0,0,0.72)' }}>
      <motion.div
        initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', damping: 26, stiffness: 300 }}
        className="w-full max-w-md mx-auto rounded-t-3xl sm:rounded-3xl p-5 max-h-[88dvh] overflow-y-auto"
        style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}
      >
        {body}
      </motion.div>
    </div>
  );
}
