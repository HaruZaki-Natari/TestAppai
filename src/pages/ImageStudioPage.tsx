// ===== Image Studio: เจนภาพด้วย AI ฟรี ไม่ต้องใช้คีย์ (Pollinations) =====
import { useState } from 'react';
import { Download, Image as ImageIcon, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useVault, uid } from '../store';
import { useT } from '../i18n';
import { pollinationsImageUrl } from '../api';
import {
  Btn, Card, ConfirmBtn, EmptyState, Field, Input, Modal, SectionTitle, Select, downloadFile, useToast,
} from '../components/ui';

const SIZES = [
  { id: '1024x1024', w: 1024, h: 1024, th: 'จัตุรัส 1:1', en: 'Square 1:1' },
  { id: '1280x720', w: 1280, h: 720, th: 'แนวนอน 16:9', en: 'Landscape 16:9' },
  { id: '768x1024', w: 768, h: 1024, th: 'แนวตั้ง 3:4', en: 'Portrait 3:4' },
];

const STYLES = [
  { id: '', th: 'ไม่ระบุสไตล์', en: 'No style' },
  { id: ', digital art, highly detailed', th: 'ดิจิทัลอาร์ต', en: 'Digital art' },
  { id: ', anime style', th: 'อนิเมะ', en: 'Anime' },
  { id: ', photorealistic, 8k photo', th: 'สมจริงเหมือนถ่ายรูป', en: 'Photorealistic' },
  { id: ', 3d render, octane, cinematic lighting', th: '3D เรนเดอร์', en: '3D render' },
  { id: ', watercolor painting', th: 'สีน้ำ', en: 'Watercolor' },
  { id: ', pixel art', th: 'พิกเซลอาร์ต', en: 'Pixel art' },
];

export default function ImageStudioPage() {
  const t = useT();
  const toast = useToast();
  const images = useVault((s) => s.images);
  const addImage = useVault((s) => s.addImage);
  const deleteImage = useVault((s) => s.deleteImage);

  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState('1024x1024');
  const [style, setStyle] = useState('');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [imgModel, setImgModel] = useState('flux');
  const [currentUrl, setCurrentUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);

  const generate = () => {
    if (!prompt.trim()) { toast(t('พิมพ์คำอธิบายภาพก่อน', 'Describe the image first'), 'error'); return; }
    const s = SIZES.find((x) => x.id === size) ?? SIZES[0];
    setLoading(true);
    setCurrentUrl(pollinationsImageUrl(prompt.trim() + style, { width: s.w, height: s.h, seed, model: imgModel }));
  };

  const onLoaded = () => {
    setLoading(false);
    if (!currentUrl) return;
    addImage({ id: uid(), prompt: prompt.trim() + style, url: currentUrl, createdAt: Date.now(), seed });
    toast(t('เจนภาพสำเร็จ — บันทึกเข้าแกลเลอรีแล้ว', 'Image generated — saved to gallery'));
  };

  const download = async (url: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ai-image-${Date.now()}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    } catch {
      window.open(url, '_blank');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle><span className="flex items-center gap-2"><ImageIcon size={18} /> Image Studio</span></SectionTitle>

      {/* Hero + ฟอร์ม */}
      <Card className="overflow-hidden">
        <div className="relative h-32 sm:h-40">
          <img src="./img/hero-imagegen.png" alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 flex items-end p-4" style={{ background: 'linear-gradient(transparent, var(--card-solid))' }}>
            <div>
              <div className="font-bold text-lg grad-text">{t('เจนภาพด้วย AI ฟรี', 'Free AI image generation')}</div>
              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                {t('ขับเคลื่อนโดย Pollinations — ไม่ต้องใช้ API key, ไม่จำกัดจำนวน', 'Powered by Pollinations — no API key needed, unlimited')}
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 space-y-3">
          <Field label={t('อธิบายภาพที่ต้องการ', 'Describe your image')}>
            <textarea
              className="field"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t('เช่น แมวอวกาศขี่จรวดผ่านกาแล็กซีสีม่วง เรืองแสง', 'e.g. a cosmic cat riding a rocket through a purple glowing galaxy')}
            />
          </Field>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            <Field label={t('ขนาด', 'Size')}>
              <Select value={size} onChange={(e) => setSize(e.target.value)}>
                {SIZES.map((s) => <option key={s.id} value={s.id}>{t(s.th, s.en)}</option>)}
              </Select>
            </Field>
            <Field label={t('สไตล์', 'Style')}>
              <Select value={style} onChange={(e) => setStyle(e.target.value)}>
                {STYLES.map((s) => <option key={s.id} value={s.id}>{t(s.th, s.en)}</option>)}
              </Select>
            </Field>
            <Field label={t('โมเดลภาพ', 'Image model')}>
              <Select value={imgModel} onChange={(e) => setImgModel(e.target.value)}>
                <option value="flux">Flux — {t('คมที่สุด', 'best quality')}</option>
                <option value="turbo">Turbo — {t('เร็วสุด', 'fastest')}</option>
                <option value="gptimage">GPT Image</option>
              </Select>
            </Field>
            <Field label="Seed">
              <div className="flex gap-1.5">
                <Input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} className="font-mono" />
                <Btn small variant="soft" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}><RefreshCw size={13} /></Btn>
              </div>
            </Field>
            <div className="flex items-end">
              <Btn onClick={generate} disabled={loading || !prompt.trim()} className="w-full">
                <Sparkles size={15} /> {t('เจนภาพ', 'Generate')}
              </Btn>
            </div>
          </div>

          {currentUrl && (
            <div className="space-y-2">
              <div className="relative rounded-2xl overflow-hidden glass min-h-40 flex items-center justify-center">
                {loading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-10" style={{ background: 'color-mix(in srgb, var(--bg) 55%, transparent)' }}>
                    <img src="./img/mascot.png" alt="" className="w-16 h-16 rounded-2xl floaty" />
                    <span className="text-xs">{t('กำลังวาดภาพให้... (อาจใช้เวลา 5-20 วินาที)', 'Painting your image... (5-20s)')}</span>
                  </div>
                )}
                <img src={currentUrl} alt={prompt} className="w-full max-w-lg mx-auto" onLoad={onLoaded} onError={() => { setLoading(false); toast(t('เจนไม่สำเร็จ ลองใหม่อีกครั้ง', 'Failed — try again'), 'error'); }} />
              </div>
              <div className="flex gap-2 justify-center">
                <Btn small variant="soft" onClick={() => download(currentUrl)}><Download size={13} /> {t('ดาวน์โหลด', 'Download')}</Btn>
                <Btn small variant="ghost" onClick={generate}><RefreshCw size={13} /> {t('เจนใหม่ seed เดิม', 'Regenerate')}</Btn>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* แกลเลอรี */}
      <div>
        <SectionTitle>{t('แกลเลอรีของฉัน', 'My gallery')} <span style={{ color: 'var(--text2)' }}>({images.length})</span></SectionTitle>
        {images.length === 0 ? (
          <Card><EmptyState emoji="" title={t('ยังไม่มีภาพ', 'No images yet')} desc={t('ภาพที่คุณเจนจะถูกเก็บไว้ที่นี่', 'Your generated images will appear here')} /></Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {images.map((img) => (
              <Card key={img.id} className="overflow-hidden group relative">
                <img src={img.url} alt={img.prompt} className="w-full aspect-square object-cover cursor-pointer" onClick={() => setViewing(img.url)} loading="lazy" />
                <div className="p-2.5">
                  <div className="text-[10px] truncate" style={{ color: 'var(--text2)' }}>{img.prompt}</div>
                  <div className="flex gap-1 mt-1.5">
                    <Btn small variant="ghost" onClick={() => download(img.url)}><Download size={12} /></Btn>
                    <ConfirmBtn small onConfirm={() => deleteImage(img.id)}><Trash2 size={12} /></ConfirmBtn>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal open={viewing !== null} onClose={() => setViewing(null)} title={t('ภาพขนาดเต็ม', 'Full size')} wide>
        {viewing && <img src={viewing} alt="" className="w-full rounded-2xl" />}
      </Modal>
    </div>
  );
}
