import type { CustomPluginDef } from './types';

// GitHub เป็นปลั๊กอินพิเศษ มี UI เฉพาะของตัวเอง (ดูหน้า Plugins)
export const GITHUB_PLUGIN_ID = 'github';

// ===== คลังปลั๊กินสำเร็จรูป — กดติดปุ่มเดียวแล้วใช้งานได้เลย =====
export const PLUGIN_TEMPLATES: CustomPluginDef[] = [
  {
    id: 'tpl-jsonplaceholder',
    name: 'JSONPlaceholder (ทดสอบ)',
    emoji: '🧪',
    color: '#22d3ee',
    description: 'Free API สำหรับทดสอบระบบปลั๊กอิน — ไม่ต้องใช้คีย์',
    baseUrl: 'https://jsonplaceholder.typicode.com',
    authType: 'none',
    actions: [
      { id: 'a1', name: 'ดูโพสต์ตาม ID', method: 'GET', path: '/posts/{input}', needsInput: true, inputHint: 'ใส่เลข 1-100' },
      { id: 'a2', name: 'ดูรายชื่อผู้ใช้', method: 'GET', path: '/users' },
    ],
    docsUrl: 'https://jsonplaceholder.typicode.com',
  },
  {
    id: 'tpl-coingecko',
    name: 'CoinGecko ราคาคริปโต',
    emoji: '🦎',
    color: '#8dc63f',
    description: 'ดูราคาเหรียญแบบเรียลไทม์ — ฟรี ไม่ต้องใช้คีย์',
    baseUrl: 'https://api.coingecko.com/api/v3',
    authType: 'none',
    actions: [
      {
        id: 'a1', name: 'ดูราคาเหรียญ (USD/THB)', method: 'GET',
        path: '/simple/price?ids={input}&vs_currencies=usd,thb&include_24hr_change=true',
        needsInput: true, inputHint: 'เช่น bitcoin,ethereum',
      },
    ],
    docsUrl: 'https://www.coingecko.com/en/api',
  },
  {
    id: 'tpl-openweather',
    name: 'OpenWeatherMap',
    emoji: '🌤',
    color: '#f59e0b',
    description: 'สภาพอากาศทุกเมืองทั่วโลก (สมัคร API key ฟรีได้)',
    baseUrl: 'https://api.openweathermap.org/data/2.5',
    authType: 'none',
    actions: [
      {
        id: 'a1', name: 'สภาพอากาศรายเมือง', method: 'GET',
        path: '/weather?q={input}&appid={{token}}&units=metric&lang=th',
        needsInput: true, inputHint: 'เช่น Bangkok, Tokyo',
      },
    ],
    docsUrl: 'https://openweathermap.org/api',
  },
  {
    id: 'tpl-httpbin',
    name: 'httpbin (ทดสอบ HTTP)',
    emoji: '📡',
    color: '#a78bfa',
    description: 'ทดสอบยิง request แบบ GET/POST ดูผลลัพธ์จริง',
    baseUrl: 'https://httpbin.org',
    authType: 'none',
    actions: [
      { id: 'a1', name: 'ทดสอบ GET', method: 'GET', path: '/get' },
      { id: 'a2', name: 'ทดสอบ POST', method: 'POST', path: '/post', body: '{"message":"{input}"}', needsInput: true, inputHint: 'ข้อความอะไรก็ได้' },
    ],
    docsUrl: 'https://httpbin.org',
  },
  {
    id: 'tpl-notion',
    name: 'Notion',
    emoji: '📝',
    color: '#e2e8f0',
    description: 'ค้นหาหน้าใน workspace ของคุณ (ต้องใช้ Integration token)',
    baseUrl: 'https://api.notion.com/v1',
    authType: 'bearer',
    headers: [{ key: 'Notion-Version', value: '2022-06-28' }],
    actions: [
      { id: 'a1', name: 'ค้นหา (Search)', method: 'POST', path: '/search', body: '{"query":"{input}","page_size":5}', needsInput: true, inputHint: 'คำค้นหา' },
    ],
    docsUrl: 'https://www.notion.so/my-integrations',
  },
  {
    id: 'tpl-supabase',
    name: 'Supabase REST',
    emoji: '⚡',
    color: '#3ecf8e',
    description: 'เรียกดูข้อมูลจากตาราง — แก้ Base URL เป็นโปรเจกต์ของคุณ',
    baseUrl: 'https://YOUR-PROJECT.supabase.co/rest/v1',
    authType: 'header',
    authHeaderName: 'apikey',
    actions: [
      { id: 'a1', name: 'ดูข้อมูลจากตาราง', method: 'GET', path: '/{input}?select=*&limit=10', needsInput: true, inputHint: 'ชื่อตาราง' },
    ],
    docsUrl: 'https://supabase.com/docs/guides/api',
  },
  {
    id: 'tpl-custom-rest',
    name: 'Custom REST API',
    emoji: '🔧',
    color: '#22d3ee',
    description: 'เริ่มจากศูนย์ — กำหนด URL, วิธียืนยันตัวตน และ action เองทั้งหมด',
    baseUrl: 'https://api.example.com',
    authType: 'bearer',
    actions: [{ id: 'a1', name: 'เรียกใช้งาน', method: 'GET', path: '/' }],
  },
];

export const newEmptyPlugin = (): CustomPluginDef => ({
  id: 'plug-' + Math.random().toString(36).slice(2, 10),
  name: '',
  emoji: '🔌',
  color: '#8b5cf6',
  description: '',
  baseUrl: '',
  authType: 'none',
  headers: [],
  actions: [{ id: 'a1', name: 'เรียกใช้งาน', method: 'GET', path: '/' }],
});
