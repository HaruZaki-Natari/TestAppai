<div align="center">

<img src="assets/banner.png" alt="AI Key Vault banner" width="100%" />

# 🔐 AI Key Vault

**ศูนย์รวม API Key ของ AI ทุกค่าย + ระบบปลั๊กอิน + MCP + แชท AI — ในแอปเดียว**

เก็บคีย์ · ต่อปลั๊กอิน (รวม GitHub และสร้างเองได้) · เชื่อมต่อ MCP · แชทกับ AI ได้จริง · เข้ารหัส AES-GCM 256 · ข้อมูลอยู่ในเครื่องคุณ 100%

[![Build Android APK](https://github.com/HaruZaki-Natari/TestAppai/actions/workflows/build-apk.yml/badge.svg)](https://github.com/HaruZaki-Natari/TestAppai/actions/workflows/build-apk.yml)
[![Download APK](https://img.shields.io/badge/⬇%20ดาวน์โหลด-APK%20ล่าสุด-8b5cf6?style=for-the-badge)](https://github.com/HaruZaki-Natari/TestAppai/releases/tag/apk-latest)

**[📲 ดาวน์โหลด APK ล่าสุด](https://github.com/HaruZaki-Natari/TestAppai/releases/tag/apk-latest)** — build อัตโนมัติทุกครั้งที่ push ด้วย GitHub Actions

</div>

---

## ✨ ความสามารถ

### 🗝️ คลัง API Keys
- รองรับ **OpenAI, Anthropic Claude, Google Gemini, OpenRouter, Groq, DeepSeek, xAI Grok, Mistral, Perplexity, Together, Fireworks, Cohere, HuggingFace, Azure OpenAI, Ollama (ในเครื่อง)** และ **สร้างผู้ให้บริการเองได้ไม่จำกัด** (OpenAI-compatible)
- เพิ่ม / แก้ไข / ลบ / ค้นหา / ปักหมุด / ใส่โน้ตประจำคีย์
- **ทดสอบคีย์ได้จริง** — ยิงไปที่ API จริง พร้อมดึงรายชื่อโมเดลจากผู้ให้บริการมากรอกให้自动
- ซ่อน/แสดงคีย์, คัดลอก, ส่งออก/นำเข้าคลัง (JSON หรือไฟล์เข้ารหัสด้วยรหัสผ่าน)

### 🧩 ระบบปลั๊กอิน
- **GitHub เชื่อมต่อได้จริง** — ใส่ Personal Access Token (หรือดูข้อมูลสาธารณะจากชื่อผู้ใช้) เพื่อดูโปรไฟล์และ repo ของคุณ
- **คลังปลั๊กอินสำเร็จรูป** กดติดปุ่มเดียว: JSONPlaceholder, CoinGecko (ราคาคริปโตจริง), OpenWeatherMap, httpbin, Notion, Supabase, Custom REST
- **สร้างปลั๊กอินเองได้** — กำหนด Base URL, วิธียืนยันตัวตน (Bearer / Custom Header), Headers และ Actions (GET/POST/PUT/PATCH/DELETE) พร้อมแทนค่า `{input}` / `{{token}}` — รันแล้วเห็นผลลัพธ์ JSON จริงทันที
- ส่งออก/นำเข้าปลั๊กอินเป็น JSON — แชร์ให้เพื่อนได้

### 🕸️ MCP (Model Context Protocol)
- เพิ่ม MCP Server ได้ทั้งแบบ **Streamable HTTP** และ **SSE** พร้อม Headers (เช่น Authorization)
- **ทดสอบเชื่อมต่อได้จริง** (JSON-RPC `initialize`) และ **ดูรายการ Tools** (`tools/list`)
- คลังสำเร็จรูป: **DeepWiki (ใช้ได้ฟรี ไม่ต้องใช้คีย์)**, GitHub MCP, Hugging Face MCP, Notion MCP, Stripe MCP, Zapier MCP
- **ส่งออก/นำเข้า config มาตรฐาน** รูปแบบ `mcpServers` สำหรับ Claude Desktop, Cursor, VS Code ฯลฯ

### 💬 แชท AI ในตัว
- เลือกคีย์จากคลัง → เลือกโมเดล (ดึงรายชื่อโมเดลจริงจาก API ได้) → สนทนาได้เลย
- รองรับ **streaming แบบเรียลไทม์** สำหรับ OpenAI-compatible, Claude และ Gemini, กำหนด System Prompt ได้

### 🎨 ดีไซน์และความปลอดภัย
- UI แบบ **Glassmorphism** สวยงาม ธีมมืด/สว่าง, เปลี่ยนสีประจำแอปได้ 5 สี, แอนิเมชันลื่นไหล (Framer Motion)
- **ไทย / อังกฤษ** สลับได้ทุกเมื่อ, ฟอนต์ Kanit + Inter
- **ล็อกด้วย PIN + เข้ารหัสคีย์ AES-GCM 256** (PBKDF2 150,000 รอบ) — คีย์ถูกเข้ารหัสจริงบนเครื่อง
- Local-first: ข้อมูลทั้งหมดเก็บในเครื่องคุณ ไม่ผ่านเซิร์ฟเวอร์ใด ๆ

---

## 📲 ติดตั้ง APK

1. ไปที่หน้า **[Releases → apk-latest](https://github.com/HaruZaki-Natari/TestAppai/releases/tag/apk-latest)**
2. ดาวน์โหลดไฟล์ **AIKeyVault.apk**
3. เปิดไฟล์บนมือถือ Android แล้วติดตั้ง (อนุญาต "ติดตั้งจากแหล่งที่ไม่รู้จัก" หากเครื่องถาม)

> APK ถูก build ใหม่**อัตโนมัติทุกครั้งที่ push** ด้วย GitHub Actions (`.github/workflows/build-apk.yml`) พร้อมเซ็นลายเซ็นเดิมจาก keystore ที่ cache ไว้ จึงอัปเดตทับของเดิมได้เลย

---

## 🛠️ เทคโนโลยีที่ใช้ (และทำไมถึงเลือก)

| ส่วน | เลือกใช้ | เหตุผล |
|---|---|---|
| ภาษา | **TypeScript** | ปลอดภัย type-checked, ecosystem ใหญ่ที่สุดสำหรับงาน AI/MCP |
| UI | **React 18 + Vite + TailwindCSS + Framer Motion** | สวยงามและพัฒนาเร็วที่สุด, ได้ทั้งเว็บ/PWA |
| สถานะ | **Zustand (persist)** | เก็บข้อมูลลง localStorage อัตโนมัติ |
| เข้ารหัส | **WebCrypto AES-GCM 256 + PBKDF2** | มาตรฐานเดียวกับแอปธนาคาร ใช้ได้ทั้งบนเว็บและ Android WebView |
| แอปมือถือ | **Capacitor 6 (Android)** | ห่อเว็บเป็น APK ได้เนทีฟ, เรียก API ภายนอกได้ไม่ติด CORS แบบเว็บ, build ผ่าน CI ได้ |

**แนะนำภาษาสำหรับแอปแนวนี้:**
- 🥇 **TypeScript + React + Capacitor** (ที่ใช้ในโปรเจกต์นี้) — ถ้าอยากได้ทั้งเว็บและ APK จากโค้ดเดียว พัฒนาเร็วสุด UI สวยง่ายสุด และต่อ AI/MCP SDK ได้สะดวกที่สุด
- 🥈 **Dart + Flutter** — ถ้าเน้นแอปมือถือล้วน ๆ อยากได้ UI นิ่งทุกแพลตฟอร์มด้วยโค้ดเดียว (ต้องลง Flutter SDK)
- 🥉 **Kotlin + Jetpack Compose** — ถ้าจะลงลึกเฉพาะ Android จริงจัง (WorkManager, biometric ฯลฯ)
- ทางเลือกอื่น: **React Native / Expo** ถ้าถนัด JS และอยากได้ native feel

---

## 🚀 รันบนเครื่องนักพัฒนา

```bash
npm install
npm run dev        # เปิด http://localhost:5173
npm run build      # build ลง dist/
npm run typecheck  # ตรวจ TypeScript
```

### Build APK เอง (ต้องมี Android Studio / JDK 17)
```bash
npm run build
npx cap add android   # ครั้งแรกครั้งเดียว
npx cap sync android
cd android && ./gradlew assembleDebug
# ได้ APK ที่ android/app/build/outputs/apk/debug/
```

---

## 📁 โครงสร้างโปรเจกต์

```
├── .github/workflows/build-apk.yml   # CI: build + sign + release APK อัตโนมัติ
├── assets/                           # ไอคอนแอป + แบนเนอร์
├── public/                           # ไอคอนเว็บ + manifest (PWA)
├── src/
│   ├── api.ts                        # ต่อ API จริง: ทดสอบคีย์, แชท, GitHub, ปลั๊กอิน, MCP
│   ├── crypto.ts                     # AES-GCM 256 + PBKDF2
│   ├── store.ts                      # Zustand + persist (คลังข้อมูลทั้งหมด)
│   ├── providers.ts                  # คลังผู้ให้บริการ AI 15+ ค่าย
│   ├── builtinPlugins.ts             # ปลั๊กอินสำเร็จรูป
│   ├── mcpCatalog.ts                 # คลัง MCP + export/import config
│   └── pages/                        # Dashboard, Keys, Plugins, MCP, Chat, Settings
└── capacitor.config.ts               # ตั้งค่า APK (com.haruzaki.aikeyvault)
```

---

## 🔒 ความเป็นส่วนตัว

ข้อมูลทั้งหมด (คีย์, ปลั๊กอิน, MCP, แชท) เก็บในเครื่องของคุณผ่าน localStorage ของแอปเท่านั้น ไม่มี backend ไม่มีการส่งข้อมูลไปที่ใด — ยกเว้นตอนที่คุณกดทดสอบ/แชท ซึ่งจะยิงตรงจากเครื่องของคุณไปยังผู้ให้บริการ AI ด้วยคีย์ของคุณเอง

สร้างด้วย ❤️ โดย [HaruZaki-Natari](https://github.com/HaruZaki-Natari)
