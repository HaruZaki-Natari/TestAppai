import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.haruzaki.aikeyvault',
  appName: 'Haru AI',
  webDir: 'dist',
  android: {
    // อนุญาตให้เรียก HTTP (เช่น Ollama / MCP server ในเครื่อง) จากในแอปได้
    allowMixedContent: true,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
