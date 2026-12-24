// ===== หน้าแชทกับ AI (เล่นได้จริงด้วยคีย์ในคลังของคุณ) =====
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Cpu, Eraser, KeyRound, RefreshCw, Send, Settings2, User } from 'lucide-react';
import { useVault, providerById, uid } from '../store';
import { useT } from '../i18n';
import { PROVIDERS } from '../providers';
import { chatStream, testProviderKey } from '../api';
import { Btn, Card, ConfirmBtn, CopyBtn, EmptyState, Input, Select, Spinner, TextArea, useToast, type PageId } from '../components/ui';

export default function ChatPage({ go }: { go: (p: PageId) => void }) {
  const t = useT();
  const toast = useToast();
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const chat = useVault((s) => s.chat);
  const pushChat = useVault((s) => s.pushChat);
  const updateChat = useVault((s) => s.updateChat);
  const clearChat = useVault((s) => s.clearChat);
  const getKeyValue = useVault((s) => s.getKeyValue);

  const [keyId, setKeyId] = useState('');
  const [model, setModel] = useState('');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSys, setShowSys] = useState(false);
  const [sysPrompt, setSysPrompt] = useState(() => localStorage.getItem('aiv-sysprompt') ?? '');
  const [fetchingModels, setFetchingModels] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const selectedKey = keys.find((k) => k.id === keyId);
  const provider = selectedKey ? providerById(selectedKey.providerId, customProviders) : undefined;
  const modelOptions = useMemo(() => {
    if (!provider) return [];
    return [...new Set([...(selectedKey?.models ?? []), ...provider.models])];
  }, [provider, selectedKey]);

  useEffect(() => {
    if (!keyId && keys.length > 0) setKeyId(keys[0].id);
  }, [keys, keyId]);
  useEffect(() => {
    if (provider && !modelOptions.includes(model)) setModel(modelOptions[0] ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyId, provider?.id]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat.length, chat[chat.length - 1]?.content]);

  const saveSys = (v: string) => { setSysPrompt(v); localStorage.setItem('aiv-sysprompt', v); };

  const fetchModels = async () => {
    if (!provider || !selectedKey) return;
    setFetchingModels(true);
    const r = await testProviderKey(provider, getKeyValue(selectedKey.id), selectedKey.baseUrl);
    if (r.ok && r.models?.length) {
      setModel(r.models[0]);
      toast(t(`ดึงโมเดลได้ ${r.models.length} ตัว — พิมพ์ชื่อโมเดลที่ต้องการได้เลย`, `Fetched ${r.models.length} models — type any model name`));
      // เก็บรายชื่อโมเดลไว้ใน input datalist ชั่วคราว
      setExtraModels(r.models.slice(0, 100));
    } else {
      toast(r.message, 'error');
    }
    setFetchingModels(false);
  };
  const [extraModels, setExtraModels] = useState<string[]>([]);
  const allModelOptions = useMemo(() => [...new Set([...modelOptions, ...extraModels])], [modelOptions, extraModels]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    if (!selectedKey || !provider) { toast(t('เลือกคีย์ก่อน', 'Select a key first'), 'error'); return; }
    if (!model.trim()) { toast(t('ระบุชื่อโมเดลก่อน', 'Pick a model first'), 'error'); return; }

    setInput('');
    const userMsg = { id: uid(), role: 'user' as const, content: text, ts: Date.now() };
    pushChat(userMsg);
    const aiId = uid();
    pushChat({ id: aiId, role: 'assistant', content: '', model, providerName: provider.name, ts: Date.now() });
    setBusy(true);

    const history = useVault.getState().chat
      .filter((m) => m.id !== aiId && !m.error)
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content }));
    const messages = [
      ...(sysPrompt.trim() ? [{ role: 'system' as const, content: sysPrompt.trim() }] : []),
      ...history,
    ];

    try {
      let acc = '';
      await chatStream(
        { provider, key: getKeyValue(selectedKey.id), baseUrl: selectedKey.baseUrl, model: model.trim(), messages },
        (d) => { acc += d; updateChat(aiId, { content: acc }); },
      );
      if (!acc.trim()) updateChat(aiId, { content: t('(ไม่มีข้อความตอบกลับ)', '(empty response)') });
    } catch (e) {
      const msg = (e as Error).message;
      updateChat(aiId, { content: msg, error: true });
      if (/CORS|เชื่อมต่อไม่ได้/i.test(msg)) {
        toast(t('ถ้าติด CORS ลองใช้ OpenRouter / Groq / Gemini ซึ่งรองรับการเรียกจาก browser', 'If blocked by CORS, try OpenRouter / Groq / Gemini which work from browsers'), 'info');
      }
    }
    setBusy(false);
  };

  if (keys.length === 0) {
    return (
      <Card>
        <EmptyState
          emoji="💬"
          title={t('แชทกับ AI จากคีย์ของคุณเอง', 'Chat with AI using your own keys')}
          desc={t('เพิ่ม API Key ลงคลังก่อน แล้วเลือกผู้ให้บริการกับโมเดลเพื่อเริ่มสนทนาได้ทันที รองรับทุกค่ายในคลัง', 'Add an API key first, then pick a provider and model to start chatting instantly')}
          action={<Btn onClick={() => go('keys')}><KeyRound size={15} /> {t('ไปเพิ่มคีย์', 'Add a key')}</Btn>}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {/* แถบตั้งค่า */}
      <Card className="p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1">
            <Select value={keyId} onChange={(e) => setKeyId(e.target.value)}>
              {keys.map((k) => {
                const p = providerById(k.providerId, customProviders);
                return <option key={k.id} value={k.id}>{p?.emoji} {k.label} · {p?.name}</option>;
              })}
            </Select>
          </div>
          <div className="flex-[1.4] flex gap-2">
            <Input list="model-list" value={model} onChange={(e) => setModel(e.target.value)} placeholder={t('ชื่อโมเดล', 'Model name')} className="font-mono flex-1" />
            <datalist id="model-list">
              {allModelOptions.map((m) => <option key={m} value={m} />)}
            </datalist>
            <Btn small variant="soft" onClick={fetchModels} disabled={fetchingModels} title={t('ดึงรายชื่อโมเดล', 'Fetch models')}>
              {fetchingModels ? <Spinner size={13} /> : <RefreshCw size={13} />}
            </Btn>
            <Btn small variant="ghost" onClick={() => setShowSys(!showSys)} title="System prompt"><Settings2 size={14} /></Btn>
            <ConfirmBtn small onConfirm={() => { clearChat(); toast(t('ล้างแชทแล้ว', 'Chat cleared'), 'info'); }}><Eraser size={13} /></ConfirmBtn>
          </div>
        </div>
        {showSys && (
          <TextArea rows={2} value={sysPrompt} onChange={(e) => saveSys(e.target.value)} placeholder={t('System prompt: กำหนดบุคลิก/คำสั่งให้ AI เช่น "ตอบเป็นภาษาไทยแบบเป็นกันเอง"', 'System prompt, e.g. "Answer concisely in Thai"')} />
        )}
        {provider && (
          <div className="text-[11px] flex items-center gap-2 flex-wrap" style={{ color: 'var(--text2)' }}>
            <Cpu size={12} /> {t('กำลังใช้', 'Using')} <b style={{ color: 'var(--text)' }}>{provider.name}</b> · <span className="font-mono">{model || '—'}</span>
            {selectedKey?.baseUrl && <span className="font-mono">· {selectedKey.baseUrl}</span>}
          </div>
        )}
      </Card>

      {/* พื้นที่แชท */}
      <Card className="p-4 min-h-[46vh] max-h-[58vh] overflow-y-auto space-y-3">
        {chat.length === 0 && (
          <div className="py-10 text-center text-sm" style={{ color: 'var(--text2)' }}>
            <div className="text-4xl mb-2 floaty">✨</div>
            {t('เริ่มบทสนทนาได้เลย — ถามอะไรก็ได้', 'Start the conversation — ask anything')}
            <div className="text-[11px] mt-2">{t('ข้อความถูกส่งตรงจากเครื่องคุณไปยังผู้ให้บริการ AI ด้วยคีย์ของคุณเอง', 'Messages go directly from your device to the AI provider with your own key')}</div>
          </div>
        )}
        {chat.map((m) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${m.role === 'user' ? 'btn-grad' : 'glass'}`}>
              {m.role === 'user' ? <User size={15} /> : <Bot size={15} />}
            </div>
            <div className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words ${m.role === 'user' ? 'btn-grad' : 'glass'} ${m.error ? '!border-red-400/50 text-red-300' : ''}`} style={m.role === 'user' ? undefined : { background: 'var(--card-solid)' }}>
              {m.content || (busy && m.role === 'assistant' ? <span className="cursor-blink">▌</span> : '')}
              {m.role === 'assistant' && !m.error && m.content && (
                <div className="flex items-center gap-2 mt-1.5 opacity-60">
                  <span className="text-[10px] font-mono">{m.model}</span>
                  <CopyBtn small text={m.content} />
                </div>
              )}
            </div>
          </motion.div>
        ))}
        <div ref={bottomRef} />
      </Card>

      {/* ช่องพิมพ์ */}
      <div className="flex gap-2 items-end">
        <TextArea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={t('พิมพ์ข้อความ... (Enter ส่ง, Shift+Enter ขึ้นบรรทัด)', 'Type a message... (Enter to send)')}
          className="flex-1 resize-none"
        />
        <Btn onClick={send} disabled={busy || !input.trim()} className="!px-4 !py-3">
          {busy ? <Spinner size={16} /> : <Send size={16} />}
        </Btn>
      </div>
    </div>
  );
}
