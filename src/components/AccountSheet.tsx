// ===== AccountSheet — บัญชี Haru AI v4.6: เลือกบัญชี Google จากเครื่องจริง (native account picker) =====
// กดปุ่มเดียว → ไดอะล็อก "เลือกบัญชี" ของ Android เด้งบัญชี Google ทั้งหมดในเครื่องให้กดเลือก
// ถ้าเคยสร้างโปรไฟล์ไว้แล้ว → เข้าเลย / ถ้าไม่เคย → ให้ตั้งชื่อที่จะให้ฮารุเรียก แล้วเริ่มใช้ได้ทันที
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, CloudUpload, Download, LogOut, Smartphone, UserCircle2 } from 'lucide-react';
import { useVault } from '../store';
import { useT } from '../i18n';
import { Btn, Field, Input, downloadFile, useToast, type PageId } from './ui';
import { hapticOk, hapticTap } from '../haruFeatures';
import { pickDeviceGoogleAccount } from '../haruAccount';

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

// เดาชื่อจากอีเมล เช่น thanwakhasunthr81@gmail.com → Thanwakhasunthr81
function suggestName(email: string) {
  const base = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : '';
}

export default function AccountSheet({ onClose, go }: { onClose: () => void; go: (p: PageId) => void }) {
  const t = useT();
  const toast = useToast();
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const [view, setView] = useState<'choose' | 'setname' | 'manual'>('choose');
  const [pickedEmail, setPickedEmail] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [picking, setPicking] = useState(false);
  const loggedIn = !!settings.profileName;

  // ----- เลือกบัญชี Google จากเครื่องจริง (เด้งบัญชีทั้งหมดที่มีในเครื่อง) -----
  const pickFromDevice = async () => {
    if (picking) return;
    setPicking(true);
    hapticTap();
    try {
      const picked = await pickDeviceGoogleAccount();
      if (!picked) {
        toast(t('ยกเลิกการเลือกบัญชี', 'Account selection cancelled'), 'info');
      } else if (settings.profileEmail && settings.profileEmail.toLowerCase() === picked.toLowerCase() && settings.profileName) {
        // เคยสร้างโปรไฟล์ไว้แล้วด้วยอีเมลนี้ → เข้าสู่ระบบเลย
        hapticOk();
        toast(t('ยินดีต้อนรับกลับ!', 'Welcome back!'));
      } else {
        // ครั้งแรกของบัญชีนี้ → ให้ตั้งชื่อที่อยากให้ฮารุเรียก
        setPickedEmail(picked);
        setName(suggestName(picked));
        setView('setname');
      }
    } catch (e) {
      toast((e as Error).message, 'error');
      setView('manual'); // เปิดในเบราว์เซอร์/เครื่องที่ไม่มีบัญชี → พิมพ์เองแทน
    }
    setPicking(false);
  };

  // ----- ยืนยันชื่อ (ทั้งจากบัญชีที่เลือกและจากพิมพ์เอง) -----
  const finishLogin = (mail: string) => {
    if (!name.trim()) { toast(t('ตั้งชื่อที่จะให้ฮารุเรียกก่อนนะ', 'Set a name for Haru to call you'), 'error'); return; }
    if (!/^\S+@\S+\.\S+$/.test(mail.trim())) { toast(t('รูปแบบอีเมลไม่ถูกต้อง', 'Invalid email format'), 'error'); return; }
    hapticOk();
    setSettings({ profileName: name.trim(), profileEmail: mail.trim(), userEmail: mail.trim() });
    toast(t('ยินดีต้อนรับ! ล็อกอินเรียบร้อย', 'Welcome! Signed in successfully'));
    setView('choose');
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
          view === 'choose' ? (
            /* ----- หน้าแรก: ปุ่มเลือกบัญชีจากเครื่อง ----- */
            <div className="space-y-4">
              <div className="text-center pt-1">
                <div className="w-14 h-14 rounded-2xl glass flex items-center justify-center mx-auto mb-2.5">
                  <GoogleG size={30} />
                </div>
                <div className="font-bold text-base">{t('เข้าสู่ระบบด้วย Google', 'Sign in with Google')}</div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--text2)' }}>
                  {t('เลือกจากบัญชี Google ที่มีอยู่ในเครื่องได้เลย — ไม่ต้องพิมพ์อะไร', 'Pick from the Google accounts already on this device — no typing needed')}
                </div>
              </div>
              <button
                onClick={pickFromDevice}
                disabled={picking}
                className="w-full rounded-2xl py-3.5 text-sm font-semibold flex items-center justify-center gap-2.5 transition active:scale-[.98]"
                style={{ background: '#fff', color: '#1f2937', border: '1px solid var(--border)', opacity: picking ? 0.6 : 1 }}
              >
                <GoogleG size={20} />
                {picking ? t('กำลังเปิดรายชื่อบัญชี...', 'Opening account list...') : t('เลือกบัญชี Google จากเครื่อง', 'Choose a Google account on this device')}
              </button>
              <div className="flex items-center gap-2 text-[10px]" style={{ color: 'var(--text2)' }}>
                <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
                {t('หรือ', 'or')}
                <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              </div>
              <Btn variant="ghost" onClick={() => setView('manual')} className="w-full">
                {t('พิมพ์ชื่อและอีเมลเอง', 'Type name & email manually')}
              </Btn>
              <div className="rounded-xl px-3 py-2.5 text-[10px] leading-relaxed" style={{ background: 'color-mix(in srgb, var(--ok) 10%, transparent)', color: 'var(--text2)' }}>
                {t(
                  'เมื่อกดปุ่ม ระบบจะเด้งหน้าต่าง "เลือกบัญชี" ของ Android พร้อมบัญชี Google ทั้งหมดที่ล็อกอินอยู่ในเครื่อง — แตะอันที่ต้องการได้ทันที ถ้าเคยใช้แล้วจะเข้าเลย ครั้งแรกจะให้ตั้งชื่อที่จะให้ฮารุเรียก',
                  'The native Android "Choose account" dialog lists every Google account signed in on this device — just tap one. Returning users go straight in; first-timers pick a display name for Haru.',
                )}
              </div>
            </div>
          ) : view === 'setname' ? (
            /* ----- ครั้งแรกของบัญชีนี้: ตั้งชื่อ ----- */
            <div className="space-y-4">
              <div className="text-center pt-1">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-2.5 btn-grad text-white text-xl font-bold">
                  {(name || '?').slice(0, 2)}
                </div>
                <div className="font-bold text-base">{t('ยินดีที่ได้รู้จัก!', 'Nice to meet you!')}</div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--text2)' }}>
                  {t('ครั้งแรกของบัญชีนี้ — ตั้งชื่อที่อยากให้ฮารุเรียกได้เลย', 'First time with this account — choose what Haru should call you')}
                </div>
              </div>
              <div className="glass rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                <GoogleG size={16} />
                <span className="text-xs font-mono truncate">{pickedEmail}</span>
              </div>
              <Field label={t('ชื่อที่อยากให้ฮารุเรียก', 'What should Haru call you?')}>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('ชื่อของคุณ', 'Your name')} />
              </Field>
              <Btn onClick={() => finishLogin(pickedEmail)} className="w-full">
                {t('เริ่มใช้เลย', "Let's go")}
              </Btn>
              <button onClick={() => setView('choose')} className="w-full text-[11px] flex items-center justify-center gap-1 py-1" style={{ color: 'var(--text2)' }}>
                <ChevronLeft size={12} /> {t('เลือกบัญชีอื่น', 'Pick another account')}
              </button>
            </div>
          ) : (
            /* ----- พิมพ์เอง (สำรอง) ----- */
            <div className="space-y-4">
              <div className="text-center pt-1">
                <div className="w-14 h-14 rounded-2xl glass flex items-center justify-center mx-auto mb-2.5">
                  <GoogleG size={30} />
                </div>
                <div className="font-bold text-base">{t('กรอกโปรไฟล์เอง', 'Enter profile manually')}</div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--text2)' }}>
                  {t('ใช้เมื่อเปิดจากเบราว์เซอร์หรือเครื่องที่ไม่มีบัญชี Google', 'For browsers or devices without Google accounts')}
                </div>
              </div>
              <Field label={t('ชื่อที่แสดง', 'Display name')}>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('ชื่อของคุณ', 'Your name')} />
              </Field>
              <Field label={t('อีเมล Google', 'Google email')}>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" type="email" />
              </Field>
              <Btn onClick={() => finishLogin(email)} className="w-full">
                <GoogleG size={16} /> {t('เข้าสู่ระบบ', 'Sign in')}
              </Btn>
              <button onClick={() => setView('choose')} className="w-full text-[11px] flex items-center justify-center gap-1 py-1" style={{ color: 'var(--text2)' }}>
                <ChevronLeft size={12} /> {t('กลับไปเลือกบัญชีจากเครื่อง', 'Back to device account picker')}
              </button>
            </div>
          )
        ) : (
          /* ----- โปรไฟล์ (ล็อกอินแล้ว) ----- */
          <div className="space-y-4">
            <div className="text-center pt-1">
              <div className="w-16 h-16 rounded-full btn-grad flex items-center justify-center mx-auto mb-2 text-white text-xl font-bold">
                {initial}
              </div>
              <div className="font-bold text-base">{settings.profileName}</div>
              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>{settings.profileEmail}</div>
              <div className="inline-flex items-center gap-1.5 mt-2 text-[10px] px-2.5 py-1 rounded-full" style={{ background: 'color-mix(in srgb, var(--ok) 12%, transparent)', color: 'var(--ok)' }}>
                <UserCircle2 size={11} /> {t('ล็อกอินแล้ว · บัญชีจากเครื่อง', 'Signed in · device account')}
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
              onClick={() => { setSettings({ profileName: '', profileEmail: '', userEmail: '' }); setView('choose'); toast(t('ออกจากระบบแล้ว', 'Signed out')); }}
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
