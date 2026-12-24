// ===== ระบบเข้ารหัสของ Vault: AES-GCM 256 + PBKDF2 (WebCrypto) =====

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64(buf: ArrayBuffer | Uint8Array): string {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  b.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s);
}

export function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const b = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}

export function genSalt(): string {
  return toB64(crypto.getRandomValues(new Uint8Array(16)));
}

export async function sha256hex(s: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function deriveKey(secret: string, saltB64: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(saltB64), iterations: 150000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptWithKey(key: CryptoKey, plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain));
  return `enc1.${toB64(iv)}.${toB64(ct)}`;
}

export async function decryptWithKey(key: CryptoKey, blob: string): Promise<string> {
  const parts = blob.split('.');
  if (parts.length !== 3) throw new Error('bad blob');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(parts[1]) }, key, fromB64(parts[2]));
  return dec.decode(pt);
}

// เข้ารหัสด้วยรหัสผ่าน (สำหรับ export ไฟล์ vault)
export async function encryptWithPassword(password: string, plain: string): Promise<string> {
  const salt = genSalt();
  const key = await deriveKey(password, salt);
  const blob = await encryptWithKey(key, plain);
  return `AIV1.${salt}.${blob}`;
}

export async function decryptWithPassword(password: string, data: string): Promise<string> {
  const parts = data.trim().split('.');
  if (parts[0] !== 'AIV1' || parts.length < 5) throw new Error('รูปแบบไฟล์ไม่ถูกต้อง');
  const salt = parts[1];
  const blob = parts.slice(2).join('.');
  const key = await deriveKey(password, salt);
  return decryptWithKey(key, blob);
}

// session key ของ PIN (อยู่ในหน่วยความจำเท่านั้น ไม่ถูกบันทึกลงดิสก์)
let sessionKey: CryptoKey | null = null;
export const setSessionKey = (k: CryptoKey | null) => {
  sessionKey = k;
};
export const getSessionKey = () => sessionKey;
