import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' ทำให้ไฟล์ build ทำงานได้ทั้งบนเว็บและใน APK (Capacitor)
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173, allowedHosts: true },
  preview: { host: true, port: 4173, allowedHosts: true },
  build: { chunkSizeWarningLimit: 1600 },
});
