import { useVault } from './store';

// hook แปลภาษาแบบ inline: ใช้ t('ข้อความไทย', 'English text')
export function useT() {
  const lang = useVault((s) => s.settings.lang);
  return (th: string, en: string) => (lang === 'th' ? th : en);
}

export function useLang() {
  return useVault((s) => s.settings.lang);
}
