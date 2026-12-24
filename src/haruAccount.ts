// ===== ปลั๊กอิน native HaruAccount: เลือกบัญชี Google ที่มีอยู่ในเครื่องจริง =====
// เด้งไดอะล็อก "เลือกบัญชี" ของ Android พร้อมบัญชี Google ทั้งหมดในเครื่องให้กดเลือก
import { Capacitor, registerPlugin } from '@capacitor/core';

interface HaruAccountPlugin {
  pickGoogleAccount(): Promise<{ email: string }>;
}

const HaruAccount = registerPlugin<HaruAccountPlugin>('HaruAccount');

export const isNativeApp = () => Capacitor.isNativePlatform();

// คืนอีเมลของบัญชีที่เลือก ('' = ผู้ใช้ยกเลิก) — ใช้ได้เฉพาะในแอป Android ตัวจริง
export async function pickDeviceGoogleAccount(): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('การเลือกบัญชีจากเครื่องใช้ได้ในแอป Android บนมือถือจริงเท่านั้น');
  }
  const r = await HaruAccount.pickGoogleAccount();
  return (r.email || '').trim();
}
