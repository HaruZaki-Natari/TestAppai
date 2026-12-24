// ===== หน้าเอเจนต์: หลายเอเจนต์ + tool-calling จริง + ระบบสิทธิ์ Default/Turbo/Custom =====
import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, Bot, Brain, CheckCircle2, ChevronRight, CircleStop, Eye, Hand, History,
  Info, Pencil, Play, Plus, ShieldCheck, ShieldQuestion, Trash2, Wrench, XCircle, Zap,
} from 'lucide-react';
import type { AgentDef, AgentRun, AgentStep, PermissionMode } from '../types';
import { DEFAULT_GEN_PARAMS } from '../types';
import { useVault, providerById, uid } from '../store';
import { useT } from '../i18n';
import { KEYLESS_PROVIDER } from '../providers';
import { TOOL_SPECS } from '../agentsCatalog';
import { runAgent } from '../agentRunner';
import { AgentAvatar, ProviderMark } from '../components/icons';
import {
  Badge, Btn, Card, ConfirmBtn, EmptyState, Field, Input, Modal, SectionTitle,
  Select, Spinner, TextArea, useToast,
} from '../components/ui';

const AVATARS = [
  { src: './img/agent-code.png', color: '#8b5cf6' },
  { src: './img/agent-research.png', color: '#10b981' },
  { src: './img/agent-github.png', color: '#f59e0b' },
  { src: './img/agent-data.png', color: '#22d3ee' },
  { src: './img/mascot.png', color: '#f43f5e' },
];

export default function AgentsPage() {
  const t = useT();
  const toast = useToast();
  const agents = useVault((s) => s.agents);
  const upsertAgent = useVault((s) => s.upsertAgent);
  const deleteAgent = useVault((s) => s.deleteAgent);
  const runs = useVault((s) => s.runs);
  const upsertRun = useVault((s) => s.upsertRun);
  const clearRuns = useVault((s) => s.clearRuns);
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const mcpServers = useVault((s) => s.mcpServers);
  const notes = useVault((s) => s.notes);
  const upsertNote = useVault((s) => s.upsertNote);
  const githubInstance = useVault((s) => s.pluginInstances.find((i) => i.defId === 'github'));
  const getKeyValue = useVault((s) => s.getKeyValue);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [keyId, setKeyId] = useState('');
  const [model, setModel] = useState('');
  const [running, setRunning] = useState(false);
  const [liveRun, setLiveRun] = useState<AgentRun | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentDef | null>(null);
  const [confirmReq, setConfirmReq] = useState<{ tool: string; args: string } | null>(null);
  const confirmResolve = useRef<((v: boolean) => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const agentCfg = useVault((s) => s.settings.agent);

  const selected = agents.find((a) => a.id === selectedId) ?? null;
  const selKey = keyId ? keys.find((k) => k.id === keyId) : undefined;
  const provider = keyId ? (selKey ? providerById(selKey.providerId, customProviders) : undefined) : KEYLESS_PROVIDER;
  const modelOptions = provider ? [...new Set([...(selKey?.models ?? []), ...provider.models])] : [];

  const askConfirm = (tool: string, args: string) => {
    // สิทธิ์รายเครื่องมือจากหน้า MCP: "อนุญาตเสมอ" = ผ่านเลย, "ปิด" = ปฏิเสธทันที
    if (tool === 'mcp_call_tool') {
      try {
        const a = JSON.parse(args) as { server?: string; tool?: string };
        const srv = useVault.getState().mcpServers.find((mm) => mm.name.toLowerCase().includes(String(a.server ?? '').toLowerCase()));
        const perm = srv?.toolPerms?.[String(a.tool)];
        if (perm === 'always') return Promise.resolve(true);
        if (perm === 'block') return Promise.resolve(false);
      } catch { /* ถามตามปกติ */ }
    }
    return new Promise<boolean>((resolve) => {
      confirmResolve.current = resolve;
      setConfirmReq({ tool, args });
    });
  };const answerConfirm = (v: boolean) => {
    confirmResolve.current?.(v);
    confirmResolve.current = null;
    setConfirmReq(null);
  };

  const startRun = async () => {
    if (!selected || !input.trim() || running) return;
    if (!provider) { toast(t('เลือกผู้ให้บริการก่อน', 'Select a provider first'), 'error'); return; }
    const useModel = model.trim() || provider.models[0];
    if (!useModel) { toast(t('ระบุชื่อโมเดล', 'Pick a model'), 'error'); return; }

    const runId = uid();
    const run: AgentRun = { id: runId, agentId: selected.id, agentName: selected.name, input: input.trim(), steps: [], status: 'running', startedAt: Date.now() };
    setLiveRun({ ...run });
    upsertRun(run);
    setRunning(true);
    const userInput = input.trim();
    setInput('');

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const pushStep = (s: Omit<AgentStep, 'id' | 'ts'>) => {
      const step: AgentStep = { ...s, id: uid(), ts: Date.now() };
      run.steps = [...run.steps, step];
      setLiveRun({ ...run, steps: [...run.steps] });
      upsertRun({ ...run, steps: [...run.steps] });
    };

    try {
      const answer = await runAgent({
        agent: selected,
        provider,
        key: selKey ? getKeyValue(selKey.id) : '',
        baseUrl: selKey?.baseUrl,
        model: useModel,
        input: userInput,
        ctx: {
          githubToken: githubInstance?.config.token || undefined,
          mcpServers: mcpServers.filter((m) => m.enabled !== false),
          notes,
          upsertNote: (title, content) => upsertNote({ title, content }),
        },
        onStep: pushStep,
        confirm: askConfirm,
        maxIters: agentCfg.maxSteps,
        signal: ctrl.signal,
        gen: { ...DEFAULT_GEN_PARAMS, temperature: 0.3, maxTokens: 4096, thinking: agentCfg.thinking },
      });
      if (ctrl.signal.aborted) {
        pushStep({ kind: 'info', text: t('ผู้ใช้กดหยุดการทำงาน', 'Stopped by user') });
        run.status = 'cancelled';
      } else {
        pushStep({ kind: 'answer', text: answer });
        run.status = 'done';
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError' || ctrl.signal.aborted) {
        pushStep({ kind: 'info', text: t('ผู้ใช้กดหยุดการทำงาน', 'Stopped by user') });
        run.status = 'cancelled';
      } else {
        pushStep({ kind: 'error', text: (e as Error).message });
        run.status = 'error';
        toast((e as Error).message, 'error');
      }
    }
    abortRef.current = null;
    setLiveRun({ ...run });
    upsertRun({ ...run });
    setRunning(false);
  };

  const stopRun = () => abortRef.current?.abort();

  const permBadge = (p: PermissionMode) =>
    p === 'auto' ? <Badge kind="warn"><Zap size={10} /> {t('อัตโนมัติ', 'Auto-run')}</Badge>
    : p === 'custom' ? <Badge kind="neutral"><Wrench size={10} /> Custom</Badge>
    : <Badge kind="ok"><ShieldQuestion size={10} /> Default</Badge>;

  return (
    <div className="space-y-5">
      <SectionTitle
        right={
          <Btn small onClick={() => { setEditingAgent(null); setBuilderOpen(true); }}>
            <Plus size={14} /> {t('สร้างเอเจนต์เอง', 'New agent')}
          </Btn>
        }
      >
        <span className="flex items-center gap-2"><Bot size={18} /> {t('เอเจนต์ผู้ช่วยของคุณ', 'Your agents')}</span>
      </SectionTitle>

      {/* ===== การ์ดเอเจนต์ ===== */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {agents.map((a, i) => (
          <motion.div key={a.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
            <Card className={`p-4 h-full flex flex-col gap-3 ${selectedId === a.id ? '!border-[var(--acc1)]' : ''}`}>
              <div className="flex items-start gap-3">
                <AgentAvatar src={a.avatar} color={a.color} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm flex items-center gap-1.5 flex-wrap">{a.name} {permBadge(a.permission)}</div>
                  <div className="text-[11px] mt-0.5 line-clamp-2" style={{ color: 'var(--text2)' }}>{a.description}</div>
                </div>
              </div>
              <div className="text-[10px] flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--text2)' }}>
                <Wrench size={11} /> {a.tools.length} {t('เครื่องมือ', 'tools')}:
                <span className="font-mono truncate">{a.tools.slice(0, 3).join(', ')}{a.tools.length > 3 ? '…' : ''}</span>
              </div>
              <div className="flex gap-1.5 mt-auto">
                <Btn small variant={selectedId === a.id ? 'primary' : 'soft'} onClick={() => { setSelectedId(selectedId === a.id ? null : a.id); setLiveRun(null); }} className="flex-1">
                  <Play size={13} /> {t('เลือกใช้', 'Use')}
                </Btn>
                <Btn small variant="ghost" onClick={() => { setEditingAgent(a); setBuilderOpen(true); }}><Pencil size={13} /></Btn>
                {!a.builtIn && (
                  <ConfirmBtn small onConfirm={() => { deleteAgent(a.id); if (selectedId === a.id) setSelectedId(null); toast(t('ลบเอเจนต์แล้ว', 'Agent deleted'), 'info'); }}>
                    <Trash2 size={13} />
                  </ConfirmBtn>
                )}
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* ===== แผงรันเอเจนต์ที่เลือก ===== */}
      {selected && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <AgentAvatar src={selected.avatar} color={selected.color} size={44} />
            <div className="flex-1 min-w-0">
              <div className="font-semibold">{selected.name}</div>
              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('เลือกสิทธิ์การรันเครื่องมือ', 'Tool permission mode')}</div>
            </div>
            {/* ระบบสิทธิ์แบบในภาพ: Default / Turbo / Custom */}
            <div className="flex glass rounded-xl p-1 gap-1">
              {([
                ['ask', 'Default', ShieldQuestion, t('ถามก่อนทุกครั้ง', 'Ask every time')],
                ['auto', t('รันอัตโนมัติ', 'Auto-run'), Zap, t('รันเครื่องมือเองทั้งหมดโดยไม่ถาม (เดิมเรียก Turbo)', 'Runs all tools without asking (formerly Turbo)')],
                ['custom', 'Custom', Wrench, t('กำหนดเองรายเครื่องมือ', 'Per-tool rules')],
              ] as const).map(([mode, label, Icon, desc]) => (
                <button
                  key={mode}
                  onClick={() => upsertAgent({ ...selected, permission: mode })}
                  title={desc}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition ${selected.permission === mode ? 'btn-grad' : 'hover:bg-white/10'}`}
                >
                  <Icon size={12} /> {label}
                </button>
              ))}
            </div>
          </div>
          {selected.permission === 'custom' && (
            <div className="glass rounded-xl p-3 space-y-2">
              <div className="text-[11px] font-medium" style={{ color: 'var(--text2)' }}>
                {t('เครื่องมือที่อนุญาตให้รันอัตโนมัติ (ที่เหลือจะถามก่อน)', 'Tools allowed to auto-run (others will ask)')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TOOL_SPECS.filter((s) => selected.tools.includes(s.name)).map((s) => {
                  const on = selected.allowedTools.includes(s.name);
                  return (
                    <button
                      key={s.name}
                      onClick={() => upsertAgent({ ...selected, allowedTools: on ? selected.allowedTools.filter((x) => x !== s.name) : [...selected.allowedTools, s.name] })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition ${on ? 'btn-grad' : 'glass'}`}
                    >
                      {on ? '✓ ' : ''}{s.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* เลือกผู้ให้บริการ + โมเดล */}
          <div className="grid sm:grid-cols-2 gap-2">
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
              <Input list="agent-model-list" value={model} onChange={(e) => setModel(e.target.value)} placeholder={provider?.models[0]} className="font-mono" />
              <datalist id="agent-model-list">{modelOptions.map((m) => <option key={m} value={m} />)}</datalist>
            </Field>
          </div>
          {provider && (
            <div className="text-[11px] flex items-center gap-2" style={{ color: 'var(--text2)' }}>
              <ProviderMark provider={provider} size={22} /> {provider.name}
              {!provider.keyless && selKey?.lastTest && !selKey.lastTest.ok && (
                <span className="text-amber-400">{t('คีย์นี้อาจมีปัญหา ลองทดสอบที่หน้าคลังคีย์', 'This key may be invalid — test it in the vault')}</span>
              )}
            </div>
          )}

          {/* สั่งงาน */}
          <div className="flex gap-2 items-end">
            <TextArea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); startRun(); } }}
              placeholder={selected.id === 'agent-github'
                ? t('เช่น สร้าง repo ชื่อ hello-ai พร้อม README ภาษาไทยและโค้ด Python เล็กน้อย', 'e.g. Create a repo named hello-ai with a README and a small Python script')
                : t('สั่งงานเอเจนต์ของคุณ...', 'Give your agent a task...')}
              className="flex-1"
              disabled={running}
            />
            {running ? (
              <Btn variant="danger" onClick={stopRun} className="!px-4 !py-3">
                <CircleStop size={16} /> {t('หยุด', 'Stop')}
              </Btn>
            ) : (
              <Btn onClick={startRun} disabled={!input.trim()} className="!px-4 !py-3">
                <Play size={16} /> {t('รัน', 'Run')}
              </Btn>
            )}
          </div>

          {/* ขั้นตอนการทำงาน (trace) */}
          {liveRun && <RunTrace run={liveRun} />}
        </Card>
      )}

      {/* ===== ประวัติการทำงาน ===== */}
      <div>
        <SectionTitle right={runs.length > 0 ? <Btn small variant="ghost" onClick={clearRuns}>{t('ล้างประวัติ', 'Clear')}</Btn> : undefined}>
          <span className="flex items-center gap-2"><History size={16} /> {t('ประวัติการทำงาน', 'Run history')}</span>
        </SectionTitle>
        {runs.length === 0 ? (
          <Card><EmptyState emoji="" title={t('ยังไม่เคยสั่งงานเอเจนต์', 'No agent runs yet')} desc={t('เลือกเอเจนต์ด้านบนแล้วลองสั่งงานดูได้เลย', 'Pick an agent above and give it a task')} /></Card>
        ) : (
          <div className="space-y-2">
            {runs.slice(0, 8).map((r) => (
              <Card key={r.id} className="p-3.5" onClick={() => { setSelectedId(r.agentId); setLiveRun(r); }}>
                <div className="flex items-center gap-3">
                  {r.status === 'done' ? <CheckCircle2 size={16} className="text-emerald-400 shrink-0" /> : r.status === 'error' ? <XCircle size={16} className="text-red-400 shrink-0" /> : <CircleStop size={16} className="text-amber-400 shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{r.agentName}: {r.input}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text2)' }}>{new Date(r.startedAt).toLocaleString()} · {r.steps.length} {t('ขั้นตอน', 'steps')}</div>
                  </div>
                  <ChevronRight size={14} style={{ color: 'var(--text2)' }} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* ===== Modal ขออนุญาตใช้เครื่องมือ ===== */}
      <Modal open={confirmReq !== null} onClose={() => answerConfirm(false)} title={t('เอเจนต์ขอใช้เครื่องมือ', 'Agent wants to use a tool')}>
        {confirmReq && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm">
              <Hand size={18} style={{ color: 'var(--acc2)' }} />
              <span className="font-mono font-semibold">{confirmReq.tool}</span>
            </div>
            <pre className="glass rounded-xl p-3 text-[11px] font-mono whitespace-pre-wrap break-all max-h-48 overflow-auto">{confirmReq.args}</pre>
            <div className="flex gap-2">
              <Btn variant="ghost" onClick={() => answerConfirm(false)} className="flex-1">{t('ไม่อนุญาต', 'Deny')}</Btn>
              <Btn onClick={() => answerConfirm(true)} className="flex-1"><ShieldCheck size={15} /> {t('อนุญาต', 'Allow')}</Btn>
            </div>
          </div>
        )}
      </Modal>

      <AgentBuilderModal open={builderOpen} onClose={() => setBuilderOpen(false)} initial={editingAgent} />
    </div>
  );
}

// ---------- แสดงขั้นตอนการทำงาน ----------
function RunTrace({ run }: { run: AgentRun }) {
  const t = useT();
  const iconOf = (k: AgentStep['kind']) => {
    const map: Record<string, React.ReactNode> = {
      thought: <Brain size={14} style={{ color: 'var(--acc1)' }} />,
      tool: <Wrench size={14} style={{ color: 'var(--warn)' }} />,
      obs: <Eye size={14} style={{ color: 'var(--ok)' }} />,
      answer: <CheckCircle2 size={14} className="text-emerald-400" />,
      error: <AlertCircle size={14} className="text-red-400" />,
      info: <Info size={14} style={{ color: 'var(--text2)' }} />,
    };
    return map[k] ?? <Info size={14} />;
  };
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--text2)' }}>
        {t('ขั้นตอนการทำงาน', 'Execution trace')} {run.status === 'running' && <Spinner size={12} />}
      </div>
      {run.steps.map((s) => (
        <motion.div key={s.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2.5">
          <div className="w-6 shrink-0 flex justify-center mt-1">{iconOf(s.kind)}</div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-mono mb-0.5" style={{ color: 'var(--text2)' }}>
              {s.kind.toUpperCase()}{s.toolName ? ` · ${s.toolName}` : ''}
            </div>
            <div
              className={`rounded-xl px-3 py-2 text-xs whitespace-pre-wrap break-words ${s.kind === 'answer' ? 'glass' : ''} ${s.kind === 'error' ? 'text-red-300 border border-red-400/40' : ''}`}
              style={s.kind === 'answer' ? { borderColor: 'var(--acc1)' } : undefined}
            >
              {s.text}
            </div>
          </div>
        </motion.div>
      ))}
      {run.status === 'running' && (
        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text2)' }}>
          <Spinner size={13} /> {t('กำลังทำงาน...', 'Working...')}
        </div>
      )}
    </div>
  );
}

// ---------- Modal สร้าง/แก้ไขเอเจนต์ ----------
function AgentBuilderModal({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: AgentDef | null }) {
  const t = useT();
  const toast = useToast();
  const upsertAgent = useVault((s) => s.upsertAgent);
  const [def, setDef] = useState<AgentDef | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const key = initial?.id ?? '__new__';
  if (open && loadedKey !== key) {
    setLoadedKey(key);
    setDef(
      initial
        ? { ...initial, tools: [...initial.tools], allowedTools: [...initial.allowedTools] }
        : {
            id: 'agent-' + uid(), name: '', description: '', avatar: AVATARS[0].src, color: AVATARS[0].color,
            systemPrompt: 'You are a helpful agent. Answer in the user language.', tools: ['calculator', 'get_datetime'],
            permission: 'ask', allowedTools: [],
          },
    );
  }
  if (!open && loadedKey !== null) setLoadedKey(null);

  const set = (patch: Partial<AgentDef>) => def && setDef({ ...def, ...patch });

  const save = () => {
    if (!def) return;
    if (!def.name.trim()) { toast(t('ตั้งชื่อเอเจนต์ก่อน', 'Agent name required'), 'error'); return; }
    upsertAgent({ ...def, name: def.name.trim() });
    toast(t('บันทึกเอเจนต์แล้ว', 'Agent saved'));
    setLoadedKey(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={() => { setLoadedKey(null); onClose(); }} title={initial ? t('แก้ไขเอเจนต์', 'Edit agent') : t('สร้างเอเจนต์เอง', 'Build an agent')} wide>
      {def && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={t('ชื่อเอเจนต์', 'Agent name')}>
              <Input value={def.name} onChange={(e) => set({ name: e.target.value })} placeholder="My Agent" />
            </Field>
            <Field label={t('อวตาร', 'Avatar')}>
              <div className="flex gap-2">
                {AVATARS.map((a) => (
                  <button key={a.src} onClick={() => set({ avatar: a.src, color: a.color })} className={`rounded-2xl transition ${def.avatar === a.src ? 'ring-2 ring-[var(--acc1)]' : 'opacity-60 hover:opacity-100'}`}>
                    <AgentAvatar src={a.src} color={a.color} size={42} />
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <Field label={t('คำอธิบายสั้น ๆ', 'Short description')}>
            <Input value={def.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <Field label="System prompt" hint={t('บุคลิก บทบาท และวิธีทำงานของเอเจนต์นี้', 'Persona, role and how this agent works')}>
            <TextArea rows={4} value={def.systemPrompt} onChange={(e) => set({ systemPrompt: e.target.value })} />
          </Field>
          <Field label={t('เครื่องมือที่ใช้ได้', 'Enabled tools')}>
            <div className="grid grid-cols-2 gap-1.5">
              {TOOL_SPECS.map((s) => {
                const on = def.tools.includes(s.name);
                return (
                  <button
                    key={s.name}
                    onClick={() => set({ tools: on ? def.tools.filter((x) => x !== s.name) : [...def.tools, s.name], allowedTools: on ? def.allowedTools.filter((x) => x !== s.name) : [...def.allowedTools, s.name] })}
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-[11px] transition text-left ${on ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
                  >
                    <Wrench size={11} className="shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate">{t(s.labelTh, s.labelEn)}</span>
                      <span className="block font-mono text-[9px] opacity-70 truncate">{s.name}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label={t('ระบบสิทธิ์เริ่มต้น', 'Default permission mode')}>
            <Select value={def.permission} onChange={(e) => set({ permission: e.target.value as PermissionMode })}>
              <option value="ask">Default — {t('ถามก่อนใช้เครื่องมือทุกครั้ง', 'ask before every tool')}</option>
              <option value="auto">{t('รันอัตโนมัติ — ไม่ต้องถาม', 'Auto-run — no asking')} (Turbo)</option>
              <option value="custom">Custom — {t('กำหนดเองรายเครื่องมือ', 'per-tool rules')}</option>
            </Select>
          </Field>
          <Btn onClick={save} className="w-full">{t('บันทึกเอเจนต์', 'Save agent')}</Btn>
        </div>
      )}
    </Modal>
  );
}
