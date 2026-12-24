// ===== หน้าปลั๊กอิน: GitHub + ปลั๊กอินสำเร็จรูป + สร้างเอง =====
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronDown, ChevronUp, Download, ExternalLink, Github, Pencil, Play, Plus, RefreshCw, Trash2, Upload,
} from 'lucide-react';
import type { CustomPluginDef, HttpMethod } from '../types';
import { useVault, uid } from '../store';
import { useT } from '../i18n';
import { ghRepos, ghUser, runPluginAction, type ActionResult } from '../api';
import { GITHUB_PLUGIN_ID, PLUGIN_TEMPLATES, newEmptyPlugin } from '../builtinPlugins';
import {
  Badge, Btn, Card, ConfirmBtn, CopyBtn, EmptyState, Field, Input, Modal,
  SectionTitle, Select, Spinner, TextArea, downloadFile, useToast,
} from '../components/ui';

export default function PluginsPage() {
  const t = useT();
  const toast = useToast();
  const pluginInstances = useVault((s) => s.pluginInstances);
  const customPlugins = useVault((s) => s.customPlugins);
  const upsertCustomPlugin = useVault((s) => s.upsertCustomPlugin);
  const installPlugin = useVault((s) => s.installPlugin);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderDef, setBuilderDef] = useState<CustomPluginDef | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const myInstances = pluginInstances.filter((i) => i.defId !== GITHUB_PLUGIN_ID);

  const installTemplate = (tpl: CustomPluginDef) => {
    upsertCustomPlugin({ ...tpl, actions: tpl.actions.map((a) => ({ ...a })) });
    installPlugin(tpl.id);
    toast(t(`ติดตั้ง ${tpl.name} แล้ว 🎉`, `${tpl.name} installed 🎉`));
  };

  const openNewBuilder = () => { setBuilderDef(null); setBuilderOpen(true); };
  const openEditBuilder = (d: CustomPluginDef) => { setBuilderDef(d); setBuilderOpen(true); };

  return (
    <div className="space-y-6">
      <SectionTitle
        right={
          <div className="flex gap-1.5">
            <Btn small variant="ghost" onClick={() => setImportOpen(true)} title={t('นำเข้าปลั๊กอินจาก JSON', 'Import plugin JSON')}><Upload size={14} /></Btn>
            <Btn small onClick={openNewBuilder}><Plus size={14} /> {t('สร้างปลั๊กอินเอง', 'Build plugin')}</Btn>
          </div>
        }
      >
        🧩 {t('ปลั๊กอิน', 'Plugins')}
      </SectionTitle>

      {/* ===== GitHub ===== */}
      <GitHubPanel />

      {/* ===== ปลั๊กอินของฉัน ===== */}
      <div>
        <SectionTitle>{t('ปลั๊กอินของฉัน', 'My plugins')} <span style={{ color: 'var(--text2)' }}>({myInstances.length})</span></SectionTitle>
        {myInstances.length === 0 ? (
          <Card>
            <EmptyState
              emoji="🔌"
              title={t('ยังไม่มีปลั๊กอิน', 'No plugins yet')}
              desc={t('เลือกติดตั้งจากคลังด้านล่าง หรือสร้างปลั๊กอินของคุณเองเพื่อต่อ API ใดก็ได้', 'Install from the catalog below, or build your own to connect any API')}
              action={<Btn onClick={openNewBuilder}><Plus size={15} /> {t('สร้างปลั๊กอินแรก', 'Build first plugin')}</Btn>}
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {myInstances.map((inst) => {
              const def = customPlugins.find((d) => d.id === inst.defId);
              if (!def) return null;
              return (
                <motion.div key={inst.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  <PluginRunner instanceId={inst.id} def={def} onEdit={() => openEditBuilder(def)} />
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* ===== คลังปลั๊กอิน ===== */}
      <div>
        <SectionTitle>{t('คลังปลั๊กอินสำเร็จรูป', 'Plugin catalog')}</SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PLUGIN_TEMPLATES.map((tpl) => {
            const installed = pluginInstances.some((i) => i.defId === tpl.id);
            return (
              <Card key={tpl.id} className="p-4 flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0" style={{ background: tpl.color + '26', border: `1px solid ${tpl.color}55` }}>
                    {tpl.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{tpl.name}</div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--text2)' }}>{tpl.baseUrl}</div>
                  </div>
                </div>
                <p className="text-xs flex-1" style={{ color: 'var(--text2)' }}>{tpl.description}</p>
                <div className="flex gap-1.5">
                  <Btn small variant={installed ? 'ghost' : 'primary'} disabled={installed} onClick={() => installTemplate(tpl)}>
                    {installed ? t('✓ ติดตั้งแล้ว', '✓ Installed') : t('ติดตั้ง', 'Install')}
                  </Btn>
                  {tpl.docsUrl && (
                    <a href={tpl.docsUrl} target="_blank" rel="noreferrer">
                      <Btn small variant="ghost"><ExternalLink size={13} /></Btn>
                    </a>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <PluginBuilderModal open={builderOpen} onClose={() => setBuilderOpen(false)} initial={builderDef} />
      <ImportPluginModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}

// ========== GitHub (ปลั๊กอินพิเศษ เชื่อมต่อได้จริง) ==========
function GitHubPanel() {
  const t = useT();
  const toast = useToast();
  const instance = useVault((s) => s.pluginInstances.find((i) => i.defId === GITHUB_PLUGIN_ID));
  const installPlugin = useVault((s) => s.installPlugin);
  const updatePluginInstance = useVault((s) => s.updatePluginInstance);
  const uninstallPlugin = useVault((s) => s.uninstallPlugin);

  const [token, setToken] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [repos, setRepos] = useState<any[] | null>(null);
  const [err, setErr] = useState('');

  const cfgToken = instance?.config.token ?? '';
  const cfgUser = instance?.config.username ?? '';

  const load = async (tk: string, user: string) => {
    setLoading(true);
    setErr('');
    try {
      if (tk) {
        const u = await ghUser(tk);
        setProfile(u);
        setRepos(await ghRepos(tk));
      } else if (user) {
        setRepos(await ghRepos(undefined, user));
        setProfile({ login: user, name: user, avatar_url: `https://github.com/${user}.png`, html_url: `https://github.com/${user}` });
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (instance && (cfgToken || cfgUser)) load(cfgToken, cfgUser);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instance?.id]);

  const connect = async () => {
    if (!token.trim() && !username.trim()) {
      toast(t('ใส่ Token หรือชื่อผู้ใช้ GitHub อย่างน้อยหนึ่งอย่าง', 'Enter a token or GitHub username'), 'error');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const cfg: Record<string, string> = {};
      if (token.trim()) {
        const u = await ghUser(token.trim());
        cfg.token = token.trim();
        cfg.username = u.login;
        setProfile(u);
        setRepos(await ghRepos(token.trim()));
      } else {
        const r = await ghRepos(undefined, username.trim());
        cfg.username = username.trim();
        setRepos(r);
        setProfile({ login: username.trim(), name: username.trim(), avatar_url: `https://github.com/${username.trim()}.png`, html_url: `https://github.com/${username.trim()}` });
      }
      if (instance) updatePluginInstance(instance.id, { config: cfg });
      else installPlugin(GITHUB_PLUGIN_ID, cfg);
      toast(t('เชื่อมต่อ GitHub สำเร็จ 🎉', 'GitHub connected 🎉'));
      setToken('');
      setUsername('');
    } catch (e) {
      setErr((e as Error).message);
      toast((e as Error).message, 'error');
    }
    setLoading(false);
  };

  const disconnect = () => {
    if (instance) uninstallPlugin(instance.id);
    setProfile(null);
    setRepos(null);
    toast(t('ยกเลิกการเชื่อมต่อ GitHub แล้ว', 'GitHub disconnected'), 'info');
  };

  return (
    <Card className="p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: 'linear-gradient(135deg,#24292f,#57606a)' }}>
          <Github size={22} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold flex items-center gap-2">
            GitHub <Badge kind={instance ? 'ok' : 'neutral'}>{instance ? t('เชื่อมต่อแล้ว', 'Connected') : t('ยังไม่เชื่อมต่อ', 'Not connected')}</Badge>
          </div>
          <div className="text-xs" style={{ color: 'var(--text2)' }}>
            {t('ดูโปรไฟล์และ repo ของคุณจาก GitHub ได้จริง', 'View your real GitHub profile and repositories')}
          </div>
        </div>
        {instance && (
          <div className="flex gap-1">
            <Btn small variant="ghost" onClick={() => load(cfgToken, cfgUser)}><RefreshCw size={14} /></Btn>
            <ConfirmBtn small onConfirm={disconnect}><Trash2 size={14} /></ConfirmBtn>
          </div>
        )}
      </div>

      {!instance ? (
        <div className="space-y-3">
          <Field label={t('Personal Access Token (แนะนำ)', 'Personal Access Token (recommended)')} hint={t('สร้างได้ที่ github.com/settings/tokens — ใส่สิทธิ์แค่ repo/read ก็พอ', 'Create at github.com/settings/tokens — repo/read scope is enough')}>
            <Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_xxxxxxxxxxxx" className="font-mono" />
          </Field>
          <Field label={t('หรือดูข้อมูลสาธารณะจากชื่อผู้ใช้', 'Or view public data by username')}>
            <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="octocat" className="font-mono" />
          </Field>
          <Btn onClick={connect} disabled={loading}>
            {loading ? <Spinner size={15} /> : <Github size={15} />} {t('เชื่อมต่อ GitHub', 'Connect GitHub')}
          </Btn>
          {err && <p className="text-xs text-red-400">{err}</p>}
        </div>
      ) : loading && !profile ? (
        <div className="py-6 flex justify-center"><Spinner /></div>
      ) : err ? (
        <p className="text-xs text-red-400">{err}</p>
      ) : (
        <div className="space-y-4">
          {profile && (
            <div className="flex items-center gap-4">
              <img src={profile.avatar_url} alt="" className="w-14 h-14 rounded-2xl border" style={{ borderColor: 'var(--border)' }} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold truncate">{profile.name ?? profile.login}</div>
                <a href={profile.html_url} target="_blank" rel="noreferrer" className="text-xs flex items-center gap-1 hover:text-[var(--acc2)]" style={{ color: 'var(--text2)' }}>
                  @{profile.login} <ExternalLink size={11} />
                </a>
                {profile.bio && <div className="text-xs mt-1 truncate" style={{ color: 'var(--text2)' }}>{profile.bio}</div>}
              </div>
              {typeof profile.public_repos === 'number' && (
                <div className="text-right text-xs shrink-0" style={{ color: 'var(--text2)' }}>
                  <div><b style={{ color: 'var(--text)' }}>{profile.public_repos}</b> repos</div>
                  <div><b style={{ color: 'var(--text)' }}>{profile.followers}</b> followers</div>
                </div>
              )}
            </div>
          )}
          {repos && (
            <div className="grid sm:grid-cols-2 gap-2">
              {repos.slice(0, 8).map((r: any) => (
                <a key={r.id} href={r.html_url} target="_blank" rel="noreferrer" className="glass rounded-xl p-3 hover:border-[var(--acc1)] transition block">
                  <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: r.language ? 'var(--acc2)' : 'var(--text2)' }} />
                    {r.name}
                  </div>
                  {r.description && <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text2)' }}>{r.description}</div>}
                  <div className="text-[10px] mt-1" style={{ color: 'var(--text2)' }}>⭐ {r.stargazers_count} · 🍴 {r.forks_count}</div>
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

// ========== การ์ดปลั๊กอินที่ติดตั้ง + ตัวรัน Action ==========
function PluginRunner({ instanceId, def, onEdit }: { instanceId: string; def: CustomPluginDef; onEdit: () => void }) {
  const t = useT();
  const toast = useToast();
  const instance = useVault((s) => s.pluginInstances.find((i) => i.id === instanceId));
  const updatePluginInstance = useVault((s) => s.updatePluginInstance);
  const uninstallPlugin = useVault((s) => s.uninstallPlugin);
  const deleteCustomPlugin = useVault((s) => s.deleteCustomPlugin);

  const [open, setOpen] = useState(true);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [running, setRunning] = useState<string | null>(null);
  const [result, setResult] = useState<(ActionResult & { actionName: string }) | null>(null);

  if (!instance) return null;
  const needsToken = def.authType !== 'none' || def.actions.some((a) => a.path.includes('{{token}}'));

  const run = async (actionId: string) => {
    const action = def.actions.find((a) => a.id === actionId);
    if (!action) return;
    if (action.needsInput && !(inputs[actionId] ?? '').trim()) {
      toast(t('กรอกข้อมูลสำหรับ action นี้ก่อน', 'Input required for this action'), 'error');
      return;
    }
    setRunning(actionId);
    try {
      const r = await runPluginAction(def, instance.config, action, (inputs[actionId] ?? '').trim());
      setResult({ ...r, actionName: action.name });
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setRunning(null);
  };

  const pretty = (body: string) => {
    try { return JSON.stringify(JSON.parse(body), null, 2); } catch { return body; }
  };

  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0" style={{ background: def.color + '26', border: `1px solid ${def.color}55` }}>
          {def.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold truncate">{instance.name || def.name}</div>
          <div className="text-[11px] font-mono truncate" style={{ color: 'var(--text2)' }}>{def.baseUrl || '—'}</div>
        </div>
        <div className="flex gap-0.5">
          <CopyBtn small text={JSON.stringify(def, null, 2)} />
          <Btn small variant="ghost" onClick={() => downloadFile(`plugin-${def.name || def.id}.json`, JSON.stringify(def, null, 2))} title={t('ดาวน์โหลด JSON', 'Download JSON')}><Download size={13} /></Btn>
          <Btn small variant="ghost" onClick={onEdit} title={t('แก้ไข', 'Edit')}><Pencil size={13} /></Btn>
          <ConfirmBtn small onConfirm={() => { uninstallPlugin(instance.id); deleteCustomPlugin(def.id); toast(t('ลบปลั๊กอินแล้ว', 'Plugin removed'), 'info'); }}>
            <Trash2 size={13} />
          </ConfirmBtn>
          <Btn small variant="ghost" onClick={() => setOpen(!open)}>{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</Btn>
        </div>
      </div>

      {open && (
        <div className="mt-4 space-y-3">
          {needsToken && (
            <Field label={t('API Token / Key ของปลั๊กอินนี้', 'API token / key for this plugin')}>
              <Input
                type="password"
                value={instance.config.token ?? ''}
                onChange={(e) => updatePluginInstance(instance.id, { config: { ...instance.config, token: e.target.value } })}
                placeholder="token..."
                className="font-mono"
              />
            </Field>
          )}
          <div className="space-y-2">
            {def.actions.map((a) => (
              <div key={a.id} className="flex flex-col sm:flex-row gap-2">
                {a.needsInput && (
                  <Input
                    value={inputs[a.id] ?? ''}
                    onChange={(e) => setInputs({ ...inputs, [a.id]: e.target.value })}
                    placeholder={a.inputHint ?? t('ใส่ข้อมูล...', 'Input...')}
                    className="flex-1 font-mono"
                  />
                )}
                <Btn small variant="soft" onClick={() => run(a.id)} disabled={running !== null} className={a.needsInput ? '' : 'w-fit'}>
                  {running === a.id ? <Spinner size={13} /> : <Play size={13} />}
                  <span className="font-mono text-[10px] opacity-70">{a.method}</span> {a.name}
                </Btn>
              </div>
            ))}
          </div>
          {result && (
            <div className="glass rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge kind={result.ok ? 'ok' : 'err'}>HTTP {result.status}</Badge>
                <span className="text-[11px]" style={{ color: 'var(--text2)' }}>{result.actionName} · {result.timeMs} ms</span>
                <div className="ml-auto"><CopyBtn small text={result.body} /></div>
              </div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap break-all max-h-60 overflow-auto leading-relaxed">{pretty(result.body)}</pre>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

// ========== Modal สร้าง/แก้ไขปลั๊กอิน ==========
function PluginBuilderModal({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: CustomPluginDef | null }) {
  const t = useT();
  const toast = useToast();
  const upsertCustomPlugin = useVault((s) => s.upsertCustomPlugin);
  const installPlugin = useVault((s) => s.installPlugin);
  const [def, setDef] = useState<CustomPluginDef>(newEmptyPlugin());
  const [loadedId, setLoadedId] = useState<string | null>(null);

  const key = initial?.id ?? '__new__';
  if (open && loadedId !== key) {
    setLoadedId(key);
    setDef(initial ? { ...initial, headers: initial.headers ? [...initial.headers] : [], actions: initial.actions.map((a) => ({ ...a })) } : newEmptyPlugin());
  }

  const set = (patch: Partial<CustomPluginDef>) => setDef({ ...def, ...patch });
  const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
  const EMOJIS = ['🔌', '🌐', '⚡', '🧪', '🛰️', '🎮', '📊', '🤖'];

  const save = () => {
    if (!def.name.trim()) { toast(t('ตั้งชื่อปลั๊กอินก่อน', 'Plugin name required'), 'error'); return; }
    if (!def.baseUrl.trim() && !def.actions.every((a) => /^https?:\/\//.test(a.path))) {
      toast(t('ใส่ Base URL (หรือใช้ URL เต็มในทุก action)', 'Base URL required (or absolute URLs in actions)'), 'error');
      return;
    }
    const clean: CustomPluginDef = { ...def, name: def.name.trim(), baseUrl: def.baseUrl.trim() };
    upsertCustomPlugin(clean);
    installPlugin(clean.id);
    toast(t('บันทึกปลั๊กอินแล้ว 🎉', 'Plugin saved 🎉'));
    setLoadedId(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={() => { setLoadedId(null); onClose(); }} title={initial ? t('แก้ไขปลั๊กอิน', 'Edit plugin') : t('สร้างปลั๊กอินเอง', 'Build a plugin')} wide>
      <div className="space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={t('ชื่อปลั๊กอิน', 'Plugin name')}>
            <Input value={def.name} onChange={(e) => set({ name: e.target.value })} placeholder="My API" />
          </Field>
          <Field label={t('ไอคอน', 'Icon')}>
            <div className="flex gap-1.5 flex-wrap">
              {EMOJIS.map((e) => (
                <button key={e} onClick={() => set({ emoji: e })} className={`w-9 h-9 rounded-xl transition ${def.emoji === e ? 'btn-grad' : 'glass'}`}>{e}</button>
              ))}
            </div>
          </Field>
        </div>
        <Field label="Base URL" hint={t('เช่น https://api.example.com/v1', 'e.g. https://api.example.com/v1')}>
          <Input value={def.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })} className="font-mono" placeholder="https://api.example.com/v1" />
        </Field>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={t('การยืนยันตัวตน', 'Authentication')}>
            <Select value={def.authType} onChange={(e) => set({ authType: e.target.value as CustomPluginDef['authType'] })}>
              <option value="none">{t('ไม่ใช้', 'None')}</option>
              <option value="bearer">Bearer Token</option>
              <option value="header">Custom Header</option>
            </Select>
          </Field>
          {def.authType === 'header' && (
            <Field label={t('ชื่อ Header', 'Header name')}>
              <Input value={def.authHeaderName ?? ''} onChange={(e) => set({ authHeaderName: e.target.value })} className="font-mono" placeholder="x-api-key" />
            </Field>
          )}
        </div>
        <p className="text-[11px]" style={{ color: 'var(--text2)' }}>
          {t('💡 token ที่กรอกตอนติดตั้งจะถูกแทนใน path/body ด้วย {{token}} และช่อง input ด้วย {input}', '💡 The token you enter is substituted as {{token}} and input as {input} in path/body')}
        </p>

        {/* Headers */}
        <Field label={t('Headers เพิ่มเติม', 'Extra headers')}>
          <div className="space-y-2">
            {(def.headers ?? []).map((h, i) => (
              <div key={i} className="flex gap-2">
                <Input value={h.key} placeholder="Header" className="font-mono flex-1" onChange={(e) => { const hs = [...(def.headers ?? [])]; hs[i] = { ...hs[i], key: e.target.value }; set({ headers: hs }); }} />
                <Input value={h.value} placeholder="Value" className="font-mono flex-1" onChange={(e) => { const hs = [...(def.headers ?? [])]; hs[i] = { ...hs[i], value: e.target.value }; set({ headers: hs }); }} />
                <Btn small variant="ghost" onClick={() => set({ headers: (def.headers ?? []).filter((_, j) => j !== i) })}><Trash2 size={13} /></Btn>
              </div>
            ))}
            <Btn small variant="ghost" onClick={() => set({ headers: [...(def.headers ?? []), { key: '', value: '' }] })}><Plus size={13} /> {t('เพิ่ม Header', 'Add header')}</Btn>
          </div>
        </Field>

        {/* Actions */}
        <Field label={t('Actions (คำสั่งที่เรียกใช้ได้)', 'Actions')}>
          <div className="space-y-3">
            {def.actions.map((a, i) => (
              <div key={a.id} className="glass rounded-xl p-3 space-y-2">
                <div className="flex gap-2">
                  <Input value={a.name} placeholder={t('ชื่อ action', 'Action name')} className="flex-1" onChange={(e) => { const as = [...def.actions]; as[i] = { ...a, name: e.target.value }; set({ actions: as }); }} />
                  <Select value={a.method} className="!w-28" onChange={(e) => { const as = [...def.actions]; as[i] = { ...a, method: e.target.value as HttpMethod }; set({ actions: as }); }}>
                    {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </Select>
                  <Btn small variant="ghost" onClick={() => set({ actions: def.actions.filter((_, j) => j !== i) })}><Trash2 size={13} /></Btn>
                </div>
                <Input value={a.path} placeholder="/endpoint/{input}?key={{token}}" className="font-mono" onChange={(e) => { const as = [...def.actions]; as[i] = { ...a, path: e.target.value }; set({ actions: as }); }} />
                {a.method !== 'GET' && (
                  <TextArea rows={2} value={a.body ?? ''} placeholder='{"key":"{input}"}' className="font-mono" onChange={(e) => { const as = [...def.actions]; as[i] = { ...a, body: e.target.value }; set({ actions: as }); }} />
                )}
                <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text2)' }}>
                  <input type="checkbox" checked={a.needsInput ?? false} onChange={(e) => { const as = [...def.actions]; as[i] = { ...a, needsInput: e.target.checked }; set({ actions: as }); }} />
                  {t('ต้องกรอกข้อมูลก่อนรัน ({input})', 'Needs input ({input})')}
                </label>
              </div>
            ))}
            <Btn small variant="ghost" onClick={() => set({ actions: [...def.actions, { id: 'a' + uid(), name: '', method: 'GET', path: '/' } as CustomPluginDef['actions'][number]] })}>
              <Plus size={13} /> {t('เพิ่ม Action', 'Add action')}
            </Btn>
          </div>
        </Field>

        <Field label={t('คำอธิบาย', 'Description')}>
          <TextArea rows={2} value={def.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <Btn onClick={save} className="w-full">{t('บันทึกและติดตั้งปลั๊กอิน', 'Save & install plugin')}</Btn>
      </div>
    </Modal>
  );
}

// ========== Modal นำเข้าปลั๊กอินจาก JSON ==========
function ImportPluginModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const upsertCustomPlugin = useVault((s) => s.upsertCustomPlugin);
  const installPlugin = useVault((s) => s.installPlugin);
  const [text, setText] = useState('');

  const doImport = () => {
    try {
      const d = JSON.parse(text) as CustomPluginDef;
      if (!d.name || !Array.isArray(d.actions)) throw new Error('bad');
      const clean: CustomPluginDef = { ...newEmptyPlugin(), ...d, id: d.id || 'plug-' + Math.random().toString(36).slice(2, 10) };
      upsertCustomPlugin(clean);
      installPlugin(clean.id);
      toast(t(`นำเข้า ${clean.name} แล้ว 🎉`, `${clean.name} imported 🎉`));
      setText('');
      onClose();
    } catch {
      toast(t('JSON ไม่ถูกต้อง — ต้องมี name และ actions', 'Invalid JSON — needs name and actions'), 'error');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('นำเข้าปลั๊กอินจาก JSON', 'Import plugin from JSON')}>
      <div className="space-y-3">
        <Field label="JSON" hint={t('วาง JSON ปลั๊กอินที่เคยส่งออกไว้', 'Paste a previously exported plugin JSON')}>
          <TextArea rows={8} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-xs" placeholder='{ "name": "My API", "baseUrl": "https://...", "actions": [...] }' />
        </Field>
        <Btn onClick={doImport} className="w-full"><Upload size={15} /> {t('นำเข้าและติดตั้ง', 'Import & install')}</Btn>
      </div>
    </Modal>
  );
}
