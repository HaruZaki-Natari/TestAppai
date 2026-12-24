// ===== GitHub Studio: สร้างโปรเจกต์ด้วย AI แล้ว push ขึ้น GitHub จริง + จัดการ repo =====
import { useEffect, useMemo, useState } from 'react';
import {
  Bug, File as FileIcon, FilePlus, Folder, Github, GitBranch, KeyRound, Link2,
  Play, Plus, Save, Sparkles, Upload,
} from 'lucide-react';
import CreateRepoModal from '../components/CreateRepoModal';
import { useVault, providerById } from '../store';
import { useT } from '../i18n';
import { KEYLESS_PROVIDER } from '../providers';
import {
  chatComplete, ghCreateGist, ghCreateIssue, ghCreateRepo, ghReadFile, ghRepoContents, ghRepos, ghWriteFile,
} from '../api';
import {
  Badge, Btn, Card, EmptyState, Field, Input, Modal, SectionTitle, Select, Spinner, TextArea, useToast, type PageId,
} from '../components/ui';
import { CodeBlock } from './ChatPage';

interface GenFile { path: string; content: string }

export default function GitHubStudioPage({ go }: { go: (p: PageId) => void }) {
  const t = useT();
  const toast = useToast();
  const ghInstance = useVault((s) => s.pluginInstances.find((i) => i.defId === 'github'));
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const getKeyValue = useVault((s) => s.getKeyValue);
  const token = ghInstance?.config.token ?? '';

  const [tab, setTab] = useState<'ai' | 'manage'>('ai');

  if (!token) {
    return (
      <Card>
        <EmptyState
          emoji=""
          title={t('เชื่อมต่อ GitHub ก่อนใช้งาน', 'Connect GitHub first')}
          desc={t(
            'GitHub Studio ใช้ Personal Access Token จากปลั๊กอิน GitHub — เมื่อเชื่อมต่อแล้ว คุณจะสร้างโปรเจกต์ด้วย AI แล้ว push ขึ้น GitHub ได้จริงจากในแอปนี้',
            'GitHub Studio needs the GitHub plugin token — once connected, you can generate real projects with AI and push them to GitHub from this app.',
          )}
          action={<Btn onClick={() => go('plugins')}><Github size={15} /> {t('ไปเชื่อมต่อ GitHub', 'Connect GitHub')}</Btn>}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <SectionTitle><span className="flex items-center gap-2"><Github size={18} /> GitHub Studio</span></SectionTitle>
      <div className="flex gap-1.5">
        <Btn small variant={tab === 'ai' ? 'primary' : 'soft'} onClick={() => setTab('ai')}><Sparkles size={13} /> {t('สร้างโปรเจกต์ด้วย AI', 'AI project generator')}</Btn>
        <Btn small variant={tab === 'manage' ? 'primary' : 'soft'} onClick={() => setTab('manage')}><GitBranch size={13} /> {t('จัดการ Repo / ไฟล์', 'Manage repos & files')}</Btn>
      </div>
      {tab === 'ai' ? <AiProjectTab token={token} /> : <ManageTab token={token} />}
    </div>
  );
}

// ---------- แท็บสร้างโปรเจกต์ด้วย AI ----------
function AiProjectTab({ token }: { token: string }) {
  const t = useT();
  const toast = useToast();
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const getKeyValue = useVault((s) => s.getKeyValue);
  const [repoName, setRepoName] = useState('');
  const [repoDesc, setRepoDesc] = useState('');
  const [prompt, setPrompt] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [keyId, setKeyId] = useState('');
  const [model, setModel] = useState('');
  const [genBusy, setGenBusy] = useState(false);
  const [files, setFiles] = useState<GenFile[] | null>(null);
  const [genDesc, setGenDesc] = useState('');
  const [pushing, setPushing] = useState(false);
  const [progress, setProgress] = useState('');
  const [createdUrl, setCreatedUrl] = useState('');

  const selKey = keyId ? keys.find((k) => k.id === keyId) : undefined;
  const provider = keyId ? (selKey ? providerById(selKey.providerId, customProviders) : undefined) : KEYLESS_PROVIDER;
  const modelOptions = provider?.models ?? [];

  const generate = async () => {
    if (!prompt.trim() || !provider) return;
    const useModel = model.trim() || provider.models[0];
    if (!useModel) { toast(t('ระบุชื่อโมเดล', 'Pick a model'), 'error'); return; }
    setGenBusy(true);
    setFiles(null);
    setCreatedUrl('');
    try {
      const reply = await chatComplete({
        provider,
        key: selKey ? getKeyValue(selKey.id) : '',
        baseUrl: selKey?.baseUrl,
        model: useModel,
        messages: [
          {
            role: 'system',
            content:
              'You are a project scaffold generator. Reply ONLY with valid JSON (no markdown fences) of the shape {"description": string, "files": [{"path": string, "content": string}]}. Generate a complete, small but working project (5-10 files): include README.md (in Thai if the user writes Thai), main source files and config. Keep file contents concise.',
          },
          { role: 'user', content: prompt },
        ],
        gen: { temperature: 0.4, topP: 1, maxTokens: 8000, stop: [], jsonMode: true, thinking: 'default', groundSearch: false, safety: 'default' },
      });
      const cleaned = reply.replace(/^```(json)?/m, '').replace(/```\s*$/m, '').trim();
      const start = cleaned.indexOf('{');
      const parsed = JSON.parse(cleaned.slice(start));
      const fs: GenFile[] = (parsed.files ?? []).filter((f: GenFile) => f.path && typeof f.content === 'string');
      if (!fs.length) throw new Error('no files');
      setFiles(fs);
      setGenDesc(parsed.description ?? '');
      if (!repoName) setRepoName((parsed.repoName ?? 'ai-project-' + Math.floor(Math.random() * 9999)).toLowerCase().replace(/[^a-z0-9-_]/g, '-'));
      toast(t(`AI สร้าง ${fs.length} ไฟล์แล้ว — ตรวจดูแล้วกด push ได้เลย`, `AI generated ${fs.length} files — review then push`));
    } catch (e) {
      toast(t('สร้างไม่สำเร็จ: ', 'Generation failed: ') + (e as Error).message, 'error');
    }
    setGenBusy(false);
  };

  const push = async () => {
    if (!files || !repoName.trim()) return;
    setPushing(true);
    try {
      setProgress(t('กำลังสร้าง repo...', 'Creating repo...'));
      const repo = await ghCreateRepo(token, { name: repoName.trim(), description: repoDesc || genDesc || 'Generated with Haru AI', private: isPrivate, auto_init: true });
      await new Promise((r) => setTimeout(r, 1500)); // รอ GitHub สร้าง repo เสร็จ
      const owner = repo.owner?.login;
      for (let i = 0; i < files.length; i++) {
        setProgress(t(`กำลัง push ไฟล์ ${i + 1}/${files.length}: ${files[i].path}`, `Pushing file ${i + 1}/${files.length}: ${files[i].path}`));
        await ghWriteFile(token, owner, repo.name, files[i].path, files[i].content, `feat: add ${files[i].path}`);
      }
      setCreatedUrl(repo.html_url);
      toast(t('สร้างโปรเจกต์บน GitHub สำเร็จ 🎉', 'Project created on GitHub 🎉'));
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setProgress('');
    setPushing(false);
  };

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <div className="text-sm font-semibold flex items-center gap-2"><Sparkles size={15} style={{ color: 'var(--acc2)' }} /> {t('อธิบายโปรเจกต์ที่อยากให้ AI สร้าง', 'Describe the project you want AI to build')}</div>
        <TextArea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t('เช่น เว็บ HTML นับถอยหลังวันเกิด พร้อม CSS สวย ๆ และปุ่มแชร์', 'e.g. An HTML birthday countdown page with nice CSS and a share button')} />
        <div className="grid sm:grid-cols-3 gap-2">
          <Field label={t('ผู้ให้บริการ AI', 'AI provider')}>
            <Select value={keyId} onChange={(e) => { setKeyId(e.target.value); setModel(''); }}>
              <option value="">{KEYLESS_PROVIDER.name}</option>
              {keys.map((k) => {
                const p = providerById(k.providerId, customProviders);
                return <option key={k.id} value={k.id}>{k.label} · {p?.name}</option>;
              })}
            </Select>
          </Field>
          <Field label={t('โมเดล', 'Model')}>
            <Input list="ghs-models" value={model} onChange={(e) => setModel(e.target.value)} placeholder={modelOptions[0]} className="font-mono" />
            <datalist id="ghs-models">{modelOptions.map((m) => <option key={m} value={m} />)}</datalist>
          </Field>
          <div className="flex items-end">
            <Btn onClick={generate} disabled={genBusy || !prompt.trim()} className="w-full">
              {genBusy ? <Spinner size={14} /> : <Sparkles size={14} />} {t('สร้างไฟล์โปรเจกต์', 'Generate files')}
            </Btn>
          </div>
        </div>
      </Card>

      {files && (
        <Card className="p-5 space-y-3">
          <div className="text-sm font-semibold">{t('ไฟล์ที่ AI สร้าง', 'Generated files')} ({files.length})</div>
          {genDesc && <p className="text-xs" style={{ color: 'var(--text2)' }}>{genDesc}</p>}
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {files.map((f) => (
              <details key={f.path} className="glass rounded-xl overflow-hidden">
                <summary className="px-3 py-2 text-xs font-mono cursor-pointer flex items-center gap-2"><FileIcon size={12} /> {f.path}</summary>
                <div className="px-2 pb-2"><CodeBlock lang={f.path.split('.').pop() ?? ''} code={f.content.slice(0, 4000)} /></div>
              </details>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-2 pt-1">
            <Field label={t('ชื่อ repo', 'Repo name')}>
              <Input value={repoName} onChange={(e) => setRepoName(e.target.value)} className="font-mono" placeholder="my-ai-project" />
            </Field>
            <Field label={t('คำอธิบาย repo', 'Repo description')}>
              <Input value={repoDesc} onChange={(e) => setRepoDesc(e.target.value)} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text2)' }}>
            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
            {t('เป็น repo ส่วนตัว (private)', 'Private repository')}
          </label>
          <Btn onClick={push} disabled={pushing || !repoName.trim()} className="w-full">
            {pushing ? <Spinner size={14} /> : <Upload size={14} />} {t('สร้าง repo และ push ขึ้น GitHub', 'Create repo & push to GitHub')}
          </Btn>
          {progress && <div className="text-xs text-center" style={{ color: 'var(--text2)' }}>{progress}</div>}
          {createdUrl && (
            <a href={createdUrl} target="_blank" rel="noreferrer" className="glass rounded-xl p-3 flex items-center gap-2 text-xs hover:border-[var(--acc1)] transition" style={{ borderColor: 'var(--ok)' }}>
              <Link2 size={14} className="text-emerald-400" /> {createdUrl}
            </a>
          )}
        </Card>
      )}
    </div>
  );
}


// ---------- แท็บจัดการ repo ----------
function ManageTab({ token }: { token: string }) {
  const t = useT();
  const toast = useToast();
  const [repos, setRepos] = useState<any[] | null>(null);
  const [selRepo, setSelRepo] = useState<any | null>(null);
  const [path, setPath] = useState('');
  const [contents, setContents] = useState<any[]>([]);
  const [file, setFile] = useState<{ path: string; content: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueTitle, setIssueTitle] = useState('');
  const [issueBody, setIssueBody] = useState('');
  const [gistOpen, setGistOpen] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [createRepoOpen, setCreateRepoOpen] = useState(false);
  const [gistName, setGistName] = useState('note.md');
  const [gistContent, setGistContent] = useState('');

  useEffect(() => {
    ghRepos(token).then(setRepos).catch((e) => toast(e.message, 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openRepo = async (r: any) => {
    setSelRepo(r);
    setPath('');
    setFile(null);
    setBusy(true);
    try {
      setContents(await ghRepoContents(token, r.owner.login, r.name, ''));
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };

  const openPath = async (p: string, type: string) => {
    if (!selRepo) return;
    if (type === 'dir') {
      setBusy(true);
      try {
        setPath(p);
        setContents(await ghRepoContents(token, selRepo.owner.login, selRepo.name, p));
      } catch (e) { toast((e as Error).message, 'error'); }
      setBusy(false);
    } else {
      setBusy(true);
      try {
        const f = await ghReadFile(token, selRepo.owner.login, selRepo.name, p);
        setFile({ path: p, content: f.content });
      } catch (e) { toast((e as Error).message, 'error'); }
      setBusy(false);
    }
  };

  const saveFile = async () => {
    if (!file || !selRepo) return;
    setBusy(true);
    try {
      await ghWriteFile(token, selRepo.owner.login, selRepo.name, file.path, file.content, ` Update ${file.path} via Haru AI`);
      toast(t('commit สำเร็จ', 'Committed'));
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };

  const createFile = async () => {
    if (!selRepo || !newFilePath.trim()) return;
    setBusy(true);
    try {
      await ghWriteFile(token, selRepo.owner.login, selRepo.name, (path ? path + '/' : '') + newFilePath.trim(), '', `Create ${newFilePath.trim()}`);
      toast(t('สร้างไฟล์แล้ว', 'File created'));
      setNewFileOpen(false);
      setNewFilePath('');
      setContents(await ghRepoContents(token, selRepo.owner.login, selRepo.name, path));
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };

  const createIssue = async () => {
    if (!selRepo || !issueTitle.trim()) return;
    setBusy(true);
    try {
      const r = await ghCreateIssue(token, selRepo.owner.login, selRepo.name, issueTitle.trim(), issueBody);
      toast(t('สร้าง issue แล้ว: ', 'Issue created: ') + r.html_url);
      setIssueOpen(false); setIssueTitle(''); setIssueBody('');
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };

  const createGist = async () => {
    if (!gistContent.trim()) return;
    setBusy(true);
    try {
      const r = await ghCreateGist(token, 'Created with Haru AI', gistName || 'note.md', gistContent);
      toast(t('สร้าง gist แล้ว: ', 'Gist created: ') + r.html_url);
      setGistOpen(false); setGistContent('');
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };

  return (
    <div className="space-y-3">
      {!selRepo ? (
        <>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Input value={repoSearch} onChange={(e) => setRepoSearch(e.target.value)} placeholder={t('ค้นหา repo...', 'Search repositories...')} className="!text-xs !py-2" />
            </div>
            <Btn small variant="soft" onClick={() => setCreateRepoOpen(true)}><Plus size={13} /> {t('สร้าง Repo ใหม่', 'New repository')}</Btn>
            <Btn small variant="soft" onClick={() => setGistOpen(true)}><FilePlus size={13} /> {t('Gist ด่วน', 'Gist')}</Btn>
          </div>
          {!repos ? <div className="py-8 flex justify-center"><Spinner /></div> : (
            <div className="grid sm:grid-cols-2 gap-2">
              {repos.filter((r: any) => r.full_name.toLowerCase().includes(repoSearch.toLowerCase())).map((r: any) => (
                <Card key={r.id} className="p-3.5" onClick={() => openRepo(r)}>
                  <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                    <GitBranch size={12} style={{ color: 'var(--acc2)' }} /> {r.name}
                    {r.private && <Badge kind="warn">private</Badge>}
                  </div>
                  {r.description && <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text2)' }}>{r.description}</div>}
                  <div className="text-[10px] mt-1" style={{ color: 'var(--text2)' }}>★ {r.stargazers_count} · {r.language ?? '—'}</div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Btn small variant="ghost" onClick={() => setSelRepo(null)}>← {t('ทั้งหมด', 'All repos')}</Btn>
            <span className="text-xs font-mono font-semibold">{selRepo.full_name}{path ? ' / ' + path : ''}</span>
            <div className="ml-auto flex gap-1.5">
              <Btn small variant="soft" onClick={() => setNewFileOpen(true)}><FilePlus size={13} /> {t('ไฟล์ใหม่', 'New file')}</Btn>
              <Btn small variant="soft" onClick={() => setIssueOpen(true)}><Bug size={13} /> Issue</Btn>
            </div>
          </div>
          {busy && <div className="py-4 flex justify-center"><Spinner /></div>}
          {file ? (
            <div className="space-y-2">
              <div className="text-xs font-mono flex items-center gap-2"><FileIcon size={12} /> {file.path}</div>
              <TextArea rows={14} value={file.content} onChange={(e) => setFile({ ...file, content: e.target.value })} className="font-mono text-xs" />
              <div className="flex gap-2">
                <Btn small onClick={saveFile} disabled={busy}><Save size={13} /> {t(' commit', 'Commit')}</Btn>
                <Btn small variant="ghost" onClick={() => setFile(null)}>{t('ปิด', 'Close')}</Btn>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {path && (
                <button onClick={() => openPath(path.split('/').slice(0, -1).join('/'), 'dir')} className="text-xs flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 w-full text-left">📁 ..</button>
              )}
              {contents.map((c: any) => (
                <button key={c.path} onClick={() => openPath(c.path, c.type)} className="text-xs flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 w-full text-left font-mono">
                  {c.type === 'dir' ? <Folder size={13} style={{ color: 'var(--acc2)' }} /> : <FileIcon size={13} />}
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      <Modal open={newFileOpen} onClose={() => setNewFileOpen(false)} title={t('สร้างไฟล์ใหม่', 'New file')}>
        <div className="space-y-3">
          <Field label={t('ชื่อไฟล์ (รวมโฟลเดอร์ได้)', 'File path')}>
            <Input value={newFilePath} onChange={(e) => setNewFilePath(e.target.value)} className="font-mono" placeholder="src/hello.py" />
          </Field>
          <Btn onClick={createFile} disabled={busy} className="w-full"><FilePlus size={14} /> {t('สร้าง', 'Create')}</Btn>
        </div>
      </Modal>
      <Modal open={issueOpen} onClose={() => setIssueOpen(false)} title={t('สร้าง Issue', 'New issue')}>
        <div className="space-y-3">
          <Field label={t('หัวข้อ', 'Title')}><Input value={issueTitle} onChange={(e) => setIssueTitle(e.target.value)} /></Field>
          <Field label={t('รายละเอียด', 'Body')}><TextArea rows={4} value={issueBody} onChange={(e) => setIssueBody(e.target.value)} /></Field>
          <Btn onClick={createIssue} disabled={busy} className="w-full"><Bug size={14} /> {t('สร้าง Issue', 'Create issue')}</Btn>
        </div>
      </Modal>
      <CreateRepoModal
        open={createRepoOpen}
        onClose={() => setCreateRepoOpen(false)}
        token={token}
        onCreated={() => { ghRepos(token).then(setRepos).catch(() => { /* */ }); }}
      />
      <Modal open={gistOpen} onClose={() => setGistOpen(false)} title={t('สร้าง Gist', 'New gist')}>
        <div className="space-y-3">
          <Field label={t('ชื่อไฟล์', 'Filename')}><Input value={gistName} onChange={(e) => setGistName(e.target.value)} className="font-mono" /></Field>
          <Field label={t('เนื้อหา', 'Content')}><TextArea rows={6} value={gistContent} onChange={(e) => setGistContent(e.target.value)} className="font-mono" /></Field>
          <Btn onClick={createGist} disabled={busy} className="w-full"><Play size={14} /> {t('สร้าง Gist', 'Create gist')}</Btn>
        </div>
      </Modal>
    </div>
  );
}
