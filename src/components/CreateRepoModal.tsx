// ===== CreateRepoModal — สร้าง GitHub repo ใหม่แบบเดียวกับหน้า github.com จริง ๆ =====
// ชื่อ + คำอธิบาย + Public/Private + README + .gitignore template + License
import { useState } from 'react';
import { Check, Globe2, Lock, Plus } from 'lucide-react';
import { useT } from '../i18n';
import { ghCreateRepo } from '../api';
import { Btn, Field, Input, Modal, Spinner, useToast } from './ui';

const GITIGNORE_TEMPLATES = ['', 'Node', 'Python', 'Java', 'HTML', 'C', 'C++', 'Go', 'Rust', 'Unity'];
const LICENSES: { id: string; label: string }[] = [
  { id: '', label: 'None' },
  { id: 'mit', label: 'MIT License' },
  { id: 'apache-2.0', label: 'Apache 2.0' },
  { id: 'gpl-3.0', label: 'GPL 3.0' },
  { id: 'bsd-3-clause', label: 'BSD 3-Clause' },
];

export default function CreateRepoModal({ open, onClose, token, onCreated }: {
  open: boolean; onClose: () => void; token: string;
  onCreated?: (repo: { owner: string; name: string; branch: string; htmlUrl: string }) => void;
}) {
  const t = useT();
  const toast = useToast();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [autoInit, setAutoInit] = useState(true);
  const [gitignore, setGitignore] = useState('');
  const [license, setLicense] = useState('');
  const [creating, setCreating] = useState(false);

  const create = async () => {
    const nm = name.trim().replace(/\s+/g, '-');
    if (!nm) { toast(t('ตั้งชื่อ repo ก่อน', 'Name your repository first'), 'error'); return; }
    if (!/^[a-zA-Z0-9._-]+$/.test(nm)) { toast(t('ชื่อ repo ใช้ได้เฉพาะ a-z A-Z 0-9 . _ -', 'Repo names may only use a-z A-Z 0-9 . _ -'), 'error'); return; }
    setCreating(true);
    try {
      const r = await ghCreateRepo(token, {
        name: nm,
        description: desc.trim() || undefined,
        private: isPrivate,
        auto_init: autoInit || !!gitignore || !!license, // ต้องมี init ถ้าจะใส่ gitignore/license
        gitignore_template: gitignore || undefined,
        license_template: license || undefined,
      });
      toast(t('สร้าง repo สำเร็จ: ', 'Repository created: ') + r.full_name);
      onCreated?.({ owner: r.owner?.login ?? '', name: r.name, branch: r.default_branch || 'main', htmlUrl: r.html_url });
      setName(''); setDesc('');
      onClose();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setCreating(false);
  };

  return (
    <Modal open={open} onClose={onClose} title={t('สร้าง Repository ใหม่บน GitHub', 'Create a new GitHub repository')}>
      <div className="space-y-3">
        <Field label={t('ชื่อ Repository *', 'Repository name *')} hint={t('เว้นว่างไม่ได้ — ระบบเปลี่ยนช่องว่างเป็น - ให้', 'Required — spaces become dashes')}>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="font-mono" placeholder="my-awesome-project" />
        </Field>
        <Field label={t('คำอธิบาย (ไม่บังคับ)', 'Description (optional)')}>
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t('โปรเจกต์นี้เกี่ยวกับอะไร', 'What is this project about?')} />
        </Field>
        <Field label={t('การมองเห็น', 'Visibility')}>
          <div className="grid grid-cols-2 gap-1.5">
            <button onClick={() => setIsPrivate(false)} className="glass rounded-xl px-3 py-2.5 text-left transition hover:border-[var(--acc1)] flex items-start gap-2" style={!isPrivate ? { borderColor: 'var(--acc1)' } : undefined}>
              <Globe2 size={15} className="mt-0.5 shrink-0" style={{ color: !isPrivate ? 'var(--acc2)' : 'var(--text2)' }} />
              <span>
                <span className="block text-xs font-semibold flex items-center gap-1">Public {!isPrivate && <Check size={11} style={{ color: 'var(--ok)' }} />}</span>
                <span className="block text-[10px]" style={{ color: 'var(--text2)' }}>{t('ใครก็เห็นได้', 'Anyone can see')}</span>
              </span>
            </button>
            <button onClick={() => setIsPrivate(true)} className="glass rounded-xl px-3 py-2.5 text-left transition hover:border-[var(--acc1)] flex items-start gap-2" style={isPrivate ? { borderColor: 'var(--acc1)' } : undefined}>
              <Lock size={15} className="mt-0.5 shrink-0" style={{ color: isPrivate ? 'var(--acc2)' : 'var(--text2)' }} />
              <span>
                <span className="block text-xs font-semibold flex items-center gap-1">Private {isPrivate && <Check size={11} style={{ color: 'var(--ok)' }} />}</span>
                <span className="block text-[10px]" style={{ color: 'var(--text2)' }}>{t('เห็นเฉพาะคุณ', 'Only you')}</span>
              </span>
            </button>
          </div>
        </Field>
        <Field label={t('ตั้งค่าเริ่มต้น', 'Initialize')}>
          <button onClick={() => setAutoInit(!autoInit)} className="w-full glass rounded-xl px-3 py-2.5 text-left transition hover:border-[var(--acc1)] flex items-center gap-2.5">
            <span className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${autoInit ? 'btn-grad text-white' : 'bg-white/10'}`}>{autoInit && <Check size={11} />}</span>
            <span className="text-xs">{t('เพิ่มไฟล์ README (แนะนำ)', 'Add a README file (recommended)')}</span>
          </button>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label=".gitignore">
            <select value={gitignore} onChange={(e) => setGitignore(e.target.value)} className="w-full rounded-xl px-3 py-2.5 text-xs font-mono" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)' }}>
              {GITIGNORE_TEMPLATES.map((g) => <option key={g} value={g}>{g || t('ไม่เอา (None)', 'None')}</option>)}
            </select>
          </Field>
          <Field label="License">
            <select value={license} onChange={(e) => setLicense(e.target.value)} className="w-full rounded-xl px-3 py-2.5 text-xs" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)' }}>
              {LICENSES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
          </Field>
        </div>
        <Btn onClick={create} disabled={creating || !name.trim()} className="w-full">
          {creating ? <Spinner size={14} /> : <Plus size={14} />} {t('สร้าง Repository', 'Create repository')}
        </Btn>
      </div>
    </Modal>
  );
}
