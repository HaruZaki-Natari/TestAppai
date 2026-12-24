// ===== MascotBuddy — น้องฮารุตัวเป็น ๆ เดินเล่นบนจอ กดค้างเล่นด้วยได้ ซ่อนได้ =====
import { memo, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useVault } from '../store';
import { useT } from '../i18n';
import { hapticOk, hapticTap } from '../haruFeatures';

type Mood = 'walk' | 'sit' | 'sleep' | 'dance';

const HIDE_KEY = 'haru.mascotHiddenSession';

function MascotBuddyInner() {
  const t = useT();
  const showMascot = useVault((s) => s.settings.showMascot);
  const [sessionHidden, setSessionHidden] = useState(() => sessionStorage.getItem(HIDE_KEY) === '1');
  const [mood, setMood] = useState<Mood>('walk');
  const [x, setX] = useState(24); // ตำแหน่งแนวนอน (%)
  const [dir, setDir] = useState<1 | -1>(1);
  const [frame, setFrame] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hearts, setHearts] = useState<number[]>([]);
  const holdTimer = useRef<number | null>(null);

  // อนิเมชันเดิน: สลับเฟรม + เดินไปมาช้า ๆ
  useEffect(() => {
    if (mood !== 'walk') return;
    const f = window.setInterval(() => setFrame((v) => (v === 1 ? 2 : 1)), 420);
    const w = window.setInterval(() => {
      setX((prev) => {
        const next = prev + dir * 1.6;
        if (next > 78) { setDir(-1); return 78; }
        if (next < 4) { setDir(1); return 4; }
        return next;
      });
    }, 420);
    return () => { window.clearInterval(f); window.clearInterval(w); };
  }, [mood, dir]);

  // สลับอารมณ์เองเป็นระยะ ให้ดูมีชีวิต
  useEffect(() => {
    const idle = window.setInterval(() => {
      setMood((m) => (m === 'walk' ? 'sit' : 'walk'));
    }, 14000);
    return () => window.clearInterval(idle);
  }, []);

  if (!showMascot || sessionHidden) return null;

  const poke = () => {
    hapticTap();
    setHearts((h) => [...h, Date.now()]);
    window.setTimeout(() => setHearts((h) => h.slice(1)), 1100);
  };

  const startHold = () => {
    holdTimer.current = window.setTimeout(() => { hapticOk(); setMenuOpen(true); }, 480);
  };
  const cancelHold = () => { if (holdTimer.current) { window.clearTimeout(holdTimer.current); holdTimer.current = null; } };

  const sprite =
    mood === 'walk' ? `./img/mascot-walk${frame}.png` : mood === 'sleep' ? './img/haru-sleep.png' : './img/mascot-idle.png';

  return (
    <>
      <div
        className="fixed z-[60] select-none"
        style={{ left: `${x}%`, bottom: 86, transition: 'left 0.4s linear' }}
      >
        <div className="relative">
          {hearts.map((id) => (
            <span key={id} className="haru-heart" style={{ left: 18, top: -6 }}>+1</span>
          ))}
          <img
            src={sprite}
            alt="Haru"
            draggable={false}
            onClick={poke}
            onContextMenu={(e) => { e.preventDefault(); hapticOk(); setMenuOpen(true); }}
            onTouchStart={startHold}
            onTouchEnd={cancelHold}
            onTouchMove={cancelHold}
            className={`haru-sprite w-14 h-14 object-cover cursor-pointer ${mood === 'walk' ? '' : 'haru-bob'} ${mood === 'dance' ? 'haru-wiggle' : ''} ${dir === 1 && mood === 'walk' ? 'mascot-flip' : ''}`}
            style={{ objectFit: 'contain' }}
          />
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="sheet-overlay" onClick={() => setMenuOpen(false)} />
            <motion.div
              initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 320 }}
              className="sheet-panel max-w-md mx-auto"
            >
              <div className="sheet-grab" />
              <div className="flex items-center gap-3 mb-4">
                <img src="./img/mascot-idle.png" alt="" className="haru-sprite w-16 h-16 object-contain haru-bob" />
                <div>
                  <div className="font-bold text-sm">{t('น้องฮารุ', 'Haru')}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('เพื่อนตัวเล็กประจำแอป — เล่นด้วยได้', 'Your tiny app buddy — play with me')}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: t('ลูบหัว', 'Pet'), act: () => { poke(); setMood('sit'); setMenuOpen(false); } },
                  { label: t('ให้เต้น', 'Dance'), act: () => { setMood('dance'); window.setTimeout(() => setMood('walk'), 3000); setMenuOpen(false); } },
                  { label: t('ให้นอน', 'Sleep'), act: () => { setMood('sleep'); window.setTimeout(() => setMood('walk'), 6000); setMenuOpen(false); } },
                  { label: t('เดินเล่นต่อ', 'Walk'), act: () => { setMood('walk'); setMenuOpen(false); } },
                ].map((b) => (
                  <button key={b.label} onClick={() => { hapticTap(); b.act(); }} className="glass rounded-xl py-3 text-sm font-medium hover:border-[var(--acc1)] transition">
                    {b.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => { sessionStorage.setItem(HIDE_KEY, '1'); setSessionHidden(true); setMenuOpen(false); }}
                className="w-full mt-2.5 rounded-xl py-2.5 text-xs font-medium"
                style={{ color: 'var(--text2)', border: '1px solid var(--border)' }}
              >
                {t('ซ่อนไว้ก่อน (กลับมาเองเมื่อเปิดแอปครั้งหน้า)', 'Hide for now (comes back next app launch)')}
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

const MascotBuddy = memo(MascotBuddyInner);
export default MascotBuddy;
