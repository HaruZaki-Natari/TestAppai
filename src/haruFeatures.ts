// ===== ความสามารถเสริมของ Haru AI: เสียง (พูด/ฟัง), แชร์การ์ดรูปภาพ, เช็กอัปเดต, haptic =====
import { Capacitor } from '@capacitor/core';

// ---------- Haptics (สั่นเบา ๆ แบบพรีเมียม) ----------
export async function hapticTap() {
  try {
    if (!Capacitor.isNativePlatform()) return;
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch { /* ไม่รองรับก็ข้าม */ }
}

export async function hapticOk() {
  try {
    if (!Capacitor.isNativePlatform()) return;
    const { Haptics, NotificationType } = await import('@capacitor/haptics');
    await Haptics.notification({ type: NotificationType.Success });
  } catch { /* ไม่รองรับก็ข้าม */ }
}

// ---------- Text-to-Speech (ให้อ่านออกเสียง) ----------
export function speakText(text: string, lang: string): boolean {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return false;
    synth.cancel();
    const clean = text.replace(/```[\s\S]*?```/g, ' ').replace(/[*#_>`]/g, '').slice(0, 4000);
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang;
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeak() {
  try { window.speechSynthesis?.cancel(); } catch { /* เงียบ */ }
}

// ---------- Speech-to-Text (พูดแทนพิมพ์) ----------
export function speechInputSupported(): boolean {
  return typeof window !== 'undefined' &&
    !!((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition);
}

export function listenOnce(lang: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const w = window as unknown as Record<string, unknown>;
    const Rec = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => SpeechRecognitionLike) | undefined;
    if (!Rec) { reject(new Error('อุปกรณ์นี้ไม่รองรับการพูดแทนพิมพ์')); return; }
    const rec = new Rec();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => resolve(e.results?.[0]?.[0]?.transcript ?? '');
    rec.onerror = (e) => reject(new Error('ฟังเสียงไม่สำเร็จ: ' + (e.error ?? '')));
    rec.start();
  });
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: (e: { results?: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
  onerror: (e: { error?: string }) => void;
  start: () => void;
}

// ---------- แชร์ข้อความเป็นการ์ดรูปภาพสวย ๆ ----------
export async function shareAsImage(text: string, subtitle = 'Haru AI'): Promise<'shared' | 'downloaded'> {
  const W = 1080;
  const pad = 90;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '500 42px "IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif';
  ctx.font = font;
  const maxW = W - pad * 2;
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const ch of para) {
      if (ctx.measureText(line + ch).width > maxW) { lines.push(line); line = ch; }
      else line += ch;
    }
    lines.push(line);
  }
  const shown = lines.slice(0, 24);
  const lineH = 66;
  const H = pad * 2 + 160 + shown.length * lineH + 80;
  canvas.width = W;
  canvas.height = H;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#151a35');
  g.addColorStop(0.6, '#0a0e17');
  g.addColorStop(1, '#0d2a33');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const bar = ctx.createLinearGradient(0, 0, W, 0);
  bar.addColorStop(0, '#7c6cf6');
  bar.addColorStop(1, '#2dd4e8');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, W, 12);
  ctx.font = '700 54px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = bar;
  ctx.fillText(subtitle, pad, pad + 40);
  ctx.font = font;
  ctx.fillStyle = '#eaeef8';
  shown.forEach((l, i) => ctx.fillText(l, pad, pad + 140 + i * lineH));
  if (lines.length > shown.length) {
    ctx.fillStyle = '#8b98b0';
    ctx.fillText('…', pad, pad + 140 + shown.length * lineH);
  }
  ctx.font = '600 34px "Plus Jakarta Sans", "IBM Plex Sans Thai", sans-serif';
  ctx.fillStyle = '#8b98b0';
  ctx.fillText('สร้างด้วย Haru AI', pad, H - pad + 10);
  const dataUrl = canvas.toDataURL('image/png');
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], 'haru-ai-share.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Haru AI' });
      return 'shared';
    }
  } catch { /* ดาวน์โหลดแทน */ }
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'haru-ai-share.png';
  a.click();
  return 'downloaded';
}

// ---------- ตรวจสอบอัปเดตจาก GitHub Releases ----------
export interface UpdateInfo {
  available: boolean;
  url: string;
  updatedAt: number;
  size?: number;
}

export async function checkForUpdate(installedAt: number): Promise<UpdateInfo> {
  const res = await fetch('https://api.github.com/repos/HaruZaki-Natari/TestAppai/releases/tags/apk-latest', {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error('ตรวจสอบอัปเดตไม่สำเร็จ');
  const j = await res.json();
  const assets: { name: string; updated_at: string; browser_download_url: string; size: number }[] = j.assets ?? [];
  const main = assets.find((a) => a.name === 'HaruAI.apk') ?? assets[0];
  const updatedAt = main ? Date.parse(main.updated_at) : 0;
  return {
    available: updatedAt > installedAt + 120000,
    url: main?.browser_download_url ?? j.html_url,
    updatedAt,
    size: main?.size,
  };
}

export async function openExternal(url: string) {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url });
      return;
    }
  } catch { /* ใช้วิธีปกติ */ }
  window.open(url, '_blank', 'noopener');
}
