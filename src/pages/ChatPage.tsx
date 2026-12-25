// ===== หน้าแชท Haru AI v4.0 — เต็มจอสุด ๆ สไตล์ Antigravity:
// ไม่มีการ์ดด้านบน, ปุ่ม Agent ▾ / Model ▾ / Connections ข้างล่างช่องพิมพ์,
// เลือกเอเจนต์เป็นการ์ดสวย ๆ, โหมดรันถามก่อน/อัตโนมัติ, เมนูแนบไฟล์ bottom sheet,
// ข้อความยาวพับเป็นชิป Text, โชว์ token/วิ, บีบอัดรูปอัตโนมัติ, ส่งต่อเมื่อพลาด =====
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle, BookmarkPlus, BookOpen, Bot, Brain, Camera, Check, ChevronDown, ChevronLeft, ChevronUp, CircleStop, Columns2, Copy,
  Crown, Download, ExternalLink, Eye, FileJson, FileText, FolderOpen, GitBranch, Globe, Hash, Image as ImageIcon,
  Info, Layers, MessageSquarePlus, MessageSquareText, Mic, Moon, Paperclip, Pencil, Plug, RefreshCw, Search, Settings2,
  CheckCheck, KeyRound, Share2, SlidersHorizontal, Sparkles, Sun, Sunset, Trash2, Type, Volume2, VolumeX, Wrench, X, Zap,
} from 'lucide-react';
import { Highlight, themes } from 'prism-react-renderer';
import type { AgentTraceLine, ChatMessage, CompareSide, GenParams, ProviderDef } from '../types';
import { DEFAULT_GEN_PARAMS } from '../types';
import { useVault, providerById, uid } from '../store';
import { useT } from '../i18n';
import { KEYLESS_PROVIDER } from '../providers';
import { chatStream, fetchKeylessModels, ghBranches, ghRepos, pollinationsImageUrl, testProviderKey, type Grounding } from '../api';
import CreateRepoModal from '../components/CreateRepoModal';
import GitHubConnect from '../components/GitHubConnect';
import { runGeminiAgentLoop, type AgentEvent } from '../agent/geminiAgent';
import { runOpenAIAgentLoop } from '../agent/openaiAgent';
import { AGENT_TOOLS, executeToolByName, type AgentCtx } from '../agent/tools';
import { hapticOk, hapticTap, listenOnce, shareAsImage, speakText, speechInputSupported, stopSpeak } from '../haruFeatures';
import { ProviderMark } from '../components/icons';
import {
  Btn, Card, ConfirmBtn, Field, Input, Modal, Select, Spinner, TextArea,
  copyText, downloadFile, useToast, type PageId,
} from '../components/ui';

type TaskKind = 'auto' | 'text' | 'search' | 'code' | 'image';

// ตัดบริบทเก่าอัตโนมัติ — คุมไม่ให้แชทยาว ๆ อืด (เก็บ ~24 ข้อความล่าสุด และไม่เกิน ~24k ตัวอักษร)
function trimHistory<T extends { content: unknown }>(list: T[]): T[] {
  const out: T[] = [];
  let chars = 0;
  for (let i = list.length - 1; i >= 0 && out.length < 24; i--) {
    const len = typeof list[i].content === 'string' ? (list[i].content as string).length : 500;
    if (chars + len > 24000 && out.length > 2) break;
    chars += len;
    out.unshift(list[i]);
  }
  return out;
}

export default function ChatPage({ go }: { go: (p: PageId) => void }) {
  const t = useT();
  const toast = useToast();
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const conversations = useVault((s) => s.conversations);
  const activeConvId = useVault((s) => s.activeConvId);
  const newConversation = useVault((s) => s.newConversation);
  const updateConversation = useVault((s) => s.updateConversation);
  const pushConvMessage = useVault((s) => s.pushConvMessage);
  const updateConvMessage = useVault((s) => s.updateConvMessage);
  const getKeyValue = useVault((s) => s.getKeyValue);
  const agentCfg = useVault((s) => s.settings.agent);
  const lang = useVault((s) => s.settings.lang);
  const memories = useVault((s) => s.memories);
  const addMemory = useVault((s) => s.addMemory);
  const bumpUsage = useVault((s) => s.bumpUsage);
  const agentDefs = useVault((s) => s.agents);
  const mcpServers = useVault((s) => s.mcpServers);
  const pluginInstances = useVault((s) => s.pluginInstances);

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
  const [compareOn, setCompareOn] = useState(false);
  const [compareB, setCompareB] = useState<{ keyId: string; model: string }>({ keyId: '', model: '' });
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [agentPickerOpen, setAgentPickerOpen] = useState(false);
  const [agentSheetOpen, setAgentSheetOpen] = useState(false);
  const [modelSheetOpen, setModelSheetOpen] = useState(false);
  const [connSheetOpen, setConnSheetOpen] = useState(false);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [lastFailedText, setLastFailedText] = useState('');
  const [editTarget, setEditTarget] = useState<string | null>(null); // กำลังแก้ไขข้อความเก่า (แทนที่แล้วตอบใหม่)
  const [repoSheetOpen, setRepoSheetOpen] = useState(false);
  const [repoStep, setRepoStep] = useState<'repo' | 'branch'>('repo');
  const [ghRepoList, setGhRepoList] = useState<{ full_name: string; name: string; owner: { login: string }; private: boolean; stargazers_count: number; default_branch: string; description?: string }[] | null>(null);
  const [ghRepoSearch, setGhRepoSearch] = useState('');
  const [ghBranchList, setGhBranchList] = useState<string[] | null>(null);
  const [ghBusy, setGhBusy] = useState(false);
  const [pendingRepo, setPendingRepo] = useState<{ owner: string; repo: string; branch: string } | null>(null);
  const [createRepoOpen, setCreateRepoOpen] = useState(false);
  const [limitOffer, setLimitOffer] = useState<{ text: string; fallbackLabel: string } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [matchIdx, setMatchIdx] = useState(0);
  const [hiId, setHiId] = useState<string | null>(null);
  const [promptSheetOpen, setPromptSheetOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const anyFileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [approveReq, setApproveReq] = useState<{ tool: string; args: string } | null>(null);
  const [ghFixOpen, setGhFixOpen] = useState(false); // modal แก้สิทธิ์ token GitHub จากในแชท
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
  const selectedAgentDef = conv ? agentDefs.find((a) => a.id === conv.agentDefId) : undefined;

  const modelOptions = useMemo(() => {
    if (!provider) return [];
    return [...new Set([...(selectedKey?.models ?? []), ...provider.models]), ...extraModels];
  }, [provider, selectedKey, extraModels]);

  useEffect(() => {
    const el = bottomRef.current;
    if (!el) return;
    const scroller = el.parentElement; // กล่องแชทที่เลื่อนได้
    if (!scroller) return;
    const nearBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 260;
    if (nearBottom) el.scrollIntoView({ behavior: busy ? 'auto' : 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv?.messages.length, conv?.messages[conv.messages.length - 1]?.content, conv?.messages[conv.messages.length - 1]?.agentTrace?.length]);

  // เปิดแอปปุ๊บ โฟกัสช่องพิมพ์ให้เลย พิมพ์ได้ทันที
  useEffect(() => {
    const tm = window.setTimeout(() => inputRef.current?.focus(), 350);
    return () => window.clearTimeout(tm);
  }, []);

  // ---------- ไฟล์แนบ: บีบอัดรูปอัตโนมัติ / ไฟล์ข้อความ / PDF ----------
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
        resolve(canvas.toDataURL('image/jpeg', 0.82)); // บีบอัด ส่งไว ประหยัดเน็ต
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
        try { localStorage.setItem('haru.modelsCache.free', JSON.stringify(list.map((m) => m.id))); } catch { /* */ }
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
      try { localStorage.setItem(`haru.modelsCache.${provider.id}`, JSON.stringify(r.models.slice(0, 200))); } catch { /* */ }
      if (!conv.model) updateConversation(conv.id, { model: r.models[0] });
      toast(t(`ดึงโมเดลได้ ${r.models.length} ตัว`, `Fetched ${r.models.length} models`));
    } else {
      toast(r.message, 'error');
    }
    setFetchingModels(false);
  };

  // ใช้รายชื่อโมเดลที่แคชไว้ — เปิดเมนูปุ๊บมาปั๊บไม่ต้องรอโหลด
  useEffect(() => {
    if (!provider) return;
    try {
      const raw = localStorage.getItem(`haru.modelsCache.${provider.keyless ? 'free' : provider.id}`);
      if (raw) setExtraModels(JSON.parse(raw) as string[]);
    } catch { /* */ }
  }, [provider?.id, provider?.keyless]);

  // ---------- Approve/Reject สำหรับ tool อันตราย ----------
  const askApprove = (toolName: string, argsJson: string) => {
    // ผู้ใช้เคยกด "อนุญาตเสมอ" ไว้ → ผ่านทันทีไม่ต้องถาม
    if ((useVault.getState().settings.alwaysAllowTools ?? []).includes(toolName)) return Promise.resolve(true);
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
  const voteCompare = useCallback((msgId: string, side: 'a' | 'b') => {
    const st = useVault.getState();
    const c = st.conversations.find((x) => x.id === st.activeConvId) ?? st.conversations[0];
    if (!c) return;
    const m = c.messages.find((x) => x.id === msgId);
    if (!m?.compare) return;
    updateConvMessage(c.id, msgId, { compare: { ...m.compare, vote: side } });
    hapticOk();
    toast(t('บันทึกโหวตแล้ว — เลือกโมเดลที่ใช่สำหรับคุณ!', 'Vote saved — pick the model that works for you!'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  const send = async (overrideText?: string, opts?: { forceFallback?: boolean }) => {
    const text = (overrideText ?? input).trim();
    // ----- พิมพ์ "อนุญาต/ทำเลย" หรือ "ไม่อนุญาต" ในแชท ขณะมีคำขออนุมัติเครื่องมือค้าง → นับเป็นคำตอบได้เลย -----
    if (approveReq && text && conv && /^(อนุญาต|อนุมัติ|เอาเลย|ทำเลย|ไปเลย|yes|y|ok|okay|approve)\s*[.!]?\s*$/i.test(text)) {
      if (!overrideText) setInput('');
      pushConvMessage(conv.id, { id: uid(), role: 'user', content: text, ts: Date.now() });
      answerApprove(true);
      toast(t('อนุมัติแล้ว — ฮารุทำงานต่อทันที', 'Approved — Haru continues'), 'success');
      return;
    }
    if (approveReq && text && conv && /^(ไม่อนุญาต|ยกเลิก|ไม่|no|n|cancel|reject)\s*[.!]?\s*$/i.test(text)) {
      if (!overrideText) setInput('');
      pushConvMessage(conv.id, { id: uid(), role: 'user', content: text, ts: Date.now() });
      answerApprove(false);
      toast(t('ไม่อนุญาต — ฮารุจะข้ามเครื่องมือนี้แล้วทำอย่างอื่นแทน', 'Denied — Haru will skip this tool'), 'info');
      return;
    }
    if (!text || busy || !conv) return;
    hapticTap();
    setLastFailedText('');
    // อ่านบทสนทนาสด ๆ จาก store เสมอ (กันประวัติเก่าค้างตอน regenerate/แก้ไขข้อความ)
    const cur = useVault.getState().conversations.find((c) => c.id === conv.id) ?? conv;
    if (conv.agentMode) return agentSend(text);
    if (!provider) { toast(t('เลือกผู้ให้บริการก่อน', 'Select a provider first'), 'error'); return; }
    if (compareOn) return compareSend(text);
    if (task === 'image') return imageSend(text);
    const model = conv.model.trim() || provider.models[0] || 'openai';

    if (!overrideText) setInput('');
    let baseMessages = cur.messages;
    if (!overrideText && editTarget) {
      const idx = baseMessages.findIndex((m) => m.id === editTarget);
      if (idx >= 0) {
        baseMessages = baseMessages.slice(0, idx);
        updateConversation(conv.id, { messages: baseMessages });
      }
      setEditTarget(null);
    }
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
    if (baseMessages.filter((m) => m.role === 'user').length === 0) {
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

    // ----- สถานะการเชื่อมต่อ GitHub สำหรับแชทปกติ: ต่ออยู่ = แนบเครื่องมือให้โมเดลใช้ได้จริง -----
    const ghTokNote = (cur.disabledConnections ?? []).includes('github') ? '' : (useVault.getState().pluginInstances.find((i) => i.defId === 'github')?.config.token || '');
    const chatCanUseTools = !!ghTokNote && !opts?.forceFallback && !provider.keyless && !imgs.length && !pdf && (provider.kind === 'openai' || provider.kind === 'gemini');
    if (ghTokNote && !chatCanUseTools) {
      sysExtra.push({ role: 'system', content: 'ผู้ใช้เชื่อมต่อ GitHub ไว้แล้ว แต่ข้อความนี้เรียกเครื่องมือไม่ได้ (อาจแนบรูป/ไฟล์ หรือผู้ให้บริการไม่รองรับ) — อย่าตอบว่าทำไม่ได้เฉย ๆ ให้บอกสั้น ๆ ว่าเปิด "โหมดเอเจนต์" จากชิปเหนือช่องพิมพ์ แล้วฮารุทำให้ได้จริง' });
    }

    const history = trimHistory([...baseMessages, userMsg]
      .filter((m) => !m.error && m.content))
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

    // ----- สตรีม + คำนวณความเร็ว token/วิ -----
    // ----- โมเดลสำรองเมื่อติด limit (ต้องเลือก/อนุญาตก่อนเสมอ — ไม่สลับเงียบ ๆ) -----
    let useProvider = provider;
    let useKey = selectedKey ? getKeyValue(selectedKey.id) : '';
    let useBase = selectedKey?.baseUrl;
    let fbModel = useModel;
    let fallbackNote = '';
    if (opts?.forceFallback) {
      if (provider.kind === 'gemini' && useModel !== 'gemini-2.5-flash') {
        fbModel = 'gemini-2.5-flash';
        fallbackNote = t(`ตอบโดยโมเดลสำรอง gemini-2.5-flash แทน ${useModel} (เพราะโมเดลที่เลือกติด limit)`, `Answered by fallback model gemini-2.5-flash instead of ${useModel} (selected model hit its limit)`);
      } else {
        useProvider = KEYLESS_PROVIDER;
        useKey = '';
        useBase = undefined;
        fbModel = 'openai-fast';
        fallbackNote = t(`ตอบโดยโมเดลสำรอง openai-fast (ฟรี ไม่ใช้คีย์) แทน ${useModel} (เพราะโมเดลที่เลือกติด limit)`, `Answered by fallback openai-fast (free, keyless) instead of ${useModel} (selected model hit its limit)`);
      }
      updateConvMessage(conv.id, aiId, { fallbackNote, model: fbModel, providerName: useProvider.name });
    }

    // ----- Haru Tools in Chat: แชทปกติใช้เครื่องมือที่เชื่อมต่อได้จริง "แบบแอพจริง" โดยไม่ต้องเปิดโหมดเอเจนต์ -----
    if (chatCanUseTools && (useProvider.kind === 'openai' || (useProvider.kind === 'gemini' && useKey))) {
      const stNow = useVault.getState();
      const disNow = cur.disabledConnections ?? [];
      const toolNamesAuto = AGENT_TOOLS.map((x) => x.name).filter((n) => {
        if (disNow.includes('github') && n.startsWith('github_')) return false;
        if (disNow.includes('mcp') && n.startsWith('mcp_')) return false;
        return true;
      });
      const ctxAuto: AgentCtx = {
        githubToken: ghTokNote || undefined,
        githubBranch: conv.githubRepo?.branch,
        githubRepo: conv.githubRepo,
        mcpServers: disNow.includes('mcp') ? [] : stNow.mcpServers.filter((m) => m.enabled !== false),
        notes: stNow.notes,
        upsertNote: (title, content) => stNow.upsertNote({ title, content }),
      };
      const sysAuto =
        (conv.systemPrompt.trim() ? conv.systemPrompt.trim() + '\n' : '') +
        memorySystem().map((m) => m.content).join('\n') +
        '\nYou are Haru. ตอบภาษาของผู้ใช้ด้วย Markdown เรียบร้อย กระชับ. คุณมีเครื่องมือที่เชื่อมต่อกับบัญชีผู้ใช้จริงและเรียกใช้ได้ทันที (GitHub ของผู้ใช้ โน้ต เครื่องคิดเลข ฯลฯ) — เมื่อผู้ใช้ขอสิ่งที่เครื่องมือทำได้ ให้เรียกเครื่องมือแล้วทำให้จริง อย่าตอบว่าทำไม่ได้. เมื่องานคือการสร้าง/แก้โค้ดหรือไฟล์ ให้ลงมือเขียนจริงด้วยเครื่องมือ github_write_file ทีละไฟล์จนงานเสร็จ ห้ามหยุดแค่อ่านไฟล์แล้วสรุปเฉย ๆ และห้ามตอบว่า "จะทำให้" — ให้ทำเลยจนจบงาน แล้วค่อยสรุป. งานเขียน/ลบ ระบบจะถามผู้ใช้เพื่ออนุญาตก่อนเสมอ (ยกเว้นผู้ใช้เปิด Auto-run ไว้). คุณสั่งรัน GitHub Actions จริงได้ (github_list_workflows / github_run_workflow) ดูผล build และขั้นที่พัง (github_list_runs / github_run_jobs) ดู artifact ของ build (github_list_artifacts) สร้าง branch (github_create_branch) สร้าง release (github_create_release) ค้น repo ตัวอย่าง (github_search_repos) และค้นข้อมูลจากเว็บ (web_search) — เมื่อผู้ใช้ขอให้ build APK หรือปล่อย release ให้ใช้เครื่องมือ github_* เหล่านี้ทำจริง อย่าบอกว่าทำไม่ได้ และห้ามสรุปว่า "ทำไม่ได้" จากรายการเครื่องมือของ MCP — เครื่องมือในตัวแอปทำได้ครบทุกอย่างนั้นอยู่แล้ว MCP เป็นแค่ส่วนเสริม ให้เลือก github_* ก่อนเสมอ. กฎเหล็ก: ห้ามพูดว่า "เขียนแล้ว/สร้างแล้ว/ทำเสร็จแล้ว/อัปโหลดแล้ว" เด็ดขาด ถ้าในรอบนี้ยังไม่มีผลลัพธ์จากเครื่องมือจริงยืนยัน (เช่นคำว่า commit สำเร็จ) — ถ้ายังไม่ได้เรียกเครื่องมือเขียน ให้บอกตามจริงว่ายังไม่ได้ทำ แล้วเรียกเครื่องมือทำจริงเดี๋ยวนี้. ถ้าไม่ต้องใช้เครื่องมือก็ตอบตามปกติได้เลย' +
        (conv.githubRepo ? `\nGitHub repo เป้าหมายของแชทนี้: ${conv.githubRepo.owner}/${conv.githubRepo.repo} branch ${conv.githubRepo.branch} — ใช้ repo/branch นี้เป็นหลักเสมอ` : '');
      const histAuto = [...baseMessages, userMsg]
        .filter((m) => !m.error && m.content)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 800) })); // ตัดสั้นลง — context บวมทำให้โมเดล_FREE โง่ลงและชอบโม้
      const traceAuto: AgentTraceLine[] = [];
      const spdAuto: 'ask' | 'auto' = conv.agentSpeed ?? 'ask'; // ใช้สปีดเดียวกับโหมดเอเจนต์ — 'auto' = ลงมือเองไม่ต้องกดอนุญาตทีละครั้ง
      const ctrlAuto = new AbortController();
      abortRef.current = ctrlAuto;
      let liveFlush: number | null = null;
      const flushAuto = () => {
        if (liveFlush !== null) return;
        liveFlush = window.setTimeout(() => { liveFlush = null; updateConvMessage(conv.id, aiId, { agentTrace: [...traceAuto] }); }, 140);
      };
      const onEvAuto = (e: AgentEvent) => {
        if (e.kind === 'answer') {
          if (liveFlush !== null) { window.clearTimeout(liveFlush); liveFlush = null; }
          if (traceAuto[traceAuto.length - 1]?.kind === 'live') traceAuto.pop();
          updateConvMessage(conv.id, aiId, { content: e.text, agentTrace: [...traceAuto] });
        } else if (e.kind === 'live') {
          if (traceAuto[traceAuto.length - 1]?.kind === 'live') traceAuto[traceAuto.length - 1] = { kind: 'live', text: e.text };
          else traceAuto.push({ kind: 'live', text: e.text });
          flushAuto();
        } else {
          if (traceAuto[traceAuto.length - 1]?.kind === 'live') traceAuto.pop(); // บรรทัดสดเป็นของชั่วคราว
          traceAuto.push({ kind: e.kind, text: e.text, toolName: e.toolName });
          updateConvMessage(conv.id, aiId, { agentTrace: [...traceAuto] });
        }
      };
      try {
        let ansAuto = '';
        let stoppedAuto = false;
        const isWorkOrder = /เขียน|สร้าง|ทำ|ลงไป|ลงมือ|commit|push|build|release|อัปโหลด|deploy|แก้ไฟล์|เพิ่มไฟล์|write|create/i.test(text);
        const hasWriteTools = toolNamesAuto.includes('github_write_file') || toolNamesAuto.includes('github_create_release') || toolNamesAuto.includes('github_run_workflow');
        if (useProvider.kind === 'gemini' && useKey) {
          const r = await runGeminiAgentLoop({
            input: userContent, key: useKey, model: fbModel.startsWith('gemini') ? fbModel : 'gemini-2.5-flash', baseUrl: useBase,
            system: sysAuto, thinking: agentCfg.thinking, maxSteps: 10, toolNames: toolNamesAuto, ctx: ctxAuto,
            onEvent: onEvAuto, approve: askApprove, autoApproveTools: spdAuto === 'auto' ? toolNamesAuto : [], signal: ctrlAuto.signal, retries: 2,
          });
          ansAuto = r.answer; stoppedAuto = r.stopped;
        } else {
          const r = await runOpenAIAgentLoop({
            input: userContent, history: histAuto, provider: useProvider, key: useKey, baseUrl: useBase, model: fbModel,
            system: sysAuto, maxSteps: 10, toolNames: toolNamesAuto, ctx: ctxAuto,
            onEvent: onEvAuto, approve: askApprove, autoApproveTools: spdAuto === 'auto' ? toolNamesAuto : [], signal: ctrlAuto.signal,
            forceWork: isWorkOrder && hasWriteTools,
          });
          ansAuto = r.answer; stoppedAuto = r.stopped;
        }
        abortRef.current = null;
        // ----- กันโมเดล "โม้ว่าทำแล้ว": สั่งงานทำแต่ไม่มีหลักฐานจากเครื่องมือที่ทำสำเร็จจริง → เตือนชัด ๆ ท้ายคำตอบ -----
        const didRealWork = traceAuto.some((l) =>
          l.kind === 'tool_result' && /สำเร็จ|commit:|ถูก|200|created|updated/i.test(l.text) && !/^(Tool error|Error:)/i.test(l.text));
        let contentAuto = stoppedAuto ? t('หยุดการทำงานโดยผู้ใช้', 'Stopped by user') : (ansAuto.trim() || t('ฮารุทำงานแล้วแต่โมเดลไม่ยอมสรุปเป็นข้อความ — ผลลัพธ์จากเครื่องมืออยู่ด้านบน กด Continue ให้ทำงานหรือสรุปต่อได้เลย', 'Haru ran the tools but the model returned no summary — results are above; press Continue to keep going'));
        if (!stoppedAuto && isWorkOrder && !didRealWork) {
          contentAuto += t('\n\n⚠️ คำเตือนจากระบบ: รอบนี้ไม่มีการเรียกเครื่องมือที่ทำสำเร็จจริง — อย่าเพิ่งเชื่อว่างานถูกเขียนลง GitHub แล้ว ให้เปิด "ลงมือเอง (Auto-run)" ในเมนูเชื่อมต่อใต้ช่องพิมพ์ แล้วสั่งใหม่ หรือไปที่หน้าปลั๊กอิน → GitHub → กด "ตรวจสิทธิ์ token" ว่าเขียนได้จริง',
            '\n\n⚠️ System warning: no successful tool action happened this turn — do not trust that anything was written to GitHub. Turn on "Auto-run" in the Connections menu and ask again, or check your token can actually write in Plugins → GitHub → "Check token access".');
        }
        updateConvMessage(conv.id, aiId, {
          content: contentAuto,
          agentTrace: [...traceAuto],
          ...(fallbackNote ? { fallbackNote } : {}),
        });
        if (ansAuto.trim()) {
          bumpUsage(selectedKey?.id ?? 'free', ansAuto.length);
          hapticOk();
          if (autoSpeak) speakText(ansAuto, lang === 'th' ? 'th-TH' : 'en-US');
        }
        setBusy(false);
        window.setTimeout(() => inputRef.current?.focus(), 100);
        return;
      } catch {
        // เครื่องมือขัดข้อง → ล้างร่องรอย แล้วตกไปแชทสตรีมปกติทันที (ผู้ใช้ต้องไม่เจอ error เพราะฟีเจอร์ใหม่)
        abortRef.current = null;
        updateConvMessage(conv.id, aiId, { agentTrace: [] });
      }
    }

    let acc = '';
    let flushed = '';
    let accThought = '';
    let flushedThought = '';
    let realTokens = 0;
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (acc !== flushed || accThought !== flushedThought) {
        flushed = acc; flushedThought = accThought;
        updateConvMessage(conv.id, aiId, { content: acc, ...(accThought ? { thought: accThought } : {}) });
      }
    }, 90);
    try {
      await chatStream(
        { provider: useProvider, key: useKey, baseUrl: useBase, model: fbModel, messages, gen },
        (d) => { acc += d; },
        (g: Grounding[]) => updateConvMessage(conv.id, aiId, { groundings: g }),
        (usedModel: string) => updateConvMessage(conv.id, aiId, { model: usedModel }),
        (th: string) => { accThought += th; },
        (used: number) => { realTokens = used; },
      );
      window.clearInterval(timer);
      const secs = Math.max(0.5, (Date.now() - started) / 1000);
      const tps = Math.round(acc.length / 4 / secs * 10) / 10; // ประมาณ token = อักษร/4
      updateConvMessage(conv.id, aiId, {
        content: acc.trim() || t('(ไม่มีข้อความตอบกลับ)', '(empty response)'),
        tps,
        ...(accThought ? { thought: accThought } : {}),
        ...(realTokens ? { tokens: realTokens } : {}),
      });
      bumpUsage(selectedKey?.id ?? 'free', acc.length);
      hapticOk();
      if (autoSpeak && acc.trim()) speakText(acc, lang === 'th' ? 'th-TH' : 'en-US');
    } catch (e) {
      window.clearInterval(timer);
      const msg = (e as Error).message;
      // ----- ติด Rate Limit/โควตา: ถามก่อนเสมอ (หรือสลับอัตโนมัติถ้าผู้ใช้เปิดไว้) — ห้ามสลับเงียบ ๆ -----
      const isLimit = /429|rate limit|quota|โควตา/i.test(msg);
      const canFallback = !opts?.forceFallback;
      if (isLimit && canFallback) {
        const st = useVault.getState();
        const fbLabel = provider.kind === 'gemini' && useModel !== 'gemini-2.5-flash'
          ? 'Gemini 2.5 Flash (โควตาฟรีสูง)'
          : 'openai-fast (ฟรี ไม่ใช้คีย์)';
        // ลบข้อความ error ทิ้งก่อน แล้วจัดการต่อ
        updateConversation(conv.id, { messages: (useVault.getState().conversations.find((c) => c.id === conv.id)?.messages ?? []).filter((m) => m.id !== aiId) });
        if (st.settings.autoFallbackOnLimit) {
          toast(t(`ติด limit — กำลังสลับไปโมเดลสำรอง ${fbLabel} ให้อัตโนมัติ (เปิดไว้ในตั้งค่า)`, `Rate limited — auto-switching to fallback ${fbLabel} (enabled in Settings)`), 'info');
          setBusy(false);
          window.setTimeout(() => { void send(text, { forceFallback: true }); }, 80);
          return;
        }
        setBusy(false);
        setLimitOffer({ text, fallbackLabel: fbLabel });
        return;
      }
      updateConvMessage(conv.id, aiId, { content: msg, error: true });
      setLastFailedText(text);
      if (/CORS|เชื่อมต่อไม่ได้/i.test(msg)) {
        toast(t('ถ้าติด CORS ลองใช้ Pollinations (ฟรีไม่ใช้คีย์) / OpenRouter / Groq / Gemini', 'If blocked by CORS, try Pollinations (free, keyless) / OpenRouter / Groq / Gemini'), 'info');
      }
    }
    setBusy(false);
    window.setTimeout(() => inputRef.current?.focus(), 100);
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
    const history = trimHistory([...conv.messages, userMsg].filter((m) => !m.error && m.content)).map((m) => ({ role: m.role, content: m.content }));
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

  // ---------- โหมดเอเจนต์: ใช้โปรไฟล์ที่เลือก + ได้ทุกผู้ให้บริการ ----------
  const agentSend = async (text: string) => {
    if (!conv) return;
    const st = useVault.getState();
    const cfg = st.settings.agent;
    const geminiKeys = st.keys.filter((k) => providerById(k.providerId, st.customProviders)?.kind === 'gemini');
    const gkey = (cfg.keyId && geminiKeys.find((k) => k.id === cfg.keyId)) || geminiKeys[0];

    // โปรไฟล์เอเจนต์ที่เลือก (ว่าง = ฮารุหลัก) + โหมดความเร็ว
    const def = st.agents.find((a) => a.id === conv.agentDefId);
    const agentName = def?.name ?? 'Haru Agent';
    const speed: 'ask' | 'auto' = conv.agentSpeed ?? (def?.permission === 'auto' ? 'auto' : 'ask');
    const allowed = def ? (def.permission === 'custom' ? def.allowedTools : def.tools) : AGENT_TOOLS.map((x) => x.name);
    const disabled = conv.disabledConnections ?? [];
    const toolNames = allowed.filter((n) => {
      if (disabled.includes('github') && n.startsWith('github_')) return false;
      if (disabled.includes('mcp') && n.startsWith('mcp_')) return false;
      return true;
    });
    const autoApproveList = speed === 'auto' ? toolNames : [];

    setInput('');
    const userMsg: ChatMessage = { id: uid(), role: 'user', content: text, ts: Date.now() };
    pushConvMessage(conv.id, userMsg);
    if (conv.messages.filter((m) => m.role === 'user').length === 0) {
      updateConversation(conv.id, { title: text.slice(0, 40) });
    }
    const aiId = uid();
    pushConvMessage(conv.id, { id: aiId, role: 'assistant', content: '', model: conv.model || cfg.model || 'gemini-helium', providerName: agentName, ts: Date.now(), agentTrace: [] });
    setBusy(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const trace: AgentTraceLine[] = [];
    const agentCtx: AgentCtx = {
      githubToken: disabled.includes('github') ? undefined : st.pluginInstances.find((i) => i.defId === 'github')?.config.token || undefined,
      githubBranch: conv.githubRepo?.branch,
      githubRepo: conv.githubRepo,
      mcpServers: disabled.includes('mcp') ? [] : st.mcpServers.filter((m) => m.enabled !== false),
      notes: st.notes,
      upsertNote: (title, content) => st.upsertNote({ title, content }),
    };
    const sysBase =
      (conv.systemPrompt.trim() ? conv.systemPrompt.trim() + '\n' : '') +
      (st.memories.length ? 'สิ่งที่ผู้ใช้ต้องการให้จำไว้:\n' + st.memories.map((m) => '- ' + m.text).join('\n') + '\n' : '') +
      (def ? def.systemPrompt : 'You are Haru, a fast hands-on agent with tools. Use tools whenever they help.') +
      ' ตอบภาษาผู้ใช้ (ไทยถ้าพิมพ์ไทย) ด้วย Markdown เรียบร้อย: หัวข้อสั้น ลิสต์ โค้ดบล็อก ทำงานจริงด้วยเครื่องมือ ตรวจผลลัพธ์ทุกครั้ง แล้วสรุปสั้น ๆ ว่าทำอะไรไป ห้ามบอกว่าทำไม่ได้ถ้าเครื่องมือทำได้ — คุณสั่งรัน GitHub Actions/ดูผล build/สร้าง branch/สร้าง release/ค้นเว็บได้จริงด้วยเครื่องมือ github_run_workflow, github_list_runs, github_run_jobs, github_create_branch, github_create_release, web_search และกฎเหล็ก: ห้ามพูดว่าเขียน/สร้าง/ทำเสร็จแล้ว ถ้ายังไม่มีผลลัพธ์จากเครื่องมือจริงในรอบนี้ยืนยัน' +
      (conv.githubRepo && !disabled.includes('github')
        ? `\nGitHub repo เป้าหมายของแชทนี้: ${conv.githubRepo.owner}/${conv.githubRepo.repo} branch ${conv.githubRepo.branch} — ใช้ repo/branch นี้เป็นหลักเสมอ`
        : '');

    // ----- ไม่มีคีย์ Gemini → ใช้โหมดสั่งเครื่องมือแบบข้อความกับผู้ให้บริการปัจจุบัน (ทุกเจ้าใช้ MCP/ปลั๊กอินได้) -----
    if (!gkey) {
      try {
        if (!provider) throw new Error(t('เลือกผู้ให้บริการก่อน', 'Select a provider first'));
        const agentModel = conv.model.trim() || provider.models[0] || 'openai';
        const keyVal = selectedKey ? getKeyValue(selectedKey.id) : '';
        const historyForAgent = conv.messages.filter((m) => !m.error && m.content).slice(-12).map((m) => ({ role: m.role, content: m.content }));
        const useNative = provider.kind === 'openai' && !provider.keyless;
        if (useNative) {
          // ----- Haru Agent 2.0: native function calling — เร็ว แม่นยำ ไม่เดาโปรโตคอลข้อความ -----
          const r = await runOpenAIAgentLoop({
            input: text,
            history: historyForAgent,
            provider,
            key: keyVal,
            baseUrl: selectedKey?.baseUrl,
            model: agentModel,
            system: sysBase,
            maxSteps: Math.min(cfg.maxSteps || 8, 12),
            toolNames,
            ctx: agentCtx,
            approve: askApprove,
            autoApproveTools: autoApproveList,
            signal: ctrl.signal,
            forceWork: /เขียน|สร้าง|ทำ|ลงไป|ลงมือ|commit|push|build|release|อัปโหลด|deploy|write|create/i.test(text) && toolNames.some((n) => n === 'github_write_file' || n === 'github_create_release'),
            onEvent: (e) => {
              if (e.kind === 'answer') {
                if (trace[trace.length - 1]?.kind === 'live') trace.pop();
                updateConvMessage(conv.id, aiId, { content: e.text, agentTrace: [...trace] });
              } else if (e.kind === 'live') {
                if (trace[trace.length - 1]?.kind === 'live') trace[trace.length - 1] = { kind: 'live', text: e.text };
                else trace.push({ kind: 'live', text: e.text });
                updateConvMessage(conv.id, aiId, { agentTrace: [...trace] });
              } else {
                if (trace[trace.length - 1]?.kind === 'live') trace.pop();
                trace.push({ kind: e.kind, text: e.text, toolName: e.toolName });
                updateConvMessage(conv.id, aiId, { agentTrace: [...trace] });
              }
            },
          });
          if (r.stopped) updateConvMessage(conv.id, aiId, { content: t('หยุดการทำงานโดยผู้ใช้', 'Stopped by user'), agentTrace: [...trace] });
          else updateConvMessage(conv.id, aiId, { content: r.answer.trim() || t('(ไม่มีข้อความตอบกลับ)', '(empty response)'), agentTrace: [...trace] });
          if (r.answer.trim()) { bumpUsage(selectedKey?.id ?? 'free', r.answer.length); hapticOk(); if (autoSpeak) speakText(r.answer, lang === 'th' ? 'th-TH' : 'en-US'); }
        } else {
          // ----- โปรโตคอลข้อความ (ทางสำรองสำหรับโหมดไม่ใช้คีย์/Anthropic) -----
        const toolList = AGENT_TOOLS.filter((x) => toolNames.includes(x.name))
          .map((x) => `- ${x.name}: ${x.description}`).join('\n');
        const proto =
          'คุณเรียกใช้เครื่องมือได้ โดยตอบเป็นบล็อกโค้ดแบบนี้เมื่อต้องการใช้:\n```tool\n{"name":"ชื่อเครื่องมือ","args":{...}}\n```\n' +
          `เครื่องมือที่ใช้ได้:\n${toolList}\nเมื่อได้ผลลัพธ์แล้วให้ตอบผู้ใช้เป็นภาษาปกติ (ไม่ต้องมีบล็อก tool)`;
        const msgs: { role: string; content: string }[] = [
          { role: 'system', content: sysBase + '\n\n' + proto },
          ...trimHistory(conv.messages.filter((m) => !m.error && m.content)).map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: text },
        ];
        let answer = '';
        for (let step = 0; step < Math.min(cfg.maxSteps || 6, 12); step++) {
          let acc = '';
          await chatStream(
            { provider, key: selectedKey ? getKeyValue(selectedKey.id) : '', baseUrl: selectedKey?.baseUrl, model: conv.model.trim() || provider.models[0] || 'openai', messages: msgs as never, gen: conv.params },
            (d) => { acc += d; },
          );
          const tm = acc.match(/```tool\s*\n([\s\S]*?)```/);
          if (!tm) { answer = acc; break; }
          let toolName = ''; let toolArgs: Record<string, unknown> = {};
          try { const j = JSON.parse(tm[1]) as { name: string; args?: Record<string, unknown> }; toolName = j.name; toolArgs = j.args ?? {}; } catch { answer = acc; break; }
          trace.push({ kind: 'tool_call', text: JSON.stringify(toolArgs).slice(0, 200), toolName });
          updateConvMessage(conv.id, aiId, { agentTrace: [...trace] });
          let result = '';
          if (!toolNames.includes(toolName)) result = `เครื่องมือ ${toolName} ไม่ได้รับอนุญาตในแชทนี้`;
          else if (!autoApproveList.includes(toolName) && (await askApprove(toolName, JSON.stringify(toolArgs))) === false) result = 'ผู้ใช้ไม่อนุญาตให้ใช้เครื่องมือนี้';
          else result = await executeToolByName(toolName, toolArgs, agentCtx);
          trace.push({ kind: 'tool_result', text: result.slice(0, 220), toolName });
          updateConvMessage(conv.id, aiId, { agentTrace: [...trace] });
          msgs.push({ role: 'assistant', content: acc });
          msgs.push({ role: 'user', content: `ผลลัพธ์เครื่องมือ ${toolName}:\n${result.slice(0, 4000)}` });
        }
        updateConvMessage(conv.id, aiId, { content: answer.trim() || t('(ไม่มีข้อความตอบกลับ)', '(empty response)'), agentTrace: [...trace] });
        hapticOk();
        }
      } catch (e) {
        const msg = (e as Error).message;
        updateConvMessage(conv.id, aiId, { content: msg, error: true, agentTrace: [...trace] });
        setLastFailedText(text);
      }
      abortRef.current = null;
      setBusy(false);
      return;
    }

    try {
      const r = await runGeminiAgentLoop({
        input: text,
        key: getKeyValue(gkey.id),
        model: conv.model.trim() || cfg.model || 'gemini-helium',
        system: sysBase,
        toolNames,
        autoApproveTools: autoApproveList,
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
      setLastFailedText(text);
      if (/429|Rate Limit|Quota/i.test(msg)) {
        toast(t('ติดลิมิต Free Tier ของ Gemini — รอสักครู่หรือปรับโมเดล/max steps ใน Settings', 'Gemini Free Tier limit hit — wait a bit or adjust model/max steps in Settings'), 'info');
      }
    }
    abortRef.current = null;
    setBusy(false);
  };

  const stopAgent = () => abortRef.current?.abort();

  // callback เสถียรสำหรับ memo (กัน re-render ทั้งลิสต์แชททุกครั้งที่พิมพ์)
  const rememberMsg = useCallback((text: string) => {
    addMemory(text);
    toast(t('ฮารุจำให้แล้ว — ใช้ทุกแชทจากนี้ไป', 'Haru will remember this in every chat'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retryLast = useCallback((text: string) => {
    if (!busy && text) send(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  // แก้ไขข้อความเก่า: ดึงกลับมาที่ช่องพิมพ์ ส่งแล้วแทนที่ข้อความเดิม + ตอบใหม่
  const startEdit = useCallback((id: string) => {
    const st = useVault.getState();
    const c = st.conversations.find((x) => x.id === st.activeConvId) ?? st.conversations[0];
    const m = c?.messages.find((x) => x.id === id);
    if (!m) return;
    setEditTarget(id);
    setInput(m.content);
    window.setTimeout(() => inputRef.current?.focus(), 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // นับ token ทั้งแชท (ค่าจริงจาก API ถ้ามี นอกนั้นประมาณจากความยาว) แบบ AI Studio
  // แชทนี้เคยเจอ 403 เพราะ token อ่านได้อย่างเดียว → โชว์แบนเนอร์แก้สิทธิ์เหนือช่องพิมพ์
  const has403TokenIssue = useMemo(
    () => (conv?.messages ?? []).some((m) => m.agentTrace?.some((l) => l.kind === 'tool_result' && l.text.includes('token ไม่มีสิทธิ์ทำสิ่งนี้'))),
    [conv?.messages],
  );
  const tokenTotal = useMemo(() => {
    let n = 0;
    for (const m of conv?.messages ?? []) n += m.tokens ?? Math.ceil((m.content?.length ?? 0) / 4);
    return n;
  }, [conv?.messages]);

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
  const regenerateCb = useCallback(() => { regenerate(); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conv, busy]);

  const exportMd = () => {
    if (!conv) return;
    const md = `# ${conv.title}\n\n` + conv.messages.map((m) => `## ${m.role === 'user' ? 'คุณ' : 'AI'}${m.model ? ` (${m.model})` : ''}\n\n${m.content}`).join('\n\n');
    downloadFile(`${(conv.title || 'chat').replace(/[^\w\u0E00-\u0E7F -]/g, '').slice(0, 40) || 'chat'}.md`, md, 'text/markdown');
  };

  if (!conv) return null;

  // ----- ทักทายตามช่วงเวลา -----
  const hour = new Date().getHours();
  const greeting = hour < 12
    ? t('อรุณสวัสดิ์! ตอนเช้าอยากให้ฮารุทำอะไรดี?', 'Good morning! What should Haru do today?')
    : hour < 18
      ? t('สวัสดีตอนบ่าย อยากให้ฮารุช่วยอะไรดี?', 'Good afternoon! How can Haru help?')
      : t('สวัสดีตอนเย็น อยากให้ฮารุทำอะไรดี?', 'Good evening! What would you like Haru to do?');
  const GreetIcon = hour < 12 ? Sun : hour < 18 ? Sunset : Moon;

  // ----- ส่งออกแชทได้ 3 แบบ: .md / .html (พิมพ์เป็น PDF จากเบราว์เซอร์ได้) / รูปภาพยาว -----
  const chatAsText = () => conv.messages.map((m) => `${m.role === 'user' ? t('คุณ', 'You') : 'AI'}${m.model ? ` (${m.model})` : ''}:\n${m.content}`).join('\n\n');
  const exportHtml = () => {
    const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const body = conv.messages.map((m) =>
      `<div class="msg ${m.role}"><div class="who">${m.role === 'user' ? t('คุณ', 'You') : `AI${m.model ? ' · ' + esc(m.model) : ''}`}</div><div class="body">${esc(m.content).replace(/\n/g, '<br>')}</div></div>`,
    ).join('\n');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(conv.title)}</title><style>body{font-family:sans-serif;max-width:720px;margin:32px auto;padding:0 16px;background:#0f1115;color:#e8eaf0}h1{font-size:20px}.msg{margin:14px 0;padding:12px 16px;border-radius:14px;background:#181b22;border:1px solid #2a2f3a}.msg.user{background:#1d2233}.who{font-size:11px;opacity:.6;margin-bottom:6px}.body{white-space:pre-wrap;line-height:1.6;font-size:14px}</style></head><body><h1>${esc(conv.title)}</h1>${body}</body></html>`;
    downloadFile(`${(conv.title || 'chat').replace(/[^\w\u0E00-\u0E7F -]/g, '').slice(0, 40) || 'chat'}.html`, html, 'text/html');
  };
  const shareLong = async () => {
    const r = await shareAsImage(`# ${conv.title}\n\n${chatAsText()}`.slice(0, 6000), 'Haru AI · ' + conv.title);
    toast(r === 'shared' ? t('แชร์แล้ว', 'Shared') : t('บันทึกเป็นรูปภาพแล้ว', 'Saved as image'));
  };

  const TASKS: { id: TaskKind; icon: React.ReactNode; label: string }[] = [
    { id: 'auto', icon: <Zap size={13} />, label: 'Auto' },
    { id: 'text', icon: <Type size={13} />, label: t('ข้อความ', 'Text') },
    { id: 'search', icon: <Globe size={13} />, label: t('ค้นเว็บ', 'Web') },
    { id: 'code', icon: <FileJson size={13} />, label: t('โค้ด', 'Code') },
    { id: 'image', icon: <ImageIcon size={13} />, label: t('รูปภาพ', 'Image') },
  ];

  const disabledConns = conv.disabledConnections ?? [];
  const toggleConn = (id: string) => {
    const next = disabledConns.includes(id) ? disabledConns.filter((x) => x !== id) : [...disabledConns, id];
    updateConversation(conv.id, { disabledConnections: next });
  };
  const agentSpeed: 'ask' | 'auto' = conv.agentSpeed ?? (selectedAgentDef?.permission === 'auto' ? 'auto' : 'ask');
  const stComp = useVault.getState();
  const ghConnOn = !disabledConns.includes('github') && !!stComp.pluginInstances.find((i) => i.defId === 'github')?.config.token;
  const mcpConnOn = !disabledConns.includes('mcp') && stComp.mcpServers.some((m) => m.enabled !== false);
  const anyConnOn = ghConnOn || mcpConnOn;

  // ----- GitHub repo/branch picker ประจำแชท (แบบ Arena) -----
  const ghToken = pluginInstances.find((i) => i.defId === 'github')?.config.token || '';
  const ghEnabled = !!ghToken && !disabledConns.includes('github');
  const openRepoSheet = (step: 'repo' | 'branch') => {
    setRepoStep(step);
    setGhRepoSearch('');
    setRepoSheetOpen(true);
    if (step === 'branch' && conv.githubRepo) {
      setPendingRepo(conv.githubRepo);
      setGhBranchList(null);
      setGhBusy(true);
      ghBranches(ghToken, conv.githubRepo.owner, conv.githubRepo.repo)
        .then((b: { name: string }[]) => setGhBranchList(b.map((x) => x.name)))
        .catch((e) => toast((e as Error).message, 'error'))
        .finally(() => setGhBusy(false));
    } else if (!ghRepoList) {
      setGhBusy(true);
      ghRepos(ghToken)
        .then((r: never[]) => setGhRepoList(r))
        .catch((e) => toast((e as Error).message, 'error'))
        .finally(() => setGhBusy(false));
    }
  };
  const pickRepo = (r: { owner: { login: string }; name: string; default_branch: string }) => {
    const target = { owner: r.owner.login, repo: r.name, branch: r.default_branch || 'main' };
    setPendingRepo(target);
    setRepoStep('branch');
    setGhBranchList(null);
    setGhBusy(true);
    ghBranches(ghToken, target.owner, target.repo)
      .then((b: { name: string }[]) => setGhBranchList(b.map((x) => x.name)))
      .catch(() => setGhBranchList([target.branch]))
      .finally(() => setGhBusy(false));
  };
  const pickBranch = (b: string) => {
    if (!pendingRepo) return;
    updateConversation(conv.id, { githubRepo: { ...pendingRepo, branch: b } });
    hapticOk();
    toast(t(`เลือก ${pendingRepo.owner}/${pendingRepo.repo} · ${b} แล้ว — เอเจนต์จะทำงานกับ repo นี้`, `Selected ${pendingRepo.owner}/${pendingRepo.repo} · ${b} — the agent will work on this repo`));
    setRepoSheetOpen(false);
  };

  const HARU_MAIN = {
    id: '', name: t('ฮารุ เอเจนต์หลัก', 'Haru main agent'),
    description: t('เก่งทุกอย่าง — ใช้ได้ทุกเครื่องมือในแอป', 'Does everything — every tool in the app'),
    avatar: './img/app-icon.png', tools: AGENT_TOOLS.map((x) => x.name), permission: 'ask' as const,
  };

  const runSettingsContent = (
    <div className="space-y-4">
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
    <div className="flex flex-col h-full gap-2 max-w-3xl mx-auto w-full">
      {/* ===== จอแชทเต็มจอ ===== */}
      <div className="relative flex-1 min-h-0">
        {/* แถบค้นหาในเนื้อแชท */}
        {searchOpen && (() => {
          const q = searchQ.trim().toLowerCase();
          const matches = q ? conv.messages.filter((m) => m.content.toLowerCase().includes(q)) : [];
          const jump = (dir: 1 | -1) => {
            if (!matches.length) return;
            const next = (matchIdx + dir + matches.length) % matches.length;
            setMatchIdx(next);
            const el = document.getElementById(`msg-${matches[next].id}`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setHiId(matches[next].id);
            window.setTimeout(() => setHiId(null), 1600);
          };
          return (
            <div className="absolute left-2 right-2 top-11 z-10 flex items-center gap-1.5 rounded-2xl px-2.5 py-1.5" style={{ background: 'color-mix(in srgb, var(--bg) 92%, transparent)', border: '1px solid var(--border)' }}>
              <Search size={12} style={{ color: 'var(--text2)' }} className="shrink-0" />
              <input
                autoFocus
                value={searchQ}
                onChange={(e) => { setSearchQ(e.target.value); setMatchIdx(0); }}
                onKeyDown={(e) => { if (e.key === 'Enter') jump(1); }}
                placeholder={t('ค้นหาในบทสนทนา...', 'Search this conversation...')}
                className="flex-1 min-w-0 bg-transparent text-xs outline-none"
                style={{ color: 'var(--text)' }}
              />
              <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text2)' }}>{q ? `${matches.length ? matchIdx + 1 : 0}/${matches.length}` : ''}</span>
              <button onClick={() => jump(-1)} className="p-1 rounded hover:bg-white/10 shrink-0"><ChevronUp size={13} /></button>
              <button onClick={() => jump(1)} className="p-1 rounded hover:bg-white/10 shrink-0"><ChevronDown size={13} /></button>
              <button onClick={() => { setSearchOpen(false); setHiId(null); }} className="p-1 rounded hover:bg-white/10 shrink-0"><X size={13} /></button>
            </div>
          );
        })()}
        {/* ตัวนับ token ของแชทนี้แบบ AI Studio */}
        {tokenTotal > 0 && (
          <div
            className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded-2xl px-2.5 py-1.5 text-[10px] font-mono"
            style={{ background: 'color-mix(in srgb, var(--bg) 82%, transparent)', border: '1px solid var(--border)', color: tokenTotal > 24000 ? 'var(--warn)' : 'var(--text2)' }}
            title={tokenTotal > 24000 ? t('แชทยาวแล้ว — ฮารุจะจำเฉพาะข้อความช่วงท้าย', 'Long chat — Haru only remembers the latest part') : t('จำนวน token ของแชทนี้ (ค่าจริงจาก API + ค่าประมาณ)', 'Tokens in this chat (real from API + estimate)')}
          >
            <Hash size={11} /> {tokenTotal.toLocaleString()} tokens
          </div>
        )}
        {/* ปุ่มลัดลอยมุมขวาบน (บางเฉียบ ไม่เกะกะ) */}
        <div className="absolute right-2 top-2 z-10 flex items-center gap-0.5 rounded-2xl px-1 py-0.5" style={{ background: 'color-mix(in srgb, var(--bg) 82%, transparent)', border: '1px solid var(--border)' }}>
          <button onClick={() => newConversation({ keyId: conv.keyId, model: conv.model, systemPrompt: conv.systemPrompt, params: conv.params, agentMode: conv.agentMode })} className="p-2 rounded-xl hover:bg-white/5 transition" title={t('แชทใหม่', 'New chat')}><MessageSquarePlus size={15} /></button>
          <button onClick={() => { setSearchOpen(!searchOpen); setSearchQ(''); setHiId(null); }} className={`p-2 rounded-xl hover:bg-white/5 transition ${searchOpen ? 'text-[var(--acc2)]' : ''}`} title={t('ค้นหาในแชทนี้', 'Search in this chat')}><Search size={14} /></button>
          <button onClick={() => setExportOpen(true)} className="p-2 rounded-xl hover:bg-white/5 transition" title={t('ส่งออก/แชร์แชท', 'Export / share chat')}><Download size={14} /></button>
          <button onClick={regenerate} className="p-2 rounded-xl hover:bg-white/5 transition" title={t('ตอบใหม่', 'Regenerate')} disabled={busy}><RefreshCw size={14} /></button>
          <button onClick={() => setShowRunSettings(true)} className="p-2 rounded-xl hover:bg-white/5 transition" title="Run settings"><Settings2 size={14} /></button>
        </div>

        <Card className="p-4 pt-12 h-full overflow-y-auto space-y-3">
          {conv.messages.length === 0 && (
            <div className="py-8 text-center">
              <img src="./img/haru-hello.png" alt="Haru" className="haru-sprite haru-bob w-36 h-36 object-contain mx-auto mb-3" />
              <div className="text-2xl font-bold leading-snug flex items-center justify-center gap-2">
                <GreetIcon size={22} style={{ color: 'var(--acc2)' }} className="shrink-0" />
                <span>{greeting}</span>
              </div>
              <div className="text-xs mt-2 max-w-md mx-auto" style={{ color: 'var(--text2)' }}>
                {conv.agentMode
                  ? t('โหมดเอเจนต์เปิดอยู่ — สั่งงานที่ต้องใช้เครื่องมือได้เลย เช่น "คำนวณ 15% ของ 2450 แล้วบันทึกลงโน้ต"', 'Agent mode is on — try a tool task like "calculate 15% of 2450 and save it to a note"')
                  : t('พิมพ์ พูด แนบไฟล์หรือรูปได้เต็มที่ — เลือกโมเดลได้ที่ปุ่ม Model ▾ ข้างล่าง', 'Type, speak, attach files or images — pick a model from the Model ▾ button below')}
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
          {conv.messages.map((m, idx) => (
            <MessageBubble
              key={m.id} m={m} busy={busy}
              isLast={idx === conv.messages.length - 1}
              retryText={m.error && idx === conv.messages.length - 1 ? lastFailedText : ''}
              onRetry={retryLast}
              onVote={voteCompare}
              onRemember={rememberMsg}
              onEdit={startEdit}
              onRegenerate={regenerateCb}
              hi={hiId === m.id}
            />
          ))}
          <div ref={bottomRef} />
        </Card>
      </div>

      {/* ===== พื้นที่พิมพ์ ===== */}
      <div className="space-y-2">
        {has403TokenIssue && (
          <button onClick={() => setGhFixOpen(true)} className="w-full rounded-xl px-3 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 press" style={{ background: 'color-mix(in srgb, var(--warn) 16%, transparent)', color: 'var(--warn)', border: '1px solid color-mix(in srgb, var(--warn) 35%, transparent)' }}>
            <KeyRound size={14} /> {t('เครื่องมือ GitHub โดน 403 เพราะ token อ่านได้อย่างเดียว — แตะแก้สิทธิ์เดี๋ยวนี้ (30 วินาที)', 'GitHub tools hit 403 (read-only token) — tap to fix now (30 sec)')}
          </button>
        )}
        {editTarget && (
          <div className="flex items-center gap-2 text-[11px] glass rounded-xl px-3 py-2" style={{ color: 'var(--warn)' }}>
            <Pencil size={12} className="shrink-0" />
            <span className="min-w-0 flex-1">{t('กำลังแก้ไขข้อความเดิม — กดส่งเพื่อแทนที่ข้อความนี้แล้วให้ฮารุตอบใหม่', 'Editing an earlier message — send to replace it and re-answer')}</span>
            <button onClick={() => { setEditTarget(null); setInput(''); }} className="shrink-0 p-0.5"><X size={13} /></button>
          </div>
        )}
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

        {/* ชิปเอเจนต์ที่เลือก + โหมดความเร็ว (เมื่ออยู่ในโหมดเอเจนต์) */}
        {conv.agentMode && (
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <button onClick={() => setAgentPickerOpen(true)} className="glass rounded-full pl-1.5 pr-3 py-1 text-xs flex items-center gap-2 hover:border-[var(--acc1)] transition">
              <img src={selectedAgentDef?.avatar ?? './img/app-icon.png'} alt="" className="w-6 h-6 rounded-full object-cover" />
              <span className="font-semibold">{selectedAgentDef?.name ?? t('ฮารุ เอเจนต์หลัก', 'Haru main agent')}</span>
              <ChevronDown size={12} style={{ color: 'var(--text2)' }} />
            </button>
            <button
              onClick={() => updateConversation(conv.id, { agentSpeed: agentSpeed === 'auto' ? 'ask' : 'auto' })}
              className="glass rounded-full px-3 py-1.5 text-[11px] font-medium flex items-center gap-1.5 hover:border-[var(--acc1)] transition"
              style={agentSpeed === 'auto' ? { color: 'var(--warn)', borderColor: 'color-mix(in srgb, var(--warn) 40%, transparent)' } : { color: 'var(--text2)' }}
            >
              <Zap size={11} /> {agentSpeed === 'auto' ? t('รันอัตโนมัติ (ไม่ถาม)', 'Auto-run (no asking)') : t('ถามก่อนรัน', 'Ask before running')}
            </button>
          </div>
        )}

        {/* ชิป GitHub repo/branch ประจำแชท (แบบ Arena) — แสดงเมื่อต่อ GitHub แล้วอยู่ในโหมดเอเจนต์ */}
        {conv.agentMode && ghEnabled && (
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <button onClick={() => openRepoSheet('repo')} className="glass rounded-full px-3 py-1.5 text-[11px] font-medium flex items-center gap-1.5 hover:border-[var(--acc1)] transition max-w-56">
              <GitBranch size={12} style={{ color: 'var(--acc2)' }} className="shrink-0" />
              <span className="truncate font-mono">{conv.githubRepo ? `${conv.githubRepo.owner}/${conv.githubRepo.repo}` : t('เลือก Repo', 'Pick a repo')}</span>
              <ChevronDown size={11} className="shrink-0" style={{ color: 'var(--text2)' }} />
            </button>
            {conv.githubRepo && (
              <button onClick={() => openRepoSheet('branch')} className="glass rounded-full px-3 py-1.5 text-[11px] font-mono flex items-center gap-1.5 hover:border-[var(--acc1)] transition max-w-40">
                <GitBranch size={11} style={{ color: 'var(--ok)' }} className="shrink-0" />
                <span className="truncate">{conv.githubRepo.branch}</span>
                <ChevronDown size={11} className="shrink-0" style={{ color: 'var(--text2)' }} />
              </button>
            )}
          </div>
        )}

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
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { onPickFiles(e.target.files); e.target.value = ''; }} />
            <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onPickFiles(e.target.files); e.target.value = ''; }} />
            <input ref={docRef} type="file" accept=".txt,.md,.csv,.json,.js,.ts,.tsx,.py,.html,.css,.log,.pdf" multiple className="hidden" onChange={(e) => { onPickFiles(e.target.files); e.target.value = ''; }} />
            <input ref={anyFileRef} type="file" multiple className="hidden" onChange={(e) => { onPickFiles(e.target.files); e.target.value = ''; }} />
            <Btn variant="ghost" onClick={() => setAttachSheetOpen(true)} className="!px-2.5 !py-2.5" title={t('แนบรูป/ไฟล์', 'Attach files')}>
              <Paperclip size={17} />
            </Btn>
            {speechInputSupported() && (
              <Btn variant="ghost" onClick={micInput} className={`!px-2.5 !py-2.5 ${listening ? 'animate-pulse' : ''}`} title={t('พูดแทนพิมพ์', 'Voice input')}>
                <Mic size={17} style={listening ? { color: 'var(--err)' } : undefined} />
              </Btn>
            )}
            <TextArea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={
                listening ? t('กำลังฟังอยู่... พูดได้เลย', 'Listening... speak now')
                : conv.agentMode ? t('สั่งงานเอเจนต์ฮารุ...', 'Give the Haru agent a task...')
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

          {/* แถบล่างในช่องพิมพ์: Connections / Agent ▾ / Model ▾ สไตล์ Antigravity */}
          <div className="flex items-center gap-1 mt-1.5 px-0.5">
            <button
              onClick={() => setConnSheetOpen(true)}
              className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1.5 rounded-full hover:bg-white/5 transition"
              style={{ color: disabledConns.length ? 'var(--warn)' : anyConnOn ? 'var(--ok, #34d399)' : 'var(--text2)' }}
              title={t('เปิด-ปิดการเชื่อมต่อในแชทนี้', 'Toggle connections for this chat')}
            >
              <Plug size={12} /> {anyConnOn ? t('ต่ออยู่ · ใช้เครื่องมือได้', 'Connected · tools ready') : t('เชื่อมต่อ', 'Connections')}
              {disabledConns.length > 0 && <span className="text-[9px] px-1 rounded-full" style={{ background: 'color-mix(in srgb, var(--warn) 20%, transparent)' }}>{disabledConns.length}</span>}
            </button>
            <div className="flex-1" />
            <button
              onClick={() => setAgentSheetOpen(true)}
              className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1.5 rounded-full hover:bg-white/5 transition"
              style={{ color: conv.agentMode ? 'var(--acc2)' : 'var(--text2)' }}
            >
              <Bot size={12} />
              {conv.agentMode ? (selectedAgentDef?.name ?? t('เอเจนต์', 'Agent')) : t('แชท', 'Chat')}
              <ChevronDown size={11} />
            </button>
            <button
              onClick={() => setModelSheetOpen(true)}
              className="flex items-center gap-1 text-[11px] font-mono px-2.5 py-1.5 rounded-full hover:bg-white/5 transition max-w-40"
              style={{ color: 'var(--text2)' }}
            >
              <Layers size={12} className="shrink-0" />
              <span className="truncate">{conv.model || provider?.models[0] || 'auto'}</span>
              <ChevronDown size={11} className="shrink-0" />
            </button>
          </div>
        </div>
      </div>

      {/* ===== Bottom sheet: เลือก GitHub Repo / Branch (แบบ Arena) ===== */}
      {repoSheetOpen && (
        <>
          <div className="sheet-overlay" onClick={() => setRepoSheetOpen(false)} />
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="sheet-panel max-w-md mx-auto">
            <div className="sheet-grab" />
            {repoStep === 'repo' ? (
              <>
                <div className="font-bold text-base mb-2 px-1 flex items-center gap-2"><GitBranch size={16} style={{ color: 'var(--acc2)' }} /> {t('เลือก Repository', 'Choose a repository')}</div>
                <div className="relative mb-2">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text2)' }} />
                  <input
                    value={ghRepoSearch}
                    onChange={(e) => setGhRepoSearch(e.target.value)}
                    placeholder={t('ค้นหา repository...', 'Search repositories...')}
                    className="w-full rounded-xl pl-9 pr-3 py-2.5 text-xs"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)', outline: 'none' }}
                  />
                </div>
                <div className="space-y-1 max-h-72 overflow-y-auto mb-2">
                  {ghBusy && !ghRepoList ? (
                    <div className="py-6 flex justify-center"><Spinner size={18} /></div>
                  ) : (
                    (ghRepoList ?? [])
                      .filter((r) => r.full_name.toLowerCase().includes(ghRepoSearch.toLowerCase()))
                      .slice(0, 40)
                      .map((r) => {
                        const active = conv.githubRepo?.owner === r.owner.login && conv.githubRepo?.repo === r.name;
                        return (
                          <button key={r.full_name} onClick={() => pickRepo(r)} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition hover:bg-white/5" style={active ? { background: 'color-mix(in srgb, var(--acc1) 12%, transparent)' } : undefined}>
                            <GitBranch size={13} style={{ color: 'var(--acc2)' }} className="shrink-0" />
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-semibold truncate font-mono">{r.full_name}</span>
                              <span className="block text-[10px] truncate" style={{ color: 'var(--text2)' }}>
                                {r.private ? 'private' : 'public'} · {r.default_branch}{r.description ? ` · ${r.description}` : ''}
                              </span>
                            </span>
                            {active && <Check size={14} style={{ color: 'var(--ok)' }} className="shrink-0" />}
                          </button>
                        );
                      })
                  )}
                  {ghRepoList && ghRepoList.length === 0 && !ghBusy && (
                    <div className="py-4 text-center text-xs" style={{ color: 'var(--text2)' }}>{t('ยังไม่มี repo ในบัญชีนี้', 'No repositories in this account yet')}</div>
                  )}
                </div>
                <button
                  onClick={() => { setRepoSheetOpen(false); setCreateRepoOpen(true); }}
                  className="w-full glass rounded-xl py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[var(--acc1)] transition"
                  style={{ color: 'var(--acc2)' }}
                >
                  {t('+ สร้าง Repository ใหม่ (ตั้งค่าได้แบบ GitHub)', '+ Create new repository (full GitHub options)')}
                </button>
              </>
            ) : (
              <>
                <button onClick={() => setRepoStep('repo')} className="text-[11px] flex items-center gap-1 mb-2 px-1" style={{ color: 'var(--text2)' }}>
                  <ChevronLeft size={12} /> {t('กลับไปเลือก repo', 'Back to repositories')}
                </button>
                <div className="font-bold text-sm mb-2 px-1 font-mono truncate">{pendingRepo?.owner}/{pendingRepo?.repo}</div>
                <div className="text-[11px] mb-1.5 px-1" style={{ color: 'var(--text2)' }}>{t('เลือก branch ที่จะให้เอเจนต์ทำงานด้วย', 'Pick the branch the agent should work on')}</div>
                <div className="space-y-1 max-h-72 overflow-y-auto">
                  {ghBusy || !ghBranchList ? (
                    <div className="py-6 flex justify-center"><Spinner size={18} /></div>
                  ) : (
                    ghBranchList.map((b) => {
                      const active = conv.githubRepo?.repo === pendingRepo?.repo && conv.githubRepo?.branch === b;
                      return (
                        <button key={b} onClick={() => pickBranch(b)} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition hover:bg-white/5" style={active ? { background: 'color-mix(in srgb, var(--acc1) 12%, transparent)' } : undefined}>
                          <GitBranch size={13} style={{ color: 'var(--ok)' }} className="shrink-0" />
                          <span className="min-w-0 flex-1 text-xs font-mono truncate">{b}</span>
                          {active && <Check size={14} style={{ color: 'var(--ok)' }} className="shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </motion.div>
        </>
      )}
      <CreateRepoModal
        open={createRepoOpen}
        onClose={() => setCreateRepoOpen(false)}
        token={ghToken}
        onCreated={(r) => {
          updateConversation(conv.id, { githubRepo: { owner: r.owner, repo: r.name, branch: r.branch } });
          setGhRepoList(null); // โหลานรายการใหม่ครั้งหน้า
          hapticOk();
          toast(t(`สร้างและเลือก ${r.owner}/${r.name} ให้แล้ว`, `Created & selected ${r.owner}/${r.name}`));
        }}
      />

      {/* ===== Bottom sheet: แนบไฟล์ ===== */}
      {attachSheetOpen && (
        <>
          <div className="sheet-overlay" onClick={() => setAttachSheetOpen(false)} />
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="sheet-panel max-w-md mx-auto">
            <div className="sheet-grab" />
            <div className="font-bold text-base mb-3 px-1">{t('แนบอะไรดี?', 'Add to chat')}</div>
            <div className="space-y-2">
              {[
                { icon: Camera, title: t('ถ่ายรูปจากกล้อง', 'Camera photo'), desc: t('ถ่ายแล้วแนบเข้าแชททันที', 'Take a photo and attach it right away'), act: () => camRef.current?.click() },
                { icon: ImageIcon, title: t('รูปภาพ', 'Photo / image'), desc: t('โมเดลเห็นรูปเลย — รูปใหญ่ถูกย่อให้อัตโนมัติ ส่งไวไม่กินเน็ต', 'The model sees the image directly. Big photos are shrunk first.'), act: () => fileRef.current?.click() },
                { icon: FileText, title: t('เอกสาร / ไฟล์ข้อความ', 'Document / file'), desc: t('คัดลอกเนื้อหาส่งให้ AI อ่าน — รองรับ txt, md, code, PDF (Gemini)', 'Content is copied for the AI to read — txt, md, code, PDF (Gemini)'), act: () => docRef.current?.click() },
                { icon: FolderOpen, title: t('เลือกจากไฟล์ในเครื่อง', 'From files'), desc: t('ไฟล์อะไรก็ได้ ขนาดไหนก็ได้ ไม่คัดลอก — แนบชื่อไฟล์ไปด้วย', 'Any file, any size — attached by name'), act: () => anyFileRef.current?.click() },
                { icon: BookmarkPlus, title: t('คำสั่งลัดของฉัน', 'My saved prompts'), desc: t('คลังข้อความที่ใช้บ่อย แตะเดียวใส่ลงช่องพิมพ์', 'Your frequently-used prompts — one tap to insert'), act: () => setPromptSheetOpen(true) },
              ].map((o) => (
                <button key={o.title} onClick={() => { setAttachSheetOpen(false); hapticTap(); o.act(); }} className="w-full glass rounded-2xl p-3.5 flex items-center gap-3 text-left hover:border-[var(--acc1)] transition">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'color-mix(in srgb, var(--acc1) 14%, transparent)', color: 'var(--acc1)' }}>
                    <o.icon size={18} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{o.title}</span>
                    <span className="block text-[11px] mt-0.5" style={{ color: 'var(--text2)' }}>{o.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        </>
      )}

      {/* ===== Bottom sheet: เลือกโหมด + เอเจนต์ ===== */}
      {agentSheetOpen && (
        <>
          <div className="sheet-overlay" onClick={() => setAgentSheetOpen(false)} />
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="sheet-panel max-w-md mx-auto">
            <div className="sheet-grab" />
            <div className="font-bold text-base mb-1 px-1">{t('เลือกผู้ช่วย — แตะเดียวจบ', 'Pick an assistant — one tap')}</div>
            <p className="text-[11px] mb-3 px-1" style={{ color: 'var(--text2)' }}>
              {t('แตะชื่อเดียวเปิดโหมดเอเจนต์ให้เลย พร้อมรันอัตโนมัติ ไม่ต้องตั้งค่าอะไรเพิ่ม', 'One tap turns the agent on with auto-run — nothing else to configure')}
            </p>
            <div className="space-y-1.5 mb-3 max-h-72 overflow-y-auto">
              {[HARU_MAIN, ...agentDefs].map((a) => {
                const active = conv.agentMode && (conv.agentDefId ?? '') === a.id;
                return (
                  <button
                    key={a.id || 'haru-main'}
                    onClick={() => { updateConversation(conv.id, { agentMode: true, agentDefId: a.id || undefined, agentSpeed: conv.agentSpeed ?? 'auto' }); setAgentSheetOpen(false); hapticOk(); }}
                    className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left hover:border-[var(--acc1)] transition"
                    style={active ? { borderColor: 'var(--acc1)' } : undefined}
                  >
                    <img src={a.avatar} alt="" className="w-10 h-10 rounded-xl object-cover shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold truncate">{a.name}</span>
                      <span className="block text-[10px] truncate" style={{ color: 'var(--text2)' }}>{a.description}</span>
                    </span>
                    {active && <Check size={15} style={{ color: 'var(--acc1)' }} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
            {conv.agentMode && (
              <div className="mb-2.5">
                <ToggleRow
                  icon={<Zap size={14} />}
                  label={t('รันอัตโนมัติ — ไม่ต้องถาม', 'Auto-run — no asking')}
                  desc={t('เปิดไว้ = ทำงานให้ยาว ๆ รวดเดียว / ปิด = ถามก่อนใช้เครื่องมือ', 'On = works straight through / Off = asks before each tool')}
                  checked={agentSpeed === 'auto'}
                  onChange={(v) => updateConversation(conv.id, { agentSpeed: v ? 'auto' : 'ask' })}
                />
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => { updateConversation(conv.id, { agentMode: false }); setAgentSheetOpen(false); }}
                className={`flex-1 rounded-xl py-2.5 text-xs font-medium transition ${!conv.agentMode ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
              >
                {t('แชทปกติ', 'Plain chat')}
              </button>
              <button
                onClick={() => { setCompareOn(!compareOn); updateConversation(conv.id, { agentMode: false }); setAgentSheetOpen(false); }}
                className={`flex-1 rounded-xl py-2.5 text-xs font-medium transition ${compareOn ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
              >
                {t('เทียบ 2 โมเดล', 'Compare 2')}
              </button>
            </div>
          </motion.div>
        </>
      )}

      {/* ===== Bottom sheet: เลือกโมเดล (ทุกคีย์ที่ใส่ไว้ + งานพิเศษ) ===== */}
      {modelSheetOpen && (
        <>
          <div className="sheet-overlay" onClick={() => setModelSheetOpen(false)} />
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="sheet-panel max-w-md mx-auto">
            <div className="sheet-grab" />
            <div className="font-bold text-base mb-3 px-1">{t('เลือกโมเดลและงาน', 'Model & task')}</div>

            <div className="text-[11px] font-semibold mb-1.5 px-1" style={{ color: 'var(--text2)' }}>{t('งานพิเศษ', 'Task')}</div>
            <div className="flex gap-1.5 flex-wrap mb-4">
              {TASKS.map((x) => (
                <button key={x.id} onClick={() => setTask(x.id)} className={`px-3 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1.5 transition ${task === x.id ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}>
                  {x.icon} {x.label}
                </button>
              ))}
            </div>

            <div className="text-[11px] font-semibold mb-1.5 px-1" style={{ color: 'var(--text2)' }}>{t('ผู้ให้บริการ (จากคีย์ที่ใส่ไว้ทั้งหมด)', 'Provider (from all your keys)')}</div>
            <div className="space-y-1.5 mb-4 max-h-56 overflow-y-auto">
              <button
                onClick={() => { updateConversation(conv.id, { keyId: '', model: '' }); setExtraModels([]); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition ${conv.keyId === '' ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
              >
                <ProviderMark provider={KEYLESS_PROVIDER} size={26} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold truncate">{KEYLESS_PROVIDER.name}</span>
                  <span className="block text-[10px] opacity-70">{t('ใช้ได้เลย ฟรี ไม่ต้องมีคีย์', 'Works instantly, free, no key')}</span>
                </span>
                {conv.keyId === '' && <Check size={14} />}
              </button>
              {keys.map((k) => {
                const p = providerById(k.providerId, customProviders);
                const active = conv.keyId === k.id;
                return (
                  <button
                    key={k.id}
                    onClick={() => { updateConversation(conv.id, { keyId: k.id, model: '' }); setExtraModels([]); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition ${active ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}
                  >
                    {p && <ProviderMark provider={p} size={26} />}
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold truncate">{k.label}</span>
                      <span className="block text-[10px] opacity-70">{p?.name}</span>
                    </span>
                    {active && <Check size={14} />}
                  </button>
                );
              })}
              {keys.length === 0 && (
                <button onClick={() => { setModelSheetOpen(false); go('keys'); }} className="w-full glass rounded-xl px-3 py-3 text-xs text-left" style={{ color: 'var(--acc2)' }}>
                  {t('ยังไม่มีคีย์ — ไปเพิ่มที่หน้า API Keys (หลายเจ้ามีคีย์ฟรี เช่น Groq, Gemini)', 'No keys yet — add one in API Keys (many free: Groq, Gemini)')}
                </button>
              )}
            </div>

            <div className="text-[11px] font-semibold mb-1.5 px-1 flex items-center justify-between" style={{ color: 'var(--text2)' }}>
              <span>{t('โมเดล', 'Model')}</span>
              <button onClick={fetchModels} className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--acc2)' }}>
                {fetchingModels ? <Spinner size={11} /> : <RefreshCw size={11} />} {t('ดึงรายชื่อโมเดล', 'Fetch models')}
              </button>
            </div>
            <Input value={conv.model} onChange={(e) => updateConversation(conv.id, { model: e.target.value })} placeholder={provider?.models[0] ?? 'auto'} className="font-mono !text-xs mb-2" />
            <div className="flex gap-1.5 flex-wrap mb-4 max-h-32 overflow-y-auto">
              {modelOptions.slice(0, 40).map((m) => (
                <button key={m} onClick={() => updateConversation(conv.id, { model: m })} className={`px-2.5 py-1 rounded-lg text-[10px] font-mono transition ${conv.model === m ? 'btn-grad' : 'glass hover:border-[var(--acc1)]'}`}>
                  {m}
                </button>
              ))}
            </div>
            <div className="rounded-xl px-3 py-2.5 text-[10px] leading-relaxed mb-2.5" style={{ background: 'color-mix(in srgb, var(--acc1) 8%, transparent)', color: 'var(--text2)' }}>
              {t('ทำไมฟรีเทียร์ในแอปถึงช้ากว่า AI Studio? — AI Studio ใช้โควตาภายในของ Google ส่วน API สาธารณะแบบฟรีถูกจำกัดจำนวนครั้งต่อนาที ถ้าติด limit ฮารุจะถามก่อนสลับโมเดลให้เสมอ (ไม่สลับเงียบ ๆ)', 'Why is the free tier slower than AI Studio? — AI Studio runs on Google\u2019s internal quota; the public free API is rate-limited per minute. On a limit, Haru always asks before switching models (never silently).')}
            </div>
            <Btn small variant="soft" className="w-full mb-2" onClick={() => {
              if (provider?.kind === 'gemini') {
                updateConversation(conv.id, { model: 'gemini-2.5-flash', params: { ...conv.params, thinking: 'low', maxTokens: 4096 } });
                toast(t('เปิดโหมดเร็วแล้ว — gemini-2.5-flash + คิดน้อย ตอบไว', 'Fast mode on — gemini-2.5-flash, light thinking, quick answers'));
              } else {
                updateConversation(conv.id, { keyId: '', model: 'openai-fast' });
                toast(t('เปิดโหมดเร็วแล้ว — ใช้ openai-fast ฟรีไม่ต้องใช้คีย์', 'Fast mode on — free keyless openai-fast'));
              }
              setModelSheetOpen(false);
            }}>
              <Zap size={13} /> {t('โหมดเร็ว (เน้นไว ประหยัดโควตา)', 'Fast mode (speed & quota friendly)')}
            </Btn>
            <Btn small variant="soft" className="w-full" onClick={() => { setModelSheetOpen(false); setShowRunSettings(true); }}>
              <SlidersHorizontal size={13} /> {t('ตั้งค่าขั้นสูง (พารามิเตอร์/System prompt)', 'Advanced (parameters / system prompt)')}
            </Btn>
          </motion.div>
        </>
      )}

      {/* ===== Bottom sheet: Connections เปิด-ปิดรายแชท ===== */}
      {connSheetOpen && (
        <>
          <div className="sheet-overlay" onClick={() => setConnSheetOpen(false)} />
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="sheet-panel max-w-md mx-auto">
            <div className="sheet-grab" />
            <div className="font-bold text-base mb-1 px-1">{t('การเชื่อมต่อในแชทนี้', 'Connections in this chat')}</div>
            <p className="text-[11px] mb-3 px-1" style={{ color: 'var(--text2)' }}>
              {t('เปิด-ปิดได้อิสระแต่ละแชท — แชทไหนไม่ใช้ก็ปิดได้ ไม่ปนกัน', 'Toggle independently per chat — disable what this chat does not need')}
            </p>
            <div className="space-y-1.5">
              {pluginInstances.some((i) => i.defId === 'github') && (
                <ToggleRow icon={<Globe size={14} />} label="GitHub" desc={t('เครื่องมือสร้าง repo / เขียนไฟล์ / เปิด issue', 'Repo / file / issue tools')} checked={!disabledConns.includes('github')} onChange={() => toggleConn('github')} />
              )}
              {mcpServers.map((s) => (
                <ToggleRow key={s.id} icon={<Plug size={14} />} label={`MCP: ${s.name}`} desc={s.url} checked={!disabledConns.includes('mcp') && s.enabled !== false} onChange={() => toggleConn('mcp')} />
              ))}
              {anyConnOn && (
                <ToggleRow icon={<Zap size={14} />} label={t('ลงมือเอง (Auto-run)', 'Auto-run (hands-on)')} desc={t('ให้ฮารุเขียนไฟล์/commit ได้เลย ไม่ต้องกดอนุญาตทีละครั้ง', 'Let Haru write files & commit without asking each time')} checked={(conv.agentSpeed ?? 'ask') === 'auto'} onChange={() => updateConversation(conv.id, { agentSpeed: (conv.agentSpeed ?? 'ask') === 'auto' ? 'ask' : 'auto' })} />
              )}
              {pluginInstances.filter((i) => i.defId !== 'github' && i.enabled).map((i) => (
                <ToggleRow key={i.id} icon={<Layers size={14} />} label={i.name ?? i.defId} desc={t('ปลั๊กอินที่ติดตั้งไว้', 'Installed plugin')} checked={!disabledConns.includes(`plugin:${i.id}`)} onChange={() => toggleConn(`plugin:${i.id}`)} />
              ))}
              {mcpServers.length === 0 && pluginInstances.length === 0 && (
                <div className="glass rounded-xl px-3 py-4 text-xs text-center" style={{ color: 'var(--text2)' }}>
                  {t('ยังไม่ได้เชื่อมต่ออะไรเลย — เพิ่มปลั๊กอิน/MCP ได้จากเมนู 3 ขีด', 'Nothing connected yet — add plugins/MCP from the 3-line menu')}
                </div>
              )}
            </div>
            <button onClick={() => { setConnSheetOpen(false); go('mcp'); }} className="w-full mt-2.5 glass rounded-xl py-2.5 text-xs font-medium" style={{ color: 'var(--acc2)' }}>
              {t('จัดการการเชื่อมต่อทั้งหมด', 'Manage all connections')}
            </button>
            <ConfirmBtn small className="w-full mt-2" onConfirm={() => { updateConversation(conv.id, { messages: [] }); setConnSheetOpen(false); toast(t('ล้างบริบทแชทนี้แล้ว — เริ่มใหม่ความจำสะอาด (repo และการตั้งค่ายังอยู่ครบ)', 'Chat context cleared — fresh start (repo & settings kept)'), 'success'); }}>
              {t('เริ่มบริบทใหม่ (ล้างประวัติแชทนี้ — แก้โมเดลติดหล่ม/โม้ซ้ำ)', 'Fresh context (clear history — fixes stuck/repeating models)')}
            </ConfirmBtn>
          </motion.div>
        </>
      )}

      {/* ===== Modal: ติด Rate Limit — ถามก่อนสลับโมเดล (ไม่สลับเงียบ ๆ) ===== */}
      <Modal open={limitOffer !== null} onClose={() => setLimitOffer(null)} title={t('โมเดลที่เลือกติด Limit อยู่ตอนนี้', 'Your selected model is rate-limited')}>
        {limitOffer && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              {t('ฮารุไม่สลับโมเดลให้เองเงียบ ๆ เพราะคุณอาจตั้งใจใช้ตัวนี้อยู่ — จะเอายังไงดี?', 'Haru never switches models silently — you chose this one deliberately. What would you like to do?')}
            </p>
            <Btn variant="soft" className="w-full" onClick={() => { const txt = limitOffer.text; setLimitOffer(null); window.setTimeout(() => { void send(txt); }, 80); }}>
              <RefreshCw size={14} /> {t('รอสักครู่แล้วลองใหม่ด้วยโมเดลเดิม', 'Wait & retry with the same model')}
            </Btn>
            <Btn className="w-full" onClick={() => { const txt = limitOffer.text; setLimitOffer(null); window.setTimeout(() => { void send(txt, { forceFallback: true }); }, 80); }}>
              <Zap size={14} /> {t(`สลับไป ${limitOffer.fallbackLabel} เฉพาะคำตอบนี้`, `Switch to ${limitOffer.fallbackLabel} for this answer only`)}
            </Btn>
            <div className="text-[10px] text-center" style={{ color: 'var(--text2)' }}>
              {t('คำตอบจากโมเดลสำรองจะติดป้ายบอกชัดเจน — เปิดสลับอัตโนมัติได้ใน Settings ถ้าต้องการ', 'Fallback answers are always clearly labeled — enable auto-switch in Settings if you want')}
            </div>
          </div>
        )}
      </Modal>

      {/* ===== Bottom sheet: คลังคำสั่งลัด ===== */}
      {promptSheetOpen && (
        <>
          <div className="sheet-overlay" onClick={() => setPromptSheetOpen(false)} />
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="sheet-panel max-w-md mx-auto">
            <div className="sheet-grab" />
            <div className="font-bold text-base mb-1 px-1 flex items-center gap-2"><BookmarkPlus size={16} style={{ color: 'var(--acc2)' }} /> {t('คำสั่งลัดของฉัน', 'My saved prompts')}</div>
            <p className="text-[11px] mb-3 px-1" style={{ color: 'var(--text2)' }}>{t('แตะเพื่อใส่ลงช่องพิมพ์ทันที — แก้ไขก่อนส่งได้', 'Tap to drop into the composer — edit before sending')}</p>
            {input.trim() && (
              <button
                onClick={() => {
                  const v = input.trim();
                  const st = useVault.getState();
                  if (!st.settings.quickPrompts.includes(v)) {
                    st.setSettings({ quickPrompts: [v, ...st.settings.quickPrompts].slice(0, 30) });
                    toast(t('บันทึกเป็นคำสั่งลัดแล้ว', 'Saved to your prompts'));
                  }
                }}
                className="w-full glass rounded-xl py-2.5 text-xs font-medium mb-2 hover:border-[var(--acc1)] transition flex items-center justify-center gap-1.5"
                style={{ color: 'var(--acc2)' }}
              >
                <BookmarkPlus size={13} /> {t('บันทึกข้อความปัจจุบันเป็นคำสั่งลัด', 'Save current message as a prompt')}
              </button>
            )}
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {(useVault.getState().settings.quickPrompts).map((p, i) => (
                <div key={i} className="glass rounded-xl px-3 py-2.5 flex items-center gap-2">
                  <button onClick={() => { setInput(p); setPromptSheetOpen(false); window.setTimeout(() => inputRef.current?.focus(), 60); }} className="flex-1 min-w-0 text-left text-xs truncate hover:text-[var(--acc2)] transition">{p}</button>
                  <button onClick={() => {
                    const st = useVault.getState();
                    st.setSettings({ quickPrompts: st.settings.quickPrompts.filter((_, j) => j !== i) });
                  }} className="p-1 rounded hover:bg-white/10 shrink-0" style={{ color: 'var(--err)' }}><Trash2 size={12} /></button>
                </div>
              ))}
              {useVault.getState().settings.quickPrompts.length === 0 && (
                <div className="glass rounded-xl px-3 py-5 text-xs text-center" style={{ color: 'var(--text2)' }}>
                  {t('ยังไม่มีคำสั่งลัด — พิมพ์ข้อความในช่องพิมพ์แล้วกดปุ่มด้านบนเพื่อบันทึก', 'No saved prompts yet — type a message and save it with the button above')}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}

      {/* ===== Modal: ส่งออก/แชทแชท 3 แบบ ===== */}
      <Modal open={exportOpen} onClose={() => setExportOpen(false)} title={t('ส่งออกบทสนทนา', 'Export conversation')}>
        <div className="space-y-2">
          <button onClick={() => { exportMd(); setExportOpen(false); }} className="w-full glass rounded-2xl p-3.5 flex items-center gap-3 text-left hover:border-[var(--acc1)] transition">
            <FileText size={18} style={{ color: 'var(--acc2)' }} />
            <span><span className="block text-sm font-semibold">{t('ไฟล์ Markdown (.md)', 'Markdown file (.md)')}</span><span className="block text-[11px]" style={{ color: 'var(--text2)' }}>{t('เก็บไว้แก้ไขต่อ/นำเข้าที่อื่น', 'Keep or edit elsewhere')}</span></span>
          </button>
          <button onClick={() => { exportHtml(); setExportOpen(false); }} className="w-full glass rounded-2xl p-3.5 flex items-center gap-3 text-left hover:border-[var(--acc1)] transition">
            <FileJson size={18} style={{ color: 'var(--acc1)' }} />
            <span><span className="block text-sm font-semibold">{t('ไฟล์ HTML สวย ๆ → พิมพ์เป็น PDF ได้', 'Styled HTML → print to PDF')}</span><span className="block text-[11px]" style={{ color: 'var(--text2)' }}>{t('เปิดในเบราว์เซอร์แล้วสั่งพิมพ์ → Save as PDF', 'Open in a browser, then Print → Save as PDF')}</span></span>
          </button>
          <button onClick={() => { void shareLong(); setExportOpen(false); }} className="w-full glass rounded-2xl p-3.5 flex items-center gap-3 text-left hover:border-[var(--acc1)] transition">
            <Share2 size={18} style={{ color: 'var(--ok)' }} />
            <span><span className="block text-sm font-semibold">{t('แชร์ทั้งบทสนทนาเป็นรูปภาพยาว', 'Share whole conversation as one tall image')}</span><span className="block text-[11px]" style={{ color: 'var(--text2)' }}>{t('รวมทุกข้อความในการ์ดเดียว', 'Every message in a single card')}</span></span>
          </button>
        </div>
      </Modal>

      {/* ===== Modal เลือกเอเจนต์เป็นการ์ด ===== */}
      <Modal open={agentPickerOpen} onClose={() => setAgentPickerOpen(false)} title={t('เลือกเอเจนต์ให้ฮารุ', 'Pick an agent')} wide>
        <div className="space-y-3">
          <p className="text-xs" style={{ color: 'var(--text2)' }}>
            {t('แต่ละเอเจนต์มีบุคลิกและชุดเครื่องมือเฉพาะตัว — เลือกแล้วฮารุจะทำงานตามแบบนั้นทันที (ใช้ได้ทุกผู้ให้บริการ ไม่จำกัดแค่ Gemini แล้ว)', 'Each agent has its own persona and tools — works with any provider now, not just Gemini')}
          </p>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {[HARU_MAIN, ...agentDefs].map((a) => {
              const active = (conv.agentDefId ?? '') === a.id;
              return (
                <button
                  key={a.id || 'haru-main'}
                  onClick={() => { updateConversation(conv.id, { agentMode: true, agentDefId: a.id || undefined, agentSpeed: conv.agentSpeed ?? 'auto' }); setAgentPickerOpen(false); hapticOk(); }}
                  className="glass rounded-2xl p-3.5 text-left transition lift flex flex-col gap-2"
                  style={active ? { borderColor: 'var(--acc1)' } : undefined}
                >
                  <div className="flex items-center gap-2.5">
                    <img src={a.avatar} alt="" className="w-11 h-11 rounded-xl object-cover shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate flex items-center gap-1.5">
                        {a.name}
                        {active && <span className="text-[9px] px-1.5 py-0.5 rounded-full btn-grad">{t('ใช้อยู่', 'Active')}</span>}
                      </div>
                      <div className="text-[11px] mt-0.5 line-clamp-2" style={{ color: 'var(--text2)' }}>{a.description}</div>
                    </div>
                  </div>
                  <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text2)' }}>
                    {a.tools.length} tools: {a.tools.slice(0, 3).join(', ')}{a.tools.length > 3 ? '…' : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* ===== Run settings (พารามิเตอร์) ===== */}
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
              <Btn variant="ghost" onClick={() => answerApprove(false)} className="flex-1">{t('Reject', 'Reject')}</Btn>
              <Btn variant="soft" onClick={() => {
                const stNow = useVault.getState();
                const cur = stNow.settings.alwaysAllowTools ?? [];
                if (!cur.includes(approveReq.tool)) stNow.setSettings({ alwaysAllowTools: [...cur, approveReq.tool] });
                toast(t(`อนุญาต ${approveReq.tool} เสมอแล้ว — ถอนสิทธิ์ได้ในหน้าตั้งค่า`, `${approveReq.tool} always allowed — revoke in Settings`), 'success');
                answerApprove(true);
              }} className="flex-1"><CheckCheck size={14} /> {t('อนุญาตเสมอ', 'Always allow')}</Btn>
              <Btn onClick={() => answerApprove(true)} className="flex-1">{t('อนุญาต', 'Allow')}</Btn>
            </div>
            <p className="text-[10px] text-center" style={{ color: 'var(--text2)' }}>
              {t('"อนุญาตเสมอ" = เครื่องมือนี้ทำงานเองตลอด ไม่ต้องมานั่งกดทุกครั้ง (ถอนสิทธิ์ได้ในตั้งค่า)', '"Always allow" = this tool runs without asking from now on (revoke in Settings)')}
            </p>
          </div>
        )}
      </Modal>
      {/* ===== Modal: แก้สิทธิ์ token GitHub ได้จากในแชทเลย ===== */}
      <Modal open={ghFixOpen} onClose={() => setGhFixOpen(false)} title={t('แก้สิทธิ์ Token GitHub', 'Fix GitHub token access')}>
        <div className="space-y-3">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {t('token ที่ใช้อยู่ตอนนี้ "อ่านได้อย่างเดียว" งานเขียนไฟล์/release เลยโดน 403 ทุกครั้ง — เลือกวิธีใดก็ได้ด้านล่าง เสร็จแล้วกลับมาพิมพ์ "ไว้แล้ว" ในแชท ฮารุทำงานต่อให้ทันที', 'Your current token is read-only so every write hits 403 — pick either option below, then type "done" in chat and Haru continues right away')}
          </p>
          <GitHubConnect
            token={pluginInstances.find((i) => i.defId === 'github')?.config.token ?? ''}
            onToken={(tk) => {
              const inst = pluginInstances.find((i) => i.defId === 'github');
              if (inst) useVault.getState().updatePluginInstance(inst.id, { config: { ...inst.config, token: tk } });
              toast(t('บันทึก token สิทธิ์เขียนครบแล้ว! กลับไปพิมพ์ "ไว้แล้ว" ให้ฮารุทำงานต่อได้เลย', 'Full-write token saved! Type "done" in chat for Haru to continue'), 'success');
              setGhFixOpen(false);
            }}
          />
        </div>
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
      live: <Brain size={11} className="animate-pulse" style={{ color: 'var(--acc1)' }} />,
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

// ---------- ข้อความ (พับข้อความยาวเป็นชิป Text + ความเร็ว token/วิ + ปุ่มส่งต่อเมื่อพลาด) ----------
function fmtTime(ts: number) {
  try { return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch { return ''; }
}

// กล่อง "ความคิดของโมเดล" พับเก็บได้แบบ AI Studio
// ===== แถบกิจกรรมสด: บอกว่าฮารุกำลังคิด/ทำอะไร + ตัวจับเวลาเดินจริง + กดดูทั้งหมดได้ (ไม่โล่งอีกต่อไป) =====
function ActivityBar({ trace, thought, onToggle, traceOpen }: { trace?: AgentTraceLine[]; thought?: string; onToggle?: () => void; traceOpen?: boolean }) {
  const t = useT();
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSecs((x) => x + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  const last = trace && trace.length ? trace[trace.length - 1] : null;
  const statusText = last ? last.text : t('ฮารุกำลังคิด...', 'Haru is thinking...');
  return (
    <div className="mb-1.5">
      <div className="live-bar rounded-xl px-3 py-2 flex items-center gap-2">
        <span className="live-dot" />
        <span className="text-xs font-medium min-w-0 flex-1 truncate" style={{ color: 'var(--text)' }}>{statusText}</span>
        <span className="text-[10px] font-mono shrink-0 tabular-nums" style={{ color: 'var(--text2)' }}>{secs}s</span>
        {trace && trace.length > 0 && onToggle && (
          <button onClick={onToggle} className="text-[10px] shrink-0 px-2 py-1 rounded-lg press font-medium" style={{ background: 'color-mix(in srgb, var(--acc1) 16%, transparent)', color: 'var(--acc1)' }}>
            {traceOpen ? t('ซ่อน', 'Hide') : t(`ดูทั้งหมด ${trace.length}`, `Details ${trace.length}`)}
          </button>
        )}
      </div>
      {!last && thought && (
        <div className="mt-1.5 text-[11px] leading-relaxed px-1 whitespace-pre-wrap break-words max-h-20 overflow-hidden" style={{ color: 'var(--text2)' }}>
          {thought.slice(-220)}
        </div>
      )}
    </div>
  );
}

function ThoughtSection({ thought, live }: { thought: string; live: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const show = open || live;
  return (
    <div className="mb-2 rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)', background: 'color-mix(in srgb, var(--bg) 55%, transparent)' }}>
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] hover:bg-white/5 transition" style={{ color: 'var(--text2)' }}>
        <Brain size={12} style={live ? { color: 'var(--acc1)' } : undefined} className={live ? 'animate-pulse shrink-0' : 'shrink-0'} />
        <span className="font-medium shrink-0">{t('ความคิดของโมเดล (Thought)', 'Model thoughts')}</span>
        <span className="opacity-60 truncate">{live ? t('กำลังคิด...', 'thinking...') : `· ${thought.length.toLocaleString()} ${t('ตัวอักษร', 'chars')}`}</span>
        <ChevronDown size={12} className="ml-auto shrink-0" style={{ transform: show ? 'none' : 'rotate(-90deg)', transition: 'transform .15s ease' }} />
      </button>
      {show && (
        <div className="px-3 pb-2.5 pt-1 text-[11.5px] whitespace-pre-wrap break-words leading-relaxed max-h-64 overflow-y-auto" style={{ color: 'var(--text2)' }}>
          {thought}
        </div>
      )}
    </div>
  );
}

const MessageBubble = memo(function MessageBubble({ m, busy, isLast, retryText, onRetry, onVote, onRemember, onEdit, onRegenerate, hi }: {
  m: ChatMessage; busy: boolean; isLast: boolean; retryText: string;
  onRetry: (text: string) => void; onVote: (id: string, side: 'a' | 'b') => void; onRemember: (text: string) => void;
  onEdit?: (id: string) => void; onRegenerate?: () => void; hi?: boolean;
}) {
  const [traceOpen, setTraceOpen] = useState(false); // กดดู/ซ่อนสิ่งที่ฮารุทำมาแต่ละขั้น
  const t = useT();
  const toast = useToast();
  const lang = useVault((s) => s.settings.lang);
  const [expanded, setExpanded] = useState(false);

  if (m.role === 'user') {
    const isLong = m.content.length > 900 || m.content.split('\n').length > 20;
    const collapsed = isLong && !expanded;
    return (
      <motion.div id={`msg-${m.id}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end group rounded-2xl transition" style={hi ? { boxShadow: '0 0 0 2px var(--acc1)' } : undefined}>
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
          {collapsed ? (
            <button onClick={() => setExpanded(true)} className="text-chip !bg-white/15 !border-white/25">
              <FileText size={13} />
              <span>Text · {m.content.length.toLocaleString()} {t('ตัวอักษร — แตะเพื่อขยาย', 'chars — tap to expand')}</span>
            </button>
          ) : (
            <>
              <span className="whitespace-pre-wrap break-words leading-relaxed">{isLong ? m.content.slice(0, 4000) + (m.content.length > 4000 ? '…' : '') : m.content}</span>
              {isLong && (
                <button onClick={() => setExpanded(false)} className="block ml-auto mt-1 text-[10px] underline opacity-80">{t('พับเก็บ', 'Collapse')}</button>
              )}
            </>
          )}
          <div className="flex items-center gap-3 ml-auto mt-1.5 opacity-60">
            <span className="text-[10px] font-mono">{fmtTime(m.ts)}</span>
            {onEdit && !busy && (
              <button
                onClick={() => onEdit(m.id)}
                className="hover:opacity-100 transition"
                title={t('แก้ไขข้อความนี้แล้วถามใหม่', 'Edit this message and re-ask')}
              >
                <Pencil size={13} />
              </button>
            )}
            <button
              onClick={() => { copyText(m.content); hapticOk(); toast(t('คัดลอกข้อความแล้ว — ไปวางที่แชทอื่นได้เลย', 'Copied — paste it anywhere')); }}
              className="hover:opacity-100 transition"
              title={t('คัดลอกข้อความนี้', 'Copy this message')}
            >
              <Copy size={13} />
            </button>
            <button
              onClick={() => onRemember(m.content)}
              className="hover:opacity-100 transition"
              title={t('ให้ฮารุจำข้อความนี้', 'Let Haru remember this')}
            >
              <Brain size={12} />
            </button>
          </div>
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
    <motion.div id={`msg-${m.id}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5 rounded-2xl transition msg-cv" style={hi ? { boxShadow: '0 0 0 2px var(--acc1)' } : undefined}>
      <div className="w-8 h-8 rounded-xl glass flex items-center justify-center shrink-0 overflow-hidden">
        {m.agentTrace ? <Bot size={15} style={{ color: 'var(--acc2)' }} /> : <img src="./img/app-icon.png" alt="" className="w-8 h-8 rounded-xl object-cover" />}
      </div>
      <div className={`max-w-[88%] min-w-0 rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${m.error ? 'border border-red-400/50 text-red-300' : ''}`} style={{ background: 'var(--card-solid)', border: m.error ? undefined : '1px solid var(--border)' }}>
        {busy && !m.content && (isLast || (m.agentTrace && m.agentTrace.length > 0)) && (
          <ActivityBar trace={m.agentTrace} thought={m.thought} onToggle={() => setTraceOpen(!traceOpen)} traceOpen={traceOpen} />
        )}
        {m.agentTrace && m.agentTrace.length > 0 && (traceOpen
          ? <TraceLines trace={m.agentTrace} />
          : !(busy && !m.content) && (
            <button onClick={() => setTraceOpen(true)} className="mb-2 text-[10px] px-2.5 py-1 rounded-lg press flex items-center gap-1.5" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
              <Eye size={11} /> {t(`ดูสิ่งที่ฮารุทำมา (${m.agentTrace.length} ขั้น)`, `What Haru did (${m.agentTrace.length} steps)`)}
            </button>
          ))}
        {m.imageUrl && (
          <a href={m.imageUrl} target="_blank" rel="noreferrer" className="block mb-2">
            <img src={m.imageUrl} alt="" className="rounded-xl max-w-full w-80" loading="lazy" />
          </a>
        )}
        {m.fallbackNote && (
          <div className="text-[10px] mb-2 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5" style={{ background: 'color-mix(in srgb, var(--warn) 12%, transparent)', color: 'var(--warn)' }}>
            <Zap size={11} className="shrink-0" /> {m.fallbackNote}
          </div>
        )}
        {m.thought && <ThoughtSection thought={m.thought} live={busy && !m.content} />}
        {m.content ? <RichContent text={m.content} /> : busy ? <TypingDots /> : null}
        {m.error && isLast && retryText && !busy && (
          <Btn small variant="soft" onClick={() => onRetry(retryText)} className="mt-2">
            <RefreshCw size={12} /> {t('ส่งอีกครั้ง', 'Retry')}
          </Btn>
        )}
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
        {!m.error && isLast && !busy && m.agentTrace && m.content && (
          <Btn small variant="soft" onClick={() => onRetry(t('ทำต่อจากตรงเดิมให้เสร็จสมบูรณ์ อย่าเพิ่งสรุปถ้างานยังไม่ครบ', 'Continue from where you left off and finish the task completely'))} className="mt-2">
            <Sparkles size={12} /> {t('ทำต่อให้เสร็จ', 'Continue')}
          </Btn>
        )}
        {!m.error && m.content && (
          <div className="flex items-center gap-2.5 mt-2 opacity-60 flex-wrap">
            <span className="text-[10px] font-mono">{fmtTime(m.ts)}</span>
            <span className="text-[10px] font-mono truncate">{m.model}</span>
            {m.tps !== undefined && (
              <span className="text-[10px] font-mono" style={{ color: 'var(--acc2)' }}>{m.tps} tok/s</span>
            )}
            <button onClick={() => { copyText(m.content); hapticOk(); }} className="hover:opacity-100" title={t('คัดลอก', 'Copy')}><Copy size={13} /></button>
            <button onClick={() => { speakText(m.content, lang === 'th' ? 'th-TH' : 'en-US'); }} className="hover:opacity-100" title={t('อ่านออกเสียง', 'Read aloud')}><Volume2 size={13} /></button>
            <button onClick={async () => { const r = await shareAsImage(m.content); toast(r === 'shared' ? t('แชร์แล้ว', 'Shared') : t('บันทึกเป็นรูปภาพแล้ว', 'Saved as image')); }} className="hover:opacity-100" title={t('แชร์เป็นการ์ดรูปภาพ', 'Share as image card')}><Share2 size={13} /></button>
            <button onClick={() => onRemember(m.content.slice(0, 200))} className="hover:opacity-100" title={t('ให้ฮารุจำข้อความนี้', 'Let Haru remember this')}><Brain size={13} /></button>
            {onRegenerate && isLast && !busy && !m.error && (
              <button onClick={onRegenerate} className="hover:opacity-100" title={t('สร้างคำตอบใหม่', 'Regenerate')}><RefreshCw size={13} /></button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
});

// จุดเด้ง ๆ ระหว่างฮารุกำลังคิด (ลูกเล่นน่ารัก)
function TypingDots() {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-2 py-0.5">
      <span className="inline-flex gap-1 items-center">
        {[0, 1, 2].map((i) => (
          <span key={i} className="typing-dot" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </span>
      <span className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('ฮารุกำลังคิด...', 'Haru is thinking...')}</span>
    </span>
  );
}

export const RichContent = memo(function RichContent({ text }: { text: string }) {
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
          p.content.trim() ? (
            <div key={i} className="md-body">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  a: ({ href, children }) => (
                    <a href={href} target="_blank" rel="noreferrer">{children}</a>
                  ),
                }}
              >
                {p.content}
              </ReactMarkdown>
            </div>
          ) : null
        ) : (
          <CodeBlock key={i} lang={p.lang ?? ''} code={p.content} />
        ),
      )}
    </div>
  );
});

// แปลงชื่อภาษาที่ AI ใช้ → ภาษาที่ prism รู้จัก (ไฮไลต์สีได้)
const PRISM_LANG: Record<string, string> = {
  js: 'javascript', javascript: 'javascript', jsx: 'jsx', ts: 'typescript', typescript: 'typescript', tsx: 'tsx',
  py: 'python', python: 'python', go: 'go', rust: 'rust', rs: 'rust', c: 'c', cpp: 'cpp', 'c++': 'cpp',
  json: 'json', sql: 'sql', yaml: 'yaml', yml: 'yaml', md: 'markdown', markdown: 'markdown', css: 'css',
  html: 'markup', htm: 'markup', xml: 'markup', svg: 'markup', swift: 'swift', kotlin: 'kotlin', kt: 'kotlin',
  graphql: 'graphql',
};
const EXT_MAP: Record<string, string> = {
  javascript: 'js', typescript: 'ts', python: 'py', markup: 'html', markdown: 'md', rust: 'rs', kotlin: 'kt', yaml: 'yml',
};

export function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const t = useT();
  const toast = useToast();
  const [preview, setPreview] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const isHtml = /^(html?|svg)$/i.test(lang) || /^\s*<(!doctype|html|svg)/i.test(code);
  const isMd = lang.toLowerCase() === 'markdown' || lang.toLowerCase() === 'md';
  const prismLang = PRISM_LANG[lang.toLowerCase()] ?? '';
  const ext = EXT_MAP[prismLang] ?? (lang.toLowerCase().replace(/[^a-z0-9]/g, '') || 'txt');
  const lineCount = code.split('\n').length;

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
      {/* แถบหัวบล็อกแบบ AI Studio: ภาษา + จำนวนบรรทัด + คัดลอก/ดาวน์โหลด/พับเก็บ */}
      <div className="flex items-center gap-1 px-3 py-1.5 text-[10px]" style={{ background: 'rgba(127,127,127,0.12)' }}>
        <span className="font-mono flex items-center gap-1.5 flex-1 min-w-0" style={{ color: 'var(--text2)' }}>
          <MessageSquareText size={11} className="shrink-0" />
          <span className="font-semibold truncate">{lang || 'code'}</span>
          {lineCount > 1 && <span className="opacity-60 shrink-0">· {lineCount} {t('บรรทัด', 'lines')}</span>}
        </span>
        {isHtml && !collapsed && (
          <button onClick={() => setPreview(!preview)} className="px-2 py-0.5 rounded-md hover:bg-white/10 transition shrink-0">
            {preview ? t('ซ่อนพรีวิว', 'Hide preview') : t('พรีวิว', 'Preview')}
          </button>
        )}
        <button onClick={async () => { const ok = await copyText(code); toast(ok ? t('คัดลอกโค้ดแล้ว', 'Code copied') : 'copy failed', ok ? 'success' : 'error'); }} className="p-1.5 rounded-md hover:bg-white/10 transition shrink-0" title={t('คัดลอกโค้ด', 'Copy code')}>
          <Copy size={12} />
        </button>
        <button onClick={() => downloadFile(`code.${ext}`, code, 'text/plain')} className="p-1.5 rounded-md hover:bg-white/10 transition shrink-0" title={t('ดาวน์โหลดไฟล์โค้ด', 'Download code')}>
          <Download size={12} />
        </button>
        <button onClick={() => setCollapsed(!collapsed)} className="p-1.5 rounded-md hover:bg-white/10 transition shrink-0" title={collapsed ? t('กางโค้ดออก', 'Expand code') : t('พับเก็บโค้ด', 'Collapse code')}>
          <ChevronDown size={13} style={{ transform: collapsed ? 'rotate(-90deg)' : 'none', transition: 'transform .15s ease' }} />
        </button>
      </div>
      {!collapsed && (
        preview && isHtml ? (
          <iframe title="preview" srcDoc={isMd ? undefined : code} sandbox="allow-scripts" className="w-full h-64 bg-white" />
        ) : prismLang ? (
          <Highlight theme={{ ...themes.nightOwl, plain: { ...themes.nightOwl.plain, backgroundColor: 'transparent' } }} code={code} language={prismLang}>
            {({ style, tokens, getLineProps, getTokenProps }) => (
              <pre className="text-[11.5px] font-mono p-3 overflow-x-auto leading-relaxed whitespace-pre" style={{ ...style, background: 'transparent' }}>
                {tokens.map((line, i) => (
                  <div key={i} {...getLineProps({ line })}>
                    {line.map((token, key) => (
                      <span key={key} {...getTokenProps({ token })} />
                    ))}
                  </div>
                ))}
              </pre>
            )}
          </Highlight>
        ) : (
          <pre className="text-[11.5px] font-mono p-3 overflow-x-auto leading-relaxed whitespace-pre">{code}</pre>
        )
      )}
    </div>
  );
}
