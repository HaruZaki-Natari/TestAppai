<div align="center">

<img src="assets/banner.png" alt="AI Key Vault banner" width="100%" />

# 🔐 AI Key Vault v2

**ศูนย์รวม AI ครบวงจร — API Keys · แชทสไตล์ AI Studio · เอเจนต์อัตโนมัติ · GitHub Studio · ตลาดปลั๊กอิน · MCP · เจนภาพฟรี**

[![Build Android APK](https://github.com/HaruZaki-Natari/TestAppai/actions/workflows/build-apk.yml/badge.svg)](https://github.com/HaruZaki-Natari/TestAppai/actions/workflows/build-apk.yml)
[![Download APK](https://img.shields.io/badge/⬇%20ดาวน์โหลด-APK%20ล่าสุด-8b5cf6?style=for-the-badge)](https://github.com/HaruZaki-Natari/TestAppai/releases/tag/apk-latest)

**[📲 ดาวน์โหลด APK ล่าสุด](https://github.com/HaruZaki-Natari/TestAppai/releases/tag/apk-latest)** — build อัตโนมัติทุกครั้งที่ push ด้วย GitHub Actions

</div>

---

## ✨ ความสามารถทั้งหมด (v2)

### 💬 แชท AI สไตล์ AI Studio (เทียบเท่า/เหนือกว่า Playground ทั่วไป)
- **หลายบทสนทนา** — สร้าง/สลับ/ลบได้ ตั้งชื่ออัตโนมัติ
- **Run settings ครบ**: System instructions, Temperature, Top-P, Output length (max tokens), Stop sequences, **Structured outputs (JSON)**, **Thinking level** (Gemini 2.5 / Claude / OpenAI reasoning), Safety settings
- **Grounding with Google Search ใช้ได้จริง** (Gemini) — แสดงแหล่งอ้างอิงที่กดเปิดได้
- บล็อกโค้ดพร้อม **พรีวิว HTML ในตัว** + คัดลอก/ดาวน์โหลดโค้ด, ปุ่มตอบใหม่ (regenerate)
- **แชทได้ทันทีโดยไม่ต้องมี API key** ผ่าน Pollinations (ฟรี 100%)

### 🤖 ระบบเอเจนต์ (Agent System) — สถาปัตยกรรมแยกส่วน
- **แยกโมดูลชัดเจน**: `src/gemini/client.ts` (Gemini API Client + retry/backoff 429 Free Tier), `src/agent/tools.ts` (Tool registry + executor — เพิ่ม tool ใหม่ง่าย), `src/agent/geminiAgent.ts` (Function Calling Loop: functionCall ↔ functionResponse, max_steps, Approve/Reject, หยุดได้)
- **ตั้งค่าใน Settings**: เลือกคีย์ Gemini จากคลัง (ไม่ hardcode), โมเดลเริ่มต้น `gemini-helium` (ปรับได้), Thinking Level (Low/Medium/High), `max_steps` (ค่าเริ่มต้น 8 — กันวนลูป + ประหยัดโควตา RPD)
- **รันเอเจนต์จากหน้าแชทได้** — เปิด "โหมดเอเจนต์ Gemini" ใน Run settings แล้วสถานะ (กำลังคิด/เรียก tool/ผลลัพธ์/retry) แสดงสดในหน้าแชท พร้อมปุ่ม Approve/Reject สำหรับ tool ที่แก้ไขข้อมูลสำคัญ และปุ่มหยุดระหว่างทำงาน
- เอเจนต์สำเร็จรูป 5 ตัว: **Code Agent, Research Agent, GitHub Builder Agent, Data & API Agent, Planner Agent** + **สร้างเอเจนต์เองได้ไม่จำกัด** (เลือกอวตาร บุคลิก เครื่องมือ สิทธิ์)
- **Tool-calling จริง**: เครื่องคิดเลข, รัน JavaScript ใน sandbox (Web Worker), เรียก HTTP API ใดก็ได้, อ่าน/เขียนโน้ต, สร้าง GitHub repo / เขียนไฟล์ / เปิด issue, เรียกเครื่องมือ MCP
- **ระบบสิทธิ์ 3 แบบ**: **Default** (ถามก่อนใช้เครื่องมือ) / **Turbo** (รันอัตโนมัติ) / **Custom** (กำหนดสิทธิ์รายเครื่องมือ)
- รองรับ native function calling (OpenAI/Gemini) และ ReAct fallback (Claude/อื่น ๆ/โมเดลฟรี) + แสดง **Execution trace** ทุกขั้นตอน + ประวัติการทำงาน

### 🐙 GitHub Studio (ต่อ GitHub แล้วช่วยสร้างของได้จริง)
- **AI Project Generator** — อธิบายโปรเจกต์ที่อยากได้ → AI สร้างไฟล์ทั้งโปรเจกต์ (README + โค้ด) → พรีวิว → **สร้าง repo และ push ขึ้น GitHub จริงในคลิกเดียว**
- **จัดการ Repo/ไฟล์** — เปิดดูทั้ง repo, แก้ไขไฟล์และ commit ได้จากในแอป, สร้างไฟล์ใหม่
- สร้าง **Issue** และ **Gist** ได้ในตัว

### 🧩 Plugin Marketplace
- แบบ Marketplace/Installed พร้อมค้นหา หมวดหมู่ และ Featured
- **GitHub เชื่อมต่อได้จริง** (โปรไฟล์ + repo)
- ปลั๊กอินสำเร็จรูป 17 ตัว: **Notion (Featured), Google Docs / Sheets / Drive / Gmail (Google Workspace), Telegram Bot, Discord, Slack, Wikipedia, Hugging Face, CoinGecko, Open-Meteo, OpenWeatherMap, JSONPlaceholder, httpbin, Supabase, Custom REST**
- **สร้างปลั๊กอินเอง** กำหนด URL / auth / headers / actions เอง + import/export JSON — รองรับ OAuth token สำหรับ Google Workspace

### 🕸️ MCP (Model Context Protocol)
- Streamable HTTP / SSE + Headers, ทดสอบ `initialize` และ `tools/list` ได้จริง, เรียก tool จากเอเจนต์ได้
- คลังสำเร็จรูป: DeepWiki (ฟรีไม่ใช้คีย์), GitHub, Hugging Face, Notion, Stripe, Zapier
- **Export/Import config มาตรฐาน** (`mcpServers`) สำหรับ Claude Desktop / Cursor / VS Code

### 🎨 Image Studio — เจนภาพด้วย AI ฟรี
- ขับเคลื่อนโดย Pollinations — **ไม่ต้องใช้ API key ไม่จำกัดจำนวน** เลือกขนาด/สไตล์/seed ได้ ดาวน์โหลดได้ พร้อมแกลเลอรีส่วนตัว

### 🗝️ คลัง API Keys
- รองรับ 15 ค่าย: OpenAI, Claude, Gemini, OpenRouter, Groq, DeepSeek, xAI, Mistral, Perplexity, Together, Fireworks, Cohere, HuggingFace, Azure, Ollama + **สร้างผู้ให้บริการเองได้**
- ทดสอบคีย์จริง + ดึงรายชื่อโมเดลจาก API + ส่งออก/นำเข้าคลัง (เข้ารหัสได้)

### 🆓 AI ฟรีไม่ต้องใช้คีย์ (อัปเกรดแล้ว)
- **Pollinations** — แชทและเจนภาพในแอปได้ทันทีโดยไม่ต้องมีคีย์ใด ๆ
- **โมเดล `auto` + fallback chain** — ถ้าโมเดลฟรีตัวไหนล่ม/ติดลิมิต สลับตัวอื่นให้เองอัตโนมัติ (openai-fast → openai → mistral → llama → deepseek) พร้อมบอกว่าตัวไหนตอบ
- **ดึงรายชื่อโมเดลฟรีสด ๆ จาก server** พร้อมคำอธิบายและความสามารถ (vision/reasoning)
- **แนบรูปถาม AI ได้ (Vision)** — ทั้งโหมดฟรี, Gemini และ OpenAI-compatible
- **คู่มือ "รับคีย์ฟรีใน 1 นาที"** ในหน้า API Keys — Gemini, Groq, OpenRouter, Cerebras, HuggingFace, Mistral (Free Tier แรงกว่าโมเดลไม่ใช้คีย์มาก) + ผู้ให้บริการ Cerebras ความเร็วสูงพิเศษ
- ทางลัดเปิด **Meta AI** (ไม่มี API สาธารณะ), ChatGPT, Gemini, Copilot, DeepSeek, Perplexity, HuggingChat
- โมเดล **Llama ของ Meta** ใช้ในแอปได้จริงผ่าน Groq / HuggingFace (สมัครคีย์ฟรี)

### 🔒 ความปลอดภัยและดีไซน์
- ล็อก PIN + เข้ารหัส **AES-GCM 256** (PBKDF2 150,000 รอบ), ข้อมูลเก็บในเครื่อง 100%
- Glassmorphism, มืด/สว่าง, 5 สี accent, ไทย/อังกฤษ — **ภาพประกอบและอวตารทั้งหมดเจนด้วย AI** ไม่ใช่อิโมจิ

---

## 📲 ติดตั้ง APK

1. ไปที่ **[Releases → apk-latest](https://github.com/HaruZaki-Natari/TestAppai/releases/tag/apk-latest)**
2. ดาวน์โหลด **AIKeyVault.apk** แล้วเปิดติดตั้งบน Android

> APK build ใหม่อัตโนมัติทุกครั้งที่ push (GitHub Actions) เซ็นลายเซ็นเดิมจาก keystore ที่ cache ไว้ — อัปเดตทับของเดิมได้เลย

## 🛠️ เทคโนโลยี

TypeScript · React 18 · Vite · TailwindCSS · Framer Motion · Zustand · WebCrypto (AES-GCM 256) · Capacitor 6 (Android)

**ทำไมภาษาถึงแนะนำแบบนี้:** TypeScript + React + Capacitor ได้ทั้งเว็บ/PWA/APK จากโค้ดเดียว พัฒนาเร็วที่สุด UI สวยง่ายสุด และ ecosystem ฝั่ง AI/MCP ใหญ่ที่สุด (ทางเลือกอื่น: Flutter สำหรับงาน mobile ล้วน, Kotlin Compose สำหรับ Android ลึก ๆ)

## 🚀 รันบนเครื่องนักพัฒนา

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # build ลง dist/
```

สร้างด้วย ❤️ โดย [HaruZaki-Natari](https://github.com/HaruZaki-Natari)
