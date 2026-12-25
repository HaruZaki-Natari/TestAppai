<div align="center">

<img src="assets/splash.png" alt="Haru AI banner" width="100%" />

# 🐰 Haru AI v6.0.2

**ผู้ช่วย AI ส่วนตัวครบวงจรบนมือถือ — แชท AI · ทีม AI หลายโมเดลคุยกันเอง · เอเจนต์ · คลังคีย์ · ปลั๊กอิน · MCP · สตูดิโอภาพ · GitHub Studio**
*All-in-one personal AI assistant for Android — AI chat · multi-model AI teams · agents · key vault · plugins · MCP · image studio · GitHub studio*

[![Build Android APK](https://github.com/HaruZaki-Natari/TestAppai/actions/workflows/build-apk.yml/badge.svg)](https://github.com/HaruZaki-Natari/TestAppai/actions/workflows/build-apk.yml)
[![Download APK](https://img.shields.io/badge/⬇%20ดาวน์โหลด-APK%20ล่าสุด-8b5cf6?style=for-the-badge)](https://github.com/HaruZaki-Natari/TestAppai/releases/download/apk-latest/HaruAI.apk)

**[📲 ดาวน์โหลด HaruAI.apk ล่าสุด / Download latest APK](https://github.com/HaruZaki-Natari/TestAppai/releases/download/apk-latest/HaruAI.apk)**
 build อัตโนมัติทุกครั้งที่ push ด้วย GitHub Actions · *Auto-built on every push via GitHub Actions*

</div>

---

# 🇹🇭 ภาษาไทย — แอปนี้ทำอะไรได้บ้าง (ละเอียดทุกฟีเจอร์)

## 💬 1. แชท AI เต็มจอ สไตล์แอป AI ชั้นนำ
- **เปิดแอปมาเจอหน้าแชททันที** — เต็มจอ ไม่มีอะไรเกะกะ ปุ่ม 3 ขีดมุมซ้ายเปิดลิ้นชักรวมทุกอย่าง (แบบแอป Claude)
- **หลายบทสนทนาไม่จำกัด** — จัดการได้ครบในลิ้นชัก: **กดค้างหรือปุ่ม 3 จุด** → เปลี่ยนชื่อ / ปักหมุดไว้บนสุด / เลือกหลายอันแล้วลบรวด / ส่งออกเป็นไฟล์ Markdown / ลบ (มีระบบยืนยันกันพลาด) พร้อม**ช่องค้นหาบทสนทนา** (ค้นจากชื่อและเนื้อหา) และแสดงวันที่/จำนวนข้อความใต้ชื่อ
- **เลือกโมเดลง่าย ๆ** — ปุ่ม **Model ▾** ข้างล่างช่องพิมพ์ รวมทุกคีย์ที่ใส่ไว้ทั้งหมด + โหมดฟรีไม่ใช้คีย์ (Pollinations) พร้อมปุ่มดึงรายชื่อโมเดลอัตโนมัติและแคชไว้ในเครื่อง
- **เมนูแนบไฟล์แบบ bottom sheet** — ถ่ายรูปจากกล้อง / รูปภาพ (ย่อรูปใหญ่อัตโนมัติก่อนส่ง ประหยัดเน็ต) / เอกสาร-ไฟล์ข้อความ (txt, md, โค้ด, PDF สำหรับ Gemini) / ไฟล์อะไรก็ได้
- **แก้สิทธิ์ Token GitHub ได้จากในแชทเลย** — เมื่อเครื่องมือ GitHub โดน 403 เพราะ token อ่านได้อย่างเดียว จะมีแบนเนอร์สีส้มเด่นเหนือช่องพิมพ์ "แตะแก้สิทธิ์เดี๋ยวนี้" — กดแล้วเด้งเครื่องมือตรวจสิทธิ์/สร้าง Token สิทธิ์ครบ/เชื่อมต่อแบบเด้งหน้าอนุญาต (ชุดเดียวกับหน้าปลั๊กอิน) ให้เสร็จใน 30 วินาทีโดยไม่ต้องออกจากแชท แล้วพิมพ์ "ไว้แล้ว" ฮารุทำงานต่อทันที
- **ปุ่ม "อนุญาตเสมอ" ในหน้าต่างขอใช้เครื่องมือ** — เลิกนั่งกด Approve ทีละไฟล์! กดครั้งเดียวเครื่องมือนั้น (เช่น github_write_file) จะทำงานเองตลอดไม่ต้องถามอีก จำถาวรข้ามการเปิดแอป และมีการ์ด "เครื่องมือที่อนุญาตเสมอ" ในหน้าตั้งค่าไว้ดู/ถอนสิทธิ์ได้ทุกเมื่อ
- **โฉมใหม่ทั้งแอป v6.0 — สวยพรีเมียม เป็นระเบียบ เร็ว และเสถียรขึ้น** — ปรับสีและพื้นผิวทั้งระบบให้เข้มพรีเมียมขึ้น (การ์ดมีมิติ แสงนุ่ม สีสดขึ้น), เมนู 3 ขีดจัดกลุ่มใหม่เป็น 3 หมวดพร้อมหัวข้อ (แชท & ผู้ช่วย / สร้างสรรค์ & เอเจนต์ / เชื่อมต่อ & ตั้งค่า) พร้อมจุดบอกหน้าปัจจุบัน, หน้าภาพรวมเป็น Haru AI v6.0 พร้อมปุ่มลัดครบมือ, รายการแชทเรนเดอร์เฉพาะที่มองเห็น (content-visibility) แชทยาวหลายร้อยข้อความเลื่อนลื่นขึ้นชัดเจน, และทั้งแอปมี ErrorBoundary — ถ้าอะไรพังจะมีหน้ากู้คืนน้องฮารุพร้อมปุ่มกด ไม่มีจอขาวอีกต่อไป ข้อมูลไม่หาย
- **แถบ "ฮารุกำลังทำอะไร" สด ๆ กดดูได้ทุกขั้น (ไม่โล่งอีกแล้ว)** — ระหว่างรอคำตอบจะมีแถบกิจกรรมพร้อมไฟกระพริบ + สถานะปัจจุบันแบบเรียลไทม์ (กำลังคิด/กำลังรันเครื่องมือไหน/เขียนไฟล์อะไร) + ตัวจับวินาทีเดินจริง + ความคิดของโมเดลที่ไหลสด ๆ และปุ่ม "ดูทั้งหมด" กางดูทุกขั้นตอนละเอียดได้ — พอเสร็จแล้วพับเป็นปุ่ม "ดูสิ่งที่ฮารุทำมา (N ขั้น)" กดเปิดย้อนดูได้ทุกเมื่อ
- **แก้โรค "โมเดลโม้ว่าทำเสร็จแล้ว" (Hallucinated Completion) ทั้งระบบ** — งานวิจัยชี้ว่าเป็น failure mode มาตรฐานของ LLM และแก้ได้ 3 ชั้น: (1) Work mode — สั่งงานทำแล้วโมเดลตอบลอยไม่ยอมเรียกเครื่องมือ ระบบจะบังคับรอบถัดไปด้วย tool_choice "required" ให้ลงมือจริง (2) ตัวตรวจสอบ — ถ้าสั่งงานทำแต่ไม่มีผลลัพธ์เครื่องมือสำเร็จจริงในรอบนั้น จะขึ้นคำเตือน ⚠️ ท้ายคำตอบทันที อย่าเชื่อว่างานเสร็จ (3) กฎเหล็กใน system prompt ห้ามพูดว่า "เขียนแล้ว/เสร็จแล้ว" ถ้าไม่มีหลักฐานจากเครื่องมือ + ประวัติที่ส่งให้โมเดลถูกตัดให้กระชับ (บริบทยาวทำให้โมเดล free โง่ลงและชอบโม้) และมีปุ่ม "เริ่มบริบทใหม่" ในเมนูเชื่อมต่อ สำหรับล้างประวัติเมื่อโมเดลติดหล่ม
- **เชื่อมต่อ GitHub แบบแอพจริง มีหน้าอนุญาตเด้งเหมือนแอพอื่น** — การ์ด GitHub ในหน้าปลั๊กอินเพิ่ม: ปุ่ม "ตรวจสิทธิ์ token" (บอกทันทีว่าเขียน repo ได้จริงหรืออ่านได้อย่างเดียว), ปุ่ม "สร้าง Token สิทธิ์ครบ (repo + workflow)" คลิกเดียวจบพร้อมติ๊กสิทธิ์ให้แล้ว, และ OAuth Device Flow — กรอก OAuth Client ID ครั้งเดียว แล้วกดเชื่อมต่อจะมีรหัสให้กรอกในหน้า GitHub แล้วเด้งหน้า Authorize แบบเดียวกับแอพดัง ๆ (ไม่ต้องใช้ client_secret) ได้ token สิทธิ์เขียนครบอัตโนมัติ และถ้าเครื่องมือไหนเจอ 403 จะบอกทางแก้เป็นภาษาคนทันที
- **กันโมเดลสับสน MCP กับเครื่องมือในตัว + ดู artifact ของ build ได้** — โมเดลจะไม่สรุปว่า "ทำไม่ได้" จากรายการเครื่องมือ MCP อีก (system prompt สั่งให้ใช้ github_* ในตัวแอปก่อนเสมอ ซึ่งทำได้ครบกว่า) และ mcp_list_tools ไม่ปล่อยรายชื่อ 52 ตัวกลบ context อีกต่อไป พร้อมเครื่องมือใหม่ github_list_artifacts ดูไฟล์ APK ที่ build เสร็จ
- **ชุดเครื่องมือเอเจนต์ครบมืออาชีพ — ทำได้ครบทุกอย่างที่โมเดลเคยบ่นว่าทำไม่ได้** — เพิ่ม 8 เครื่องมือใหม่: สั่งรัน GitHub Actions จริง (กด build APK ได้เอง), ดูผล build ล่าสุด, ตรวจว่า build พังขั้นตอนไหน, สร้าง branch ใหม่, สร้าง Release พร้อม tag, ดูรายการ workflows, ค้น repo สาธารณะเป็นตัวอย่าง/เทมเพลต, และค้นข้อมูลจากเว็บ (DuckDuckGo + Wikipedia) — โมเดลสร้างเกม/แอปลง repo จนถึงปล่อย release ได้ครบวงจรในแชทเดียว
- **พิมพ์ "อนุญาต" ในแชทแทนการกดปุ่มได้แล้ว** — ระหว่างเอเจนต์ขอใช้เครื่องมืออันตราย พิมพ์ "อนุญาต/ทำเลย/yes" เพื่ออนุมัติ หรือ "ไม่อนุญาต/ยกเลิก" เพื่อปฏิเสธในช่องพิมพ์ได้เลย ไม่ต้องงมหาปุ่ม modal อีก
- **เอเจนต์เร็วขึ้นชัดเจน โดยฉลาดเท่าเดิมทุกประการ (Streaming Agent)** — เดิลูปเอเจนต์ค้าง "กำลังคิด..." เพราะไม่ได้สตรีม ตอนนี้ความคิดและตัวอักษรของโมเดลไหลสด ๆ ให้เห็นทันทีพร้อมตัวนับวินาที (ไม่ต้องลุยว่าค้างหรือเปล่า) และตัดขนาด context ที่บวมทุกรอบลง (ผลลัพธ์เครื่องมือ 2200→1400 ตัวอักษร, ประวัติ 10→6 ข้อความ) โมเดลอ่านน้อยลงในแต่ละรอบ คิดไวขึ้นจริง โดยไม่ลดคุณภาพการคิดของโมเดลแม้แต่น้อย — โมเดลยังคิดยาวได้เต็มที่เหมือนเดิม ถ้าผู้ให้บริการไหนไม่รองรับสตรีมจะตกลงโหมดเดิมให้อัตโนมัติไม่มีพัง
- **เอเจนต์ลงมือทำงานจนจบ ไม่มีทางจบ "(empty response)" อีก** — แก้ตามมาตรฐาน agent ตัวจริง: เมื่อโมเดลเงียบหลังรันเครื่องมือ ระบบจะทวงคำตอบให้เอง (สูงสุด 2 ครั้ง) และเมื่อครบจำนวนรอบจะ "บังคับสรุปรอบสุดท้าย" โดยส่ง request แบบไม่แนบเครื่องมือ (วิธีที่ชัวร์สุดตามงานวิจัย) ทั้งเครื่องยนต์ OpenAI และ Gemini — ถ้ายังว่างอีกจะมีข้อความนำทางภาษาคนแทนที่เสมอ
- **สั่งปุ๊บลงมือทำจริงปั๊บ** — system prompt สั่งชัดว่างานสร้าง/แก้โค้ดให้เขียนไฟล์จริงทีละไฟล์จนเสร็จ ห้ามหยุดแค่อ่านแล้วสรุป, รอบทำงานในแชทปกติเพิ่มเป็น 10 รอบ (งานยาวทำจนจบ), และมีสวิตช์ "ลงมือเอง (Auto-run)" ในเมนูเชื่อมต่อของแชท — เปิดเมื่อไร ฮารุเขียนไฟล์/commit รวดเดียวไม่ต้องกดอนุญาตทีละครั้ง (ค่าเริ่มต้นยังถามเพื่อความปลอดภัย)
- **แชทปกติใช้เครื่องมือได้จริง "แบบแอพจริง" (Tools in Chat)** — ต่อ GitHub ไว้เมื่อไร แชทปกติแนบเครื่องมือให้โมเดลเลือกใช้เองได้ทันทีทุกข้อความ (ทั้ง Gemini และ OpenAI-compatible รวม TokenRouter/DeepSeek) ไม่ต้องเปิดโหมดเอเจนต์อีกต่อไป: ขอดูไฟล์/สร้าง issue/commit ให้ทำให้จริงในแชทเลย งานเขียน/ลบมี modal ถามอนุญาตก่อนเสมอแบบเดียวกับ ChatGPT, มีชิป "ต่ออยู่ · ใช้เครื่องมือได้" สีเขียวบอกสถานะใต้ช่องพิมพ์, และถ้าเครื่องมือขัดข้องจะตกลงแชทปกติให้เองไม่มี error กวน — โมเดลจะไม่ตอบว่า "ทำไม่ได้" ทั้งที่ต่อ GitHub แล้วอีก
- **Haru Agent 2.0 — เครื่องยนต์เอเจนต์ใหม่ เร็วและแม่นขึ้นมาก** — ใช้ native function calling ของ API โดยตรง (เลิกเดาบล็อกข้อความแบบเดิม) สำหรับทุกผู้ให้บริการ OpenAI-compatible รวม TokenRouter/DeepSeek: เรียกหลายเครื่องมือพร้อมกันได้, temperature ต่ำตอนเรียกเครื่องมือ, validate อาร์กิวเมนต์ + ป้อน error กลับให้โมเดลแก้ตัวเอง, กันวน error ซ้ำ, system prompt กระชับ คิดน้อยลง ตอบไวขึ้น
- **แก้บั๊ก GitHub 404 รัว ๆ ในเอเจนต์** — โมเดลส่ง "owner/repo" ในช่องเดียวได้แล้ว, ทุกเครื่องมือ GitHub ใช้ repo/branch ที่เลือกจากชิปในแชทเป็นค่าเริ่มต้นอัตโนมัติ, และถ้าไม่พบจริง ๆ จะได้ข้อความภาษาคนพร้อมรายชื่อ repo ที่มีจริงให้แก้ตัวทันที
- **ระบบ Rate Limit ยุติธรรม (ไม่สลับโมเดลเงียบ ๆ)** — เมื่อโมเดลที่เลือกติด limit ฮารุจะ "ถามก่อนเสมอ" พร้อมปุ่ม รอแล้วลองใหม่ / สลับตัวเร็วเฉพาะคำตอบนี้, คำตอบจากโมเดลสำรองติดป้ายบอกชัดทุกครั้ง, สวิตช์สลับอัตโนมัติเปิดเองได้ใน Settings (ปิดไว้ก่อน), โมเดลเริ่มใหม่ = gemini-2.5-flash โควตาฟรีสูง, ปุ่ม "โหมดเร็ว" ในเมนูโมเดล และคำอธิบายในแอปว่าทำไมฟรีเทียร์ช้ากว่า AI Studio
- **ค้นหาในเนื้อแชท** — แว่นขยายในหน้าแชท ค้นทุกข้อความ กระโดดขึ้น/ลงพร้อมไฮไลต์
- **คลังคำสั่งลัดของฉัน** — บันทึกข้อความที่ใช้บ่อย แตะเดียวใส่ลงช่องพิมพ์
- **ส่งออกบทสนทนา 3 แบบ** — .md / HTML สวย ๆ (เปิดเบราว์เซอร์แล้วพิมพ์เป็น PDF ได้) / แชร์ทั้งบทสนทนาเป็นรูปภาพยาวยาวใบเดียว
- **สำรองข้อมูลอัตโนมัติวันละครั้งในเครื่อง** + ปุ่มกู้คืนจากสำรองอัตโนมัติ + เตือนเมื่อไม่ได้สำรองไฟล์เกิน 7 วัน
- **ลายเซ็น APK ตรึงถาวรดวงเดียวทุก build** — อัปเดตติดตั้งทับได้ตลอดชีพ ไม่มีปัญหาลายเซ็นสลับอีกต่อไป
- **พรีเมียมขึ้นอีก** — ทักทายตามช่วงเวลา (เช้า/บ่าย/เย็น) ในหน้าแชท, อนิเมชันสลับหน้านุ่มขึ้น, คู่มือสมัคร OAuth Client ID ในแอป (สู่ Google Sign-In เต็มรูปแบบมีรูปโปรไฟล์จริง)
- **เลือก GitHub Repo + Branch ในหน้าแชทแบบ Arena** — พอเชื่อมต่อ GitHub แล้วจะมีชิปให้แตะเลือก repo ที่มีอยู่ (ค้นหาได้) และเลือก branch ก่อนสั่งงานเอเจนต์ — เอเจนต์จะรู้ทันทีว่าต้องทำกับ repo/branch ไหน ง่ายและเร็วกว่าเดิมมาก
- **สร้าง Repository ใหม่ได้แบบเว็บ GitHub จริง** — ชื่อ, คำอธิบาย, Public/Private, เพิ่ม README, เลือก .gitignore template และ License (MIT/Apache/GPL/BSD) ได้ทั้งจากหน้าแชทและ GitHub Studio พร้อมช่องค้นหา repo ในหน้าจัดการ
- **ลื่นขึ้น เสถียรขึ้น ทั้งแอป** — เลื่อนจอแชทเฉพาะเมื่ออยู่ท้ายจริง ๆ (ไม่กระตุกระหว่าง AI กำลังพิมพ์), ลดภาระเอฟเฟกต์พื้นหลัง, แถบเลื่อนบางเฉียบ, แตะแล้วไม่ค้างสถานะ hover บนจอสัมผัส, เงาการ์ดละมุนขึ้น — สะอาดพรีเมียมโดยไม่รื้อของเดิม
- **ต่อ AI ได้ทุกเจ้าไม่ติด CORS อีกต่อไป** — ในแอป Android ใช้ native HTTP ยิงตรงจากเครื่อง (Fetch ไม่ผ่านค่อยสลับให้อัตโนมัติ) → TokenRouter และเว็บอื่น ๆ ที่เคยเทสไม่ผ่าน ตอนนี้ผ่านฉลุยทั้งทดสอบคีย์และแชท
- **เพิ่มผู้ให้บริการเอง (Custom provider) แบบแอปชั้นนำ** — ตั้งชื่อ, เลือกชนิด API (OpenAI chat completions / Anthropic Messages / Gemini), Base URL, API key (ไม่บังคับ), Headers พิเศษรายบรรทัด, ปุ่มทดสอบการเชื่อมต่อจริง, ดึงรายชื่อโมเดลจากเซิร์ฟเวอร์, เพด context window — ครบจบในหน้าเดียว
- **อัปเดตติดตั้งทับได้ตลอด** — ตรึงลายเซ็น APK ถาวร + มีไฟล์ลายเซ็นสำรอง (HaruAI-alt.apk) ให้ลงทับ v4.6 ได้ทุกเครื่อง ข้อมูลไม่หายอีก
- **ล็อกอิน Google แบบเลือกบัญชีจากเครื่องจริง** — กดปุ่มเดียว เด้งหน้าต่าง "เลือกบัญชี" ของ Android พร้อมบัญชี Google ทั้งหมดที่อยู่ในเครื่อง แตะเลือกได้ทันที ไม่ต้องพิมพ์ชื่อ/อีเมลเอง ถ้าเคยใช้แล้วเข้าเลย ครั้งแรกให้ตั้งชื่อที่จะให้ฮารุเรียก (อยากพิมพ์เองก็ยังได้)
- **ปุ่มคัดลอกข้อความของตัวเอง** — ทุกข้อความที่คุณพิมพ์มีปุ่มกดคัดลอกเล็ก ๆ ติดไว้ (มองเห็นตลอด กดง่ายบนมือถือ) เอาไปวางแชทอื่นได้ทันที
- **ข้อความ/โค้ดยาว ๆ พับเป็นชิป "Text"** อัตโนมัติ — แตะเพื่อขยาย ทำให้แชทไม่โหลดนานไม่แล็ก
- **โชว์ความเร็ว tok/s** ท้ายทุกคำตอบ, **จุด "ฮารุกำลังคิด..."** ระหว่างรอ, ปุ่มส่งอีกครั้งเมื่อเน็ตหลุดกลางคัน, ตัดบริบทเก่าอัตโนมัติในแชทยาว ๆ
- **Run settings ครบเครื่อง**: System instructions, Temperature, Top-P, Max tokens, Stop sequences, Structured outputs (JSON), Thinking level, Grounding with Google Search (พร้อมแหล่งอ้างอิงกดเปิดได้), Safety settings, อ่านคำตอบออกเสียงอัตโนมัติ
- **เรนเดอร์ Markdown เต็มรูปแบบ** — คำตอบ AI แสดงสวยงามอ่านง่ายแบบแอปชั้นนำ: หัวข้อตัวหนา, ลิสต์มีจุด, โค้ดในบรรทัดเป็นชิป, ตาราง, blockquote, ลิงก์กดได้ (ทั้งแชทปกติและห้องทีม AI)
- **บล็อกโค้ดไฮไลต์สี syntax แบบ AI Studio** — โค้ดมีสีสวยแยก keyword/ข้อความ/คอมเมนต์ (JS, TS, Python, Go, Rust, SQL ฯลฯ) พร้อมแถบหัวบล็อก: ป้ายภาษา + จำนวนบรรทัด + ปุ่มคัดลอก/ดาวน์โหลด/พับเก็บ + พรีวิว HTML ในตัว
- **Gemini สตรีมจริงทีละ token แล้ว** — คำตอบไหลมาทีละคำแบบ AI Studio (เดิมรอรวดเดียว) ลื่นและรู้สึกเร็วขึ้นมาก
- **กล่อง "ความคิดของโมเดล (Thought)" พับเก็บได้** — โมเดลสายคิด (Gemini thinking / Claude / DeepSeek reasoning) โชว์กระบวนการคิดให้กางดูได้ แล้วพับเก็บไม่เกะกะ
- **ตัวนับ token ของแชท** มุมซ้ายบนแบบ AI Studio — ใช้ค่าจริงจาก API เมื่อมี เตือนเป็นสีเหลืองเมื่อแชทยาว
- **แก้ไขข้อความตัวเองแล้วถามใหม่ได้** — ปุ่มดินสอใต้ข้อความคุณ ส่งแล้วแทนที่ข้อความเดิมและให้ AI ตอบใหม่ตรงจุด + ปุ่มสร้างคำตอบใหม่ (Regenerate) และเวลา HH:MM ใต้ทุกข้อความ
- **รองรับ TokenRouter แล้ว** — ต่อ AI จาก tokenrouter.com ได้ในแอปเลย! เกตเวย์เดียวรวม 300+ โมเดล (GPT, Claude, Gemini, DeepSeek, Qwen, Grok, MiniMax ฟรี...) สมัครรับเครดิตฟรีแล้ววางคีย์จากหน้า console/token — ดึงรายชื่อโมเดลอัตโนมัติ
- ส่งออกแชทเป็น Markdown, แชร์คำตอบเป็นการ์ดรูปภาพ
- **โหมดเทียบ 2 โมเดล (Compare)** — ถามครั้งเดียว ยิง 2 โมเดลพร้อมกัน แล้วโหวตตัวที่ชอบ
- **สั่งงานพิเศษ**: ค้นเว็บ / เขียนโค้ด / เจนภาพจากข้อความ (ฟรี) — เลือกได้ในเมนู Model ▾

## 🤝 2. ทีม AI (AI Team) — หลายโมเดลคุยกันเอง! (จุดเด่นที่สุด)
- เมนู **"ทีม AI"** ในลิ้นชัก — สร้างห้องทีมได้หลายห้อง บันทึกถาวร
- **เพิ่มสมาชิกทีมสูงสุด 5 คน** — แต่ละคนเป็น AI คนละเจ้ายี่ห้อ/คนละโมเดลได้ (จากทุกคีย์ที่ใส่ไว้ + โมเดลฟรีไม่ใช้คีย์) พร้อมกำหนด**บทบาท**: หัวหน้าทีม (วางแผน/มอบหมาย) · นักเขียนโค้ด · นักตรวจงาน · นักวิจัย · อเนกประสงค์ — แต่ละบทบาทมีบุคลิก (system prompt) เฉพาะตัว
- **AI คุยกันเองจริง ๆ** — พิมพ์สั่งครั้งเดียว สมาชิกผลัดกันตอบ เห็นข้อความกันและกันทั้งห้อง ถกกันได้ 1–3 รอบ เลือกจำนวนรอบได้ ตัวไหนไม่มีอะไรเสริมจะผ่านให้เอง มีสถานะ "X กำลังพิมพ์..." สด ๆ และปุ่มหยุดกลางคัน
- **ภารกิจทีม** — ช่องสั่งงานใหญ่ เช่น *"ช่วยกันทำเกมงู HTML สวย ๆ"* → หัวหน้าทีมแตกงาน → นักเขียนโค้ดเขียนจริง → นักตรวจงานตรวจแก้
- **ส่งขึ้น GitHub จริงในคลิกเดียว** — ฮารุดึงโค้ดทั้งหมดที่ทีมเขียน สร้าง repo ใหม่ commit ครบทุกไฟล์ (index.html, style.css, script.js, ...) พร้อม README สรุปบทสนทนาทีม → ได้ลิงก์ repo เปิดเล่นได้ทันที
- ปุ่ม **"สร้างทีมตัวอย่าง 3 คน"** คลิกเดียวได้ทีมพร้อมใช้

## 🤖 3. เอเจนต์อัตโนมัติ (Agents)
- **ใช้ง่ายแตะเดียวจบ สไตล์ Antigravity** — กด **Agent ▾** → แตะชื่อผู้ช่วยคนเดียว เปิดใช้ทันทีพร้อมรันอัตโนมัติ ไม่ต้องตั้งค่าหลายอย่างให้วุ่นวาย
- **เอเจนต์ทำงานอิสระเต็มที่** — GitHub Builder Agent **อ่านไฟล์ไหนก็ได้ใน repo, ดูโครงสร้างโปรเจกต์ทั้งหมด, สร้าง/แก้/ลบไฟล์, เปิด issue** ครบชุด สำรวจก่อนแก้เสมอ ไม่ตอบว่า "ทำไม่ได้" ทั้งที่เครื่องมือทำได้
- **ตอบเรียบร้อยแบบผู้ช่วยมือโปร** — ทุกเอเจนต์ลงมือทำจริง → ตรวจสอบผล → สรุปเป็น Markdown มีหัวข้อ/ลิสต์/บล็อกโค้ด อ่านง่าย
- **ปุ่ม "ทำต่อให้เสร็จ"** ใต้คำตอบเอเจนต์ + **max steps 12** — สั่งงานยาว ๆ ต่อเนื่องได้ไม่สะดุด
- **เอเจนต์สำเร็จรูป 5 ตัว**: Code Agent (เขียน/รันโค้ด) · Research Agent (วิจัย/ยิง API) · GitHub Builder Agent (สร้าง repo/ไฟล์/issue จริง) · Data & API Agent (MCP/คำนวณ/ตาราง) · Planner Agent (วางแผน/โน้ต) + **สร้างเอเจนต์เองไม่จำกัด** (ชื่อ ภาพ บุคลิก ชุดเครื่องมือ สิทธิ์)
- **เครื่องมือที่เอเจนต์ใช้ได้จริง**: เครื่องคิดเลข, รัน JavaScript ใน sandbox, เรียก HTTP API ใดก็ได้, อ่าน/เขียนโน้ต, GitHub ครบชุด (ดู repo / ดูโครงสร้างไฟล์ / อ่านไฟล์ / สร้าง repo / เขียน-แก้-ลบไฟล์ / เปิด issue), เรียกเครื่องมือ MCP
- **โหมดรัน 2 แบบ** สลับได้ในหน้าแชท: "ถามก่อนรัน" (ปลอดภัย — มีปุ่ม Approve/Reject สำหรับ tool อันตราย) และ "รันอัตโนมัติ — ไม่ต้องถาม" (เดิมชื่อ Turbo)
- **ใช้ได้ทุกผู้ให้บริการ** — มีคีย์ Gemini = function calling เต็มรูปแบบ / ไม่มี = โหมดสั่งเครื่องมือแบบข้อความอัตโนมัติ ทุกเจ้าจึงใช้ MCP และปลั๊กอินของแอปได้เหมือนกันหมด
- แสดง **Execution trace สดในแชท** ทุกขั้น (คิด/เรียก tool/ผลลัพธ์/retry/หยุดได้) + ประวัติการรัน

## 🗝️ 4. คลัง API Keys
- เก็บคีย์ **เข้ารหัส AES-GCM** พร้อม PIN 6 หลัก / **ปลดล็อกด้วยลายนิ้วมือ** (Biometric)
- ทดสอบคีย์จริง, ดึงรายชื่อโมเดลอัตโนมัติ, note/ปักหมุด/สถิติการใช้งานต่อคีย์
- **ผู้ให้บริการสำเร็จรูป 16+ เจ้า**: OpenAI, Anthropic Claude, Google Gemini, OpenRouter, Groq, DeepSeek, xAI Grok, Mistral, Perplexity, Together, Fireworks, Cohere, HuggingFace, Cerebras, Azure, Ollama (ในเครื่อง) + **สร้างผู้ให้บริการเองได้**
- **AI ในแอปครบ ไม่ต้องออกเว็บ**: Meta Llama (ผ่าน Groq คีย์ฟรีเร็วมาก), Claude, ChatGPT, Gemini (มี free tier), DeepSeek, Grok ฯลฯ — ทุกเจ้าคุยจบในแอปและใช้เครื่องมือของแอปได้ครบ
- **ใช้ได้ทันทีโดยไม่มีคีย์เลย** ผ่าน Pollinations (ฟรี 100%) + คู่มือขอคีย์ฟรีในแอป

## 🧩 5. ปลั๊กอิน & MCP
- **ตลาดปลั๊กอินสไตล์ Antigravity**: แท็บ Marketplace / Installed, ช่องค้นหา, การ์ด Featured แบนเนอร์ไอคอนลอย, รายการแบ่งหมวดพร้อมปุ่ม +
- ปลั๊กอินสำเร็จรูป: **GitHub (ต่อได้จริง)**, Notion, Google Docs/Sheets/Drive/Gmail, Telegram, Discord, Slack, Wikipedia, Hugging Face, CoinGecko, พยากรณ์อากาศ ฯลฯ + **สร้างปลั๊กอินเอง** (กำหนด URL/auth/headers/actions + import/export JSON)
- **MCP (Model Context Protocol)**: ต่อ server สำรูปในคลิกเดียว (DeepWiki ฟรีไม่ใช้คีย์, GitHub, Hugging Face, Notion, Stripe, Zapier), ทดสอบ/ดึงเครื่องมือจริง, **จัดการสิทธิ์รายเครื่องมือ** (ถามก่อน/เสมอ/ปิด), Export/Import config มาตรฐานสำหรับ Claude Desktop / Cursor / VS Code
- **เมนู Connections รายแชท** — เปิด-ปิด GitHub / MCP / ปลั๊กอิน แยกอิสระแต่ละแชท ไม่ปนกัน

## 🎨 6. สตูดิโอภาพ & GitHub Studio
- **สตูดิโอภาพ**: เจนภาพฟรีไม่จำกัด (Pollinations Flux) เลือกขนาด/สไตล์/ seed แกลเลอรีในตัว ดาวน์โหลดได้
- **GitHub Studio**: AI ช่วยสร้างโปรเจกต์ทั้งชุดแล้ว **push ขึ้น GitHub จริงในคลิกเดียว**, จัดการ repo/แก้ไขไฟล์/commit จากในแอป, สร้าง Issue และ Gist ในตัว

## 🐰 7. ลูกเล่นความเป็น Haru AI
- **ธีมเข้มพรีเมี่ยม** เลือกสีได้ 5 โทน (ไม่จ้า) + **พื้นหลังดาวขยับได้พร้อมดาวหาง** สไตล์ Antigravity (เลือกได้: ดาว/แสงเรือง/เรียบหรู) + **หน้าเลือกธีมต้อนรับตอนเข้าแอปครั้งแรก**
- **น้องฮารุมาสคอตต์สุดน่ารัก** — กระต่ายขนปุยตัวจิ๋ว เดินสี่ขาไปมาบนจอสลับเท้าสมูท ๆ เอง มีชีวิตจริง **กดค้างเล่นด้วยได้** (ลูบหัว/ให้เต้น/ให้นอน) ซ่อนได้ กลับมาเองเมื่อเปิดแอปครั้งหน้า หรือเปิด-ปิดถาวรในตั้งค่า
- **ความทรงจำ (Memory)** — กดสมองที่ข้อความไหนก็ได้ "ให้ฮารุจำ" แล้วฮารุจะใช้ความรู้นั้นตอบทุกแชท
- **ผู้ช่วยเสียงครบวงจร** — พูดแทนพิมพ์ (speech-to-text) และให้ฮารุอ่านคำตอบออกเสียง (text-to-speech ไทย/อังกฤษ)
- **Command Palette (Ctrl+K / ปุ่มแว่นขยาย)** กระโดดไปทุกหน้าและสั่งงานได้ในคลิกเดียว, สั่นตอบสนอง (haptics)

## 🔐 8. ความปลอดภัย & ข้อมูล
- **PIN + ลายนิ้วมือล็อกแอป**, เข้ารหัสคีย์ AES-GCM ในเครื่อง — ข้อมูลทุกอย่างเก็บในเครื่องคุณเอง ไม่ง้อเซิร์ฟเวอร์กลาง
- **เข้าสู่ระบบด้วย Google ในลิ้นชักเมนู** — ปุ่มท้ายลิ้นชักข้างปุ่มเปลี่ยนภาษา ล็อกอินเสร็จตรงนั้นกลายเป็น**โปรไฟล์บัญชี** (ชื่อ + อีเมล + อวาตาร์) แตะเพื่อจัดการ/สำรองข้อมูล/ออกจากระบบ
- **บัญชี & สำรองข้อมูล**: สถานะ Guest เตือนชัดเจน (ไม่ล็อกอิน = ข้อมูลอยู่ในเครื่อง ลบแอปหาย) + **สำรองข้อมูลทั้งแอปเป็นไฟล์ JSON / กู้คืนจากไฟล์** ใช้ได้จริง 100% + ช่องใส่ Google OAuth Client ID เตรียมไว้ต่อยอดซิงก์ Google Drive เต็มรูปแบบ
- **ตรวจสอบอัปเดตในแอป** — แจ้งเตือนเมื่อมี APK ใหม่พร้อมปุ่มดาวน์โหลด
- สถิติการใช้งานต่อคีย์ (จำนวนครั้ง/ตัวอักษร), รองรับสองภาษา ไทย/อังกฤษ ทั้งแอป

## ⚡ 9. ความลื่นและเร็ว
- โหลดหน้าแบบ lazy, ข้อความแชทจำผล render (memo), หน่วง UI ระหว่างสตรีม, ตัด backdrop-blur ทั้งหมด, ตัดบริบทเก่าอัตโนมัติ, บีบอัดรูปก่อนส่ง, แคชรายชื่อโมเดล, โฟกัสช่องพิมพ์ทันทีที่เปิดแอป, ปุ่มยุบตัวนุ่มนวลเมื่อแตะ (tap feedback), smooth scroll ทั้งแอป

---

# 🇬🇧 English — Everything this app can do (full feature list)

## 💬 1. Full-screen AI chat (flagship-AI-app style)
- **Opens straight into a full-screen chat** — clean, nothing in the way. The **3-line menu on the left** opens a drawer with everything (Claude-app style)
- **Unlimited conversations** with full management in the drawer: **long-press or 3-dot button** → rename / pin to top / multi-select & bulk delete / export as Markdown / delete (with confirm), plus a **conversation search** (titles and content) and date/message-count subtitles
- **Easy model picking** — a **Model ▾** button under the input gathers every configured key plus the free keyless mode (Pollinations), with auto model-list fetching cached on device
- **Attachment bottom sheet** — camera photo / images (auto-shrunk before sending to save data) / documents & text files (txt, md, code, PDF on Gemini) / any file
- **Copy your own messages** — every message you type has a small always-visible copy button, ready to paste into any other chat
- **Long messages/code auto-collapse into a "Text" chip** — tap to expand, keeping chats fast and lag-free
- **tok/s speed readout** on every answer, cute "Haru is thinking..." dots, retry button when the network drops mid-answer, automatic trimming of old context in long chats
- **Full run settings**: system instructions, temperature, top-p, max tokens, stop sequences, structured JSON output, thinking level, **Google Search grounding with clickable sources**, safety presets, auto text-to-speech
- **Fix GitHub token access right inside the chat** — when GitHub tools hit 403 from a read-only token, a prominent amber banner appears above the composer: tap it and the full token toolkit (check access / create full-write token / OAuth approval screen) opens in-place — fixed in 30 seconds without leaving the chat, then just type "done" and Haru continues
- **"Always allow" button in the tool approval dialog** — no more tapping Approve for every single file: one tap and that tool (e.g. github_write_file) runs without asking from then on, remembered across app launches, with an "Always-allowed agent tools" card in Settings to review and revoke anytime
- **All-new v6.0 look — premium, organized, faster, stabler** — deeper premium palette and refined surfaces across the app, the drawer menu regrouped into 3 titled sections with a clear active indicator, a refreshed Haru AI v6.0 overview with quick actions, chat lists that only render visible messages (content-visibility) for smooth scrolling through hundreds of messages, and a full-app ErrorBoundary — any crash shows a friendly Haru recovery screen with buttons instead of a white screen, and your data stays safe
- **Live "what Haru is doing" bar — expandable to every step** — while waiting you now see a pulsing activity bar with the current action in real time (thinking / running which tool / writing which file), a live seconds counter, streaming model thoughts, and a "Details" button to expand the full step-by-step trace — after finishing it collapses into a "What Haru did (N steps)" button you can reopen anytime
- **Cured "the model said it did it but didn't" (Hallucinated Completion) system-wide** — research-backed 3-layer fix: (1) Work mode — when you order real work and the model replies with words instead of tool calls, the next round is forced with tool_choice "required" so it actually acts (2) a runtime guard — if a work request ends with no successful tool result, a clear ⚠️ warning is appended under the answer (3) a hard system-prompt rule against claiming "written/done" without tool evidence, leaner history (bloated context makes free models worse), plus a "Fresh context" button in the Connections menu to reset a stuck chat
- **Real app-style GitHub connection with an approval screen** — the GitHub card in Plugins now has "Check token access" (instantly shows whether it can actually write repos), a one-click "Create full-access token (repo + workflow)" link with scopes pre-checked, and OAuth Device Flow — paste your OAuth Client ID once, tap connect, enter the shown code on GitHub and get the familiar Authorize screen (no client_secret needed) with a full-write token issued automatically; any 403 now returns a human-readable fix
- **No more MCP vs built-in tool confusion + build artifacts listing** — the model can no longer conclude "cannot do it" from the MCP tool list (the system prompt now orders built-in github_* tools first, which do all of it), mcp_list_tools no longer floods context with 52 names, plus a new github_list_artifacts tool to see built APK files
- **Pro-grade complete agent toolset — everything the model used to complain it could not do** — 8 new tools: trigger GitHub Actions runs (build APKs for real), check recent build results, pinpoint which build step failed, create branches, create releases with tags, list workflows, search public repos for templates/examples, and web search (DuckDuckGo + Wikipedia) — the model can now build a game/app into a repo all the way to publishing a release in one chat
- **Type "อนุญาต" (approve) in the chat instead of hunting for the button** — while a dangerous tool awaits approval you can type "อนุญาต/ทำเลย/yes" to approve or "ไม่อนุญาต/ยกเลิก" to deny right in the input box
- **Noticeably faster agent, same full intelligence (Streaming Agent)** — the agent loop used to sit on "thinking..." without streaming; now the model's thoughts and words stream live with a seconds counter (always visible progress), and the bloated per-round context is trimmed (tool results 2200→1400 chars, history 10→6 messages) so each round is processed faster — zero reduction in the model's own reasoning depth; providers that cannot stream fall back to the old path automatically
- **The agent finishes the job — never again ends with "(empty response)"** — rebuilt to real agent standards: when the model goes silent after tool runs, Haru demands the answer (up to 2 nudges), and on the final round it forces a summary by sending the request with no tools attached (the research-proven reliable method) in both the OpenAI and Gemini engines — with a human-readable guidance fallback guaranteed behind it
- **It actually does the work** — the system prompt now orders real hands-on execution (write the files one by one until done, never stop at reading), normal chat gets 10 tool rounds for long jobs, and the chat's Connections menu gains an "Auto-run (hands-on)" switch — turn it on and Haru writes files & commits straight through without per-action approvals (default stays ask-first for safety)
- **Tools in normal chat, just like real apps** — with GitHub connected, regular chat now attaches real tools to every message (both Gemini and OpenAI-compatible incl. TokenRouter/DeepSeek) so the model uses them on demand without switching to agent mode: read files, create issues, commit — write/delete always asks for your approval first (same as ChatGPT), a green "Connected · tools ready" chip shows under the composer, and any tool hiccup falls back to a normal answer silently — the model will never again claim it "can't" while GitHub is connected
- **Haru Agent 2.0 — new, much faster & more accurate agent engine** — native API function calling (no more guessed text blocks) for every OpenAI-compatible provider incl. TokenRouter/DeepSeek: parallel tool calls, low tool-turn temperature, argument validation with self-correction on errors, repeated-error guard, tighter system prompt — less thinking, faster answers
- **Fixed the agent's GitHub 404 storms** — models may now pass "owner/repo" in one field, every GitHub tool defaults to the chat-selected repo/branch, and real 404s return a human-readable hint plus the actual repo list so the model recovers instantly
- **Fair rate-limit handling (never silent)** — on a model limit Haru always asks first (retry same model / switch for this answer only), fallback answers are clearly labeled, an opt-in auto-switch lives in Settings (off by default), new default model is high-quota gemini-2.5-flash, plus a "Fast mode" button and an in-app explainer why the free tier is slower than AI Studio
- **Search inside a conversation** — magnifier in the chat screen jumps between matches with highlight
- **Saved prompt library** — store your go-to prompts, one tap inserts into the composer
- **3-way conversation export** — .md / styled HTML (print to PDF from any browser) / share the whole chat as one tall image
- **Daily on-device auto-backup** + one-tap restore from auto-backup + reminder when no backup file in 7 days
- **APK signing permanently pinned to one key across all builds** — in-place updates forever, no more signature mismatches
- **Even more premium** — time-of-day greeting in chat, softer page transitions, in-app OAuth Client ID guide toward full Google Sign-In with real avatars
- **Arena-style GitHub repo & branch picker in chat** — once GitHub is connected, tap the chips above the composer to search your repos and pick a branch; the agent instantly knows where to work
- **Real GitHub-style repository creation** — name, description, Public/Private, README init, .gitignore templates and licenses (MIT/Apache/GPL/BSD) from both the chat screen and GitHub Studio, plus repo search in the manage tab
- **Smoother & more stable app-wide** — chat only auto-scrolls when you are at the bottom (no jitter while streaming), lighter background effects, slim scrollbars, no sticky hover on touch devices, softer premium card shadows — cleaner without breaking anything
- **No more CORS walls** — the Android app now falls back to native HTTP automatically when the WebView fetch is blocked, so TokenRouter and strict servers just work (key test + chat)
- **Full Custom provider builder** — name, API type (OpenAI chat completions / Anthropic Messages / Gemini), base URL, optional API key, per-line extra headers, real connection test, server model-list fetch, context-window field — all in one screen
- **Install-over updates fixed** — APK signing pinned permanently plus an alternate-signed HaruAI-alt.apk so v4.6 installs update in place with data preserved
- **Real device Google account picker** — one tap opens Android's native "Choose account" dialog listing every Google account on the device; returning users sign straight in, first-timers set a display name (manual typing still available as fallback)
- **Full Markdown rendering** — AI answers are beautifully typeset like the flagship apps: bold headings, bulleted lists, inline-code chips, tables, blockquotes, clickable links (normal chat and AI Team rooms)
- **AI Studio-grade syntax-highlighted code blocks** — colored keywords/strings/comments (JS, TS, Python, Go, Rust, SQL…), header bar with language badge + line count + copy/download/collapse, plus built-in HTML preview
- **Gemini now streams token-by-token** like AI Studio (previously arrived in one lump) — feels dramatically faster
- **Collapsible "Model thoughts" (Thought) box** — see the reasoning of thinking models (Gemini thinking / Claude / DeepSeek reasoning), folded away by default
- **Chat token counter** in the top-left like AI Studio — uses real API numbers when available, turns amber when the chat gets long
- **Edit your own messages and re-ask** — pencil button under your message replaces it and re-answers from that point; plus Regenerate button and HH:MM timestamps on every message
- **TokenRouter support built in** — connect AI from tokenrouter.com right in the app: one gateway key for 300+ models (GPT, Claude, Gemini, DeepSeek, Qwen, Grok, free MiniMax…), free signup credits from the console/token page, auto model-list fetch
- Markdown export, share answers as image cards
- **Compare mode** — one prompt, two models side by side, vote for your favorite
- Task shortcuts: web search / coding / free text-to-image — all in the Model ▾ menu

## 🤝 2. AI Team — multiple models talking to each other! (the highlight)
- The **"AI Team"** drawer menu — create multiple persistent team rooms
- **Up to 5 members per team**, each can be a different AI vendor/model (any of your keys + free keyless models) with a **role**: Leader (plans & assigns) · Coder · Reviewer · Researcher · All-rounder — each role has its own persona (system prompt)
- **AIs actually talk to each other** — send one message and members take turns replying, seeing the whole room's conversation; 1–3 discussion rounds (adjustable), members with nothing to add automatically pass, live "X is typing..." status and a stop button
- **Team missions** — a mission box for big jobs like *"build a beautiful HTML snake game together"* → the leader breaks it down → the coder writes real code → the reviewer checks and improves
- **One-click publish to real GitHub** — Haru extracts all code the team wrote, creates a new repository, commits every file (index.html, style.css, script.js, ...) plus a README summarizing the team session → you get a live repo link instantly
- One-tap **"create sample team of 3"** to get started

## 🤖 3. Autonomous agents
- **One-tap agent activation, Antigravity style** — tap **Agent ▾**, tap an assistant's name, done — agent mode on with auto-run, no fiddly setup
- **Agents work with full freedom** — the GitHub Builder Agent can **read any file in a repo, explore the whole project tree, create/edit/delete files and open issues** — it always inspects before changing and never claims it "can't read files"
- **Neat, professional answers** — every agent acts first, verifies results, then replies in clean Markdown with headings, bullet lists and fenced code
- **"Continue" button** under agent answers + **12 max steps** — long tasks run through without stopping midway
- **5 built-in agents**: Code · Research · GitHub Builder (creates real repos/files/issues) · Data & API (MCP, math, tables) · Planner — plus **unlimited custom agents** (name, avatar, persona, tools, permissions)
- **Real tools**: calculator, sandboxed JavaScript execution, any HTTP API, notes read/write, full GitHub suite (repos / file tree / read files / create / edit / delete / issues), MCP tools
- **Two run modes** switchable in chat: "Ask before running" (safe — Approve/Reject dialogs for dangerous tools) and "Auto-run — no asking" (formerly called Turbo)
- **Works with every provider** — Gemini keys get full native function calling; without one, a prompt-based tool protocol kicks in automatically, so **every provider can use the app's MCP and plugins**
- **Live execution trace** in chat (thinking / tool calls / results / retries / stoppable) plus run history

## 🗝️ 4. API Key Vault
- Keys encrypted with **AES-GCM**, protected by a 6-digit PIN or **fingerprint unlock**
- Live key testing, automatic model-list fetching, notes/favorites/per-key usage stats
- **16+ built-in providers**: OpenAI, Anthropic Claude, Google Gemini, OpenRouter, Groq, DeepSeek, xAI Grok, Mistral, Perplexity, Together, Fireworks, Cohere, HuggingFace, Cerebras, Azure, Ollama (local) + build your own
- **All top AIs in-app, no websites needed**: Meta Llama (via Groq — free key, blazing fast), Claude, ChatGPT, Gemini (free tier), DeepSeek, Grok, etc. — every provider chats fully in-app with access to all app tools
- **Works with zero keys** via Pollinations (100% free) + in-app free-key guides

## 🧩 5. Plugins & MCP
- **Antigravity-style plugin marketplace**: Marketplace / Installed tabs, search box, Featured card with floating icon banner, categorized lists with + buttons
- Ready plugins: **GitHub (really connected)**, Notion, Google Docs/Sheets/Drive/Gmail, Telegram, Discord, Slack, Wikipedia, Hugging Face, CoinGecko, weather & more + **build your own plugin** (URL/auth/headers/actions, JSON import/export)
- **MCP (Model Context Protocol)**: one-tap ready servers (DeepWiki free & keyless, GitHub, Hugging Face, Notion, Stripe, Zapier), real initialize/tools-list probing, **per-tool permissions** (ask/always/block), standard config export/import for Claude Desktop / Cursor / VS Code
- **Per-chat Connections menu** — toggle GitHub / MCP / plugins independently in every conversation

## 🎨 6. Image Studio & GitHub Studio
- **Image Studio**: free unlimited generation (Pollinations Flux) with size/style/seed options and an in-app gallery with download
- **GitHub Studio**: AI generates entire projects and **pushes them to real GitHub in one click**, browse repos, edit & commit files in-app, create Issues and Gists

## 🐰 7. The Haru AI magic
- **Premium dark theme** with 5 refined accent tones + **animated starry sky with shooting stars** (Antigravity style; pick stars / soft glow / clean) + **first-run theme picker**
- **Haru the mascot** — a tiny fluffy bunny that **walks around your screen on all fours** with a smooth walk cycle, genuinely alive; **long-press to play** (pet / dance / sleep), hide it and it returns next launch, or toggle it permanently in Settings
- **Memory** — tap the brain icon on any message to make Haru remember it for every future chat
- **Full voice support** — speak instead of typing, and Haru reads answers aloud (Thai/English)
- **Command palette (Ctrl+K / search button)** to jump anywhere instantly, haptic feedback

## 🔐 8. Security & data
- **PIN + fingerprint app lock**, AES-GCM key encryption — everything stays on your device, no cloud server required
- **Sign in with Google from the drawer** — a button at the bottom of the 3-line menu, right next to the language toggle; after signing in it becomes your **account profile** (name + email + avatar) with manage/back-up/sign-out actions
- **Account & backup**: clear Guest-mode warning (no sign-in = data is local, uninstalling wipes it) + **full-app JSON backup & restore** that really works + a Google OAuth Client ID field ready for full Google Drive sync
- **In-app update checker** — notifies when a new APK is available with a download button
- Per-key usage statistics, fully bilingual Thai/English UI

## ⚡ 9. Speed & smoothness
- Lazy-loaded pages, memoized chat bubbles, throttled streaming UI, zero backdrop-blur, automatic context trimming, image compression before upload, cached model lists, instant input focus on launch, soft tap feedback and smooth scrolling everywhere

---

## 🛠️ สำหรับนักพัฒนา / For developers
- **Stack**: React 18 + TypeScript + Vite + Tailwind + Zustand + Framer Motion, wrapped as a native Android app with **Capacitor 6** (appId `com.haruzaki.aikeyvault`)
- **Build**: every push to `main` triggers GitHub Actions → builds a signed **HaruAI.apk** and publishes it to the `apk-latest` release (install-over-updates supported)
- **Architecture highlights**: `src/agent/` (tool registry + Gemini function-calling loop + prompt-based fallback), `src/pages/TeamChatPage.tsx` (multi-model team orchestration), encrypted vault store with selective persistence, lazy page chunks for fast startup

<div align="center">

**สร้างด้วย 💜 โดย Haru AI — น้องฮารุพร้อมช่วยเสมอ**
*Built with 💜 by Haru AI — Haru is always here to help*

</div>
