// ตัดพื้นหลังดำ/น้ำเงินของภาพมาสคอตต์ให้โปร่งใสจริง ๆ ด้วย flood-fill จากขอบภาพ
// (ตาดำของน้องฮารุได้รับการยกเว้น เพราะไม่ได้เชื่อมกับขอบภาพ)
import { PNG } from 'pngjs';
import fs from 'fs';

const files = process.argv.slice(2);

for (const file of files) {
  const png = PNG.sync.read(fs.readFileSync(file));
  const { width, height, data } = png;
  const lum = (i) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  const visited = new Uint8Array(width * height);
  const stack = [];
  const TH = 95; // พื้นหลังดำ/น้ำเงินเข้ม

  // เริ่ม flood-fill จากPixels ขอบภาพทั้งหมด
  for (let x = 0; x < width; x++) { stack.push([x, 0], [x, height - 1]); }
  for (let y = 0; y < height; y++) { stack.push([0, y], [width - 1, y]); }

  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const pi = y * width + x;
    if (visited[pi]) continue;
    const i = pi * 4;
    if (lum(i) > TH) continue; // ไม่ใช่พื้นเข้ม = หยุด (เก็บขนขาว/ตาดำภายในไว้)
    visited[pi] = 1;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  // ทำให้พื้นหลังโปร่งใส + เก็บขอบให้เนียน (soft edge)
  for (let pi = 0; pi < width * height; pi++) {
    const i = pi * 4;
    if (visited[pi]) { data[i + 3] = 0; continue; }
    // pixel ที่ติดกับพื้นหลังและยังมืดอยู่ = ขอบ antialiased → จางลงตามความสว่าง
    const x = pi % width, y = (pi / width) | 0;
    let nearBg = false;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && visited[ny * width + nx]) { nearBg = true; break; }
    }
    if (nearBg) {
      const l = lum(i);
      if (l < 140) data[i + 3] = Math.min(data[i + 3], Math.round((l / 140) * 255));
    }
  }
  fs.writeFileSync(file, PNG.sync.write(png));
  console.log('cutout ok:', file);
}
