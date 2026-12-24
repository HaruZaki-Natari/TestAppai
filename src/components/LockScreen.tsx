// ===== หน้าจอล็อกด้วย PIN =====
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Fingerprint, ShieldCheck } from 'lucide-react';
import { useVault } from '../store';
import { useT } from '../i18n';
import { Btn } from './ui';

export default function LockScreen() {
  const t = useT();
  const unlock = useVault((s) => s.unlock);
  const unlockBiometric = useVault((s) => s.unlockBiometric);
  const useBiometric = useVault((s) => s.settings.useBiometric);
  const [bioAvailable, setBioAvailable] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
        const r = await BiometricAuth.checkBiometry();
        setBioAvailable(!!r.isAvailable);
      } catch { setBioAvailable(false); }
    })();
  }, []);

  const bioUnlock = async () => {
    try {
      const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
      await BiometricAuth.authenticate({ reason: 'ปลดล็อก Haru AI', allowDeviceCredential: true });
      unlockBiometric();
    } catch { /* ผู้ใช้ยกเลิก — ใช้ PIN ตามปกติ */ }
  };
  const [pin, setPin] = useState('');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const ok = await unlock(pin);
    setBusy(false);
    if (!ok) {
      setErr(true);
      setPin('');
      setTimeout(() => setErr(false), 600);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex flex-col items-center justify-center px-6" style={{ background: 'var(--bg)' }}>
      <div className="orb w-80 h-80 -top-20 -left-20" style={{ background: 'var(--acc1)' }} />
      <div className="orb w-80 h-80 -bottom-20 -right-20" style={{ background: 'var(--acc2)' }} />
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass rounded-3xl p-8 w-full max-w-sm text-center relative">
        <img src="./img/haru-sleep.png" alt="Haru" className="w-28 h-28 mx-auto rounded-3xl floaty mb-2" />
        <h1 className="text-xl font-bold grad-text">Haru AI</h1>
        <p className="text-sm mt-1 mb-6" style={{ color: 'var(--text2)' }}>
          {t('น้องฮารุเฝ้าคลังคีย์ให้หลับปุยอยู่ — ใส่ PIN เพื่อปลดล็อก', 'Haru is guarding your keys — enter your PIN to unlock')}
        </p>
        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="••••"
          className={`field text-center text-2xl tracking-[0.5em] ${err ? 'shake' : ''}`}
          style={err ? { borderColor: 'var(--err)' } : undefined}
        />
        {err && <p className="text-xs mt-2 text-red-400">{t('PIN ไม่ถูกต้อง ลองใหม่อีกครั้ง', 'Wrong PIN, try again')}</p>}
        <Btn onClick={submit} disabled={busy || pin.length < 4} className="w-full mt-4">
          <ShieldCheck size={16} /> {t('ปลดล็อก', 'Unlock')}
        </Btn>
        {useBiometric && bioAvailable && (
          <Btn variant="soft" onClick={bioUnlock} className="w-full mt-2">
            <Fingerprint size={16} /> {t('ปลดล็อกด้วยลายนิ้วมือ / ใบหน้า', 'Unlock with fingerprint / face')}
          </Btn>
        )}
        <p className="text-[11px] mt-4" style={{ color: 'var(--text2)' }}>
          {t('คีย์ถูกเข้ารหัสด้วย AES-GCM 256 บนเครื่องของคุณ', 'Keys are AES-GCM 256 encrypted on your device')}
        </p>
      </motion.div>
    </div>
  );
}
