// ===== หน้าจัดการ API Keys =====
import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check, Download, ExternalLink, Eye, EyeOff, Gift, KeyRound, Pencil, Plus, RefreshCw, Search, Star, Trash2, Upload, X, Zap,
} from 'lucide-react';
import type { ApiKeyEntry, ProviderDef } from '../types';
import { useVault, providerById } from '../store';
import { useT } from '../i18n';
import { FREE_KEY_GUIDES, PROVIDERS } from '../providers';
import { testProviderKey } from '../api';
import { decryptWithPassword } from '../crypto';
import {
  Badge, Btn, Card, ConfirmBtn, CopyBtn, EmptyState, Field, Input, Modal,
  SectionTitle, Spinner, TextArea, downloadFile, maskKey, useToast,
} from '../components/ui';
import { ProviderMark, Glyph } from '../components/icons';

export default function KeysPage() {
  const t = useT();
  const toast = useToast();
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const exportVault = useVault((s) => s.exportVault);
  const importVault = useVault((s) => s.importVault);
  const setKeyTest = useVault((s) => s.setKeyTest);
  const getKeyValue = useVault((s) => s.getKeyValue);

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'fav' | 'ok' | 'new'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<ApiKeyEntry | null>(null);
  const [customProvOpen, setCustomProvOpen] = useState(false);
  const [freeGuideOpen, setFreeGuideOpen] = useState(false);
  const [preselectProvider, setPreselectProvider] = useState<string | undefined>(undefined);
  const [testingAll, setTestingAll] = useState(false);
  const [impPw, setImpPw] = useState<string | null>(null); // เนื้อหาไฟล์ที่เข้ารหัสรอใส่รหัสผ่าน
  const [impPwVal, setImpPwVal] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return keys
      .filter((k) => {
        if (filter === 'fav' && !k.favorite) return false;
        if (filter === 'ok' && !k.lastTest?.ok) return false;
        if (filter === 'new' && k.lastTest) return false;
        if (!qq) return true;
        const p = providerById(k.providerId, customProviders);
        return (
          k.label.toLowerCase().includes(qq) ||
          (p?.name ?? '').toLowerCase().includes(qq) ||
          (k.note ?? '').toLowerCase().includes(qq)
        );
      })
      .sort((a, b) => Number(b.favorite ?? false) - Number(a.favorite ?? false) || b.createdAt - a.createdAt);
  }, [keys, q, filter, customProviders]);

  const testAll = async () => {
    if (testingAll || keys.length === 0) return;
    setTestingAll(true);
    let ok = 0;
    for (const k of useVault.getState().keys) {
      const p = providerById(k.providerId, customProviders);
      if (!p) continue;
      const r = await testProviderKey(p, getKeyValue(k.id), k.baseUrl);
      setKeyTest(k.id, r.ok, r.message);
      if (r.ok) ok++;
    }
    setTestingAll(false);
    toast(t(`ทดสอบเสร็จ: ผ่าน ${ok}/${keys.length} คีย์`, `Done: ${ok}/${keys.length} keys OK`), ok === keys.length ? 'success' : 'info');
  };

  const onExport = () => {
    downloadFile('ai-key-vault-backup.json', exportVault());
    toast(t('ส่งออกแล้ว — ไฟล์มีคีย์แบบไม่เข้ารหัส เก็บให้ดีนะ', 'Exported — file contains plain keys, keep it safe'), 'info');
  };

  const onImportFile = async (f: File) => {
    const text = await f.text();
    if (text.trim().startsWith('AIV1.')) {
      setImpPw(text);
      setImpPwVal('');
    } else {
      const r = importVault(text);
      toast(r.message, r.ok ? 'success' : 'error');
    }
  };

  const doImportEncrypted = async () => {
    if (!impPw) return;
    try {
      const plain = await decryptWithPassword(impPwVal, impPw);
      const r = importVault(plain);
      toast(r.message, r.ok ? 'success' : 'error');
      if (r.ok) setImpPw(null);
    } catch {
      toast(t('รหัสผ่านไม่ถูกต้อง', 'Wrong password'), 'error');
    }
  };

  return (
    <div className="space-y-4">
      <SectionTitle
        right={
          <div className="flex gap-1.5">
            <Btn small variant="soft" onClick={() => setFreeGuideOpen(true)} title={t('คู่มือรับคีย์ฟรี', 'Free key guide')}><Gift size={14} /> {t('คีย์ฟรี', 'Free keys')}</Btn>
            <Btn small variant="ghost" onClick={onExport} title={t('ส่งออกคลัง', 'Export vault')}><Download size={14} /></Btn>
            <Btn small variant="ghost" onClick={() => fileRef.current?.click()} title={t('นำเข้าคลัง', 'Import vault')}><Upload size={14} /></Btn>
            <Btn small onClick={() => setAddOpen(true)}><Plus size={14} /> {t('เพิ่มคีย์', 'Add Key')}</Btn>
          </div>
        }
      >
        <span className="flex items-center gap-2"><KeyRound size={17} /> {t('คลัง API Keys', 'API Key Vault')}</span> <span style={{ color: 'var(--text2)' }}>({keys.length})</span>
      </SectionTitle>

      <input ref={fileRef} type="file" accept=".json,.aivault,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImportFile(f); e.target.value = ''; }} />

      {/* ค้นหา + ตัวกรอง */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text2)' }} />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ค้นหาชื่อ, ผู้ให้บริการ, โน้ต...', 'Search label, provider, note...')} className="pl-10" />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {([
            ['all', t('ทั้งหมด', 'All')],
            ['fav', t('⭐ บันทึก', '⭐ Favorites')],
            ['ok', t('✓ ใช้ได้', '✓ Verified')],
            ['new', t('ยังไม่ทดสอบ', 'Untested')],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`px-3 py-2 rounded-xl text-xs font-medium transition ${filter === id ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
            >
              {label}
            </button>
          ))}
          <Btn small variant="soft" onClick={testAll} disabled={testingAll || keys.length === 0}>
            {testingAll ? <Spinner size={13} /> : <Zap size={13} />} {t('ทดสอบทั้งหมด', 'Test all')}
          </Btn>
        </div>
      </div>

      {/* รายการคีย์ */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title={keys.length === 0 ? t('ยังไม่มี API Key ในคลัง', 'No API keys yet') : t('ไม่พบคีย์ที่ค้นหา', 'No matching keys')}
            desc={t('เพิ่มคีย์แรกของคุณ — รองรับ OpenAI, Claude, Gemini, Groq, DeepSeek และอื่น ๆ อีกมาก', 'Add your first key — OpenAI, Claude, Gemini, Groq, DeepSeek and many more supported')}
            action={<Btn onClick={() => setAddOpen(true)}><Plus size={15} /> {t('เพิ่ม API Key แรก', 'Add first key')}</Btn>}
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {filtered.map((k, i) => (
            <motion.div key={k.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.3) }}>
              <KeyCard entry={k} onEdit={() => setEditing(k)} />
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal ต่าง ๆ */}
      <AddKeyModal open={addOpen} onClose={() => { setAddOpen(false); setPreselectProvider(undefined); }} onCreateProvider={() => { setAddOpen(false); setCustomProvOpen(true); }} initialProviderId={preselectProvider} />
      <FreeKeyGuideModal
        open={freeGuideOpen}
        onClose={() => setFreeGuideOpen(false)}
        onAddKey={(providerId) => { setFreeGuideOpen(false); setPreselectProvider(providerId); setAddOpen(true); }}
      />
      <EditKeyModal entry={editing} onClose={() => setEditing(null)} />
      <CustomProviderModal open={customProvOpen} onClose={() => setCustomProvOpen(false)} onCreated={() => setAddOpen(true)} />
      <Modal open={impPw !== null} onClose={() => setImpPw(null)} title={t('ไฟล์เข้ารหัส', 'Encrypted file')}>
        <div className="space-y-3">
          <Field label={t('รหัสผ่านของไฟล์สำรอง', 'Backup file password')}>
            <Input type="password" value={impPwVal} onChange={(e) => setImpPwVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && doImportEncrypted()} autoFocus />
          </Field>
          <Btn onClick={doImportEncrypted} className="w-full"><Upload size={15} /> {t('ถอดรหัสและนำเข้า', 'Decrypt & import')}</Btn>
        </div>
      </Modal>
    </div>
  );
}

// ========== การ์ดคีย์ ==========
function KeyCard({ entry, onEdit }: { entry: ApiKeyEntry; onEdit: () => void }) {
  const t = useT();
  const toast = useToast();
  const customProviders = useVault((s) => s.customProviders);
  const updateKey = useVault((s) => s.updateKey);
  const deleteKey = useVault((s) => s.deleteKey);
  const toggleFav = useVault((s) => s.toggleFav);
  const setKeyTest = useVault((s) => s.setKeyTest);
  const val = useVault((s) => s.unlockedKeys[entry.id] ?? entry.key ?? '');
  const [show, setShow] = useState(false);
  const [testing, setTesting] = useState(false);

  const provider = providerById(entry.providerId, customProviders);

  const doTest = async () => {
    if (!provider) return;
    setTesting(true);
    const r = await testProviderKey(provider, val, entry.baseUrl);
    setKeyTest(entry.id, r.ok, r.message);
    toast(`${provider.name}: ${r.message}`, r.ok ? 'success' : 'error');
    setTesting(false);
  };

  return (
    <Card className="p-4 h-full flex flex-col gap-3">
      <div className="flex items-start gap-3">
        {provider ? <ProviderMark provider={provider} /> : <Glyph name="wrench" size={44} />}
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm truncate">{entry.label}</div>
          <div className="text-xs" style={{ color: 'var(--text2)' }}>{provider?.name ?? entry.providerId}</div>
        </div>
        <button onClick={() => toggleFav(entry.id)} className="p-1.5 rounded-lg hover:bg-white/10 transition" title={t('ปักหมุด', 'Favorite')}>
          <Star size={16} fill={entry.favorite ? '#fbbf24' : 'none'} color={entry.favorite ? '#fbbf24' : 'currentColor'} />
        </button>
      </div>

      <div className="flex items-center gap-2 glass rounded-xl px-3 py-2">
        <code className="text-xs font-mono flex-1 truncate">{show ? val || '—' : maskKey(val)}</code>
        <button onClick={() => setShow(!show)} className="p-1 hover:text-[var(--acc2)] transition">
          {show ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
        <CopyBtn text={val} small />
      </div>

      {entry.lastTest && (
        <div className="flex items-center gap-2 flex-wrap">
          <Badge kind={entry.lastTest.ok ? 'ok' : 'err'}>
            {entry.lastTest.ok ? t('✓ ใช้ได้', '✓ Working') : t('✗ มีปัญหา', '✗ Failed')}
          </Badge>
          <span className="text-[10px] truncate" style={{ color: 'var(--text2)' }}>
            {new Date(entry.lastTest.at).toLocaleString()}
          </span>
        </div>
      )}
      {entry.note && <div className="text-xs" style={{ color: 'var(--text2)' }}>📝 {entry.note}</div>}
      {entry.baseUrl && <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text2)' }}>↳ {entry.baseUrl}</div>}

      <div className="flex gap-1.5 mt-auto pt-1">
        <Btn small variant="soft" onClick={doTest} disabled={testing}>
          {testing ? <Spinner size={13} /> : <Zap size={13} />} {t('ทดสอบ', 'Test')}
        </Btn>
        <Btn small variant="ghost" onClick={onEdit}><Pencil size={13} /> {t('แก้ไข', 'Edit')}</Btn>
        <div className="ml-auto">
          <ConfirmBtn small onConfirm={() => { deleteKey(entry.id); toast(t('ลบคีย์แล้ว', 'Key deleted'), 'info'); }}>
            <Trash2 size={13} />
          </ConfirmBtn>
        </div>
      </div>
    </Card>
  );
}

// ========== Modal เพิ่มคีย์ ==========
function AddKeyModal({ open, onClose, onCreateProvider, initialProviderId }: { open: boolean; onClose: () => void; onCreateProvider: () => void; initialProviderId?: string }) {
  const t = useT();
  const toast = useToast();
  const customProviders = useVault((s) => s.customProviders);
  const addKey = useVault((s) => s.addKey);
  const [sel, setSel] = useState<ProviderDef | null>(null);
  const [label, setLabel] = useState('');
  const [key, setKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [models, setModels] = useState('');
  const [note, setNote] = useState('');
  const [show, setShow] = useState(false);

  const reset = () => { setSel(null); setLabel(''); setKey(''); setBaseUrl(''); setModels(''); setNote(''); setShow(false); };
  // เลือกผู้ให้บริการให้อัตโนมัติเมื่อมาจากคู่มือคีย์ฟรี
  const allForInit = [...PROVIDERS, ...customProviders];
  if (open && initialProviderId && sel?.id !== initialProviderId) {
    const p = allForInit.find((x) => x.id === initialProviderId);
    if (p) { setSel(p); setLabel(p.name); setBaseUrl(p.baseUrl); }
  }
  const close = () => { reset(); onClose(); };
  const allProviders = [...PROVIDERS, ...customProviders];

  const save = async () => {
    if (!sel) return;
    if (!key.trim() && !sel.local && !sel.custom) { toast(t('กรุณาใส่ API Key', 'Please enter the API key'), 'error'); return; }
    if (sel.editableBaseUrl && !(baseUrl || sel.baseUrl)) { toast(t('กรุณาใส่ Base URL', 'Please enter the Base URL'), 'error'); return; }
    await addKey({
      providerId: sel.id,
      label: label.trim() || sel.name,
      key: key.trim() || (sel.local ? 'ollama' : sel.custom ? 'no-key' : ''),
      baseUrl: baseUrl.trim() || undefined,
      models: models.trim() ? models.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
      note: note.trim() || undefined,
    });
    toast(t('บันทึกคีย์แล้ว', 'Key saved'));
    close();
  };

  return (
    <Modal open={open} onClose={close} title={sel ? sel.name : t('เลือกผู้ให้บริการ AI', 'Choose AI provider')} wide={!sel}>
      {!sel ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {allProviders.map((p) => (
            <button key={p.id} onClick={() => { setSel(p); setLabel(p.name); setBaseUrl(p.baseUrl); }} className="glass rounded-2xl p-3.5 flex items-center gap-3 text-left hover:border-[var(--acc1)] transition active:scale-[0.98]">
              <ProviderMark provider={p} size={38} />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{p.name}</div>
                <div className="text-[10px] truncate flex items-center gap-1" style={{ color: 'var(--text2)' }}>
                  {p.vendor}
                  {p.freeTier && <span className="text-[8px] px-1.5 py-0.5 rounded-full shrink-0" style={{ background: 'color-mix(in srgb, var(--ok) 15%, transparent)', color: 'var(--ok)' }}>Free Tier</span>}
                </div>
              </div>
            </button>
          ))}
          <button onClick={onCreateProvider} className="rounded-2xl p-3.5 flex items-center gap-3 text-left border border-dashed hover:border-[var(--acc1)] transition" style={{ borderColor: 'var(--border)' }}>
            <div className="w-[38px] h-[38px] rounded-xl btn-grad flex items-center justify-center"><Plus size={18} /></div>
            <div className="text-xs font-semibold">{t('สร้างผู้ให้บริการเอง', 'Custom provider')}</div>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <Field label={t('ชื่อเรียก (ไว้จำ)', 'Label')}>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t('เช่น บัญชีหลัก, บริษัท...', 'e.g. Personal, Work...')} />
          </Field>
          <Field label="API Key" hint={sel.keyHint}>
            <div className="relative">
              <Input type={show ? 'text' : 'password'} value={key} onChange={(e) => setKey(e.target.value)} placeholder={sel.keyPrefix ? `${sel.keyPrefix}...` : 'API key'} className="pr-10 font-mono" />
              <button onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text2)' }}>
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </Field>
          {(sel.editableBaseUrl || sel.custom) && (
            <Field label="Base URL" hint={t('URL ของ API (ลงท้ายตามที่ผู้ให้บริการกำหนด)', 'API endpoint base URL')}>
              <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" className="font-mono" />
            </Field>
          )}
          <Field label={t('โมเดลที่ใช้ (ไม่บังคับ, คั่นด้วย ,)', 'Models (optional, comma-separated)')}>
            <Input value={models} onChange={(e) => setModels(e.target.value)} placeholder={sel.models.slice(0, 3).join(', ')} className="font-mono" />
          </Field>
          <Field label={t('โน้ต', 'Note')}>
            <TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('บันทึกเพิ่มเติม เช่น เครดิตคงเหลือ...', 'Extra note, e.g. credit balance...')} />
          </Field>
          <div className="flex gap-2 pt-1">
            <Btn variant="ghost" onClick={() => setSel(null)}>{t('← เปลี่ยนผู้ให้บริการ', '← Change provider')}</Btn>
            <div className="flex-1" />
            <Btn onClick={save}><KeyRound size={15} /> {t('บันทึกลงคลัง', 'Save to vault')}</Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ========== Modal แก้ไขคีย์ ==========
function EditKeyModal({ entry, onClose }: { entry: ApiKeyEntry | null; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const customProviders = useVault((s) => s.customProviders);
  const updateKey = useVault((s) => s.updateKey);
  const setKeyTest = useVault((s) => s.setKeyTest);
  const curVal = useVault((s) => (entry ? s.unlockedKeys[entry.id] ?? entry.key ?? '' : ''));
  const [label, setLabel] = useState('');
  const [key, setKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [models, setModels] = useState('');
  const [note, setNote] = useState('');
  const [loaded, setLoaded] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);

  // โหลดค่าเข้าฟอร์มเมื่อเปิด
  if (entry && loaded !== entry.id) {
    setLoaded(entry.id);
    setLabel(entry.label);
    setKey(curVal);
    setBaseUrl(entry.baseUrl ?? '');
    setModels((entry.models ?? []).join(', '));
    setNote(entry.note ?? '');
  }
  if (!entry && loaded !== null) setLoaded(null);

  const provider = entry ? providerById(entry.providerId, customProviders) : undefined;

  const save = async () => {
    if (!entry) return;
    await updateKey(entry.id, {
      label: label.trim() || entry.label,
      baseUrl: baseUrl.trim() || undefined,
      models: models.trim() ? models.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
      note: note.trim() || undefined,
    }, key.trim());
    toast(t('บันทึกแล้ว', 'Saved'));
    onClose();
  };

  const fetchModels = async () => {
    if (!provider || !entry) return;
    setFetching(true);
    const r = await testProviderKey(provider, key.trim(), baseUrl.trim() || undefined);
    if (r.ok && r.models?.length) {
      setModels(r.models.slice(0, 30).join(', '));
      setKeyTest(entry.id, true, r.message);
      toast(t(`พบ ${r.models.length} โมเดล — ใส่ให้แล้ว`, `Found ${r.models.length} models — filled in`));
    } else {
      toast(r.message, 'error');
    }
    setFetching(false);
  };

  return (
    <Modal open={!!entry} onClose={onClose} title={t('แก้ไขคีย์', 'Edit key')}>
      {entry && (
        <div className="space-y-3">
          <Field label={t('ชื่อเรียก', 'Label')}><Input value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
          <Field label="API Key"><Input value={key} onChange={(e) => setKey(e.target.value)} className="font-mono" /></Field>
          <Field label="Base URL"><Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder={provider?.baseUrl} className="font-mono" /></Field>
          <Field label={t('โมเดล (คั่นด้วย ,)', 'Models (comma-separated)')}>
            <div className="flex gap-2">
              <Input value={models} onChange={(e) => setModels(e.target.value)} className="font-mono flex-1" />
              <Btn small variant="soft" onClick={fetchModels} disabled={fetching} title={t('ดึงรายชื่อโมเดลจาก API', 'Fetch models from API')}>
                {fetching ? <Spinner size={13} /> : <RefreshCw size={13} />} {t('ดึงโมเดล', 'Fetch')}
              </Btn>
            </div>
          </Field>
          <Field label={t('โน้ต', 'Note')}><TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <Btn onClick={save} className="w-full">{t('บันทึกการแก้ไข', 'Save changes')}</Btn>
        </div>
      )}
    </Modal>
  );
}

// ========== Modal สร้างผู้ให้บริการเอง ==========
function CustomProviderModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const t = useT();
  const toast = useToast();
  const addCustomProvider = useVault((s) => s.addCustomProvider);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('wrench');
  const [kind, setKind] = useState<'openai' | 'anthropic' | 'gemini'>('openai');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [headersText, setHeadersText] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [modelInput, setModelInput] = useState('');
  const [contextWindow, setContextWindow] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [fetching, setFetching] = useState(false);
  const ICONS = ['wrench', 'atom', 'bolt', 'globe', 'box', 'rocket', 'smile', 'sparkle'];

  const parseHeaders = (txt: string) =>
    txt.split('\n').map((line) => {
      const i = line.indexOf(':');
      return i > 0 ? { key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() } : null;
    }).filter((x): x is { key: string; value: string } => !!x && !!x.key);

  const draftDef = (): ProviderDef => ({
    id: 'draft', name: name.trim() || 'Custom', vendor: 'Custom', kind,
    color: '#22d3ee', gradient: 'linear-gradient(135deg,#06b6d4,#8b5cf6)', icon,
    keyHint: t('API Key ของผู้ให้บริการนี้ (เว้นว่างได้ถ้าเซิร์ฟเวอร์ไม่ใช้คีย์)', 'API key (leave blank if the server needs none)'),
    baseUrl: baseUrl.trim(), editableBaseUrl: true, custom: true,
    models, headers: parseHeaders(headersText),
  });

  const addModel = (m: string) => {
    const v = m.trim();
    if (v && !models.includes(v)) setModels([...models, v]);
    setModelInput('');
  };

  const testConn = async () => {
    if (!baseUrl.trim()) { toast(t('ใส่ Base URL ก่อน', 'Enter the Base URL first'), 'error'); return; }
    setTesting(true); setTestResult(null);
    const r = await testProviderKey(draftDef(), apiKey.trim() || 'x');
    setTestResult({ ok: r.ok, message: r.message });
    if (r.ok && r.models?.length && models.length === 0) setModels(r.models.slice(0, 12));
    setTesting(false);
  };

  const fetchModelsNow = async () => {
    if (!baseUrl.trim()) { toast(t('ใส่ Base URL ก่อน', 'Enter the Base URL first'), 'error'); return; }
    setFetching(true);
    const r = await testProviderKey(draftDef(), apiKey.trim() || 'x');
    if (r.ok && r.models?.length) {
      setModels([...new Set([...models, ...r.models.slice(0, 100)])]);
      toast(t(`ดึงโมเดลได้ ${r.models.length} ตัว`, `Fetched ${r.models.length} models`));
    } else {
      toast(r.message, 'error');
    }
    setFetching(false);
  };

  const save = () => {
    if (!name.trim() || !baseUrl.trim()) { toast(t('กรุณากรอกชื่อและ Base URL', 'Name and Base URL required'), 'error'); return; }
    if (!/^https?:\/\//.test(baseUrl.trim())) { toast(t('Base URL ต้องขึ้นต้นด้วย http:// หรือ https://', 'Base URL must start with http:// or https://'), 'error'); return; }
    addCustomProvider({
      name: name.trim(), vendor: 'Custom', kind,
      color: '#22d3ee', gradient: 'linear-gradient(135deg,#06b6d4,#8b5cf6)', icon,
      keyHint: t('API Key ของผู้ให้บริการนี้ (เว้นว่างได้ถ้าไม่ใช้คีย์)', 'API key (blank if none needed)'),
      baseUrl: baseUrl.trim().replace(/\/+$/, ''), editableBaseUrl: true,
      models,
      headers: parseHeaders(headersText),
      contextWindow: Number(contextWindow) > 0 ? Number(contextWindow) : undefined,
    });
    toast(t('สร้างผู้ให้บริการแล้ว — เลือกเพิ่มคีย์ได้เลย', 'Provider created — now add a key'));
    setName(''); setBaseUrl(''); setApiKey(''); setHeadersText(''); setModels([]); setModelInput(''); setContextWindow(''); setTestResult(null);
    onClose();
    onCreated();
  };

  const KINDS: { id: 'openai' | 'anthropic' | 'gemini'; label: string; desc: string }[] = [
    { id: 'openai', label: 'OpenAI chat completions', desc: t('ใช้ได้กับ gateway/เซิร์ฟเวอร์ทั่วไป (ลงท้าย /v1)', 'Gateways & most servers (usually ends in /v1)') },
    { id: 'anthropic', label: 'Anthropic Messages', desc: t('สำหรับเซิร์ฟเวอร์ที่พูดโปรโตคอล Claude', 'Servers speaking the Claude protocol') },
    { id: 'gemini', label: 'Gemini', desc: t('สำหรับเซิร์ฟเวอร์ที่พูดโปรโตคอล Gemini', 'Servers speaking the Gemini protocol') },
  ];

  return (
    <Modal open={open} onClose={onClose} title={t('เพิ่มผู้ให้บริการเอง (Custom provider)', 'Add a custom provider')}>
      <div className="space-y-3">
        <Field label={t('ชื่อผู้ให้บริการ', 'Provider name')} hint={t('ระบบจะสร้าง id จากชื่อให้อัตโนมัติ', 'The id is made from the name')}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My LLM Server" />
        </Field>
        <Field label={t('ไอคอน', 'Icon')}>
          <div className="flex gap-2 flex-wrap">
            {ICONS.map((ic) => (
              <button key={ic} onClick={() => setIcon(ic)} className={`rounded-xl transition p-0.5 ${icon === ic ? 'ring-2 ring-[var(--acc1)]' : 'opacity-60 hover:opacity-100'}`}>
                <Glyph name={ic} size={34} />
              </button>
            ))}
          </div>
        </Field>
        <Field label={t('ชนิด API', 'API type')}>
          <div className="space-y-1.5">
            {KINDS.map((k) => (
              <button key={k.id} onClick={() => setKind(k.id)} className="w-full glass rounded-xl px-3 py-2 text-left transition hover:border-[var(--acc1)] flex items-center gap-2.5" style={kind === k.id ? { borderColor: 'var(--acc1)' } : undefined}>
                <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${kind === k.id ? 'btn-grad' : 'bg-white/10'}`} />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold font-mono">{k.label}</span>
                  <span className="block text-[10px]" style={{ color: 'var(--text2)' }}>{k.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </Field>
        <Field label="Base URL" hint={t('เช่น https://host/v1 — แอปจะต่อ /chat/completions ให้เองตามชนิดที่เลือก', 'e.g. https://host/v1 — the endpoint path is appended per API type')}>
          <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://my-llm.example.com/v1" className="font-mono" />
        </Field>
        <Field label={t('API key (ไม่บังคับ)', 'API key (optional)')} hint={t('เว้นว่างได้ถ้าเซิร์ฟเวอร์ไม่ต้องใช้คีย์', 'Leave blank if the server needs no key')}>
          <Input value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-... / tr_... / อะไรก็ได้" className="font-mono" type="password" />
        </Field>
        <Field label={t('Headers พิเศษ (ไม่บังคับ)', 'Extra headers (optional)')} hint={t('บรรทัดละ 1 อัน รูปแบบ Name: value', 'One per line, Name: value')}>
          <TextArea rows={2} value={headersText} onChange={(e) => setHeadersText(e.target.value)} placeholder={'X-Custom-Header: value'} className="font-mono !text-xs" />
        </Field>
        <div className="flex items-center gap-2 flex-wrap">
          <Btn small variant="soft" onClick={testConn} disabled={testing}>
            {testing ? <Spinner size={12} /> : <Zap size={12} />} {t('ทดสอบการเชื่อมต่อ', 'Test connection')}
          </Btn>
          {testResult && (
            <span className="text-[11px] flex items-center gap-1 min-w-0 flex-1" style={{ color: testResult.ok ? 'var(--ok)' : 'var(--err)' }}>
              {testResult.ok ? <Check size={12} className="shrink-0" /> : <X size={12} className="shrink-0" />}
              <span className="truncate">{testResult.message}</span>
            </span>
          )}
        </div>
        <Field label={t('โมเดล', 'Models')} hint={t('พิมพ์ id โมเดลแล้วกด + หรือดึงจากเซิร์ฟเวอร์ — ใช้ได้ทุก id แม้ไม่อยู่ในลิสต์', 'Type a model id and press +, or fetch from the server — any id still works in chat')}>
          <div className="flex gap-1.5 mb-1.5">
            <Input value={modelInput} onChange={(e) => setModelInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addModel(modelInput); } }} placeholder="model-id" className="font-mono !text-xs flex-1" />
            <Btn small variant="soft" onClick={() => addModel(modelInput)}><Plus size={13} /></Btn>
          </div>
          <div className="flex gap-1.5 flex-wrap mb-1.5">
            {models.map((m) => (
              <span key={m} className="glass rounded-lg px-2 py-1 text-[10px] font-mono flex items-center gap-1">
                {m}
                <button onClick={() => setModels(models.filter((x) => x !== m))}><X size={10} /></button>
              </span>
            ))}
          </div>
          <Btn small variant="ghost" onClick={fetchModelsNow} disabled={fetching}>
            {fetching ? <Spinner size={12} /> : <RefreshCw size={12} />} {t('ดึงโมเดลจากเซิร์ฟเวอร์', 'Fetch models')}
          </Btn>
        </Field>
        <Field label={t('Context window (ไม่บังคับ)', 'Context window (optional)')} hint={t('จำนวน token เช่น 131072 — เว้นว่าง = ตามปกติของ API', 'Tokens, like 131072. Blank: the API default.')}>
          <Input value={contextWindow} onChange={(e) => setContextWindow(e.target.value)} placeholder="131072" className="font-mono" type="number" />
        </Field>
        <Btn onClick={save} className="w-full"><Plus size={15} /> {t('บันทึกผู้ให้บริการ', 'Save provider')}</Btn>
      </div>
    </Modal>
  );
}

// ========== Modal คู่มือรับคีย์ฟรี ==========
function FreeKeyGuideModal({ open, onClose, onAddKey }: { open: boolean; onClose: () => void; onAddKey: (providerId: string) => void }) {
  const t = useT();
  return (
    <Modal open={open} onClose={onClose} title={t('รับคีย์ AI ฟรี ใน 1 นาที', 'Get free AI keys in 1 minute')} wide>
      <div className="space-y-3">
        <p className="text-xs" style={{ color: 'var(--text2)' }}>
          {t(
            'ผู้ให้บริการเหล่านี้มี Free Tier สมัครคีย์ฟรีแล้วนำมาใส่ในแอป — แรงกว่าและเสถียรกว่าโมเดลไม่ใช้คีย์มาก',
            'These providers have free tiers — grab a free key, drop it into the app, and get far stronger & more reliable models than keyless.',
          )}
        </p>
        {FREE_KEY_GUIDES.map((g) => (
          <div key={g.providerId} className="glass rounded-2xl p-4 flex items-start gap-3">
            <span className="w-3 h-3 rounded-full mt-1 shrink-0" style={{ background: g.color }} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{g.name}</div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>{t(g.th, g.en)}</p>
              <div className="flex gap-1.5 mt-2">
                <a href={g.url} target="_blank" rel="noreferrer">
                  <Btn small variant="soft"><ExternalLink size={12} /> {t('ไปเอาคีย์', 'Get key')}</Btn>
                </a>
                <Btn small onClick={() => onAddKey(g.providerId)}><Plus size={12} /> {t('เพิ่มคีย์ในคลัง', 'Add to vault')}</Btn>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
