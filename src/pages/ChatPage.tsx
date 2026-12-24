// ===== หน้าแชท AI สไตล์ AI Studio + โหมดเอเจนต์ Gemini (แสดงสถานะในแชท, Approve/Reject, หยุดได้) =====
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, BookOpen, Bot, Brain, CircleStop, Copy, Download, ExternalLink, Eye,
  FileJson, Info, MessageSquarePlus, MessageSquareText, Paperclip, RefreshCw, Settings2,
  SlidersHorizontal, Sparkles, Trash2, Wrench, X,
} from 'lucide-react';
import type { AgentTraceLine, ChatMessage, GenParams } from '../types';
import { DEFAULT_GEN_PARAMS } from '../types';
import { useVault, providerById, uid } from '../store';
import { useT } from '../i18n';
import { KEYLESS_PROVIDER } from '../providers';
import { chatStream, fetchKeylessModels, testProviderKey, type Grounding } from '../api';
import { runGeminiAgentLoop } from '../agent/geminiAgent';
import type { AgentCtx } from '../agent/tools';
import { ProviderMark } from '../components/icons';
import {
  Btn, Card, Field, Input, Modal, Select, Spinner, TextArea,
  copyText, downloadFile, useToast, type PageId,
} from '../components/ui';

export default function ChatPage({ go }: { go: (p: PageId) => void }) {
  const t = useT();
  const toast = useToast();
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const conversations = useVault((s) => s.conversations);
  const activeConvId = useVault((s) => s.activeConvId);
  const newConversation = useVault((s) => s.newConversation);
  const updateConversation = useVault((s) => s.updateConversation);
  const deleteConversation = useVault((s) => s.deleteConversation);
  const pushConvMessage = useVault((s) => s.pushConvMessage);
  const updateConvMessage = useVault((s) => s.updateConvMessage);
  const getKeyValue = useVault((s) => s.getKeyValue);
  const agentCfg = useVault((s) => s.settings.agent);

  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRunSettings, setShowRunSettings] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [extraModels, setExtraModels] = useState<string[]>([]);
  const [stopInput, setStopInput] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [approveReq, setApproveReq] = useState<{ tool: string; args: string } | null>(null);
  const approveResolve = useRef<((v: boolean) => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const conv = conversations.find((c) => c.id === activeConvId) ?? conversations[0];

  useEffect(() => {
    if (conversations.length === 0) newConversation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations.length]);

  const selectedKey = conv?.keyId ? keys.find((k) => k.id === conv.keyId) : undefined;
  const provider = conv?.keyId
    ? selectedKey ? providerById(selectedKey.providerId, customProviders) : undefined
    : KEYLESS_PROVIDER;

  const modelOptions = useMemo(() => {
    if (!provider) return [];
    return [...new Set([...(selectedKey?.models ?? []), ...provider.models]), ...extraModels];
  }, [provider, selectedKey, extraModels]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conv?.messages.length, conv?.messages[conv.messages.length - 1]?.content, conv?.messages[conv.messages.length - 1]?.agentTrace?.length]);

  // ย่อรูปก่อนแนบ (ด้านยาวสุด 1024px) เพื่อไม่ให้ payload ใหญ่เกิน
  const fileToDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('โหลดรูปไม่สำเร็จ')); };
      img.src = url;
    });

  const onPickFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files).slice(0, 2)) {
      if (!f.type.startsWith('image/')) continue;
      if (attachments.length >= 2) break;
      try {
        const u = await fileToDataUrl(f);
        setAttachments((a) => [...a, u].slice(0, 2));
      } catch { /* ข้ามรูปที่โหลดไม่ได้ */ }
    }
  };

  const setParams = (patch: Partial<GenParams>) => {
    if (!conv) return;
    updateConversation(conv.id, { params: { ...conv.params, ...patch } });
  };

  const fetchModels = async () => {
    if (!provider || !conv) return;
    setFetchingModels(true);
    if (provider.keyless) {
      try {
        const list = await fetchKeylessModels();
        setExtraModels(['auto', ...list.map((m) => m.id)]);
        const visionCount = list.filter((m) => m.vision).length;
        toast(t(`พบ ${list.length} โมเดลฟรี (รองรับรูปภาพ ${visionCount} ตัว)`, `Found ${list.length} free models (${visionCount} vision-capable)`));
      } catch (e) {
        toast((e as Error).message, 'error');
      }
      setFetchingModels(false);
      return;
    }
    const r = await testProviderKey(provider, selectedKey ? getKeyValue(selectedKey.id) : '', selectedKey?.baseUrl);
    if (r.ok && r.models?.length) {
      setExtraModels(r.models.slice(0, 200));
      if (!conv.model) updateConversation(conv.id, { model: r.models[0] });
      toast(t(`ดึงโมเดลได้ ${r.models.length} ตัว`, `Fetched ${r.models.length} models`));
    } else {
      toast(r.message, 'error');
    }
    setFetchingModels(false);
  };

  // ----- Approve/Reject สำหรับ tool อันตราย -----
  const askApprove = (toolName: string, argsJson: string) => {
      // สิทธิ์รายเครื่องมือจากหน้า MCP: "อนุญาตเสมอ" = ผ่านเลย, "ปิด" = ปฏิเสธทันที
      if (toolName === 'mcp_call_tool') {
        try {
          const a = JSON.parse(argsJson) as { server?: string; tool?: string };
          const srv = useVault.getState().mcpServers.find((m) => m.name.toLowerCase().includes(String(a.server ?? '').toLowerCase()));
          const perm = srv?.toolPerms?.[String(a.tool)];
          if (perm === 'always') return Promise.resolve(true);
          if (perm === 'block') return Promise.resolve(false);
        } catch { /* ถามตามปกติ */ }
      }
      return new Promise<boolean>((resolve) => {
        approveResolve.current = resolve;
        setApproveReq({ tool: toolName, args: argsJson });
      });
    };
  const answerApprove = (v: boolean) => {
    approveResolve.current?.(v);
    approveResolve.current = null;
    setApproveReq(null);
  };

  // ----- ส่งข้อความ (แชทปกติ หรือ โหมดเอเจนต์ Gemini) -----
  const send = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || busy || !conv) return;
    if (conv.agentMode) return agentSend(text);
    if (!provider) { toast(t('เลือกผู้ให้บริการก่อน', 'Select a provider first'), 'error'); return; }
    const model = conv.model.trim() || provider.models[0] || 'openai';

    if (!overrideText) setInput('');
    const imgs = overrideText ? [] : [...attachments];
    const userMsg: ChatMessage = { id: uid(), role: 'user', content: text, ts: Date.now(), ...(imgs.length ? { images: imgs } : {}) };
    pushConvMessage(conv.id, userMsg);
    setAttachments([]);
    if (conv.messages.filter((m) => m.role === 'user').length === 0) {
      updateConversation(conv.id, { title: text.slice(0, 40) });
    }
    const aiId = uid();
    pushConvMessage(conv.id, { id: aiId, role: 'assistant', content: '', model, providerName: provider.name, ts: Date.now() });
    setBusy(true);

    const history = [...conv.messages, userMsg]
      .filter((m) => !m.error && m.content)
      .slice(-20)
      .map((m) => ({
        role: m.role,
        content: m.images?.length
          ? [{ type: 'text', text: m.content }, ...m.images.map((u) => ({ type: 'image_url', image_url: { url: u } }))]
          : m.content,
      }));
    const messages = [
      ...(conv.systemPrompt.trim() ? [{ role: 'system' as const, content: conv.systemPrompt.trim() }] : []),
      ...history,
    ];

    try {
      let acc = '';
      await chatStream(
        { provider, key: selectedKey ? getKeyValue(selectedKey.id) : '', baseUrl: selectedKey?.baseUrl, model, messages, gen: conv.params },
        (d) => { acc += d; updateConvMessage(conv.id, aiId, { content: acc }); },
        (g: Grounding[]) => updateConvMessage(conv.id, aiId, { groundings: g }),
        (usedModel: string) => updateConvMessage(conv.id, aiId, { model: usedModel }),
      );
      if (!acc.trim()) updateConvMessage(conv.id, aiId, { content: t('(ไม่มีข้อความตอบกลับ)', '(empty response)') });
    } catch (e) {
      const msg = (e as Error).message;
      updateConvMessage(conv.id, aiId, { content: msg, error: true });
      if (/CORS|เชื่อมต่อไม่ได้/i.test(msg)) {
        toast(t('ถ้าติด CORS ลองใช้ Pollinations (ฟรีไม่ใช้คีย์) / OpenRouter / Groq / Gemini', 'If blocked by CORS, try Pollinations (free, keyless) / OpenRouter / Groq / Gemini'), 'info');
      }
    }
    setBusy(false);
  };

  // ----- โหมดเอเจนต์: รัน Gemini Agent Loop แล้วโชว์สถานะในหน้าแชท -----
  const agentSend = async (text: string) => {
    if (!conv) return;
    const st = useVault.getState();
    const cfg = st.settings.agent;
    const geminiKeys = st.keys.filter((k) => providerById(k.providerId, st.customProviders)?.kind === 'gemini');
    const gkey = (cfg.keyId && geminiKeys.find((k) => k.id === cfg.keyId)) || geminiKeys[0];
    if (!gkey) {
      toast(t('โหมดเอเจนต์ต้องใช้คีย์ Gemini — ไปเพิ่มที่หน้า API Keys ก่อน', 'Agent mode needs a Gemini key — add one in API Keys first'), 'error');
      return;
    }
    const model = conv.model.trim() || cfg.model || 'gemini-helium';

    setInput('');
    const userMsg: ChatMessage = { id: uid(), role: 'user', content: text, ts: Date.now() };
    pushConvMessage(conv.id, userMsg);
    if (conv.messages.filter((m) => m.role === 'user').length === 0) {
      updateConversation(conv.id, { title: text.slice(0, 40) });
    }
    const aiId = uid();
    pushConvMessage(conv.id, { id: aiId, role: 'assistant', content: '', model, providerName: 'Gemini Agent', ts: Date.now(), agentTrace: [] });
    setBusy(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const trace: AgentTraceLine[] = [];
    const agentCtx: AgentCtx = {
      githubToken: st.pluginInstances.find((i) => i.defId === 'github')?.config.token || undefined,
      mcpServers: st.mcpServers.filter((m) => m.enabled !== false),
      notes: st.notes,
      upsertNote: (title, content) => st.upsertNote({ title, content }),
    };

    try {
      const r = await runGeminiAgentLoop({
        input: text,
        key: getKeyValue(gkey.id),
        model,
        system:
          conv.systemPrompt.trim() ||
          'You are a helpful agent with tools (function calling). Use tools when they help. Answer in the user language (Thai if the user writes Thai).',
        thinking: cfg.thinking,
        maxSteps: cfg.maxSteps,
        ctx: agentCtx,
        signal: ctrl.signal,
        approve: askApprove,
        onEvent: (e) => {
          if (e.kind === 'answer') {
            updateConvMessage(conv.id, aiId, { content: e.text, agentTrace: [...trace] });
          } else {
            trace.push({ kind: e.kind, text: e.text, toolName: e.toolName });
            updateConvMessage(conv.id, aiId, { agentTrace: [...trace] });
          }
        },
      });
      if (r.stopped) updateConvMessage(conv.id, aiId, { content: t('หยุดการทำงานโดยผู้ใช้', 'Stopped by user'), agentTrace: [...trace] });
      else if (!r.answer.trim()) updateConvMessage(conv.id, aiId, { content: t('(ไม่มีข้อความตอบกลับ)', '(empty response)'), agentTrace: [...trace] });
    } catch (e) {
      const msg = (e as Error).message;
      updateConvMessage(conv.id, aiId, {
        content: (e as Error).name === 'AbortError' ? t('หยุดการทำงานโดยผู้ใช้', 'Stopped by user') : msg,
        error: (e as Error).name !== 'AbortError',
        agentTrace: [...trace],
      });
      if (/429|Rate Limit|Quota/i.test(msg)) {
        toast(t('ติดลิมิต Free Tier ของ Gemini — รอสักครู่หรือปรับโมเดล/max steps ใน Settings', 'Gemini Free Tier limit hit — wait a bit or adjust model/max steps in Settings'), 'info');
      }
    }
    abortRef.current = null;
    setBusy(false);
  };

  const stopAgent = () => abortRef.current?.abort();

  const regenerate = () => {
    if (!conv || busy) return;
    const lastUser = [...conv.messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    const msgs = conv.messages.slice(0, conv.messages.lastIndexOf(lastUser) + 1).filter((m) => m.id !== conv.messages[conv.messages.length - 1]?.id || m.role === 'user');
    updateConversation(conv.id, { messages: msgs });
    setTimeout(() => send(lastUser.content), 50);
  };

  if (!conv) return null;

  const runSettingsContent = (
    <div className="space-y-4">
      <Field label={t('ผู้ให้บริการ', 'Provider')}>
        <Select value={conv.keyId} onChange={(e) => { updateConversation(conv.id, { keyId: e.target.value, model: '' }); setExtraModels([]); }}>
          <option value="">{KEYLESS_PROVIDER.name}</option>
          {keys.map((k) => {
            const p = providerById(k.providerId, customProviders);
            return <option key={k.id} value={k.id}>{k.label} · {p?.name}</option>;
          })}
        </Select>
      </Field>
      <Field label={t('โมเดล', 'Model')} hint={conv.agentMode ? t(`โหมดเอเจนต์ว่าง = ใช้ ${agentCfg.model || 'gemini-helium'} จาก Settings`, `Empty in agent mode = ${agentCfg.model || 'gemini-helium'} from Settings`) : undefined}>
        <div className="flex gap-1.5">
          <Input list="model-list" value={conv.model} onChange={(e) => updateConversation(conv.id, { model: e.target.value })} placeholder={conv.agentMode ? agentCfg.model || 'gemini-helium' : provider?.models[0]} className="font-mono flex-1" />
          <datalist id="model-list">{modelOptions.map((m) => <option key={m} value={m} />)}</datalist>
          <Btn small variant="soft" onClick={fetchModels} disabled={fetchingModels}>
            {fetchingModels ? <Spinner size={13} /> : <RefreshCw size={13} />}
          </Btn>
        </div>
      </Field>

      {/* ===== โหมดเอเจนต์ Gemini ===== */}
      <ToggleRow
        icon={<Bot size={14} />}
        label={t('โหมดเอเจนต์ Gemini', 'Gemini agent mode')}
        desc={t('ให้ Gemini เรียกใช้เครื่องมือได้ (function calling) พร้อมแสดงสถานะในแชท', 'Let Gemini use tools (function calling) with live status in chat')}
        checked={!!conv.agentMode}
        onChange={(v) => updateConversation(conv.id, { agentMode: v })}
      />
      {conv.agentMode && (
        <div className="rounded-xl px-3 py-2.5 text-[11px] space-y-1" style={{ background: 'color-mix(in srgb, var(--acc1) 10%, transparent)', border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-1.5 font-semibold"><Bot size={12} style={{ color: 'var(--acc2)' }} /> Gemini Agent</div>
          <div style={{ color: 'var(--text2)' }}>
            {t('โมเดล:', 'Model:')} <span className="font-mono">{conv.model.trim() || agentCfg.model || 'gemini-helium'}</span>
            {' · '}Thinking: <span className="font-mono">{agentCfg.thinking}</span>
            {' · '}Max steps: <span className="font-mono">{agentCfg.maxSteps}</span>
          </div>
          <button onClick={() => go('settings')} className="underline" style={{ color: 'var(--acc2)' }}>
            {t('แก้ไขคีย์/โมเดล/thinking/max steps ในหน้า Settings', 'Change key/model/thinking/max steps in Settings')}
          </button>
        </div>
      )}

      <Field label={t('System instructions', 'System instructions')}>
        <TextArea rows={4} value={conv.systemPrompt} onChange={(e) => updateConversation(conv.id, { systemPrompt: e.target.value })} placeholder={t('บุคลิก น้ำเสียง หรือคำสั่งพิเศษสำหรับ AI...', 'Tone, style or special instructions for the model...')} />
      </Field>

      <div className="pt-1 pb-1 text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
        <SlidersHorizontal size={13} /> {t('พารามิเตอร์', 'Parameters')}
      </div>

      <RangeField label="Temperature" value={conv.params.temperature} min={0} max={2} step={0.1} onChange={(v) => setParams({ temperature: v })} hint={t('ความสร้างสรรค์ (0 = ตรงไปตรงมา, 2 = หลากหลาย)', 'Creativity (0 = focused, 2 = diverse)')} />
      <RangeField label="Top-P" value={conv.params.topP} min={0} max={1} step={0.05} onChange={(v) => setParams({ topP: v })} />
      <Field label={t('Output length (max tokens)', 'Output length (max tokens)')}>
        <Input type="number" value={conv.params.maxTokens} min={256} max={65536} step={256} onChange={(e) => setParams({ maxTokens: Math.max(256, Number(e.target.value) || 8192) })} />
      </Field>
      <Field label={t('Stop sequences', 'Stop sequences')} hint={t('กด Enter เพื่อเพิ่ม — โมเดลจะหยุดเมื่อเจอคำเหล่านี้', 'Press Enter to add — model stops at these')}>
        <div className="flex flex-wrap gap-1.5 mb-1.5">
          {conv.params.stop.map((s, i) => (
            <span key={i} className="glass rounded-lg px-2 py-1 text-[11px] font-mono flex items-center gap-1">
              {s}
              <button onClick={() => setParams({ stop: conv.params.stop.filter((_, j) => j !== i) })}><X size={11} /></button>
            </span>
          ))}
        </div>
        <Input value={stopInput} onChange={(e) => setStopInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && stopInput.trim()) { setParams({ stop: [...conv.params.stop, stopInput.trim()] }); setStopInput(''); } }} placeholder={t('พิมพ์แล้วกด Enter', 'Type & press Enter')} />
      </Field>

      <div className="pt-1 pb-1 text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
        <Sparkles size={13} /> {t('ความสามารถพิเศษ', 'Capabilities')}
      </div>

      <Field label={t('Thinking level (การคิดก่อนตอบ)', 'Thinking level')} hint={t('Gemini 2.5 / Claude / โมเดล reasoning ของ OpenAI', 'Gemini 2.5 / Claude / OpenAI reasoning models')}>
        <Select value={conv.params.thinking} onChange={(e) => setParams({ thinking: e.target.value as GenParams['thinking'] })}>
          <option value="default">{t('ค่าเริ่มต้น', 'Default')}</option>
          <option value="low">{t('ต่ำ — เร็ว', 'Low — fast')}</option>
          <option value="medium">{t('ปานกลาง', 'Medium')}</option>
          <option value="high">{t('สูง — คิดลึก', 'High — deep reasoning')}</option>
        </Select>
      </Field>

      <ToggleRow icon={<FileJson size={14} />} label={t('Structured outputs (JSON)', 'Structured outputs (JSON)')} desc={t('บังคับให้ตอบเป็น JSON ที่ใช้ต่อได้', 'Force valid JSON responses')} checked={conv.params.jsonMode} onChange={(v) => setParams({ jsonMode: v })} />
      <ToggleRow icon={<BookOpen size={14} />} label={t('Grounding with Google Search', 'Grounding with Google Search')} desc={t('ค้น Google จริงก่อนตอบ (Gemini เท่านั้น)', 'Real Google search before answering (Gemini only)')} checked={conv.params.groundSearch} onChange={(v) => setParams({ groundSearch: v })} />

      <Field label={t('Safety settings (Gemini)', 'Safety settings (Gemini)')}>
        <Select value={conv.params.safety} onChange={(e) => setParams({ safety: e.target.value as GenParams['safety'] })}>
          <option value="default">{t('ค่าเริ่มต้น', 'Default')}</option>
          <option value="relaxed">{t('ผ่อนคลาย', 'Relaxed')}</option>
          <option value="strict">{t('เข้มงวด', 'Strict')}</option>
        </Select>
      </Field>
      <Btn small variant="ghost" onClick={() => updateConversation(conv.id, { params: { ...DEFAULT_GEN_PARAMS } })} className="w-full">
        {t('คืนค่าพารามิเตอร์เริ่มต้น', 'Reset parameters')}
      </Btn>
    </div>
  );

  return (
    <div className="grid lg:grid-cols-[210px_1fr] xl:grid-cols-[210px_1fr_290px] gap-4">
      {/* ===== รายการบทสนทนา ===== */}
      <div className="space-y-2">
        <Btn onClick={() => newConversation({ keyId: conv.keyId, model: conv.model, systemPrompt: conv.systemPrompt, params: conv.params, agentMode: conv.agentMode })} className="w-full" small>
          <MessageSquarePlus size={14} /> {t('บทสนทนาใหม่', 'New chat')}
        </Btn>
        <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => useVault.setState({ activeConvId: c.id })}
              className={`shrink-0 lg:w-full text-left rounded-xl px-3 py-2 text-xs transition flex items-center gap-2 ${c.id === conv.id ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
            >
              <span className="truncate flex-1 max-w-40 lg:max-w-none">{c.agentMode ? '⚡ ' : ''}{c.title}</span>
              {c.id === conv.id && conversations.length > 1 && (
                <span
                  onClick={(e) => { e.stopPropagation(); deleteConversation(c.id); }}
                  className="opacity-70 hover:opacity-100"
                >
                  <Trash2 size={12} />
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="hidden lg:block">
          <Btn small variant="soft" className="w-full" onClick={() => setShowRunSettings(true)}>
            <Settings2 size={13} /> {t('Run settings', 'Run settings')}
          </Btn>
        </div>
      </div>

      {/* ===== พื้นที่แชท ===== */}
      <div className="space-y-3 min-w-0">
        <Card className="p-3 flex items-center gap-2 flex-wrap">
          {conv.agentMode ? (
            <div className="w-[30px] h-[30px] rounded-xl btn-grad flex items-center justify-center shrink-0"><Bot size={16} /></div>
          ) : (
            provider && <ProviderMark provider={provider} size={30} />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold truncate flex items-center gap-1.5">
              {conv.agentMode ? 'Gemini Agent' : provider?.name ?? '—'}
              {conv.agentMode && <span className="text-[9px] px-1.5 py-0.5 rounded-full btn-grad">AGENT</span>}
            </div>
            <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text2)' }}>
              {conv.agentMode ? (conv.model.trim() || agentCfg.model || 'gemini-helium') : conv.model || provider?.models[0] || '—'}
            </div>
          </div>
          <Btn small variant="soft" className="xl:hidden" onClick={() => setShowRunSettings(true)}>
            <Settings2 size={13} /> {t('ตั้งค่า', 'Settings')}
          </Btn>
          <Btn small variant="ghost" onClick={regenerate} title={t('ตอบใหม่', 'Regenerate')} disabled={busy}><RefreshCw size={13} /></Btn>
        </Card>

        <Card className="p-4 min-h-[42vh] max-h-[54vh] overflow-y-auto space-y-3">
          {conv.messages.length === 0 && (
            <div className="py-8 text-center">
              <img src="./img/haru-hello.png" alt="Haru" className="w-28 h-28 mx-auto rounded-3xl floaty mb-2" />
              <div className="font-semibold">{t('ฮารุช่วยอะไรดีครับวันนี้?', 'How can Haru help you today?')}</div>
              <div className="text-xs mt-1.5 max-w-sm mx-auto" style={{ color: 'var(--text2)' }}>
                {conv.agentMode
                  ? t('โหมดเอเจนต์เปิดอยู่ — ลองสั่งงานที่ต้องใช้เครื่องมือ เช่น "คำนวณ 15% ของ 2450 แล้วบันทึกลงโน้ต"', 'Agent mode is on — try a tool task like "calculate 15% of 2450 and save it to a note"')
                  : t(`พิมพ์ข้อความได้เลย — ตอนนี้ใช้ ${provider?.name ?? ''} ${provider?.keyless ? '(ฟรี ไม่ต้องใช้คีย์)' : ''}`, `Type anything — currently using ${provider?.name ?? ''} ${provider?.keyless ? '(free, no key needed)' : ''}`)}
              </div>
              <div className="flex flex-wrap gap-1.5 justify-center mt-4">
                {(conv.agentMode
                  ? [t('คำนวณ (1234*56)+789 แล้วบันทึกลงโน้ตชื่อ ยอดรวม', 'Calculate (1234*56)+789 and save to a note named total'), t('ขอดู repo GitHub ของฉันหน่อย', 'List my GitHub repositories')]
                  : [t('อธิบาย quantum computing ง่าย ๆ', 'Explain quantum computing simply'), t('เขียนเว็บ HTML นับถอยหลัง', 'Write an HTML countdown page'), t('แต่งกลอนไทยเกี่ยวกับ AI', 'Write a Thai poem about AI')]
                ).map((q) => (
                  <button key={q} onClick={() => send(q)} className="glass rounded-xl px-3 py-1.5 text-[11px] hover:border-[var(--acc1)] transition">{q}</button>
                ))}
              </div>
            </div>
          )}
          {conv.messages.map((m) => (
            <MessageBubble key={m.id} m={m} busy={busy} />
          ))}
          <div ref={bottomRef} />
        </Card>

        <div className="space-y-2">
          {attachments.length > 0 && (
            <div className="flex gap-2">
              {attachments.map((u, i) => (
                <div key={i} className="relative">
                  <img src={u} alt="" className="w-14 h-14 rounded-xl object-cover" style={{ border: '1px solid var(--border)' }} />
                  <button
                    onClick={() => setAttachments(attachments.filter((_, j) => j !== i))}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
              <div className="text-[10px] self-end pb-1" style={{ color: 'var(--text2)' }}>
                {t('แนบแล้ว — ถามเกี่ยวกับรูปได้เลย', 'Attached — ask about the image')}
              </div>
            </div>
          )}
          <div className="flex gap-2 items-end">
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { onPickFiles(e.target.files); e.target.value = ''; }} />
            {!conv.agentMode && (
              <Btn variant="soft" onClick={() => fileRef.current?.click()} className="!px-3 !py-3" title={t('แนบรูปภาพ (โมเดล vision)', 'Attach image (vision models)')}>
                <Paperclip size={16} />
              </Btn>
            )}
            <TextArea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={conv.agentMode ? t('สั่งงานเอเจนต์... (มีปุ่มหยุดระหว่างทำงาน)', 'Give the agent a task... (stop button while running)') : t('พิมพ์ข้อความ... (Enter ส่ง, Shift+Enter ขึ้นบรรทัด)', 'Type a message... (Enter to send)')}
              className="flex-1 resize-none"
            />
            {busy && conv.agentMode ? (
              <Btn variant="danger" onClick={stopAgent} className="!px-4 !py-3" title={t('หยุดเอเจนต์', 'Stop agent')}>
                <CircleStop size={16} />
              </Btn>
            ) : (
              <Btn onClick={() => send()} disabled={busy || (!input.trim() && attachments.length === 0)} className="!px-4 !py-3">
                {busy ? <Spinner size={16} /> : <Sparkles size={16} />}
              </Btn>
            )}
          </div>
        </div>
        <div className="text-[10px] text-center" style={{ color: 'var(--text2)' }}>
          {t('ส่งตรงจากเครื่องคุณถึงผู้ให้บริการด้วยคีย์ของคุณเอง — ตรวจสอบคำตอบก่อนใช้งานเสมอ', 'Sent directly from your device with your own key — always verify answers')}
        </div>
      </div>

      {/* ===== Run settings (เดสก์ท็อป) ===== */}
      <div className="hidden xl:block">
        <Card className="p-4 sticky top-4 max-h-[82vh] overflow-y-auto">
          <div className="font-semibold text-sm mb-3 flex items-center gap-2"><Settings2 size={15} /> Run settings</div>
          {runSettingsContent}
        </Card>
      </div>

      {/* ===== Run settings (มือถือ/แท็บเล็ต) ===== */}
      <Modal open={showRunSettings} onClose={() => setShowRunSettings(false)} title="Run settings">
        {runSettingsContent}
      </Modal>

      {/* ===== Modal Approve/Reject tool อันตราย ===== */}
      <Modal open={approveReq !== null} onClose={() => answerApprove(false)} title={t('เอเจนต์ขอใช้เครื่องมือ', 'Agent wants to use a tool')}>
        {approveReq && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm">
              <Wrench size={16} style={{ color: 'var(--acc2)' }} />
              <span className="font-mono font-semibold">{approveReq.tool}</span>
            </div>
            <p className="text-xs" style={{ color: 'var(--text2)' }}>
              {t('เครื่องมือนี้แก้ไข/ลบข้อมูลสำคัญ — อนุญาตให้รันจริงหรือไม่?', 'This tool modifies/deletes important data — allow it to run?')}
            </p>
            <pre className="glass rounded-xl p-3 text-[11px] font-mono whitespace-pre-wrap break-all max-h-48 overflow-auto">{approveReq.args}</pre>
            <div className="flex gap-2">
              <Btn variant="ghost" onClick={() => answerApprove(false)} className="flex-1">{t('Reject — ไม่อนุญาต', 'Reject')}</Btn>
              <Btn onClick={() => answerApprove(true)} className="flex-1">{t('Approve — อนุญาต', 'Approve')}</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------- องค์ประกอบย่อย ----------
function RangeField({ label, value, min, max, step, onChange, hint }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; hint?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium" style={{ color: 'var(--text2)' }}>{label}</span>
        <span className="text-xs font-mono">{value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--acc1)]" />
      {hint && <div className="text-[10px]" style={{ color: 'var(--text2)' }}>{hint}</div>}
    </div>
  );
}

function ToggleRow({ icon, label, desc, checked, onChange }: { icon: React.ReactNode; label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)} className="w-full flex items-center gap-3 text-left glass rounded-xl px-3 py-2.5 hover:border-[var(--acc1)] transition">
      <span style={{ color: checked ? 'var(--acc2)' : 'var(--text2)' }}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-medium">{label}</span>
        {desc && <span className="block text-[10px]" style={{ color: 'var(--text2)' }}>{desc}</span>}
      </span>
      <span className={`w-9 h-5 rounded-full transition relative shrink-0 ${checked ? 'btn-grad' : 'bg-white/10'}`}>
        <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

// ---------- สถานะเอเจนต์ในแชท ----------
function TraceLines({ trace }: { trace: AgentTraceLine[] }) {
  const iconOf = (kind: string) => {
    const map: Record<string, React.ReactNode> = {
      status: <Info size={11} style={{ color: 'var(--text2)' }} />,
      thinking: <Brain size={11} style={{ color: 'var(--acc1)' }} />,
      tool_call: <Wrench size={11} style={{ color: 'var(--warn)' }} />,
      tool_result: <Eye size={11} style={{ color: 'var(--ok)' }} />,
      retry: <RefreshCw size={11} className="text-amber-400" />,
      stopped: <CircleStop size={11} className="text-amber-400" />,
      error: <AlertCircle size={11} className="text-red-400" />,
    };
    return map[kind] ?? <Info size={11} />;
  };
  return (
    <div className="space-y-1 mb-2 pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
      {trace.map((l, i) => (
        <div key={i} className="text-[11px] flex gap-1.5 items-start" style={{ color: 'var(--text2)' }}>
          <span className="mt-0.5 shrink-0">{iconOf(l.kind)}</span>
          <span className="min-w-0 break-words">
            {l.toolName && l.kind === 'tool_call' && <b className="font-mono" style={{ color: 'var(--warn)' }}>{l.toolName}</b>}
            {l.toolName && l.kind === 'tool_result' && <b className="font-mono" style={{ color: 'var(--ok)' }}>{l.toolName} → </b>}
            <span className={l.kind === 'tool_result' ? 'font-mono opacity-80' : ''}>
              {l.text.length > 220 ? l.text.slice(0, 220) + '…' : l.text}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

// ---------- ข้อความ + บล็อกโค้ดพร้อมพรีวิว ----------
function MessageBubble({ m, busy }: { m: ChatMessage; busy: boolean }) {
  const t = useT();
  if (m.role === 'user') {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm btn-grad">
          {m.images && m.images.length > 0 && (
            <div className="flex gap-1.5 mb-1.5 flex-wrap justify-end">
              {m.images.map((u, i) => (
                <img key={i} src={u} alt="" className="w-24 h-24 rounded-xl object-cover" />
              ))}
            </div>
          )}
          <span className="whitespace-pre-wrap break-words">{m.content}</span>
        </div>
      </motion.div>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
      <div className="w-8 h-8 rounded-xl glass flex items-center justify-center shrink-0">
        {m.agentTrace ? <Bot size={15} style={{ color: 'var(--acc2)' }} /> : <Sparkles size={15} style={{ color: 'var(--acc2)' }} />}
      </div>
      <div className={`max-w-[88%] min-w-0 rounded-2xl px-3.5 py-2.5 text-sm ${m.error ? 'border border-red-400/50 text-red-300' : ''}`} style={{ background: 'var(--card-solid)', border: m.error ? undefined : '1px solid var(--border)' }}>
        {m.agentTrace && m.agentTrace.length > 0 && <TraceLines trace={m.agentTrace} />}
        {m.content ? <RichContent text={m.content} /> : busy ? <span className="cursor-blink">▌</span> : null}
        {m.groundings && m.groundings.length > 0 && (
          <div className="mt-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[10px] font-semibold mb-1 flex items-center gap-1" style={{ color: 'var(--text2)' }}>
              <BookOpen size={11} /> {t('แหล่งอ้างอิงจาก Google Search', 'Google Search sources')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {m.groundings.slice(0, 6).map((g, i) => (
                <a key={i} href={g.uri} target="_blank" rel="noreferrer" className="text-[10px] glass rounded-lg px-2 py-1 flex items-center gap-1 hover:border-[var(--acc1)] transition max-w-52">
                  <span className="truncate">{g.title || g.uri}</span> <ExternalLink size={9} className="shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}
        {!m.error && m.content && (
          <div className="flex items-center gap-2 mt-1.5 opacity-60">
            <span className="text-[10px] font-mono">{m.model}</span>
            <button onClick={() => copyText(m.content)} className="hover:opacity-100"><Copy size={12} /></button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function RichContent({ text }: { text: string }) {
  const parts = useMemo(() => {
    const out: { type: 'text' | 'code'; lang?: string; content: string }[] = [];
    const regex = /```(\w*)\n?([\s\S]*?)```/g;
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > last) out.push({ type: 'text', content: text.slice(last, match.index) });
      out.push({ type: 'code', lang: match[1] || '', content: match[2].replace(/\n$/, '') });
      last = match.index + match[0].length;
    }
    if (last < text.length) out.push({ type: 'text', content: text.slice(last) });
    return out;
  }, [text]);

  return (
    <div className="space-y-2">
      {parts.map((p, i) =>
        p.type === 'text' ? (
          <div key={i} className="whitespace-pre-wrap break-words">{p.content}</div>
        ) : (
          <CodeBlock key={i} lang={p.lang ?? ''} code={p.content} />
        ),
      )}
    </div>
  );
}

export function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const t = useT();
  const toast = useToast();
  const [preview, setPreview] = useState(false);
  const isHtml = /^(html?|svg)$/i.test(lang) || /^\s*<(!doctype|html|svg)/i.test(code);
  const isMd = lang.toLowerCase() === 'markdown' || lang.toLowerCase() === 'md';

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
      <div className="flex items-center gap-1.5 px-3 py-1.5 text-[10px]" style={{ background: 'rgba(127,127,127,0.12)' }}>
        <MessageSquareText size={11} />
        <span className="font-mono flex-1">{lang || 'code'}</span>
        {isHtml && (
          <button onClick={() => setPreview(!preview)} className="px-2 py-0.5 rounded-md hover:bg-white/10 transition">
            {preview ? t('ซ่อนพรีวิว', 'Hide preview') : t('พรีวิว', 'Preview')}
          </button>
        )}
        <button onClick={async () => { const ok = await copyText(code); toast(ok ? t('คัดลอกโค้ดแล้ว', 'Code copied') : 'copy failed', ok ? 'success' : 'error'); }} className="px-2 py-0.5 rounded-md hover:bg-white/10 transition flex items-center gap-1">
          <Copy size={10} /> {t('คัดลอก', 'Copy')}
        </button>
        <button onClick={() => downloadFile(`code.${lang || 'txt'}`, code, 'text/plain')} className="px-2 py-0.5 rounded-md hover:bg-white/10 transition">
          <Download size={10} />
        </button>
      </div>
      {preview && isHtml ? (
        <iframe title="preview" srcDoc={isMd ? undefined : code} sandbox="allow-scripts" className="w-full h-64 bg-white" />
      ) : (
        <pre className="text-[11px] font-mono p-3 overflow-x-auto leading-relaxed whitespace-pre">{code}</pre>
      )}
    </div>
  );
}
