// ===== หน้าตั้งค่า: ธีม, ภาษา, PIN, สำรองข้อมูล =====
import { useRef, useState } from 'react';
import { Bot, Download, ExternalLink, Github, Info, Lock, Moon, Palette, Save, ShieldCheck, Sun, Trash2, TriangleAlert, Unlock, Upload, Brain, RefreshCw, Fingerprint, BarChart3, CloudDownload, Plus, X, UserCircle2, CloudUpload, Sparkles, Zap } from 'lucide-react';
import { useVault, providerById } from '../store';
import type { ThinkingLevel } from '../types';
import { useT } from '../i18n';
import { ACCENTS } from '../providers';
import { encryptWithPassword, decryptWithPassword } from '../crypto';
import { checkForUpdate, openExternal } from '../haruFeatures';
import {
  Btn, Card, ConfirmBtn, Field, Input, Modal, SectionTitle, Select, downloadFile, useToast,
} from '../components/ui';
import ThemePicker from '../components/ThemePicker';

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
  const agentCfg = useVault((s) => s.settings.agent);
  const [oauthGuideOpen, setOauthGuideOpen] = useState(false);
  const setAgentSettings = useVault((s) => s.setAgentSettings);
  const allKeys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const memories = useVault((s) => s.memories);
  const addMemory = useVault((s) => s.addMemory);
  const removeMemory = useVault((s) => s.removeMemory);
  const usage = useVault((s) => s.usage);
  const installedAt = useVault((s) => s.installedAt);
  const [memInput, setMemInput] = useState('');
  const [updateInfo, setUpdateInfo] = useState<{ checked: boolean; available: boolean; url: string; updatedAt: number } | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const importBackupRef = useRef<HTMLInputElement>(null);
  const geminiKeys = allKeys.filter((k) => providerById(k.providerId, customProviders)?.kind === 'gemini');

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
        <div className="pt-1">
          <ThemePicker embedded />
        </div>
      </Card>

      {/* ===== บัญชี & สำรองข้อมูล ===== */}
      <Card className="p-5 space-y-3">
        <div className="font-semibold text-sm flex items-center gap-2"><UserCircle2 size={15} style={{ color: 'var(--acc2)' }} /> {t('บัญชี & สำรองข้อมูล', 'Account & backup')}</div>
        <div className="rounded-xl px-3 py-2.5 text-xs" style={{ background: settings.profileName ? 'color-mix(in srgb, var(--ok) 10%, transparent)' : 'color-mix(in srgb, var(--warn) 10%, transparent)', border: '1px solid var(--border)' }}>
          <b>{settings.profileName ? t(`สถานะ: ล็อกอินเป็น ${settings.profileName} (${settings.profileEmail})`, `Status: signed in as ${settings.profileName} (${settings.profileEmail})`) : t('สถานะ: ผู้ใช้ทั่วไป (ไม่ล็อกอิน) — กด "เข้าสู่ระบบด้วย Google" ที่ลิ้นชักเมนู 3 ขีด แล้วเลือกบัญชี Google จากในเครื่องได้เลย', 'Status: Guest (not signed in) — tap "Sign in with Google" in the 3-line menu and pick a Google account from this device')}</b>
          <div className="mt-1" style={{ color: 'var(--text2)' }}>
            {t('ข้อมูลทั้งหมดอยู่ในเครื่องนี้เท่านั้น — ถ้าลบแอปข้อมูลจะหายหมด แนะนำกด "สำรองข้อมูล" เก็บไฟล์ไว้เสมอ', 'All data lives only on this device — deleting the app wipes everything. Keep a backup file!')}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Btn small onClick={() => {
            try {
              const st = useVault.getState();
              const data = JSON.stringify({
                v: 4, exportedAt: Date.now(),
                keys: st.keys.map((k) => ({ ...k, key: undefined })), // ไม่ส่งคีย์ดิบออกไฟล์ (เข้ารหัสไว้ถ้ามี PIN)
                conversations: st.conversations, memories: st.memories, agents: st.agents,
                customProviders: st.customProviders, customPlugins: st.customPlugins,
                pluginInstances: st.pluginInstances, mcpServers: st.mcpServers,
                notes: st.notes, usage: st.usage, settings: st.settings,
              }, null, 2);
              downloadFile(`haru-ai-backup-${new Date().toISOString().slice(0, 10)}.json`, data);
              setSettings({ lastBackupAt: Date.now() });
              toast(t('สำรองข้อมูลแล้ว — เก็บไฟล์นี้ให้ดี!', 'Backup created — keep this file safe!'));
            } catch (e) { toast((e as Error).message, 'error'); }
          }}>
            <Download size={13} /> {t('สำรองข้อมูลทั้งแอป', 'Back up everything')}
          </Btn>
          <Btn small variant="soft" onClick={() => importBackupRef.current?.click()}>
            <Upload size={13} /> {t('กู้คืนจากไฟล์', 'Restore from file')}
          </Btn>
          <input
            ref={importBackupRef} type="file" accept="application/json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = '';
              if (!f) return;
              try {
                const data = JSON.parse(await f.text()) as Record<string, unknown>;
                if (!data.conversations && !data.settings) throw new Error(t('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ Haru AI', 'Not a Haru AI backup file'));
                useVault.setState({
                  ...(Array.isArray(data.conversations) ? { conversations: data.conversations as never } : {}),
                  ...(Array.isArray(data.memories) ? { memories: data.memories as never } : {}),
                  ...(Array.isArray(data.agents) ? { agents: data.agents as never } : {}),
                  ...(Array.isArray(data.notes) ? { notes: data.notes as never } : {}),
                  ...(Array.isArray(data.mcpServers) ? { mcpServers: data.mcpServers as never } : {}),
                  ...(Array.isArray(data.pluginInstances) ? { pluginInstances: data.pluginInstances as never } : {}),
                });
                toast(t('กู้คืนข้อมูลแล้ว — แชทและการตั้งค่ากลับมาครบ', 'Restored — chats and settings are back'));
              } catch (err) { toast((err as Error).message, 'error'); }
            }}
          />
        </div>
        {settings.lastBackupAt > 0 && (
          <div className="text-[10px]" style={{ color: 'var(--ok)' }}>
            {t('สำรองล่าสุดเมื่อ', 'Last backup')}: {new Date(settings.lastBackupAt).toLocaleString()}
          </div>
        )}
        {settings.lastBackupAt > 0 && Date.now() - settings.lastBackupAt > 7 * 24 * 3600 * 1000 && (
          <div className="rounded-xl px-3 py-2 text-[11px]" style={{ background: 'color-mix(in srgb, var(--warn) 12%, transparent)', color: 'var(--warn)' }}>
            {t('ไม่ได้สำรองไฟล์มานานเกิน 7 วันแล้ว — กด "สำรองข้อมูลทั้งแอป" เก็บไว้ทีนะ', 'No backup file in over 7 days — tap "Back up everything" to stay safe')}
          </div>
        )}
        {settings.autoBackupAt > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-[10px]" style={{ color: 'var(--text2)' }}>
              {t('สำรองอัตโนมัติในเครื่องล่าสุด', 'Latest on-device auto-backup')}: {new Date(settings.autoBackupAt).toLocaleString()}
            </div>
            <Btn small variant="ghost" onClick={() => {
              try {
                const raw = localStorage.getItem('haru.autobackup');
                if (!raw) { toast(t('ยังไม่มีสำรองอัตโนมัติ', 'No auto-backup yet'), 'error'); return; }
                const r = useVault.getState().importVault(raw);
                toast(r.ok ? t('กู้คืนจากสำรองอัตโนมัติแล้ว', 'Restored from auto-backup') : r.message, r.ok ? 'success' : 'error');
              } catch (e) { toast((e as Error).message, 'error'); }
            }}>
              <RefreshCw size={12} /> {t('กู้คืนจากสำรองอัตโนมัติ', 'Restore auto-backup')}
            </Btn>
          </div>
        )}
        <div className="pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="text-xs font-semibold mb-1.5 flex items-center gap-1.5"><CloudUpload size={13} style={{ color: 'var(--acc1)' }} /> {t('ซิงก์ด้วย Google (ทางเลือก)', 'Google sync (optional)')}</div>
          <p className="text-[11px] mb-2" style={{ color: 'var(--text2)' }}>
            {t('การล็อกอิน Google เต็มรูปแบบต้องตั้งค่า OAuth Client ID ของโปรเจกต์คุณเองใน Google Cloud (ฟรี) — ใส่ด้านล่างแล้วระบบจะพร้อมต่อ Google Drive ในเวอร์ชันถัดไป ตอนนี้ใช้ไฟล์สำรองด้านบนแทนได้เลย ข้อมูลไม่หายแน่นอน', 'Full Google sign-in needs your own OAuth Client ID from Google Cloud (free) — add it below to enable Drive sync in the next build. For now the backup file above keeps everything safe.')}
          </p>
          <Field label="Google OAuth Client ID" hint={t('รูปแบบ: xxxxx.apps.googleusercontent.com', 'Format: xxxxx.apps.googleusercontent.com')}>
            <Input value={settings.googleClientId} onChange={(e) => setSettings({ googleClientId: e.target.value.trim() })} placeholder="xxxxxx.apps.googleusercontent.com" className="font-mono !text-xs" />
          </Field>
          <Btn small variant="ghost" onClick={() => setOauthGuideOpen(true)}>
            <UserCircle2 size={12} /> {t('วิธสมัคร OAuth Client ID (เอารูปโปรไฟล์ Google จริง)', 'How to get an OAuth Client ID (real Google profile)')}
          </Btn>
        </div>
      </Card>

      {/* ===== ความเร็ว & โควตา (Item 19) ===== */}
      <Card className="p-5 space-y-3">
        <div className="font-semibold text-sm flex items-center gap-2"><Zap size={15} style={{ color: 'var(--acc2)' }} /> {t('ความเร็ว & โควตา Free Tier', 'Speed & free-tier quota')}</div>
        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text2)' }}>
          {t('ทำไมในแอปช้ากว่า AI Studio? — AI Studio ใช้โควตาภายในของ Google ส่วน API สาธารณะฟรีถูกจำกัดต่อนาที ฮารุจึงไม่สลับโมเดลให้เองเงียบ ๆ เด็ดขาด ถ้าติด limit จะถามคุณก่อนเสมอ และคำตอบจากโมเดลสำรองจะติดป้ายบอกชัดเจน', 'Why slower than AI Studio? — AI Studio uses Google\u2019s internal quota; the public free API is rate-limited per minute. Haru never switches models silently — on a limit it always asks first, and fallback answers are clearly labeled.')}
        </p>
        <button onClick={() => setSettings({ autoFallbackOnLimit: !settings.autoFallbackOnLimit })} className="w-full flex items-center gap-3 text-left glass rounded-xl px-3 py-2.5 hover:border-[var(--acc1)] transition">
          <span className="flex-1 min-w-0">
            <span className="block text-xs font-medium">{t('อนุญาตให้สลับโมเดลสำรองอัตโนมัติเมื่อติด limit', 'Allow automatic fallback on rate limit')}</span>
            <span className="block text-[10px]" style={{ color: 'var(--text2)' }}>{t('ปิดไว้ก่อน (แนะนำ) — เปิดแล้วฮารุจะสลับให้ทันทีโดยไม่ถาม พร้อมติดป้ายบนคำตอบ', 'Off by default (recommended) — when on, Haru switches instantly without asking, still labeling the answer')}</span>
          </span>
          <span className={`w-9 h-5 rounded-full transition relative shrink-0 ${settings.autoFallbackOnLimit ? 'btn-grad' : 'bg-white/10'}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${settings.autoFallbackOnLimit ? 'left-[18px]' : 'left-0.5'}`} />
          </span>
        </button>
      </Card>

      {/* ===== เครื่องมือที่อนุญาตเสมอ (เอเจนต์) ===== */}
      <Card className="p-5 space-y-2.5">
        <div className="font-semibold text-sm flex items-center gap-2"><ShieldCheck size={15} style={{ color: 'var(--acc2)' }} /> {t('เครื่องมือที่อนุญาตเสมอ (เอเจนต์)', 'Always-allowed agent tools')}</div>
        <p className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('เครื่องมือเหล่านี้ทำงานทันทีโดยไม่ถามอีก — แตะที่ชื่อเพื่อถอนสิทธิ์', 'These tools run instantly without asking — tap a name to revoke')}</p>
        {(settings.alwaysAllowTools ?? []).length === 0 ? (
          <div className="text-xs glass rounded-xl px-3 py-2.5" style={{ color: 'var(--text2)' }}>{t('ยังไม่มี — เวลาเอเจนต์เด้งถามอนุญาต กดปุ่ม "อนุญาตเสมอ" ได้เลย', 'None yet — tap "Always allow" in the agent approval dialog')}</div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(settings.alwaysAllowTools ?? []).map((n) => (
              <button key={n} onClick={() => setSettings({ alwaysAllowTools: (settings.alwaysAllowTools ?? []).filter((x) => x !== n) })} className="press text-[11px] font-mono px-2.5 py-1.5 rounded-lg flex items-center gap-1.5" style={{ background: 'color-mix(in srgb, var(--ok) 12%, transparent)', color: 'var(--ok)', border: '1px solid var(--border)' }}>
                {n} <X size={11} />
              </button>
            ))}
          </div>
        )}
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

      {/* เอเจนต์ Gemini */}
      <Card className="p-5 space-y-3">
        <div className="font-semibold text-sm flex items-center gap-2"><Bot size={15} style={{ color: 'var(--acc2)' }} /> {t('ตั้งค่าเอเจนต์ (Gemini)', 'Agent settings (Gemini)')}</div>
        <p className="text-xs" style={{ color: 'var(--text2)' }}>
          {t(
            'เอเจนต์เชื่อม Google Gemini API โดยตรง — ใช้คีย์จากคลังในแอปนี้เท่านั้น ไม่มีการ hardcode ลงโค้์ด',
            'The agent calls the Google Gemini API directly — it uses a key from your in-app vault, never hardcoded.',
          )}
        </p>
        <Field label={t('คีย์ Gemini ที่เอเจนต์ใช้', 'Gemini key used by the agent')}>
          <Select value={agentCfg.keyId} onChange={(e) => setAgentSettings({ keyId: e.target.value })}>
            <option value="">{t('อัตโนมัติ — ใช้คีย์ Gemini แรกในคลัง', 'Auto — first Gemini key in the vault')}</option>
            {geminiKeys.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </Select>
        </Field>
        {geminiKeys.length === 0 && (
          <p className="text-[11px] text-amber-400">
            {t('ยังไม่มีคีย์ Gemini ในคลัง — ไปเพิ่มที่หน้า API Keys (ผู้ให้บริการ Google Gemini)', 'No Gemini key yet — add one in the API Keys page (Google Gemini provider)')}
          </p>
        )}
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label={t('โมเดลเริ่มต้น', 'Default model')} hint={t('ปรับชื่อได้ตามต้องการ', 'Editable')}>
            <Input list="agent-gemini-models" value={agentCfg.model} onChange={(e) => setAgentSettings({ model: e.target.value })} className="font-mono" placeholder="gemini-helium" />
            <datalist id="agent-gemini-models">
              {['gemini-helium', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'].map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
          <Field label="Thinking level" hint={t('ความลึกในการคิดของโมเดล', 'How deeply the model thinks')}>
            <Select value={agentCfg.thinking} onChange={(e) => setAgentSettings({ thinking: e.target.value as ThinkingLevel })}>
              <option value="default">{t('ค่าเริ่มต้น', 'Default')}</option>
              <option value="low">Low — {t('เร็ว ประหยัดโควตา', 'fast, saves quota')}</option>
              <option value="medium">Medium</option>
              <option value="high">High — {t('คิดลึกที่สุด', 'deepest reasoning')}</option>
            </Select>
          </Field>
          <Field label="Max steps" hint={t('รอบสูงสุดต่อ 1 คำสั่ง (1-20)', 'Max loop rounds per task (1-20)')}>
            <Input
              type="number"
              min={1}
              max={20}
              value={agentCfg.maxSteps}
              onChange={(e) => setAgentSettings({ maxSteps: Math.max(1, Math.min(20, Number(e.target.value) || 8)) })}
            />
          </Field>
        </div>
        <p className="text-[11px]" style={{ color: 'var(--text2)' }}>
          {t(
            'เมื่อเจอ 429 Rate Limit / Quota Exceeded (Free Tier) ระบบจะ retry อัตโนมัติแบบ exponential backoff สูงสุด 3 ครั้ง พร้อมแจ้งสถานะในหน้าแชท และ max_steps ช่วยกันวนลูปไม่รู้จบเพื่อประหยัดโควตารายวัน (RPD)',
            'On 429 Rate Limit / Quota Exceeded (Free Tier) the system auto-retries with exponential backoff up to 3 times, shows status in chat, and max_steps prevents infinite loops to save your daily quota (RPD).',
          )}
        </p>
      </Card>

      {/* ===== ความจำของฮารุ (Memory) ===== */}
      <Card className="p-4 space-y-3">
        <div className="font-semibold text-sm flex items-center gap-2"><Brain size={15} style={{ color: 'var(--acc1)' }} /> {t('ความจำของฮารุ (Memory)', 'Haru memory')}</div>
        <p className="text-xs" style={{ color: 'var(--text2)' }}>
          {t('ทุกอย่างที่ฮารุจำไว้จะถูกใช้ประกอบการตอบในทุกแชท — เก็บอยู่ในเครื่องคุณเท่านั้น กดไอคอนสมองบนข้อความในแชทเพื่อเพิ่มได้เช่นกัน', 'Everything Haru remembers is used in every chat — stored only on your device. You can also tap the brain icon on any chat message to add more.')}
        </p>
        <div className="flex gap-2">
          <Input value={memInput} onChange={(e) => setMemInput(e.target.value)} placeholder={t('เช่น ฉันชอบตอบเป็นภาษาไทยง่าย ๆ', 'e.g. I prefer simple Thai answers')} className="flex-1"
            onKeyDown={(e) => { if (e.key === 'Enter' && memInput.trim()) { addMemory(memInput.trim()); setMemInput(''); } }} />
          <Btn small onClick={() => { if (memInput.trim()) { addMemory(memInput.trim()); setMemInput(''); } }}><Plus size={13} /></Btn>
        </div>
        {memories.length === 0 ? (
          <div className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('ยังไม่มีความจำ — ลองเพิ่มดูสิ', 'No memories yet — add one!')}</div>
        ) : (
          <div className="space-y-1.5">
            {memories.map((mm) => (
              <div key={mm.id} className="glass rounded-xl px-3 py-2 flex items-center gap-2 text-xs">
                <Brain size={12} style={{ color: 'var(--acc2)' }} className="shrink-0" />
                <span className="flex-1 min-w-0 break-words">{mm.text}</span>
                <button onClick={() => removeMemory(mm.id)} className="text-red-400 shrink-0"><X size={13} /></button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* ===== ปลดล็อกด้วยลายนิ้วมือ ===== */}
      <Card className="p-4 flex items-center gap-3">
        <Fingerprint size={18} style={{ color: 'var(--acc2)' }} className="shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold">{t('ปลดล็อกด้วยลายนิ้วมือ / ใบหน้า', 'Unlock with fingerprint / face')}</div>
          <div className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('ใช้แทน PIN ได้บนเครื่องที่รองรับ (PIN ยังใช้ได้เสมอ)', 'Use instead of PIN on supported devices (PIN always works)')}</div>
        </div>
        <button
          onClick={() => setSettings({ useBiometric: !settings.useBiometric })}
          className="w-11 h-6 rounded-full p-0.5 transition-colors duration-200 shrink-0"
          style={{ background: settings.useBiometric ? 'var(--acc1)' : 'rgba(148,163,184,0.35)' }}
        >
          <div className="w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200" style={{ transform: settings.useBiometric ? 'translateX(20px)' : 'translateX(0)' }} />
        </button>
      </Card>

      {/* ===== สถิติการใช้งาน ===== */}
      <Card className="p-4 space-y-2">
        <div className="font-semibold text-sm flex items-center gap-2"><BarChart3 size={15} style={{ color: 'var(--acc1)' }} /> {t('สถิติการใช้งาน', 'Usage stats')}</div>
        {Object.keys(usage).length === 0 ? (
          <div className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('ยังไม่มีการใช้งาน — เริ่มแชทแล้วสถิติจะขึ้นที่นี่', 'No usage yet — start chatting and stats will appear here')}</div>
        ) : (
          <div className="space-y-1.5">
            {Object.entries(usage).map(([keyId, u]) => {
              const k = allKeys.find((x) => x.id === keyId);
              const name = keyId === 'free' ? t('โหมดฟรี (ไม่ใช้คีย์)', 'Free (keyless)') : k?.label ?? t('คีย์ที่ถูกลบ', 'Deleted key');
              return (
                <div key={keyId} className="glass rounded-xl px-3 py-2 flex items-center gap-2 text-xs">
                  <span className="flex-1 truncate">{name}</span>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--text2)' }}>
                    {u.requests} {t('ครั้ง', 'req')} · ~{Math.round(u.chars / 4).toLocaleString()} tokens
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ===== อัปเดตแอป ===== */}
      <Card className="p-4 space-y-3">
        <div className="font-semibold text-sm flex items-center gap-2"><CloudDownload size={15} style={{ color: 'var(--acc1)' }} /> {t('อัปเดตแอป', 'App update')}</div>
        <div className="text-xs" style={{ color: 'var(--text2)' }}>
          Haru AI v6.0.2 · {t('ติดตั้งเมื่อ', 'Installed')} {new Date(installedAt).toLocaleDateString()}
        </div>
        <Btn small variant="soft" disabled={checkingUpdate} onClick={async () => {
          setCheckingUpdate(true);
          try {
            const u = await checkForUpdate(installedAt);
            setUpdateInfo({ checked: true, ...u });
            if (!u.available) toast(t('ใช้เวอร์ชันล่าสุดอยู่แล้ว!', 'You are on the latest version!'));
          } catch (e) { toast((e as Error).message, 'error'); }
          setCheckingUpdate(false);
        }}>
          <RefreshCw size={13} /> {t('ตรวจสอบอัปเดต', 'Check for updates')}
        </Btn>
        {updateInfo?.available && (
          <div className="rounded-xl px-3 py-2.5 text-xs space-y-2" style={{ background: 'color-mix(in srgb, var(--acc2) 12%, transparent)', border: '1px solid var(--border)' }}>
            <div className="font-semibold">{t('มีเวอร์ชันใหม่พร้อมดาวน์โหลด!', 'New version ready to download!')}</div>
            <div className="flex gap-2">
              <Btn small onClick={() => openExternal(updateInfo.url)}><CloudDownload size={13} /> {t('ดาวน์โหลดเลย', 'Download now')}</Btn>
              <Btn small variant="ghost" onClick={() => { navigator.clipboard?.writeText(updateInfo.url); toast(t('คัดลอกลิงก์แล้ว', 'Link copied')); }}>{t('คัดลอกลิงก์', 'Copy link')}</Btn>
            </div>
          </div>
        )}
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
          <p><b className="grad-text">Haru AI</b> v6.0.2 — {t('ผู้ช่วย AI ส่วนตัวสุดน่ารัก — คลังคีย์ + เอเจนต์ + ปลั๊กอิน + MCP + แชท AI ในที่เดียว', 'Your adorable personal AI — key vault + agents + plugins + MCP + chat in one app')}</p>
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
      {/* Modal คู่มือสมัคร Google OAuth Client ID */}
      <Modal open={oauthGuideOpen} onClose={() => setOauthGuideOpen(false)} title={t('เปิดใช้ Google Sign-In เต็มรูปแบบ (มีรูปโปรไฟล์)', 'Enable full Google Sign-In (real avatar)')}>
        <div className="space-y-3 text-xs leading-relaxed">
          <p style={{ color: 'var(--text2)' }}>
            {t('ตอนนี้แอปเลือกบัญชี Google จากเครื่องได้แล้ว (v4.6) แต่การดึง "รูปโปรไฟล์+ชื่อจริงจาก Google" แบบแอป Grok ต้องมี OAuth Client ID ของคุณเอง สมัครฟรี ทำตามนี้ ~5 นาที:', 'The app already picks device Google accounts (v4.6), but fetching your real Google avatar & name needs your own OAuth Client ID. It is free — about 5 minutes:')}
          </p>
          {[
            t('เข้า console.cloud.google.com แล้วล็อกอิน Google ของคุณ', 'Open console.cloud.google.com and sign in'),
            t('สร้าง Project ใหม่ (ตั้งชื่ออะไรก็ได้ เช่น Haru AI)', 'Create a new project (any name, e.g. Haru AI)'),
            t('ไปที่ APIs & Services → OAuth consent screen → เลือก External → กรอกชื่อแอป+อีเมล → Save', 'APIs & Services → OAuth consent screen → External → app name + email → Save'),
            t('ไปที่ Credentials → Create Credentials → OAuth client ID → ประเภท Web application → Create', 'Credentials → Create Credentials → OAuth client ID → Web application → Create'),
            t('คัดลอก Client ID (ลงท้าย .apps.googleusercontent.com) มาวางในช่อง Google OAuth Client ID ในการ์ดนี้', 'Copy the Client ID (ends with .apps.googleusercontent.com) into the field on this card'),
          ].map((step, i) => (
            <div key={i} className="flex gap-2.5">
              <span className="w-5 h-5 rounded-full btn-grad text-white text-[10px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
              <span>{step}</span>
            </div>
          ))}
          <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--acc2)' }}>
            <ExternalLink size={12} /> console.cloud.google.com/apis/credentials
          </a>
          <div className="rounded-xl px-3 py-2 text-[10px]" style={{ background: 'color-mix(in srgb, var(--ok) 10%, transparent)', color: 'var(--text2)' }}>
            {t('ได้ Client ID แล้วบอกฮารุได้เลย เวอร์ชันหน้าจะเปิดดึงรูปโปรไฟล์จริงให้สมบูรณ์', 'Once you have a Client ID, tell Haru — the next build will enable real avatar fetching fully')}
          </div>
        </div>
      </Modal>
    </div>
  );
}
