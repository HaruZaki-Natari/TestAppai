// ===== หน้าตั้งค่า: ธีม, ภาษา, PIN, สำรองข้อมูล =====
import { useRef, useState } from 'react';
import { Download, Github, Info, Lock, Moon, Palette, Save, ShieldCheck, Sun, Trash2, TriangleAlert, Unlock, Upload } from 'lucide-react';
import { useVault } from '../store';
import { useT } from '../i18n';
import { ACCENTS } from '../providers';
import { encryptWithPassword, decryptWithPassword } from '../crypto';
import {
  Btn, Card, ConfirmBtn, Field, Input, Modal, SectionTitle, downloadFile, useToast,
} from '../components/ui';

export default function SettingsPage() {
  const t = useT();
  const toast = useToast();
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const pin = useVault((s) => s.pin);
  const enablePin = useVault((s) => s.enablePin);
  const removePin = useVault((s) => s.removePin);
  const lockNow = useVault((s) => s.lockNow);
  const exportVault = useVault((s) => s.exportVault);
  const importVault = useVault((s) => s.importVault);
  const clearAll = useVault((s) => s.clearAll);
  const keysCount = useVault((s) => s.keys.length);

  const [pinModal, setPinModal] = useState<'set' | 'remove' | null>(null);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [pwModal, setPwModal] = useState<'export' | 'importFile' | null>(null);
  const [pw, setPw] = useState('');
  const [impContent, setImpContent] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const savePin = async () => {
    if (!/^\d{4,8}$/.test(pin1)) { toast(t('PIN ต้องเป็นตัวเลข 4-8 หลัก', 'PIN must be 4-8 digits'), 'error'); return; }
    if (pin1 !== pin2) { toast(t('PIN ทั้งสองช่องไม่ตรงกัน', 'PINs do not match'), 'error'); return; }
    await enablePin(pin1);
    toast(t('ตั้ง PIN และเข้ารหัสคีย์ทั้งหมดแล้ว 🔒', 'PIN set — all keys encrypted 🔒'));
    setPinModal(null); setPin1(''); setPin2('');
  };

  const doRemovePin = async () => {
    const ok = await removePin(pin1);
    if (!ok) { toast(t('PIN ไม่ถูกต้อง', 'Wrong PIN'), 'error'); return; }
    toast(t('ปิด PIN แล้ว — คีย์ถูกเก็บแบบไม่เข้ารหัส', 'PIN removed — keys stored unencrypted'), 'info');
    setPinModal(null); setPin1(''); setPin2('');
  };

  const exportPlain = () => {
    downloadFile('ai-key-vault-backup.json', exportVault());
    toast(t('ส่งออกแล้ว — ไฟล์มีคีย์แบบไม่เข้ารหัส เก็บให้ดีนะ', 'Exported — file contains plain keys, keep safe'), 'info');
  };

  const exportEncrypted = async () => {
    if (pw.length < 4) { toast(t('ตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร', 'Password must be at least 4 chars'), 'error'); return; }
    const blob = await encryptWithPassword(pw, exportVault());
    downloadFile('ai-key-vault-backup.aivault', blob, 'text/plain');
    toast(t('ส่งออกไฟล์เข้ารหัสแล้ว 🔒', 'Encrypted backup exported 🔒'));
    setPwModal(null); setPw('');
  };

  const onImportFile = async (f: File) => {
    const text = await f.text();
    if (text.trim().startsWith('AIV1.')) {
      setImpContent(text);
      setPw('');
      setPwModal('importFile');
    } else {
      const r = importVault(text);
      toast(r.message, r.ok ? 'success' : 'error');
    }
  };

  const doImportEncrypted = async () => {
    try {
      const plain = await decryptWithPassword(pw, impContent);
      const r = importVault(plain);
      toast(r.message, r.ok ? 'success' : 'error');
      if (r.ok) { setPwModal(null); setPw(''); setImpContent(''); }
    } catch {
      toast(t('รหัสผ่านไม่ถูกต้อง', 'Wrong password'), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle><span className="flex items-center gap-2"><Palette size={17} /> {t('ตั้งค่า', 'Settings')}</span></SectionTitle>

      {/* ธีมและภาษา */}
      <Card className="p-5 space-y-4">
        <div className="font-semibold text-sm flex items-center gap-2"><Palette size={14} style={{ color: 'var(--acc2)' }} /> {t('หน้าตาแอป', 'Appearance')}</div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('ภาษา', 'Language')}>
            <div className="flex gap-2">
              <Btn small variant={settings.lang === 'th' ? 'primary' : 'soft'} onClick={() => setSettings({ lang: 'th' })}>🇹🇭 ไทย</Btn>
              <Btn small variant={settings.lang === 'en' ? 'primary' : 'soft'} onClick={() => setSettings({ lang: 'en' })}>🇬🇧 English</Btn>
            </div>
          </Field>
          <Field label={t('ธีม', 'Theme')}>
            <div className="flex gap-2">
              <Btn small variant={settings.theme === 'dark' ? 'primary' : 'soft'} onClick={() => setSettings({ theme: 'dark' })}><Moon size={13} /> Dark</Btn>
              <Btn small variant={settings.theme === 'light' ? 'primary' : 'soft'} onClick={() => setSettings({ theme: 'light' })}><Sun size={13} /> Light</Btn>
            </div>
          </Field>
        </div>
        <Field label={t('สีประจำแอป', 'Accent color')}>
          <div className="flex gap-2">
            {Object.entries(ACCENTS).map(([id, a]) => (
              <button
                key={id}
                onClick={() => setSettings({ accent: id })}
                className={`w-10 h-10 rounded-xl transition ${settings.accent === id ? 'ring-2 ring-offset-2 ring-[var(--text2)]' : ''}`}
                style={{ background: `linear-gradient(135deg, ${a.a}, ${a.b})` }}
                title={a.label}
              />
            ))}
          </div>
        </Field>
      </Card>

      {/* ความปลอดภัย */}
      <Card className="p-5 space-y-3">
        <div className="font-semibold text-sm flex items-center gap-2"><Lock size={14} style={{ color: 'var(--acc2)' }} /> {t('ความปลอดภัย', 'Security')}</div>
        {pin ? (
          <>
            <div className="flex items-center gap-2 text-sm">
              <ShieldCheck className="text-emerald-400" size={18} />
              {t('เปิดใช้ PIN อยู่ — คีย์ถูกเข้ารหัส AES-GCM 256 บนเครื่องนี้', 'PIN enabled — keys are AES-GCM 256 encrypted on this device')}
            </div>
            <div className="flex gap-2 flex-wrap">
              <Btn small variant="soft" onClick={lockNow}><Lock size={13} /> {t('ล็อกตอนนี้', 'Lock now')}</Btn>
              <Btn small variant="soft" onClick={() => { setPinModal('set'); setPin1(''); setPin2(''); }}>{t('เปลี่ยน PIN', 'Change PIN')}</Btn>
              <Btn small variant="danger" onClick={() => { setPinModal('remove'); setPin1(''); setPin2(''); }}><Unlock size={13} /> {t('ปิด PIN', 'Disable PIN')}</Btn>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs" style={{ color: 'var(--text2)' }}>
              {t(
                'ตั้ง PIN เพื่อเข้ารหัส API Key ทั้งหมดในคลังด้วย AES-GCM 256 (PBKDF2 150,000 รอบ) — ต้องใส่ PIN ทุกครั้งที่เปิดแอป',
                'Set a PIN to encrypt every API key in the vault with AES-GCM 256 (PBKDF2 150k rounds) — required each time the app opens.',
              )}
            </p>
            <Btn small onClick={() => { setPinModal('set'); setPin1(''); setPin2(''); }}><Lock size={13} /> {t('ตั้ง PIN', 'Set PIN')}</Btn>
          </>
        )}
      </Card>

      {/* สำรองข้อมูล */}
      <Card className="p-5 space-y-3">
        <div className="font-semibold text-sm flex items-center gap-2"><Save size={14} style={{ color: 'var(--acc2)' }} /> {t('สำรองและย้ายข้อมูล', 'Backup & transfer')}</div>
        <p className="text-xs" style={{ color: 'var(--text2)' }}>
          {t(`ตอนนี้มี ${keysCount} คีย์ในคลัง — ส่งออกเพื่อย้ายเครื่องหรือสำรองข้อมูล`, `${keysCount} key(s) in vault — export to back up or move devices`)}
        </p>
        <div className="flex gap-2 flex-wrap">
          <Btn small variant="soft" onClick={exportPlain}><Download size={13} /> {t('ส่งออก JSON', 'Export JSON')}</Btn>
          <Btn small variant="soft" onClick={() => { setPwModal('export'); setPw(''); }}><Lock size={13} /> {t('ส่งออกแบบเข้ารหัส', 'Encrypted export')}</Btn>
          <Btn small variant="soft" onClick={() => fileRef.current?.click()}><Upload size={13} /> {t('นำเข้าไฟล์สำรอง', 'Import backup')}</Btn>
        </div>
        <input ref={fileRef} type="file" accept=".json,.aivault,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImportFile(f); e.target.value = ''; }} />
      </Card>

      {/* อันตราย */}
      <Card className="p-5 space-y-3">
        <div className="font-semibold text-sm text-red-400 flex items-center gap-2"><TriangleAlert size={14} /> {t('พื้นที่อันตราย', 'Danger zone')}</div>
        <p className="text-xs" style={{ color: 'var(--text2)' }}>
          {t('ล้างคีย์ ปลั๊กอิน MCP และแชททั้งหมดออกจากเครื่องนี้ — ย้อนกลับไม่ได้', 'Removes all keys, plugins, MCP servers and chats from this device — irreversible')}
        </p>
        <ConfirmBtn small onConfirm={() => { clearAll(); toast(t('ล้างข้อมูลทั้งหมดแล้ว', 'All data cleared'), 'info'); }}>
          <Trash2 size={13} /> {t('ล้างข้อมูลทั้งหมด', 'Clear all data')}
        </ConfirmBtn>
      </Card>

      {/* เกี่ยวกับ */}
      <Card className="p-5 space-y-2">
        <div className="font-semibold text-sm flex items-center gap-2"><Info size={14} style={{ color: 'var(--acc2)' }} /> {t('เกี่ยวกับแอป', 'About')}</div>
        <div className="text-xs space-y-1" style={{ color: 'var(--text2)' }}>
          <p><b className="grad-text">AI Key Vault</b> v1.0.0 — {t('ศูนย์รวม API Key ของ AI ทุกค่าย + ปลั๊กอิน + MCP + แชท AI', 'All-in-one AI API key vault + plugins + MCP + chat')}</p>
          <p>{t('สร้างด้วย React + TypeScript + Capacitor · เข้ารหัส AES-GCM 256 · ข้อมูลเก็บในเครื่องคุณ 100%', 'Built with React + TypeScript + Capacitor · AES-GCM 256 encryption · 100% local-first')}</p>
          <a href="https://github.com/HaruZaki-Natari/TestAppai" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-[var(--acc2)] transition">
            <Github size={13} /> github.com/HaruZaki-Natari/TestAppai
          </a>
          <p>{t('ดาวน์โหลด APK ได้ที่หน้า Releases ของ repo ( build อัตโนมัติด้วย GitHub Actions )', 'Download the APK from the repo Releases page (built automatically by GitHub Actions)')}</p>
        </div>
      </Card>

      {/* Modal ตั้ง PIN */}
      <Modal open={pinModal !== null} onClose={() => setPinModal(null)} title={pinModal === 'remove' ? t('ปิด PIN', 'Disable PIN') : t('ตั้ง PIN', 'Set PIN')}>
        <div className="space-y-3">
          <Field label={pinModal === 'remove' ? t('PIN ปัจจุบัน', 'Current PIN') : t('PIN ใหม่ (4-8 หลัก)', 'New PIN (4-8 digits)')}>
            <Input type="password" inputMode="numeric" value={pin1} onChange={(e) => setPin1(e.target.value.replace(/\D/g, '').slice(0, 8))} className="text-center text-xl tracking-[0.4em]" autoFocus />
          </Field>
          {pinModal === 'set' && (
            <Field label={t('ยืนยัน PIN อีกครั้ง', 'Confirm PIN')}>
              <Input type="password" inputMode="numeric" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 8))} className="text-center text-xl tracking-[0.4em]" onKeyDown={(e) => e.key === 'Enter' && savePin()} />
            </Field>
          )}
          <Btn onClick={pinModal === 'remove' ? doRemovePin : savePin} className="w-full">
            {pinModal === 'remove' ? t('ปิดการใช้ PIN', 'Disable PIN') : t('บันทึก PIN และเข้ารหัสคีย์', 'Save PIN & encrypt keys')}
          </Btn>
        </div>
      </Modal>

      {/* Modal รหัสผ่านไฟล์ */}
      <Modal open={pwModal !== null} onClose={() => setPwModal(null)} title={pwModal === 'export' ? t('ตั้งรหัสผ่านไฟล์สำรอง', 'Set backup password') : t('ไฟล์เข้ารหัส', 'Encrypted file')}>
        <div className="space-y-3">
          <Field label={t('รหัสผ่าน', 'Password')} hint={pwModal === 'export' ? t('ใช้รหัสนี้ตอนนำเข้าไฟล์กลับ', 'You will need this password to import') : undefined}>
            <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Enter' && (pwModal === 'export' ? exportEncrypted() : doImportEncrypted())} />
          </Field>
          <Btn onClick={pwModal === 'export' ? exportEncrypted : doImportEncrypted} className="w-full">
            {pwModal === 'export' ? <><Download size={15} /> {t('เข้ารหัสและดาวน์โหลด', 'Encrypt & download')}</> : <><Upload size={15} /> {t('ถอดรหัสและนำเข้า', 'Decrypt & import')}</>}
          </Btn>
        </div>
      </Modal>
    </div>
  );
}
