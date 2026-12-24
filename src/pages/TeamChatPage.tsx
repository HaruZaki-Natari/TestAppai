// ===== ทีม AI v1 — ห้องแชทที่ AI หลายโมเดลคุยกันเอง แบ่งงานตามบทบาท ร่วมมือกันทำภารกิจ/สร้างเกมลง GitHub =====
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CircleStop, Github, Plus, Send, Sparkles, Trash2, UsersRound, Crown, Code2, Search, ShieldCheck, Bot,
} from 'lucide-react';
import type { TeamMember, TeamMessage, TeamRoom } from '../types';
import { useVault, providerById, uid } from '../store';
import { useT } from '../i18n';
import { KEYLESS_PROVIDER } from '../providers';
import { chatStream, ghCreateRepo, ghWriteFile } from '../api';
import { hapticOk, hapticTap, openExternal } from '../haruFeatures';
import { Btn, Card, Field, Input, Modal, Select, Spinner, TextArea, ConfirmBtn, useToast } from '../components/ui';
import { RichContent } from './ChatPage';

const MEMBER_COLORS = ['#7d7ff6', '#5aa7c7', '#4cae8c', '#d3a24a', '#d66a80', '#8b5cf6'];

const ROLES: Record<TeamMember['role'], { icon: typeof Crown; th: string; en: string; sys: string }> = {
  leader: { icon: Crown, th: 'หัวหน้าทีม', en: 'Leader', sys: 'คุณเป็นหัวหน้าทีม — วางแผนงาน แตกงานเป็นข้อ ๆ มอบหมายให้สมาชิกตามความถนัด และสรุปผลสุดท้ายของทีม' },
  coder: { icon: Code2, th: 'นักเขียนโค้ด', en: 'Coder', sys: 'คุณเป็นนักเขียนโค้ด — สร้างโค้ดจริงที่ใช้งานได้ ใส่โค้ดในบล็อก ```ภาษา ... ``` ให้ครบทุกไฟล์' },
  reviewer: { icon: ShieldCheck, th: 'นักตรวจงาน', en: 'Reviewer', sys: 'คุณเป็นนักตรวจงาน — ตรวจงานของเพื่อนในทีม ติงจุดบกพร่อง และเสนอวิธีแก้ให้ดีขึ้นเสมอ' },
  researcher: { icon: Search, th: 'นักวิจัย', en: 'Researcher', sys: 'คุณเป็นนักวิจัย — เสนอข้อมูล ข้อเท็จจริง แนวทาง และตัวอย่างที่ช่วยให้ทีมทำงานได้ดีขึ้น' },
  free: { icon: Bot, th: 'อเนกประสงค์', en: 'All-rounder', sys: 'คุณเป็นสมาชิกทีมอเนกประสงค์ — ช่วยเสริมส่วนที่ทีมยังขาด' },
};

export default function TeamChatPage() {
  const t = useT();
  const toast = useToast();
  const rooms = useVault((s) => s.teamRooms);
  const activeRoomId = useVault((s) => s.activeTeamRoomId);
  const newTeamRoom = useVault((s) => s.newTeamRoom);
  const updateTeamRoom = useVault((s) => s.updateTeamRoom);
  const deleteTeamRoom = useVault((s) => s.deleteTeamRoom);
  const pushTeamMessage = useVault((s) => s.pushTeamMessage);
  const getKeyValue = useVault((s) => s.getKeyValue);
  const keys = useVault((s) => s.keys);
  const customProviders = useVault((s) => s.customProviders);
  const bumpUsage = useVault((s) => s.bumpUsage);
  const ghToken = useVault((s) => s.pluginInstances.find((i) => i.defId === 'github')?.config.token);

  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [typingName, setTypingName] = useState('');
  const [memberModal, setMemberModal] = useState<{ open: boolean; edit: TeamMember | null }>({ open: false, edit: null });
  const [mName, setMName] = useState('');
  const [mKeyId, setMKeyId] = useState('');
  const [mModel, setMModel] = useState('');
  const [mRole, setMRole] = useState<TeamMember['role']>('free');
  const [mission, setMission] = useState('');
  const [publishOpen, setPublishOpen] = useState(false);
  const [repoName, setRepoName] = useState('');
  const [publishing, setPublishing] = useState(false);
  const abortRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const room = rooms.find((r) => r.id === activeRoomId) ?? rooms[0];

  useEffect(() => {
    if (rooms.length === 0) newTeamRoom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.messages.length, typingName]);

  // ---------- สมาชิกทีม ----------
  const openMemberModal = (edit: TeamMember | null) => {
    setMemberModal({ open: true, edit });
    setMName(edit?.name ?? '');
    setMKeyId(edit?.keyId ?? '');
    setMModel(edit?.model ?? '');
    setMRole(edit?.role ?? 'free');
  };
  const saveMember = () => {
    if (!room || !mName.trim()) { toast(t('ตั้งชื่อสมาชิกก่อน', 'Name the member first'), 'error'); return; }
    const member: TeamMember = {
      id: memberModal.edit?.id ?? uid(),
      name: mName.trim(),
      keyId: mKeyId,
      model: mModel.trim(),
      role: mRole,
      color: memberModal.edit?.color ?? MEMBER_COLORS[room.members.length % MEMBER_COLORS.length],
    };
    const members = memberModal.edit
      ? room.members.map((m) => (m.id === member.id ? member : m))
      : [...room.members, member].slice(0, 5);
    updateTeamRoom(room.id, { members });
    setMemberModal({ open: false, edit: null });
    hapticOk();
  };
  const removeMember = (id: string) => {
    if (!room) return;
    updateTeamRoom(room.id, { members: room.members.filter((m) => m.id !== id) });
  };

  // สร้างทีมตัวอย่าง 3 คนอัตโนมัติ (ใช้คีย์ที่มี หรือ Pollinations ฟรีทั้งหมด)
  const createSampleTeam = () => {
    if (!room) return;
    const usable = keys.filter((k) => providerById(k.providerId, customProviders));
    const pick = (i: number) => usable[i] ?? null;
    const mk = (name: string, role: TeamMember['role'], i: number, model: string): TeamMember => {
      const k = pick(i);
      return { id: uid(), name, role, keyId: k?.id ?? '', model: k ? (providerById(k.providerId, customProviders)?.models[0] ?? '') : model, color: MEMBER_COLORS[i % MEMBER_COLORS.length] };
    };
    updateTeamRoom(room.id, {
      members: [
        mk(t('ฮารุหัวหน้าทีม', 'Haru leader'), 'leader', 0, 'openai'),
        mk(t('น้องโค้ด', 'Coder'), 'coder', 1, 'qwen-coder'),
        mk(t('พี่ตรวจงาน', 'Reviewer'), 'reviewer', 2, 'mistral'),
      ],
    });
    toast(t('สร้างทีมตัวอย่าง 3 คนแล้ว — แก้ไข/เพิ่มได้ตามใจ', 'Sample team of 3 created — edit or add more'));
    hapticOk();
  };

  // ---------- เครื่องยนต์ทีม: ผลัดกันพูด เห็นข้อความกันและกัน ----------
  const memberProvider = (m: TeamMember) => {
    if (!m.keyId) return { provider: KEYLESS_PROVIDER, key: '', baseUrl: undefined as string | undefined, model: m.model || KEYLESS_PROVIDER.models[0] };
    const k = keys.find((x) => x.id === m.keyId);
    if (!k) return { provider: KEYLESS_PROVIDER, key: '', baseUrl: undefined, model: m.model || KEYLESS_PROVIDER.models[0] };
    const provider = providerById(k.providerId, customProviders) ?? KEYLESS_PROVIDER;
    return { provider, key: getKeyValue(k.id), baseUrl: k.baseUrl, model: m.model || provider.models[0] };
  };

  const askMember = async (r: TeamRoom, m: TeamMember): Promise<string> => {
    const { provider, key, baseUrl, model } = memberProvider(m);
    const role = ROLES[m.role];
    const others = r.members.filter((x) => x.id !== m.id).map((x) => `${x.name} (${t(ROLES[x.role].th, ROLES[x.role].en)})`).join(', ');
    const sys =
      `${role.sys}\nคุณชื่อ "${m.name}" เป็นสมาชิกทีม AI ร่วมกับ: ${others || 'ไม่มี'} ` +
      `กติกาห้องทีม: คุยกับเพื่อนร่วมทีมได้ตรง ๆ ตอบสั้นกระชับ เน้นลงมือทำงานจริง ถ้าไม่มีอะไรจะเสริมให้ตอบว่า [PASS] เท่านั้น ตอบเป็นภาษาเดียวกับที่ผู้ใช้ใช้`;
    const history = r.messages.slice(-16).map((msg) =>
      msg.authorId === m.id
        ? { role: 'assistant' as const, content: msg.content }
        : { role: 'user' as const, content: `${msg.authorName}: ${msg.content}` },
    );
    let acc = '';
    await chatStream(
      { provider, key, baseUrl, model, messages: [{ role: 'system', content: sys }, ...history], gen: undefined as never },
      (d) => { acc += d; },
    );
    return acc.trim();
  };

  const runTeam = async (r: TeamRoom) => {
    setBusy(true);
    abortRef.current = false;
    try {
      for (let round = 0; round < Math.min(Math.max(r.rounds, 1), 3); round++) {
        for (const m of r.members) {
          if (abortRef.current) throw new Error('__aborted__');
          setTypingName(m.name);
          let reply = '';
          try {
            reply = await askMember(useVault.getState().teamRooms.find((x) => x.id === r.id) ?? r, m);
            bumpUsage(m.keyId || 'free', reply.length);
          } catch (e) {
            reply = '';
            pushTeamMessage(r.id, { id: uid(), authorId: m.id, authorName: m.name, color: m.color, role: 'member', content: (e as Error).message, ts: Date.now(), error: true });
          }
          if (reply && !/^\[PASS\]$/i.test(reply.trim())) {
            pushTeamMessage(r.id, { id: uid(), authorId: m.id, authorName: m.name, color: m.color, role: 'member', content: reply, ts: Date.now() });
          }
        }
      }
    } catch (e) {
      if ((e as Error).message !== '__aborted__') toast((e as Error).message, 'error');
    }
    setTypingName('');
    setBusy(false);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy || !room) return;
    if (room.members.length === 0) { toast(t('เพิ่มสมาชิกทีมก่อน (ปุ่ม + สมาชิก)', 'Add team members first (+ member button)'), 'error'); return; }
    hapticTap();
    setInput('');
    pushTeamMessage(room.id, { id: uid(), authorId: 'user', authorName: t('คุณ', 'You'), role: 'user', content: text, ts: Date.now() });
    await runTeam(room);
  };

  // ---------- ภารกิจทีม: สั่งงานใหญ่แล้วให้ทีมช่วยกันทำ ----------
  const runMission = async () => {
    const text = mission.trim();
    if (!text || busy || !room) return;
    if (room.members.length === 0) { toast(t('เพิ่มสมาชิกทีมก่อน', 'Add team members first'), 'error'); return; }
    hapticTap();
    setMission('');
    const sysMsg: TeamMessage = {
      id: uid(), authorId: 'system', authorName: t('ภารกิจ', 'Mission'), role: 'system', ts: Date.now(),
      content: t(`เริ่มภารกิจ: ${text} — หัวหน้าทีมวางแผน แต่ละคนทำตามถนัด`, `Mission start: ${text} — leader plans, everyone does their part`),
    };
    pushTeamMessage(room.id, sysMsg);
    pushTeamMessage(room.id, {
      id: uid(), authorId: 'user', authorName: t('คุณ', 'You'), role: 'user', ts: Date.now(),
      content: t(
        `ภารกิจของทีม: ${text}\nช่วยกันทำให้สำเร็จ — หัวหน้าทีมแตกงานและมอบหมาย นักเขียนโค้ดเขียนโค้ดจริงให้ครบ นักตรวจงานช่วยตรวจและเสนอปรับแก้`,
        `Team mission: ${text}\nWork together — leader breaks it down and assigns, coder writes complete real code, reviewer checks and improves`,
      ),
    });
    await runTeam(room);
    pushTeamMessage(room.id, {
      id: uid(), authorId: 'system', authorName: t('ภารกิจ', 'Mission'), role: 'system', ts: Date.now(),
      content: t('จบรอบภารกิจ — ถ้ามีโค้ดในแชท กดปุ่ม "ส่งขึ้น GitHub" ได้เลย หรือสั่งให้ทีมทำต่อได้', 'Mission round done — if there is code in chat, press "Push to GitHub", or tell the team to continue'),
    });
    hapticOk();
  };

  // ---------- ส่งผลงานขึ้น GitHub จริง ----------
  const codeBlocks = useMemo(() => {
    if (!room) return [] as { lang: string; code: string }[];
    const out: { lang: string; code: string }[] = [];
    const regex = /```(\w*)\n?([\s\S]*?)```/g;
    for (const m of room.messages) {
      if (m.role !== 'member' || m.error) continue;
      let match: RegExpExecArray | null;
      regex.lastIndex = 0;
      while ((match = regex.exec(m.content)) !== null) {
        out.push({ lang: (match[1] || 'txt').toLowerCase(), code: match[2] });
      }
    }
    return out;
  }, [room?.messages]);

  const publishToGithub = async () => {
    if (!room) return;
    if (!ghToken) { toast(t('เชื่อมต่อ GitHub ในหน้าปลั๊กอินก่อน (ใส่ token)', 'Connect GitHub in Plugins page first (add token)'), 'error'); return; }
    if (codeBlocks.length === 0) { toast(t('ยังไม่มีโค้ดในแชททีม — ลองสั่งภารกิจที่มีโค้ดก่อน', 'No code in team chat yet — run a code mission first'), 'error'); return; }
    setPublishing(true);
    try {
      const name = (repoName.trim() || `haru-team-${Date.now().toString(36)}`).replace(/[^\w.-]/g, '-');
      const repo = await ghCreateRepo(ghToken, { name, description: `สร้างโดยทีม AI ใน Haru AI — ${room.title}`, auto_init: true });
      const owner = repo.owner?.login ?? repo.full_name?.split('/')[0] ?? '';
      // รวมโค้ดเป็นไฟล์: html แรก = index.html ที่เหลือตั้งตามภาษา
      const ext: Record<string, string> = { html: 'html', css: 'css', js: 'js', javascript: 'js', ts: 'ts', tsx: 'tsx', py: 'py', python: 'py', json: 'json', md: 'md' };
      let htmlDone = false;
      let n = 1;
      const used: string[] = [];
      for (const b of codeBlocks.slice(0, 12)) {
        let fname: string;
        if ((b.lang === 'html' || /^\s*<(!doctype|html)/i.test(b.code)) && !htmlDone) { fname = 'index.html'; htmlDone = true; }
        else {
          const e = ext[b.lang] ?? 'txt';
          fname = `${b.lang === 'css' ? 'style' : b.lang === 'js' || b.lang === 'javascript' ? 'script' : 'file'}${n > 1 ? n : ''}.${e}`;
          n++;
        }
        if (used.includes(fname)) fname = `file${n++}.${ext[b.lang] ?? 'txt'}`;
        used.push(fname);
        await ghWriteFile(ghToken, owner, name, fname, b.code, `feat: add ${fname} (by Haru AI team)`);
      }
      const summary =
        `# ${room.title}\n\nสร้างโดยทีม AI ในแอป Haru AI\n\n## สมาชิกทีม\n${room.members.map((m) => `- ${m.name} (${t(ROLES[m.role].th, ROLES[m.role].en)})`).join('\n')}\n\n## บทสนทนาทีม (สรุป)\n\n` +
        room.messages.filter((m) => m.role !== 'system').slice(-20).map((m) => `**${m.authorName}:** ${m.content.slice(0, 400)}`).join('\n\n');
      await ghWriteFile(ghToken, owner, name, 'README.md', summary, 'docs: team README');
      pushTeamMessage(room.id, {
        id: uid(), authorId: 'system', authorName: 'GitHub', role: 'system', ts: Date.now(),
        content: t(`ส่งขึ้น GitHub สำเร็จ: ${repo.html_url}`, `Published to GitHub: ${repo.html_url}`),
      });
      toast(t('ทีมส่งผลงานขึ้น GitHub แล้ว!', 'Team published the work to GitHub!'));
      setPublishOpen(false);
      if (repo.html_url) openExternal(repo.html_url);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setPublishing(false);
  };

  if (!room) return null;

  return (
    <div className="flex flex-col h-full gap-2 max-w-3xl mx-auto w-full">
      {/* ===== หัวห้อง: เลือกห้อง + สมาชิก ===== */}
      <Card className="p-3 space-y-2.5">
        <div className="flex items-center gap-2">
          <UsersRound size={17} style={{ color: 'var(--acc2)' }} className="shrink-0" />
          <div className="flex-1 min-w-0">
            <Select value={room.id} onChange={(e) => useVault.setState({ activeTeamRoomId: e.target.value })} className="!text-xs">
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </Select>
          </div>
          <Btn small variant="ghost" onClick={() => newTeamRoom({ title: t('ห้องทีมใหม่', 'New team room') })}><Plus size={14} /></Btn>
          {rooms.length > 1 && (
            <ConfirmBtn small onConfirm={() => deleteTeamRoom(room.id)}><Trash2 size={13} /></ConfirmBtn>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {room.members.map((m) => {
            const R = ROLES[m.role];
            return (
              <button key={m.id} onClick={() => openMemberModal(m)} className="glass rounded-full pl-1.5 pr-2.5 py-1 text-[11px] flex items-center gap-1.5 hover:border-[var(--acc1)] transition">
                <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0" style={{ background: m.color }}>
                  <R.icon size={11} color="#fff" />
                </span>
                <span className="font-semibold">{m.name}</span>
              </button>
            );
          })}
          {room.members.length < 5 && (
            <button onClick={() => openMemberModal(null)} className="rounded-full px-2.5 py-1 text-[11px] flex items-center gap-1 transition hover:bg-white/5" style={{ color: 'var(--acc2)', border: '1px dashed var(--border)' }}>
              <Plus size={11} /> {t('สมาชิก', 'Member')}
            </button>
          )}
          {room.members.length === 0 && (
            <Btn small variant="soft" onClick={createSampleTeam}><Sparkles size={13} /> {t('สร้างทีมตัวอย่าง 3 คน', 'Create sample team of 3')}</Btn>
          )}
          <div className="flex-1" />
          <button
            onClick={() => updateTeamRoom(room.id, { rounds: (room.rounds % 3) + 1 })}
            className="text-[10px] px-2 py-1 rounded-lg glass"
            style={{ color: 'var(--text2)' }}
            title={t('จำนวนรอบที่ทีมคุยกันเองต่อ 1 คำสั่ง', 'How many rounds the team discusses per command')}
          >
            {t(`ทีมคุย ${room.rounds} รอบ`, `${room.rounds} round${room.rounds > 1 ? 's' : ''}`)}
          </button>
        </div>
      </Card>

      {/* ===== จอแชททีม ===== */}
      <Card className="p-4 flex-1 min-h-0 overflow-y-auto space-y-3">
        {room.messages.length === 0 && (
          <div className="py-8 text-center">
            <img src="./img/haru-hello.png" alt="" className="haru-sprite haru-bob w-32 h-32 object-contain mx-auto mb-2" />
            <div className="text-xl font-bold">{t('ห้องทีม AI', 'AI Team Room')}</div>
            <div className="text-xs mt-2 max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text2)' }}>
              {t(
                'รวม AI หลายโมเดลมาคุยกันในห้องเดียว — แต่ละตัวมีบทบาทถนัดของตัวเอง พิมพ์สั่งครั้งเดียวแล้วทีมจะผลัดกันคุยกันเอง ช่วยกันวางแผน เขียนโค้ด ตรวจงาน และส่งผลงานขึ้น GitHub ได้จริง!',
                'Multiple AI models talking in one room — each with its own role. Send one message and the team discusses, plans, codes and reviews together — then push the result to real GitHub!',
              )}
            </div>
            {room.members.length === 0 && (
              <Btn className="mt-4" onClick={createSampleTeam}><Sparkles size={15} /> {t('เริ่มง่าย ๆ: สร้างทีมตัวอย่าง', 'Easy start: create sample team')}</Btn>
            )}
          </div>
        )}
        {room.messages.map((m) => (
          <TeamBubble key={m.id} m={m} />
        ))}
        {typingName && (
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text2)' }}>
            <span className="inline-flex gap-1">
              {[0, 1, 2].map((i) => <span key={i} className="typing-dot" style={{ animationDelay: `${i * 0.15}s` }} />)}
            </span>
            {t(`${typingName} กำลังพิมพ์...`, `${typingName} is typing...`)}
          </div>
        )}
        <div ref={bottomRef} />
      </Card>

      {/* ===== ภารกิจทีม + ส่ง GitHub ===== */}
      <div className="flex gap-1.5 items-center">
        <Input
          value={mission}
          onChange={(e) => setMission(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') runMission(); }}
          placeholder={t('ภารกิจทีม เช่น "ช่วยกันทำเกมงู HTML สวย ๆ"', 'Team mission e.g. "build a beautiful HTML snake game together"')}
          className="!text-xs flex-1"
        />
        <Btn small variant="soft" onClick={runMission} disabled={busy || !mission.trim()}>
          {t('เริ่มภารกิจ', 'Run mission')}
        </Btn>
        <Btn small variant="ghost" onClick={() => setPublishOpen(true)} disabled={busy} title={t('ส่งโค้ดของทีมขึ้น GitHub', 'Push team code to GitHub')}>
          <Github size={14} /> {codeBlocks.length > 0 && <span className="text-[10px]">({codeBlocks.length})</span>}
        </Btn>
      </div>

      {/* ===== ช่องพิมพ์ ===== */}
      <div className="glass rounded-3xl p-2.5 flex items-end gap-1.5" style={{ borderColor: 'var(--border)' }}>
        <TextArea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={t('พิมพ์ถึงทีมหนึ่งครั้ง แล้วทีมจะคุยกันเอง...', 'Message the team once — they discuss it themselves...')}
          className="flex-1 resize-none !bg-transparent !border-0 !shadow-none !text-[15px] !py-2.5"
        />
        {busy ? (
          <Btn variant="danger" onClick={() => { abortRef.current = true; }} className="!px-4 !py-2.5"><CircleStop size={16} /></Btn>
        ) : (
          <Btn onClick={send} disabled={!input.trim()} className="!px-4 !py-2.5 !rounded-2xl"><Send size={15} /></Btn>
        )}
      </div>

      {/* ===== Modal สมาชิกทีม ===== */}
      <Modal open={memberModal.open} onClose={() => setMemberModal({ open: false, edit: null })} title={memberModal.edit ? t('แก้ไขสมาชิก', 'Edit member') : t('เพิ่มสมาชิกทีม', 'Add team member')}>
        <div className="space-y-3">
          <Field label={t('ชื่อในทีม', 'Name')}>
            <Input value={mName} onChange={(e) => setMName(e.target.value)} placeholder={t('เช่น น้องโค้ด', 'e.g. Coder')} />
          </Field>
          <Field label={t('บทบาท', 'Role')} hint={t('บทบาทกำหนดบุคลิกและหน้าที่ในทีม', 'Role defines persona and duty in the team')}>
            <Select value={mRole} onChange={(e) => setMRole(e.target.value as TeamMember['role'])}>
              {Object.entries(ROLES).map(([id, r]) => (
                <option key={id} value={id}>{t(r.th, r.en)}</option>
              ))}
            </Select>
          </Field>
          <Field label={t('ผู้ให้บริการ (จากคีย์ที่ใส่ไว้)', 'Provider (from your keys)')}>
            <Select value={mKeyId} onChange={(e) => { setMKeyId(e.target.value); setMModel(''); }}>
              <option value="">{KEYLESS_PROVIDER.name} ({t('ฟรี', 'free')})</option>
              {keys.map((k) => {
                const p = providerById(k.providerId, customProviders);
                return <option key={k.id} value={k.id}>{k.label} · {p?.name}</option>;
              })}
            </Select>
          </Field>
          <Field label={t('โมเดล', 'Model')} hint={t('ว่าง = ค่าเริ่มต้นของผู้ให้บริการ', 'Empty = provider default')}>
            <Input value={mModel} onChange={(e) => setMModel(e.target.value)} className="font-mono" placeholder={t('เช่น llama-3.3-70b-versatile', 'e.g. llama-3.3-70b-versatile')} />
          </Field>
          <Btn onClick={saveMember} className="w-full">{t('บันทึกสมาชิก', 'Save member')}</Btn>
          {memberModal.edit && (
            <ConfirmBtn className="w-full" onConfirm={() => { removeMember(memberModal.edit!.id); setMemberModal({ open: false, edit: null }); }}>
              {t('ลบสมาชิกคนนี้', 'Remove this member')}
            </ConfirmBtn>
          )}
        </div>
      </Modal>

      {/* ===== Modal ส่งขึ้น GitHub ===== */}
      <Modal open={publishOpen} onClose={() => setPublishOpen(false)} title={t('ส่งผลงานทีมขึ้น GitHub', 'Push team work to GitHub')}>
        <div className="space-y-3">
          <p className="text-xs" style={{ color: 'var(--text2)' }}>
            {t(`พบโค้ด ${codeBlocks.length} บล็อกในแชททีม — ฮารุจะสร้าง repo ใหม่แล้ว commit ให้ครบทุกไฟล์พร้อม README`, `Found ${codeBlocks.length} code blocks in team chat — Haru will create a new repo and commit every file plus a README`)}
          </p>
          <Field label={t('ชื่อ repo', 'Repository name')}>
            <Input value={repoName} onChange={(e) => setRepoName(e.target.value)} placeholder="haru-team-game" className="font-mono" />
          </Field>
          {!ghToken && (
            <div className="rounded-xl px-3 py-2.5 text-[11px]" style={{ background: 'color-mix(in srgb, var(--warn) 12%, transparent)', color: 'var(--warn)' }}>
              {t('ยังไม่ได้เชื่อมต่อ GitHub — ไปใส่ token ที่หน้าปลั๊กอินก่อน', 'GitHub not connected — add your token in Plugins page first')}
            </div>
          )}
          <Btn onClick={publishToGithub} disabled={publishing || !ghToken} className="w-full">
            {publishing ? <Spinner size={15} /> : <Github size={15} />} {t('สร้าง repo และส่งไฟล์เลย', 'Create repo & push files')}
          </Btn>
        </div>
      </Modal>
    </div>
  );
}

// ---------- ฟองข้อความทีม ----------
function TeamBubble({ m }: { m: TeamMessage }) {
  if (m.role === 'system') {
    return (
      <div className="text-center">
        <span className="inline-block text-[10px] px-3 py-1.5 rounded-full" style={{ background: 'color-mix(in srgb, var(--acc1) 10%, transparent)', color: 'var(--text2)' }}>
          {m.content}
        </span>
      </div>
    );
  }
  if (m.role === 'user') {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-[14px] btn-grad whitespace-pre-wrap break-words">{m.content}</div>
      </motion.div>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
      <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold" style={{ background: m.color ?? 'var(--acc1)' }}>
        {m.authorName.slice(0, 2)}
      </span>
      <div className={`max-w-[88%] min-w-0 rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${m.error ? 'border border-red-400/50 text-red-300' : ''}`} style={{ background: 'var(--card-solid)', border: m.error ? undefined : '1px solid var(--border)' }}>
        <div className="text-[10px] font-bold mb-1" style={{ color: m.color ?? 'var(--acc2)' }}>{m.authorName}</div>
        {m.error ? <div className="whitespace-pre-wrap break-words">{m.content}</div> : <RichContent text={m.content} />}
      </div>
    </motion.div>
  );
}
