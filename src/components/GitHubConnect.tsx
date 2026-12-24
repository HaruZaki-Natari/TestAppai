// ===== เชื่อมต่อ GitHub แบบแอพจริง: ตรวจสิทธิ์ token + สร้าง token คลิกเดียว + OAuth Device Flow (เด้งหน้าอนุญาต) =====
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react';
import { Btn, Field, Input, Spinner, useToast } from './ui';
import { useT } from '../i18n';
import { ghTokenInfo, ghDeviceStart, ghDevicePoll } from '../api';

export default function GitHubConnect({ token, onToken }: { token: string; onToken: (t: string) => void }) {
  const t = useT();
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const [info, setInfo] = useState<{ login: string; scopes: string | null; canWrite: boolean } | null>(null);
  const [clientId, setClientId] = useState(() => localStorage.getItem('haru.gh.clientId') ?? '');
  const [dev, setDev] = useState<{ user_code: string; verification_uri: string; device_code: string; interval: number } | null>(null);
  const [devMsg, setDevMsg] = useState('');
  const pollRef = useRef<number | null>(null);

  useEffect(() => () => { if (pollRef.current) window.clearInterval(pollRef.current); }, []);

  const check = async () => {
    if (!token.trim()) { toast(t('ยังไม่ได้ใส่ token', 'No token yet'), 'error'); return; }
    setChecking(true);
    try {
      const r = await ghTokenInfo(token.trim());
      setInfo(r);
      toast(r.canWrite
        ? t(`token ของ @${r.login} ใช้ได้ — เขียน repo ได้จริง`, `@${r.login}'s token works — can write repos`)
        : t(`token ของ @${r.login} อ่านได้อย่างเดียว — สร้างใหม่จากปุ่มด้านล่าง!`, `@${r.login}'s token is read-only — create a new one below!`),
        r.canWrite ? 'success' : 'error');
    } catch (e) {
      setInfo(null);
      toast(t('token ใช้ไม่ได้: ', 'Token invalid: ') + (e as Error).message, 'error');
    }
    setChecking(false);
  };

  const startDevice = async () => {
    if (!clientId.trim()) { toast(t('ใส่ OAuth Client ID ก่อน (ดูวิธีสมัครด้านล่าง)', 'Enter your OAuth Client ID first (guide below)'), 'error'); return; }
    localStorage.setItem('haru.gh.clientId', clientId.trim());
    setDevMsg(t('กำลังขอรหัสจาก GitHub...', 'Requesting a code from GitHub...'));
    try {
      const d = await ghDeviceStart(clientId.trim());
      setDev(d);
      setDevMsg('');
      if (pollRef.current) window.clearInterval(pollRef.current);
      pollRef.current = window.setInterval(async () => {
        try {
          const r = await ghDevicePoll(clientId.trim(), d.device_code);
          if (r.token) {
            if (pollRef.current) window.clearInterval(pollRef.current);
            setDev(null);
            onToken(r.token);
            toast(t('เชื่อมต่อ GitHub สำเร็จ! ได้สิทธิ์ repo + workflow ครบ', 'GitHub connected! Full repo + workflow access'), 'success');
            try { setInfo(await ghTokenInfo(r.token)); } catch { /* ไม่เป็นไร */ }
          } else if (r.error) {
            if (pollRef.current) window.clearInterval(pollRef.current);
            setDevMsg(r.error);
          }
        } catch { /* เน็ตสะดุด — รอบหน้าลองใหม่ */ }
      }, Math.max(5, d.interval) * 1000);
    } catch (e) {
      setDevMsg((e as Error).message);
    }
  };

  return (
    <div className="rounded-xl p-3 space-y-3" style={{ background: 'color-mix(in srgb, var(--acc1) 6%, transparent)', border: '1px solid var(--border)' }}>
      <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--acc1)' }}>
        <KeyRound size={13} /> {t('เชื่อมต่อ GitHub ให้ครบสิทธิ์ (แบบแอพจริง)', 'Full GitHub access (like real apps)')}
      </div>

      {/* 1) ตรวจสิทธิ์ token ปัจจุบัน */}
      <div className="flex flex-wrap items-center gap-2">
        <Btn small variant="soft" onClick={check} disabled={checking}>
          {checking ? <Spinner size={13} /> : <ShieldCheck size={13} />} {t('ตรวจสิทธิ์ token', 'Check token access')}
        </Btn>
        {info && (
          <span className="text-[11px] flex items-center gap-1" style={{ color: info.canWrite ? 'var(--ok, #34d399)' : 'var(--warn)' }}>
            {info.canWrite ? <CheckCircle2 size={12} /> : <ShieldAlert size={12} />}
            @{info.login} — {info.canWrite
              ? t('เขียน repo ได้ พร้อมใช้งานครบทุกเครื่องมือ', 'can write repos — all tools ready')
              : t('อ่านได้อย่างเดียว! งานเขียนไฟล์/release จะพัง — สร้าง token ใหม่ด้านล่าง', 'read-only! File/release writes will fail — create a new token below')}
          </span>
        )}
      </div>

      {/* 2) สร้าง token สิทธิ์ครบคลิกเดียว */}
      <div className="space-y-1">
        <a
          href="https://github.com/settings/tokens/new?scopes=repo,workflow&description=Haru%20AI"
          target="_blank" rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-lg"
          style={{ background: 'color-mix(in srgb, var(--ok, #34d399) 14%, transparent)', color: 'var(--ok, #34d399)' }}
        >
          <ExternalLink size={12} /> {t('สร้าง Token สิทธิ์ครบ (repo + workflow) — คลิกเดียวจบ', 'Create full-access token (repo + workflow) — one click')}
        </a>
        <p className="text-[10px]" style={{ color: 'var(--text2)' }}>
          {t('กดแล้ว GitHub จะติ๊กสิทธิ์ repo + workflow ให้เลย → กด Generate → ก็อปมาวางในช่อง Token ด้านบน', 'GitHub pre-checks repo + workflow → press Generate → paste it into the Token field above')}
        </p>
      </div>

      {/* 3) OAuth Device Flow — เด้งหน้าอนุญาตแบบแอพอื่น */}
      <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
        <div className="text-[11px] font-semibold flex items-center gap-1.5">
          <Smartphone size={12} /> {t('เชื่อมต่อแบบเด้งหน้าอนุญาต (OAuth — เหมือนแอพอื่น)', 'Connect with an approval screen (OAuth — like other apps)')}
        </div>
        {!dev ? (
          <>
            <p className="text-[10px] leading-relaxed" style={{ color: 'var(--text2)' }}>
              {t('ต้องสมัคร OAuth App ของคุณเองก่อนครั้งเดียว (ฟรี ~2 นาที): 1) เปิด ', 'One-time free setup (~2 min): 1) Open ')}
              <a href="https://github.com/settings/applications/new" target="_blank" rel="noreferrer" className="underline" style={{ color: 'var(--acc2)' }}>github.com/settings/applications/new</a>
              {t(' 2) ตั้งชื่ออะไรก็ได้ Homepage ใส่อะไรก็ได้ 3) เปิดติ๊ก Enable Device Flow 4) กด Register แล้วก็อป Client ID มาวางข้างล่าง (ไม่ต้องใช้ secret)', ' 2) any name, any homepage 3) tick Enable Device Flow 4) Register, then paste the Client ID below (no secret needed)')}
            </p>
            <div className="flex gap-2">
              <Input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="Ov23li... (OAuth Client ID)" className="flex-1 font-mono text-[11px]" />
              <Btn small variant="soft" onClick={startDevice}>{t('เริ่มเชื่อมต่อ', 'Connect')}</Btn>
            </div>
            {devMsg && <p className="text-[11px]" style={{ color: 'var(--warn)' }}>{devMsg}</p>}
          </>
        ) : (
          <div className="rounded-lg p-3 text-center space-y-2" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
            <p className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('1) กดปุ่มด้านล่างแล้วกรอกรหัสนี้ในหน้า GitHub:', '1) Tap below and enter this code on GitHub:')}</p>
            <div className="font-mono font-bold text-2xl tracking-widest" style={{ color: 'var(--acc1)' }}>{dev.user_code}</div>
            <a href={dev.verification_uri} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg" style={{ background: 'var(--acc1)', color: '#fff' }}>
              <ExternalLink size={13} /> {t('เปิดหน้าอนุญาตของ GitHub', 'Open GitHub approval page')}
            </a>
            <p className="text-[10px] flex items-center justify-center gap-1.5" style={{ color: 'var(--text2)' }}>
              <Spinner size={11} /> {t('2) กด Authorize ในนั้น แล้วรอที่นี่สักครู่ แอปจะเชื่อมต่อให้เอง (รหัสหมดอายุใน 15 นาที)', '2) Press Authorize there — the app finishes here automatically (code expires in 15 min)')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
