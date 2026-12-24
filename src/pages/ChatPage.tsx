// ===== หน้าแชท Haru AI v3 — สไตล์ Arena: จอต้อนรับใหญ่, Chat/Agent pill, เมนูงาน, Compare Mode,
// แนบไฟล์ PDF/ข้อความ, พูด-ฟังเสียง, Memory, แชร์เป็นการ์ดรูป, เอเจนต์แสดงสถานะสด =====
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, BookOpen, Bot, Brain, CircleStop, Columns2, Copy, Crown, Download, ExternalLink,
  Eye, FileJson, FileText, Globe, Image as ImageIcon, Info, MessageSquarePlus, MessageSquareText,
  Mic, Paperclip, RefreshCw, Settings2, Share2, SlidersHorizontal, Sparkles, Square, Trash2,
  Type, Volume2, VolumeX, Wrench, X, Zap,
} from 'lucide-react';
import type { AgentTraceLine, ChatMessage, CompareSide, GenParams, ProviderDef } from '../types';
import { DEFAULT_GEN_PARAMS } from '../types';
import { useVault, providerById, uid } from '../store';
import { useT } from '../i18n';
import { KEYLESS_PROVIDER } from '../providers';
import { chatStream, fetchKeylessModels, pollinationsImageUrl, testProviderKey, type Grounding } from '../api';
import { runGeminiAgentLoop } from '../agent/geminiAgent';
import type { AgentCtx } from '../agent/tools';
import { hapticOk, hapticTap, listenOnce, shareAsImage, speakText, speechInputSupported, stopSpeak } from '../haruFeatures';
import { ProviderMark } from '../components/icons';
import {
  Btn, Card, Field, Input, Modal, Select, Spinner, TextArea,
  copyText, downloadFile, useToast, type PageId,
} from '../components/ui';

type TaskKind = 'auto' | 'text' | 'search' | 'code' | 'image';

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
  const lang = useVault((s) => s.settings.lang);
  const memories = useVault((s) => s.memories);
  const addMemory = useVault((s) => s.addMemory);
  const bumpUsage = useVault((s) => s.bumpUsage);

  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRunSettings, setShowRunSettings] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [extraModels, setExtraModels] = useState<string[]>([]);
  const [stopInput, setStopInput] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = useState<{ name: string; text: string }[]>([]);
  const [pendingPdf, setPendingPdf] = useState<{ name: string; dataUrl: string } | null>(null);
  const [task, setTask] = useState<TaskKind>('auto');
  const [taskMenu, setTaskMenu] = useState(false);
  const [compareOn, setCompareOn] = useState(false);
  const [compareB, setCompareB] = useState<{ keyId: string; model: string }>({ keyId: '', model: '' });
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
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

  // ---------- ไฟล์แนบ: รูปภาพ / ไฟล์ข้อความ / PDF ----------
  const fileToDataUrl = (file: File, maxDim = 1024) =>
    new Promise<string>((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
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
    for (const f of Array.from(files).slice(0, 3)) {
      try {
        if (f.type.startsWith('image/')) {
          if (attachments.length < 2) {
            const u = await fileToDataUrl(f);
            setAttachments((a) => [...a, u].slice(0, 2));
          }
        } else if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
          if (provider?.kind === 'gemini') {
            const reader = new FileReader();
            reader.onload = () => setPendingPdf({ name: f.name, dataUrl: String(reader.result) });
            reader.readAsDataURL(f);
          } else {
            toast(t('ไฟล์ PDF ใช้ได้กับ Gemini — เลือกผู้ให้บริการ Gemini ก่อน หรือแนบเป็นไฟล์ข้อความแทน', 'PDF files work with Gemini — switch to a Gemini provider, or attach a text file instead'), 'error');
          }
        } else {
          const text = await f.text();
          setPendingFiles((p) => [...p, { name: f.name, text: text.slice(0, 30000) }].slice(0, 3));
        }
      } catch { /* ข้ามไฟล์ที่อ่านไม่ได้ */ }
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

  // ---------- Approve/Reject สำหรับ tool อันตราย ----------
  const askApprove = (toolName: string, argsJson: string) => {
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

  // ---------- ช่วยเหลือ compare ----------
  const setCompareSide = (convId: string, msgId: string, side: 'a' | 'b', patch: Partial<CompareSide>) => {
    const c = useVault.getState().conversations.find((x) => x.id === convId);
    const m = c?.messages.find((x) => x.id === msgId);
    if (!m?.compare) return;
    updateConvMessage(convId, msgId, { compare: { ...m.compare, [side]: { ...m.compare[side], ...patch } } });
  };
  const voteCompare = (msgId: string, side: 'a' | 'b') => {
    if (!conv) return;
    const c = useVault.getState().conversations.find((x) => x.id === conv.id);
    const m = c?.messages.find((x) => x.id === msgId);
    if (!m?.compare) return;
    updateConvMessage(conv.id, msgId, { compare: { ...m.compare, vote: side } });
    hapticOk();
    toast(t('บันทึกโหวตแล้ว — เลือกโมเดลที่ใช่สำหรับคุณ!', 'Vote saved — pick the model that works for you!'));
  };

  // ---------- Memory: ฉีดเข้า system prompt ----------
  const memorySystem = (): { role: 'system'; content: string }[] => {
    const st = useVault.getState();
    if (!st.memories.length) return [];
    return [{
      role: 'system',
      content: 'สิ่งที่ผู้ใช้ต้องการให้จำไว้ (ใช้ประกอบการตอบเสมอ):\n' + st.memories.map((m) => '- ' + m.text).join('\n'),
    }];
  };

  // ---------- ส่งข้อความ ----------
  const send = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || busy || !conv) return;
    hapticTap();
    if (conv.agentMode) return agentSend(text);
    if (!provider) { toast(t('เลือกผู้ให้บริการก่อน', 'Select a provider first'), 'error'); return; }
    if (compareOn) return compareSend(text);
    if (task === 'image') return imageSend(text);
    const model = conv.model.trim() || provider.models[0] || 'openai';

    if (!overrideText) setInput('');
    const imgs = overrideText ? [] : [...attachments];
    const files = overrideText ? [] : [...pendingFiles];
    const pdf = overrideText ? null : pendingPdf;
    setAttachments([]); setPendingFiles([]); setPendingPdf(null);

    let userContent = text;
    if (files.length) {
      userContent = files.map((f) => `เนื้อหาไฟล์ "${f.name}":\n\`\`\`\n${f.text}\n\`\`\``).join('\n\n') + '\n\n' + text;
    }
    const fileNames = [...files.map((f) => f.name), ...(pdf ? [pdf.name] : [])];
    const userMsg: ChatMessage = {
      id: uid(), role: 'user', content: text, ts: Date.now(),
      ...(imgs.length ? { images: imgs } : {}),
      ...(fileNames.length ? { fileNames } : {}),
    };
    pushConvMessage(conv.id, userMsg);
    if (conv.messages.filter((m) => m.role === 'user').length === 0) {
      updateConversation(conv.id, { title: text.slice(0, 40) });
    }
    const aiId = uid();
    pushConvMessage(conv.id, { id: aiId, role: 'assistant', content: '', model, providerName: provider.name, ts: Date.now() });
    setBusy(true);

    // ----- Smart Router ตามประเภทงาน -----
    let useModel = model;
    const gen: GenParams = { ...conv.params };
    const sysExtra: { role: 'system'; content: string }[] = [];
    if (task === 'search') {
      if (provider.kind === 'gemini') gen.groundSearch = true;
      else if (provider.keyless) useModel = 'searchgpt';
      else toast(t('งานค้นเว็บ: แนะนำเปิด Grounding ใน Run settings หรือใช้ Gemini/โหมดฟรี', 'Web search: enable Grounding in Run settings or use Gemini/free mode'), 'info');
    } else if (task === 'code') {
      sysExtra.push({ role: 'system', content: 'You are an expert programmer. Give correct, well-commented code with brief explanations in the user language.' });
      if (provider.keyless) useModel = 'qwen-coder';
    }

    const history = [...conv.messages, userMsg]
      .filter((m) => !m.error && m.content)
      .slice(-20)
      .map((m, idx, arr) => {
        const isLast = idx === arr.length - 1;
        if (isLast && m.role === 'user') {
          const baseText = userContent;
          if (pdf && provider.kind === 'gemini') {
            const mm = pdf.dataUrl.match(/^data:(.+?);base64,(.*)$/);
            if (mm) {
              return {
                role: m.role,
                content: [
                  { type: 'text', text: baseText },
                  { inlineData: { mimeType: mm[1], data: mm[2] } },
                  ...m.images?.map((u) => ({ type: 'image_url', image_url: { url: u } })) ?? [],
                ],
              };
            }
          }
          if (m.images?.length) {
            return { role: m.role, content: [{ type: 'text', text: baseText }, ...m.images.map((u) => ({ type: 'image_url', image_url: { url: u } }))] };
          }
          return { role: m.role, content: baseText };
        }
        return {
          role: m.role,
          content: m.images?.length
            ? [{ type: 'text', text: m.content }, ...m.images.map((u) => ({ type: 'image_url', image_url: { url: u } }))]
            : m.content,
        };
      });
    const messages = [
      ...(conv.systemPrompt.trim() ? [{ role: 'system' as const, content: conv.systemPrompt.trim() }] : []),
      ...memorySystem(),
      ...sysExtra,
      ...history,
    ];

    // ----- สตรีมแบบหน่วงเวลา (กันแล็ก: อัปเดต UI ทุก ~90ms ไม่ใช่ทุก token) -----
    let acc = '';
    let flushed = '';
    const timer = window.setInterval(() => {
      if (acc !== flushed) { flushed = acc; updateConvMessage(conv.id, aiId, { content: acc }); }
    }, 90);
    try {
      await chatStream(
        { provider, key: selectedKey ? getKeyValue(selectedKey.id) : '', baseUrl: selectedKey?.baseUrl, model: useModel, messages, gen },
        (d) => { acc += d; },
        (g: Grounding[]) => updateConvMessage(conv.id, aiId, { groundings: g }),
        (usedModel: string) => updateConvMessage(conv.id, aiId, { model: usedModel }),
      );
      window.clearInterval(timer);
      updateConvMessage(conv.id, aiId, { content: acc.trim() || t('(ไม่มีข้อความตอบกลับ)', '(empty response)') });
      bumpUsage(selectedKey?.id ?? 'free', acc.length);
      hapticOk();
      if (autoSpeak && acc.trim()) speakText(acc, lang === 'th' ? 'th-TH' : 'en-US');
    } catch (e) {
      window.clearInterval(timer);
      const msg = (e as Error).message;
      updateConvMessage(conv.id, aiId, { content: msg, error: true });
      if (/CORS|เชื่อมต่อไม่ได้/i.test(msg)) {
        toast(t('ถ้าติด CORS ลองใช้ Pollinations (ฟรีไม่ใช้คีย์) / OpenRouter / Groq / Gemini', 'If blocked by CORS, try Pollinations (free, keyless) / OpenRouter / Groq / Gemini'), 'info');
      }
    }
    setBusy(false);
  };

  // ---------- งานรูปภาพ: เจนภาพในแชทเลย ----------
  const imageSend = (text: string) => {
    if (!conv) return;
    setInput('');
    pushConvMessage(conv.id, { id: uid(), role: 'user', content: text, ts: Date.now() });
    const url = pollinationsImageUrl(text, { width: 1024, height: 1024, model: 'flux' });
    pushConvMessage(conv.id, { id: uid(), role: 'assistant', content: t('เจนภาพให้แล้วครับ — แตะที่รูปเพื่อดาวน์โหลด', 'Here is your image — tap to download'), imageUrl: url, model: 'flux (Pollinations)', providerName: 'Haru Image', ts: Date.now() });
    hapticOk();
  };

  // ---------- Compare Mode: ยิง 2 โมเดลพร้อมกัน ----------
  const compareSend = async (text: string) => {
    if (!conv || !provider) return;
    const modelA = conv.model.trim() || provider.models[0] || 'openai';
    let provB: ProviderDef | undefined; let keyBVal = ''; let baseUrlB: string | undefined; let modelB = compareB.model.trim();
    if (compareB.keyId === '') {
      provB = KEYLESS_PROVIDER; modelB = modelB || 'openai';
    } else {
      const k = keys.find((x) => x.id === compareB.keyId);
      if (k) { provB = providerById(k.providerId, customProviders); keyBVal = getKeyValue(k.id); baseUrlB = k.baseUrl; modelB = modelB || provB?.models[0] || ''; }
    }
    if (!provB) { toast(t('เลือกโมเดลฝั่ง B ก่อน', 'Choose model B first'), 'error'); return; }
    setInput('');
    const userMsg: ChatMessage = { id: uid(), role: 'user', content: text, ts: Date.now() };
    pushConvMessage(conv.id, userMsg);
    if (conv.messages.filter((m) => m.role === 'user').length === 0) updateConversation(conv.id, { title: '⚔ ' + text.slice(0, 38) });
    const aiId = uid();
    pushConvMessage(conv.id, {
      id: aiId, role: 'assistant', content: '', ts: Date.now(),
      compare: { a: { label: provider.name, model: modelA, text: '' }, b: { label: provB.name, model: modelB, text: '' } },
    });
    setBusy(true);
    const history = [...conv.messages, userMsg].filter((m) => !m.error && m.content).slice(-10).map((m) => ({ role: m.role, content: m.content }));
    const msgs = [
      ...(conv.systemPrompt.trim() ? [{ role: 'system' as const, content: conv.systemPrompt.trim() }] : []),
      ...memorySystem(),
      ...history,
    ];
    const runSide = async (side: 'a' | 'b', p: ProviderDef, key: string, baseUrl: string | undefined, m: string, keyIdForUsage: string) => {
      let acc = '';
      let flushed = '';
      const timer = window.setInterval(() => {
        if (acc !== flushed) { flushed = acc; setCompareSide(conv.id, aiId, side, { text: acc }); }
      }, 120);
      try {
        await chatStream({ provider: p, key, baseUrl, model: m, messages: msgs, gen: conv.params }, (d) => { acc += d; });
        window.clearInterval(timer);
        setCompareSide(conv.id, aiId, side, { text: acc.trim() || t('(ไม่มีข้อความตอบกลับ)', '(empty response)') });
        bumpUsage(keyIdForUsage, acc.length);
      } catch (e) {
        window.clearInterval(timer);
        setCompareSide(conv.id, aiId, side, { text: acc || (e as Error).message, error: true });
      }
    };
    await Promise.all([
      runSide('a', provider, selectedKey ? getKeyValue(selectedKey.id) : '', selectedKey?.baseUrl, modelA, selectedKey?.id ?? 'free'),
      runSide('b', provB, keyBVal, baseUrlB, modelB, compareB.keyId || 'free'),
    ]);
    hapticOk();
    setBusy(false);
  };

  // ---------- โหมดเอเจนต์ ----------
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
          (conv.systemPrompt.trim() ? conv.systemPrompt.trim() + '\n\n' : '') +
          (st.memories.length ? 'สิ่งที่ผู้ใช้ต้องการให้จำไว้:\n' + st.memories.map((m) => '- ' + m.text).join('\n') + '\n\n' : '') +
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
      else { bumpUsage(gkey.id, r.answer.length); hapticOk(); if (autoSpeak) speakText(r.answer, lang === 'th' ? 'th-TH' : 'en-US'); }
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

  // ---------- เสียง: พูดแทนพิมพ์ ----------
  const micInput = async () => {
    if (listening) return;
    try {
      setListening(true);
      const text = await listenOnce(lang === 'th' ? 'th-TH' : 'en-US');
      if (text) setInput((v) => (v ? v + ' ' : '') + text);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setListening(false);
  };

  const regenerate = () => {
    if (!conv || busy) return;
    const lastUser = [...conv.messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    const msgs = conv.messages.slice(0, conv.messages.lastIndexOf(lastUser) + 1).filter((m) => m.id !== conv.messages[conv.messages.length - 1]?.id || m.role === 'user');
    updateConversation(conv.id, { messages: msgs });
    setTimeout(() => send(lastUser.content), 50);
  };

  const exportMd = () => {
    if (!conv) return;
    const md = `# ${conv.title}\n\n` + conv.messages.map((m) => `## ${m.role === 'user' ? 'คุณ' : 'AI'}${m.model ? ` (${m.model})` : ''}\n\n${m.content}`).join('\n\n');
    downloadFile(`${(conv.title || 'chat').replace(/[^\w\u0E00-\u0E7F -]/g, '').slice(0, 40) || 'chat'}.md`, md, 'text/markdown');
  };

  // ---------- จัดกลุ่มบทสนทนาตามวัน (hooks ต้องมาก่อน early return เสมอ) ----------
  const groupedConvs = useMemo(() => {
    const dayLabel = (ts: number) => {
      const d = new Date(ts); const now = new Date();
      const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
      const diff = (startOf(now) - startOf(d)) / 86400000;
      if (diff <= 0) return lang === 'th' ? 'วันนี้' : 'Today';
      if (diff === 1) return lang === 'th' ? 'เมื่อวาน' : 'Yesterday';
      return lang === 'th' ? 'ก่อนหน้านี้' : 'Earlier';
    };
    const groups: { label: string; items: typeof conversations }[] = [];
    for (const c of conversations) {
      const ts = c.messages[c.messages.length - 1]?.ts ?? c.updatedAt ?? c.createdAt;
      const label = dayLabel(ts);
      const g = groups.find((x) => x.label === label);
      if (g) g.items.push(c); else groups.push({ label, items: [c] });
    }
    return groups;
  }, [conversations, lang]);

  if (!conv) return null;

  const TASKS: { id: TaskKind; icon: React.ReactNode; label: string; desc: string }[] = [
    { id: 'auto', icon: <Zap size={14} />, label: 'Auto', desc: t('เลือกให้เหมาะกับงานอัตโนมัติ', 'Auto-routes your task') },
    { id: 'text', icon: <Type size={14} />, label: t('ข้อความ', 'Text'), desc: t('แชททั่วไปกับโมเดล', 'Chat with the model') },
    { id: 'search', icon: <Globe size={14} />, label: t('ค้นเว็บ', 'Web search'), desc: t('ค้นข้อมูลจากเว็บก่อนตอบ', 'Search the web first') },
    { id: 'code', icon: <FileJson size={14} />, label: t('โค้ด', 'Code'), desc: t('เขียนโปรแกรมโดยเฉพาะ', 'Generate code') },
    { id: 'image', icon: <ImageIcon size={14} />, label: t('รูปภาพ', 'Image'), desc: t('เจนภาพจากข้อความ (ฟรี)', 'Text-to-image (free)') },
  ];
  const currentTask = TASKS.find((x) => x.id === task)!;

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
      <ToggleRow icon={autoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />} label={t('อ่านคำตอบออกเสียงอัตโนมัติ', 'Read answers aloud')} desc={t('ให้ฮารุพูดคำตอบให้ฟังทันที', 'Haru speaks every answer automatically')} checked={autoSpeak} onChange={(v) => { setAutoSpeak(v); if (!v) stopSpeak(); }} />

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
      {/* ===== รายการบทสนทนา จัดกลุ่มตามวัน ===== */}
      <div className="space-y-2">
        <Btn onClick={() => newConversation({ keyId: conv.keyId, model: conv.model, systemPrompt: conv.systemPrompt, params: conv.params, agentMode: conv.agentMode })} className="w-full" small>
          <MessageSquarePlus size={14} /> {t('แชทใหม่', 'New chat')}
        </Btn>
        <div className="lg:space-y-2.5 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1">
          {groupedConvs.map((g) => (
            <div key={g.label} className="shrink-0 lg:w-full flex lg:flex-col gap-1.5">
              <div className="hidden lg:block text-[10px] font-semibold px-1 uppercase tracking-wide" style={{ color: 'var(--text2)' }}>{g.label}</div>
              {g.items.map((c) => (
                <button
                  key={c.id}
                  onClick={() => useVault.setState({ activeConvId: c.id })}
                  className={`shrink-0 lg:w-full text-left rounded-xl px-3 py-2 text-xs transition flex items-center gap-2 ${c.id === conv.id ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
                >
                  <span className="truncate flex-1 max-w-40 lg:max-w-none flex items-center gap-1">
                    {c.agentMode ? <Bot size={11} className="shrink-0" /> : null}
                    {c.title.startsWith('⚔') ? <Columns2 size={11} className="shrink-0" /> : null}
                    {c.title}
                  </span>
                  {c.id === conv.id && conversations.length > 1 && (
                    <span onClick={(e) => { e.stopPropagation(); deleteConversation(c.id); }} className="opacity-70 hover:opacity-100">
                      <Trash2 size={12} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="hidden lg:block">
          <Btn small variant="soft" className="w-full" onClick={() => setShowRunSettings(true)}>
            <Settings2 size={13} /> Run settings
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
              {compareOn && <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: 'color-mix(in srgb, var(--acc2) 20%, transparent)', color: 'var(--acc2)' }}>COMPARE</span>}
            </div>
            <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text2)' }}>
              {conv.agentMode ? (conv.model.trim() || agentCfg.model || 'gemini-helium') : conv.model || provider?.models[0] || '—'}
            </div>
          </div>
          <Btn small variant="ghost" onClick={exportMd} title={t('ส่งออกแชทเป็น Markdown', 'Export chat as Markdown')}><Download size={13} /></Btn>
          <Btn small variant="ghost" onClick={regenerate} title={t('ตอบใหม่', 'Regenerate')} disabled={busy}><RefreshCw size={13} /></Btn>
          <Btn small variant="soft" className="xl:hidden" onClick={() => setShowRunSettings(true)}>
            <Settings2 size={13} /> {t('ตั้งค่า', 'Settings')}
          </Btn>
        </Card>

        {/* ===== จอแชท ===== */}
        <Card className="p-4 min-h-[46vh] max-h-[58vh] overflow-y-auto space-y-3">
          {conv.messages.length === 0 && (
            <div className="py-10 text-center">
              <img src="./img/haru-hello.png" alt="Haru" className="w-36 h-36 mx-auto floaty mb-3" />
              <div className="text-2xl font-bold leading-snug">
                {t('วันนี้อยากให้ฮารุทำอะไรดี?', 'What would you like Haru to do?')}
              </div>
              <div className="text-xs mt-2 max-w-md mx-auto" style={{ color: 'var(--text2)' }}>
                {conv.agentMode
                  ? t('โหมดเอเจนต์เปิดอยู่ — สั่งงานที่ต้องใช้เครื่องมือได้เลย เช่น "คำนวณ 15% ของ 2450 แล้วบันทึกลงโน้ต"', 'Agent mode is on — try a tool task like "calculate 15% of 2450 and save it to a note"')
                  : t(`พิมพ์ พูด แนบไฟล์หรือรูปได้เต็มที่ — ตอนนี้ใช้ ${provider?.name ?? ''} ${provider?.keyless ? '(ฟรี ไม่ต้องใช้คีย์)' : ''}`, `Type, speak, attach files or images — currently using ${provider?.name ?? ''} ${provider?.keyless ? '(free, no key needed)' : ''}`)}
              </div>
              <div className="flex flex-wrap gap-2 justify-center mt-5 max-w-lg mx-auto">
                {(conv.agentMode
                  ? [t('คำนวณ (1234*56)+789 แล้วบันทึกลงโน้ตชื่อ ยอดรวม', 'Calculate (1234*56)+789 and save to a note named total'), t('ขอดู repo GitHub ของฉันหน่อย', 'List my GitHub repositories'), t('สรุปโน้ตทั้งหมดของฉัน', 'Summarize all my notes')]
                  : [t('อธิบาย quantum computing ง่าย ๆ', 'Explain quantum computing simply'), t('เขียนเว็บ HTML นับถอยหลัง', 'Write an HTML countdown page'), t('แต่งกลอนไทยเกี่ยวกับฤดูฝน', 'Write a Thai poem about the rainy season'), t('วางแผนเที่ยวเชียงใหม่ 3 วัน', 'Plan a 3-day Chiang Mai trip')]
                ).map((q) => (
                  <button key={q} onClick={() => send(q)} className="glass rounded-2xl px-3.5 py-2 text-xs hover:border-[var(--acc1)] transition lift">{q}</button>
                ))}
              </div>
            </div>
          )}
          {conv.messages.map((m) => (
            <MessageBubble key={m.id} m={m} busy={busy} onVote={voteCompare} onRemember={(text) => { addMemory(text); toast(t('ฮารุจำให้แล้ว — ใช้ทุกแชทจากนี้ไป', 'Haru will remember this in every chat')); }} />
          ))}
          <div ref={bottomRef} />
        </Card>

        {/* ===== พื้นที่พิมพ์สไตล์ Arena ===== */}
        <div className="space-y-2">
          {(attachments.length > 0 || pendingFiles.length > 0 || pendingPdf) && (
            <div className="flex gap-2 flex-wrap items-center">
              {attachments.map((u, i) => (
                <div key={i} className="relative">
                  <img src={u} alt="" className="w-14 h-14 rounded-xl object-cover" style={{ border: '1px solid var(--border)' }} />
                  <button onClick={() => setAttachments(attachments.filter((_, j) => j !== i))} className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center">
                    <X size={11} />
                  </button>
                </div>
              ))}
              {pendingFiles.map((f, i) => (
                <span key={i} className="glass rounded-xl px-2.5 py-1.5 text-[11px] flex items-center gap-1.5">
                  <FileText size={12} style={{ color: 'var(--acc2)' }} /> {f.name}
                  <button onClick={() => setPendingFiles(pendingFiles.filter((_, j) => j !== i))}><X size={11} /></button>
                </span>
              ))}
              {pendingPdf && (
                <span className="glass rounded-xl px-2.5 py-1.5 text-[11px] flex items-center gap-1.5">
                  <FileText size={12} style={{ color: 'var(--warn)' }} /> {pendingPdf.name} (PDF)
                  <button onClick={() => setPendingPdf(null)}><X size={11} /></button>
                </span>
              )}
            </div>
          )}

          {/* โหมด Chat / Agent + Compare */}
          <div className="flex items-center justify-center gap-1.5">
            <div className="glass rounded-full p-1 flex items-center gap-1">
              <button
                onClick={() => updateConversation(conv.id, { agentMode: false })}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1.5 ${!conv.agentMode ? 'btn-grad' : ''}`}
                style={conv.agentMode ? { color: 'var(--text2)' } : undefined}
              >
                <MessageSquareText size={13} /> {t('แชท', 'Chat')}
              </button>
              <button
                onClick={() => updateConversation(conv.id, { agentMode: true })}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1.5 ${conv.agentMode ? 'btn-grad' : ''}`}
                style={!conv.agentMode ? { color: 'var(--text2)' } : undefined}
              >
                <Bot size={13} /> {t('เอเจนต์', 'Agent')}
              </button>
            </div>
            <button
              onClick={() => { setCompareOn(!compareOn); }}
              className={`glass rounded-full px-3.5 py-2 text-xs font-medium transition flex items-center gap-1.5 ${compareOn ? '!border-[var(--acc2)]' : ''}`}
              style={compareOn ? { color: 'var(--acc2)' } : { color: 'var(--text2)' }}
              title={t('เทียบ 2 โมเดลพร้อมกัน', 'Compare 2 models side by side')}
            >
              <Columns2 size={13} /> {t('เทียบโมเดล', 'Compare')}
            </button>
          </div>

          {/* ตั้งค่า Compare B */}
          {compareOn && !conv.agentMode && (
            <div className="glass rounded-2xl p-3 flex flex-wrap items-end gap-2 text-xs">
              <div className="text-[11px] w-full" style={{ color: 'var(--text2)' }}>
                {t('ฝั่ง A =', 'Side A =')} <b>{provider?.name} · {conv.model || provider?.models[0]}</b> {t('(ปัจจุบัน) — เลือกฝั่ง B:', '(current) — pick side B:')}
              </div>
              <Select value={compareB.keyId} onChange={(e) => setCompareB({ ...compareB, keyId: e.target.value })} className="!w-auto !text-xs flex-1 min-w-40">
                <option value="">{KEYLESS_PROVIDER.name} ({t('ฟรี', 'free')})</option>
                {keys.map((k) => {
                  const p = providerById(k.providerId, customProviders);
                  return <option key={k.id} value={k.id}>{k.label} · {p?.name}</option>;
                })}
              </Select>
              <Input value={compareB.model} onChange={(e) => setCompareB({ ...compareB, model: e.target.value })} placeholder={t('โมเดล B (ว่าง = ค่าเริ่มต้น)', 'Model B (empty = default)')} className="!text-xs font-mono flex-1 min-w-40" />
            </div>
          )}

          {/* ช่องพิมพ์ใหญ่ */}
          <div className="glass rounded-3xl p-2.5" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-end gap-1.5">
              <input ref={fileRef} type="file" accept="image/*,.txt,.md,.csv,.json,.js,.ts,.tsx,.py,.html,.css,.log,.pdf" multiple className="hidden" onChange={(e) => { onPickFiles(e.target.files); e.target.value = ''; }} />
              {!conv.agentMode && (
                <Btn variant="ghost" onClick={() => fileRef.current?.click()} className="!px-2.5 !py-2.5" title={t('แนบรูป/ไฟล์/PDF', 'Attach images/files/PDF')}>
                  <Paperclip size={17} />
                </Btn>
              )}
              {!conv.agentMode && speechInputSupported() && (
                <Btn variant="ghost" onClick={micInput} className={`!px-2.5 !py-2.5 ${listening ? 'animate-pulse' : ''}`} title={t('พูดแทนพิมพ์', 'Voice input')}>
                  <Mic size={17} style={listening ? { color: 'var(--err)' } : undefined} />
                </Btn>
              )}
              <TextArea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder={
                  listening ? t('กำลังฟังอยู่... พูดได้เลย', 'Listening... speak now')
                  : conv.agentMode ? t('สั่งงานเอเจนต์ฮารุ... (มีปุ่มหยุดระหว่างทำงาน)', 'Give the Haru agent a task... (stop button while running)')
                  : compareOn ? t('พิมพ์คำถามเดียว แล้วฮารุจะถาม 2 โมเดลให้พร้อมกัน...', 'Ask once — Haru asks 2 models at the same time...')
                  : t('ถามอะไรก็ได้กับฮารุ... (Enter ส่ง)', 'Ask Haru anything... (Enter to send)')
                }
                className="flex-1 resize-none !bg-transparent !border-0 !shadow-none !text-[15px] !py-2.5"
              />
              {busy && conv.agentMode ? (
                <Btn variant="danger" onClick={stopAgent} className="!px-4 !py-2.5" title={t('หยุดเอเจนต์', 'Stop agent')}>
                  <CircleStop size={16} />
                </Btn>
              ) : busy ? (
                <Btn variant="ghost" disabled className="!px-4 !py-2.5"><Spinner size={16} /></Btn>
              ) : (
                <Btn onClick={() => send()} disabled={!input.trim() && attachments.length === 0} className="!px-4 !py-2.5 !rounded-2xl">
                  <Sparkles size={16} />
                </Btn>
              )}
            </div>
            {/* แถวล่างในช่องพิมพ์: เมนูงาน + โมเดล */}
            <div className="flex items-center justify-between mt-1.5 px-1 relative">
              <div className="relative">
                <button onClick={() => setTaskMenu(!taskMenu)} className="flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-full hover:bg-white/5 transition" style={{ color: task === 'auto' ? 'var(--text2)' : 'var(--acc2)' }}>
                  {currentTask.icon} {currentTask.label}
                </button>
                {taskMenu && (
                  <div className="absolute bottom-full mb-2 left-0 w-60 rounded-2xl p-1.5 z-30 shadow-2xl" style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}>
                    {TASKS.map((x) => (
                      <button
                        key={x.id}
                        onClick={() => { setTask(x.id); setTaskMenu(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition ${task === x.id ? 'btn-grad' : 'hover:bg-white/5'}`}
                      >
                        <span className="shrink-0">{x.icon}</span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold">{x.label}</span>
                          <span className="block text-[10px] opacity-70">{x.desc}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={() => setShowRunSettings(true)} className="text-[11px] font-mono flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-white/5 transition" style={{ color: 'var(--text2)' }}>
                {conv.agentMode ? (conv.model.trim() || agentCfg.model || 'gemini-helium') : conv.model || provider?.models[0] || '—'}
                <SlidersHorizontal size={11} />
              </button>
            </div>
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

// ---------- ข้อความ ----------
function MessageBubble({ m, busy, onVote, onRemember }: { m: ChatMessage; busy: boolean; onVote: (id: string, side: 'a' | 'b') => void; onRemember: (text: string) => void }) {
  const t = useT();
  const toast = useToast();
  const lang = useVault((s) => s.settings.lang);

  if (m.role === 'user') {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end group">
        <div className="max-w-[85%] rounded-2xl px-4 py-3 text-[15px] btn-grad">
          {m.images && m.images.length > 0 && (
            <div className="flex gap-1.5 mb-1.5 flex-wrap justify-end">
              {m.images.map((u, i) => (
                <img key={i} src={u} alt="" className="w-24 h-24 rounded-xl object-cover" />
              ))}
            </div>
          )}
          {m.fileNames && m.fileNames.length > 0 && (
            <div className="flex gap-1.5 mb-1 flex-wrap justify-end">
              {m.fileNames.map((n, i) => (
                <span key={i} className="bg-white/20 rounded-lg px-2 py-0.5 text-[10px] flex items-center gap-1"><FileText size={10} /> {n}</span>
              ))}
            </div>
          )}
          <span className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</span>
          <button
            onClick={() => onRemember(m.content)}
            className="block ml-auto mt-1 opacity-0 group-hover:opacity-70 hover:!opacity-100 transition"
            title={t('ให้ฮารุจำข้อความนี้', 'Let Haru remember this')}
          >
            <Brain size={12} />
          </button>
        </div>
      </motion.div>
    );
  }

  // ----- ข้อความเปรียบเทียบ 2 โมเดล -----
  if (m.compare) {
    const side = (s: 'a' | 'b', data: CompareSide) => (
      <div className="rounded-2xl p-3 min-w-0 flex flex-col gap-1.5" style={{ background: 'var(--card)', border: `1px solid ${m.compare!.vote === s ? 'var(--acc2)' : 'var(--border)'}` }}>
        <div className="flex items-center gap-1.5 text-[11px]">
          <b className="truncate">{data.label}</b>
          <span className="font-mono truncate" style={{ color: 'var(--text2)' }}>{data.model}</span>
          {m.compare!.vote === s && <Crown size={13} style={{ color: 'var(--warn)' }} className="shrink-0" />}
        </div>
        <div className={`text-[13px] leading-relaxed min-h-[2rem] ${data.error ? 'text-red-300' : ''}`}>
          {data.text ? <RichContent text={data.text} /> : <span className="cursor-blink">▌</span>}
        </div>
        {!busy && data.text && !data.error && (
          <Btn small variant={m.compare!.vote === s ? 'primary' : 'ghost'} onClick={() => onVote(m.id, s)}>
            <Crown size={12} /> {m.compare!.vote === s ? t('คุณเลือกตัวนี้', 'Your pick') : t('เลือกตัวนี้', 'Pick this one')}
          </Btn>
        )}
      </div>
    );
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
        <div className="w-8 h-8 rounded-xl glass flex items-center justify-center shrink-0"><Columns2 size={15} style={{ color: 'var(--acc2)' }} /></div>
        <div className="flex-1 min-w-0">
          <div className="text-[11px] mb-1.5 font-semibold" style={{ color: 'var(--text2)' }}>{t('ผลเทียบ 2 โมเดล — โหวตตัวที่ชอบ', 'Model showdown — vote for your favorite')}</div>
          <div className="grid sm:grid-cols-2 gap-2">
            {side('a', m.compare.a)}
            {side('b', m.compare.b)}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
      <div className="w-8 h-8 rounded-xl glass flex items-center justify-center shrink-0 overflow-hidden">
        {m.agentTrace ? <Bot size={15} style={{ color: 'var(--acc2)' }} /> : <img src="./img/app-icon.png" alt="" className="w-8 h-8 rounded-xl object-cover" />}
      </div>
      <div className={`max-w-[88%] min-w-0 rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${m.error ? 'border border-red-400/50 text-red-300' : ''}`} style={{ background: 'var(--card-solid)', border: m.error ? undefined : '1px solid var(--border)' }}>
        {m.agentTrace && m.agentTrace.length > 0 && <TraceLines trace={m.agentTrace} />}
        {m.imageUrl && (
          <a href={m.imageUrl} target="_blank" rel="noreferrer" className="block mb-2">
            <img src={m.imageUrl} alt="" className="rounded-xl max-w-full w-80" loading="lazy" />
          </a>
        )}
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
          <div className="flex items-center gap-2.5 mt-2 opacity-60">
            <span className="text-[10px] font-mono truncate">{m.model}</span>
            <button onClick={() => { copyText(m.content); hapticOk(); }} className="hover:opacity-100" title={t('คัดลอก', 'Copy')}><Copy size={13} /></button>
            <button onClick={() => { speakText(m.content, lang === 'th' ? 'th-TH' : 'en-US'); }} className="hover:opacity-100" title={t('อ่านออกเสียง', 'Read aloud')}><Volume2 size={13} /></button>
            <button onClick={async () => { const r = await shareAsImage(m.content); toast(r === 'shared' ? t('แชร์แล้ว', 'Shared') : t('บันทึกเป็นรูปภาพแล้ว', 'Saved as image')); }} className="hover:opacity-100" title={t('แชร์เป็นการ์ดรูปภาพ', 'Share as image card')}><Share2 size={13} /></button>
            <button onClick={() => onRemember(m.content.slice(0, 200))} className="hover:opacity-100" title={t('ให้ฮารุจำข้อความนี้', 'Let Haru remember this')}><Brain size={13} /></button>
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
