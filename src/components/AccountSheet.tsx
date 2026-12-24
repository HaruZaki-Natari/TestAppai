// ===== AccountSheet — บัญชี Haru AI: ล็อกอินด้วย Google (โปรไฟล์ในเครื่อง) + แสดงโปรไฟล์บัญชี =====
import { useState } from 'react';
import { motion } from 'framer-motion';
import { LogOut, CloudUpload, Download, UserCircle2 } from 'lucide-react';
import { useVault } from '../store';
import { useT } from '../i18n';
import { Btn, Field, Input, downloadFile, useToast, type PageId } from './ui';
import { hapticOk } from '../haruFeatures';

// โลโก้ Google G (SVG มาตรฐาน ไม่ใช้อิโมจิ)
export function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C41 35.2 44 30 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

export default function AccountSheet({ onClose, go }: { onClose: () => void; go: (p: PageId) => void }) {
  const t = useT();
  const toast = useToast();
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const loggedIn = !!settings.profileName;

  const login = () => {
    if (!name.trim() || !email.trim()) { toast(t('กรอกชื่อและอีเมล Google ให้ครบ', 'Enter your name and Google email'), 'error'); return; }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { toast(t('รูปแบบอีเมลไม่ถูกต้อง', 'Invalid email format'), 'error'); return; }
    hapticOk();
    setSettings({ profileName: name.trim(), profileEmail: email.trim(), userEmail: email.trim() });
    toast(t('ยินดีต้อนรับ! ล็อกอินเรียบร้อย', 'Welcome! Signed in successfully'));
    onClose();
  };

  const initial = (settings.profileName || '?').slice(0, 2);

  return (
    <>
      <div className="sheet-overlay !z-[98]" onClick={onClose} />
      <motion.div
        initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
        transition={{ type: 'spring', damping: 26, stiffness: 320 }}
        className="sheet-panel !z-[99] max-w-md mx-auto"
      >
        <div className="sheet-grab" />
        {!loggedIn ? (
          <div className="space-y-4">
            <div className="text-center pt-1">
              <div className="w-14 h-14 rounded-2xl glass flex items-center justify-center mx-auto mb-2.5">
                <GoogleG size={30} />
              </div>
              <div className="font-bold text-base">{t('เข้าสู่ระบบด้วย Google', 'Sign in with Google')}</div>
              <div className="text-[11px] mt-1" style={{ color: 'var(--text2)' }}>
                {t('สร้างโปรไฟล์บัญชีของคุณ — แสดงชื่อและอีเมลในแอป', 'Create your account profile — shown across the app')}
              </div>
            </div>
            <Field label={t('ชื่อที่แสดง', 'Display name')}>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('ชื่อของคุณ', 'Your name')} />
            </Field>
            <Field label={t('อีเมล Google', 'Google email')}>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" type="email" />
            </Field>
            <Btn onClick={login} className="w-full">
              <GoogleG size={16} /> {t('เข้าสู่ระบบ', 'Sign in')}
            </Btn>
            <div className="rounded-xl px-3 py-2.5 text-[10px] leading-relaxed" style={{ background: 'color-mix(in srgb, var(--warn) 10%, transparent)', color: 'var(--text2)' }}>
              {t(
                'หมายเหตุ: โปรไฟล์นี้เก็บในเครื่องของคุณ ใช้แสดงตัวตนและเตรียมระบบซิงก์ — การยืนยันตัวตน Google เต็มรูปแบบ (ดึงรูปโปรไฟล์/ซิงก์ Drive) ต้องตั้งค่า OAuth Client ID ในตั้งค่า ซึ่งฮารุเตรียมช่องไว้ให้แล้ว',
                'Note: this profile is stored on your device for identity display and future sync — full Google authentication (avatar fetch/Drive sync) needs an OAuth Client ID in Settings, already prepared for you.',
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center pt-1">
              <div className="w-16 h-16 rounded-full btn-grad flex items-center justify-center mx-auto mb-2 text-white text-xl font-bold">
                {initial}
              </div>
              <div className="font-bold text-base">{settings.profileName}</div>
              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>{settings.profileEmail}</div>
              <div className="inline-flex items-center gap-1.5 mt-2 text-[10px] px-2.5 py-1 rounded-full" style={{ background: 'color-mix(in srgb, var(--ok) 12%, transparent)', color: 'var(--ok)' }}>
                <UserCircle2 size={11} /> {t('ล็อกอินแล้ว · โปรไฟล์ในเครื่อง', 'Signed in · on-device profile')}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => { go('settings'); onClose(); }}
                className="glass rounded-xl py-3 text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[var(--acc1)] transition"
              >
                <CloudUpload size={14} /> {t('ตั้งค่าซิงก์/สำรอง', 'Sync & backup')}
              </button>
              <button
                onClick={() => {
                  const st = useVault.getState();
                  const data = JSON.stringify({ v: 4, exportedAt: Date.now(), profile: { name: st.settings.profileName, email: st.settings.profileEmail }, conversations: st.conversations, memories: st.memories, agents: st.agents, notes: st.notes }, null, 2);
                  downloadFile(`haru-ai-backup-${new Date().toISOString().slice(0, 10)}.json`, data);
                  setSettings({ lastBackupAt: Date.now() });
                  toast(t('สำรองข้อมูลแล้ว', 'Backup created'));
                }}
                className="glass rounded-xl py-3 text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[var(--acc1)] transition"
              >
                <Download size={14} /> {t('สำรองข้อมูลตอนนี้', 'Back up now')}
              </button>
            </div>
            <button
              onClick={() => { setSettings({ profileName: '', profileEmail: '', userEmail: '' }); toast(t('ออกจากระบบแล้ว', 'Signed out')); }}
              className="w-full rounded-xl py-2.5 text-xs font-medium flex items-center justify-center gap-1.5"
              style={{ color: 'var(--err)', border: '1px solid var(--border)' }}
            >
              <LogOut size={14} /> {t('ออกจากระบบ', 'Sign out')}
            </button>
          </div>
        )}
      </motion.div>
    </>
  );
}
