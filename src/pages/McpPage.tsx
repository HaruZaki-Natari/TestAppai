// ===== หน้า MCP สไตล์ Claude — ต่อสำเร็จรูปคลิกเดียว ระบบเพิ่ม+บันทึกให้เอง และจัดการสิทธิ์รายเครื่องมือ =====
import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Ban, CheckCircle2, ChevronRight, Download, ExternalLink, Hand,
  Network, Pencil, Plus, RefreshCw, Search, Trash2, Unplug, Upload, Wrench, Zap,
} from 'lucide-react';
import type { McpServerEntry, McpToolPermission } from '../types';
import { useVault } from '../store';
import { useT } from '../i18n';
import { mcpInitialize, mcpListTools } from '../api';
import {
  MCP_READY, exportMcpConfig, isReadOnlyTool, parseMcpConfig, type McpReadyTemplate,
} from '../mcpCatalog';
import {
  Badge, Btn, Card, ConfirmBtn, CopyBtn, EmptyState, Field, Input, Modal,
  SectionTitle, Select, Spinner, TextArea, downloadFile, useToast,
} from '../components/ui';
import { Glyph } from '../components/icons';

// แตะเพื่อวนสิทธิ์: ถามก่อน → เสมอ → ปิด
const PERM_CYCLE: Record<McpToolPermission, McpToolPermission> = { ask: 'always', always: 'block', block: 'ask' };

export default function McpPage() {
  const t = useT();
  const toast = useToast();
  const servers = useVault((s) => s.mcpServers);
  const addMcp = useVault((s) => s.addMcp);
  const updateMcp = useVault((s) => s.updateMcp);
  const deleteMcp = useVault((s) => s.deleteMcp);
  const githubTokenSaved = useVault((s) => s.pluginInstances.find((i) => i.defId === 'github')?.config.token);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [tokenTpl, setTokenTpl] = useState<McpReadyTemplate | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<McpServerEntry | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [q, setQ] = useState('');
  const sessionRef = useRef<Record<string, string>>({});

  const selected = servers.find((s) => s.id === selectedId) ?? null;

  // ---------- เชื่อมต่อสำเร็จรูปในคลิกเดียว: เพิ่ม + probe + ดึง tools + บันทึกอัตโนมัติ ----------
  const connectReady = async (tpl: McpReadyTemplate, token?: string) => {
    setConnectingId(tpl.id);
    try {
      const headers: { key: string; value: string }[] = [];
      if (tpl.auth === 'github-token') {
        const tok = token || githubTokenSaved;
        if (tok) headers.push({ key: 'Authorization', value: `Bearer ${tok}` });
      } else if (tpl.auth === 'bearer' && token) {
        headers.push({ key: 'Authorization', value: `Bearer ${token}` });
      }
      const id = addMcp({
        name: tpl.name, transport: 'http', url: tpl.url, headers,
        note: t(tpl.desc.th, tpl.desc.en), enabled: true,
      });
      const entry = useVault.getState().mcpServers.find((m) => m.id === id)!;
      const init = await mcpInitialize(entry);
      if (init.sessionId) sessionRef.current[id] = init.sessionId;
      const lt = await mcpListTools(entry, sessionRef.current[id]);
      const tools = (lt.tools ?? []).map((tool) => ({
        name: tool.name, description: tool.description, readOnly: isReadOnlyTool(tool.name),
      }));
      const ok = init.ok || !!lt.tools?.length;
      updateMcp(id, {
        lastProbe: { at: Date.now(), ok, message: ok ? init.message || 'ok' : init.message, serverName: init.serverName },
        toolsCache: tools,
      });
      if (ok) toast(t(`เชื่อมต่อ ${tpl.name} สำเร็จ — ระบบเพิ่มและบันทึกให้แล้ว (${tools.length} เครื่องมือ)`, `Connected ${tpl.name} — added & saved automatically (${tools.length} tools)`));
      else toast(t(`เพิ่ม ${tpl.name} แล้ว แต่ยังติดต่อไม่ได้: ${init.message} (เซิร์ฟเวอร์อาจบล็อกเบราว์เซอร์/CORS)`, `${tpl.name} added but unreachable: ${init.message} (server may block browsers/CORS)`), 'error');
      setTokenTpl(null);
      setSelectedId(id);
    } finally {
      setConnectingId(null);
    }
  };

  const onReadyClick = (tpl: McpReadyTemplate) => {
    const existing = servers.find((s) => s.url === tpl.url);
    if (existing) { setSelectedId(existing.id); return; }
    if (tpl.auth === 'github-token') {
      if (githubTokenSaved) connectReady(tpl);
      else setTokenTpl(tpl);
      return;
    }
    if (tpl.auth === 'bearer') { setTokenTpl(tpl); return; }
    connectReady(tpl);
  };

  const refreshTools = async (s: McpServerEntry) => {
    setRefreshing(true);
    const init = await mcpInitialize(s);
    if (init.sessionId) sessionRef.current[s.id] = init.sessionId;
    const lt = await mcpListTools(s, sessionRef.current[s.id]);
    const ok = init.ok || !!lt.tools?.length;
    updateMcp(s.id, {
      lastProbe: { at: Date.now(), ok, message: ok ? init.message || 'ok' : init.message, serverName: init.serverName },
      ...(lt.tools ? { toolsCache: lt.tools.map((tool) => ({ name: tool.name, description: tool.description, readOnly: isReadOnlyTool(tool.name) })) } : {}),
    });
    toast(ok ? t(`รีเฟรชแล้ว — ${lt.tools?.length ?? 0} เครื่องมือ`, `Refreshed — ${lt.tools?.length ?? 0} tools`) : t(`ติดต่อไม่ได้: ${init.message}`, `Unreachable: ${init.message}`), ok ? 'success' : 'error');
    setRefreshing(false);
  };

  const cyclePerm = (s: McpServerEntry, toolName: string) => {
    const cur: McpToolPermission = s.toolPerms?.[toolName] ?? (isReadOnlyTool(toolName) ? 'always' : 'ask');
    updateMcp(s.id, { toolPerms: { ...(s.toolPerms ?? {}), [toolName]: PERM_CYCLE[cur] } });
  };

  const cycleGroupPerm = (s: McpServerEntry, group: { name: string }[]) => {
    if (!group.length) return;
    const perms = group.map((x) => s.toolPerms?.[x.name] ?? (isReadOnlyTool(x.name) ? 'always' : 'ask'));
    const first = perms[0];
    const next = perms.every((p) => p === first) ? PERM_CYCLE[first] : 'always';
    const patch: Record<string, McpToolPermission> = { ...(s.toolPerms ?? {}) };
    group.forEach((x) => { patch[x.name] = next; });
    updateMcp(s.id, { toolPerms: patch });
  };

  // ==================== หน้ารายละเอียด server (แบบ Claude) ====================
  if (selected) {
    const tools = selected.toolsCache ?? [];
    const readTools = tools.filter((x) => x.readOnly);
    const writeTools = tools.filter((x) => !x.readOnly);
    const permOf = (n: string): McpToolPermission => selected.toolPerms?.[n] ?? (isReadOnlyTool(n) ? 'always' : 'ask');
    const groupLabel = (group: { name: string }[]) => {
      const perms = [...new Set(group.map((x) => permOf(x.name)))];
      if (perms.length > 1) return t('แตกต่างกัน', 'Mixed');
      return perms[0] === 'always' ? t('เสมอ', 'Always') : perms[0] === 'block' ? t('ปิด', 'Off') : t('ถามก่อน', 'Ask first');
    };
    const enabled = selected.enabled !== false;
    const healthy = selected.lastProbe?.ok;

    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        {/* หัวเรื่องแบบ Claude: กลับ + ไอคอน + ชื่อ */}
        <div className="flex items-center gap-3">
          <Btn small variant="ghost" onClick={() => setSelectedId(null)}><ArrowLeft size={16} /></Btn>
          <div className="flex items-center gap-2.5 mx-auto">
            <Glyph name={selected.url.includes('github') ? 'github' : 'network'} size={34} />
            <div className="text-center">
              <div className="font-bold text-base leading-tight">{selected.name}</div>
              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>{t('กำหนดเอง', 'Custom')}</div>
            </div>
          </div>
          <div className="w-9" />
        </div>

        {/* แจ้งเตือนเมื่อติดต่อไม่ได้ */}
        {!healthy && (
          <div className="rounded-2xl px-4 py-3 text-xs flex items-start gap-2" style={{ background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.35)', color: '#fbbf24' }}>
            <Zap size={14} className="shrink-0 mt-0.5" />
            <span>
              {t('การเชื่อมต่อนี้ไม่ตอบสนองจากเบราว์เซอร์', 'This connection is not responding from the browser')}
              {selected.lastProbe?.message ? ` — ${selected.lastProbe.message}` : ''}
              {t(' (บางเซิร์ฟเวอร์บล็อกการเรียกแบบ CORS)', ' (some servers block browser calls via CORS)')}
            </span>
          </div>
        )}

        {/* URL ของตัวเชื่อมต่อ */}
        <Card className="p-4 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">{t('URL ของตัวเชื่อมต่อ', 'Connector URL')}</div>
            <div className="text-xs font-mono truncate mt-0.5" style={{ color: 'var(--text2)' }}>{selected.url}</div>
          </div>
          <CopyBtn small text={selected.url} label="" />
        </Card>

        {/* สวิตช์เปิด/ปิดการเชื่อมต่อ */}
        <Card className="p-4 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">{enabled ? t('เปิดใช้งานอยู่', 'Enabled') : t('ปิดอยู่', 'Disabled')}</div>
            <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
              {enabled ? t('เอเจนต์ใช้เครื่องมือจากเซิร์ฟเวอร์นี้ได้', 'Agents may use tools from this server') : t('เอเจนต์จะไม่เห็นเซิร์ฟเวอร์นี้', 'Agents will not see this server')}
            </div>
          </div>
          <Switch on={enabled} onChange={(v) => updateMcp(selected.id, { enabled: v })} />
        </Card>

        {/* กลุ่มเครื่องมือแบบอ่านอย่างเดียว */}
        <ToolGroup
          title={t('เครื่องมือแบบอ่านอย่างเดียว', 'Read-only tools')}
          groupLabel={groupLabel(readTools)}
          tools={readTools}
          permOf={permOf}
          onCycleTool={(n) => cyclePerm(selected, n)}
          onCycleGroup={() => cycleGroupPerm(selected, readTools)}
        />

        {/* กลุ่มเครื่องมือแบบเขียน/ลบ */}
        <ToolGroup
          title={t('เครื่องมือสำหรับเขียน/ลบ', 'Write & delete tools')}
          groupLabel={groupLabel(writeTools)}
          tools={writeTools}
          permOf={permOf}
          onCycleTool={(n) => cyclePerm(selected, n)}
          onCycleGroup={() => cycleGroupPerm(selected, writeTools)}
        />

        <Btn variant="soft" onClick={() => refreshTools(selected)} disabled={refreshing} className="w-full">
          {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />} {t('รีเฟรชรายการเครื่องมือ', 'Refresh tool list')}
        </Btn>

        {/* ปุ่มแดงแบบ Claude */}
        <div className="space-y-2 pt-2">
          <button
            onClick={() => { updateMcp(selected.id, { enabled: false }); toast(t('ยกเลิกการเชื่อมต่อแล้ว (ยังเก็บการตั้งค่าไว้)', 'Disconnected (settings kept)'), 'info'); }}
            className="w-full glass rounded-2xl px-4 py-3.5 text-sm font-medium text-red-400 text-left flex items-center gap-2 hover:border-red-400/40 transition"
          >
            <Unplug size={15} /> {t('ยกเลิกการเชื่อมต่อ', 'Disconnect')}
          </button>
          <ConfirmBtn
            className="w-full"
            onConfirm={() => { deleteMcp(selected.id); setSelectedId(null); toast(t('นำออกแล้ว', 'Removed'), 'info'); }}
          >
            <div className="w-full glass rounded-2xl px-4 py-3.5 text-sm font-medium text-red-400 text-left flex items-center gap-2">
              <Trash2 size={15} /> {t('นำออก', 'Remove')}
            </div>
          </ConfirmBtn>
        </div>
      </div>
    );
  }

  // ==================== หน้ารายการ ====================
  return (
    <div className="space-y-6">
      <SectionTitle
        right={
          <div className="flex gap-1.5">
            <Btn small variant="ghost" onClick={() => setImportOpen(true)} title={t('นำเข้า JSON', 'Import JSON')}><Upload size={14} /></Btn>
            <Btn small variant="ghost" onClick={() => setExportOpen(true)} title={t('ส่งออก config', 'Export config')}><Download size={14} /></Btn>
            <Btn small onClick={() => { setEditing(null); setFormOpen(true); }}><Plus size={14} /> {t('กำหนดเอง', 'Custom')}</Btn>
          </div>
        }
      >
        <span className="flex items-center gap-2"><Network size={17} /> MCP <span style={{ color: 'var(--text2)' }}>({servers.length})</span></span>
      </SectionTitle>

      {/* เซิร์ฟเวอร์ที่เพิ่มแล้ว */}
      {servers.length > 0 && (
        <div className="space-y-2.5">
          {servers.map((s, i) => {
            const on = s.enabled !== false;
            const ok = s.lastProbe?.ok;
            return (
              <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Card className="p-4 lift cursor-pointer" onClick={() => setSelectedId(s.id)}>
                  <div className="flex items-center gap-3">
                    <Glyph name={s.url.includes('github') ? 'github' : 'network'} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate flex items-center gap-2">
                        {s.name}
                        <Badge kind={!on ? 'neutral' : ok ? 'ok' : 'warn'}>
                          {!on ? t('ปิดอยู่', 'Off') : ok ? t('เชื่อมต่อแล้ว', 'Connected') : t('ยังไม่ยืนยัน', 'Unverified')}
                        </Badge>
                      </div>
                      <div className="text-[11px] font-mono truncate mt-0.5" style={{ color: 'var(--text2)' }}>{s.url}</div>
                      {!!s.toolsCache?.length && (
                        <div className="text-[11px] mt-0.5 flex items-center gap-1" style={{ color: 'var(--ok)' }}>
                          <Wrench size={10} /> {s.toolsCache.length} {t('เครื่องมือ', 'tools')}
                        </div>
                      )}
                    </div>
                    <ChevronRight size={16} style={{ color: 'var(--text2)' }} />
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* พร้อมเชื่อมต่อ — แบบ Claude: กดต่อได้เลย ระบบเพิ่ม+บันทึกให้เอง */}
      <div>
        <SectionTitle>{t('พร้อมเชื่อมต่อ — กดต่อได้เลย', 'Ready to connect — one tap')}</SectionTitle>
        <div className="relative mb-2">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text2)' }} />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ค้นหา MCP server...', 'Search MCP servers...')} className="pl-10" />
        </div>
        {servers.length === 0 && (
          <p className="text-xs mb-3" style={{ color: 'var(--text2)' }}>
            {t('เลือกเซิร์ฟเวอร์ด้านล่าง ระบบจะเพิ่ม ทดสอบ ดึงรายการเครื่องมือ และบันทึกให้อัตโนมัติ', 'Pick a server below — the app adds it, tests it, fetches its tools and saves everything automatically')}
          </p>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          {MCP_READY.filter((tpl) => {
            const qq = q.trim().toLowerCase();
            return !qq || tpl.name.toLowerCase().includes(qq) || t(tpl.desc.th, tpl.desc.en).toLowerCase().includes(qq);
          }).map((tpl) => {
            const added = servers.some((s) => s.url === tpl.url);
            return (
              <Card key={tpl.id} className="p-4 flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <Glyph name={tpl.icon} size={40} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{tpl.name}</div>
                    <Badge kind={tpl.auth === 'none' ? 'ok' : 'neutral'}>
                      {tpl.auth === 'none' ? t('ไม่ต้องใช้คีย์', 'No key needed') : t('ใช้ Token', 'Needs token')}
                    </Badge>
                  </div>
                </div>
                <p className="text-xs flex-1" style={{ color: 'var(--text2)' }}>{t(tpl.desc.th, tpl.desc.en)}</p>
                <div className="flex gap-1.5">
                  <Btn small variant={added ? 'soft' : 'primary'} disabled={connectingId !== null} onClick={() => onReadyClick(tpl)}>
                    {connectingId === tpl.id ? <Spinner size={13} /> : added ? <ChevronRight size={13} /> : <Plus size={13} />}
                    {added ? t('เปิดดู', 'Open') : t('เชื่อมต่อ', 'Connect')}
                  </Btn>
                  {tpl.docsUrl && (
                    <a href={tpl.docsUrl} target="_blank" rel="noreferrer"><Btn small variant="ghost"><ExternalLink size={13} /></Btn></a>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* คำแนะนำ */}
      <Card className="p-4 text-xs space-y-1.5">
        <div className="font-semibold text-sm mb-1 flex items-center gap-1.5"><Zap size={13} style={{ color: 'var(--acc2)' }} /> {t('เกี่ยวกับ MCP ในแอปนี้', 'About MCP in this app')}</div>
        <p style={{ color: 'var(--text2)' }}>
          {t(
            'เชื่อมต่อ MCP แบบ Streamable HTTP / SSE โดยตรงจากเครื่องคุณ — แตะที่เซิร์ฟเวอร์เพื่อกำหนดสิทธิ์รายเครื่องมือ "ถามก่อน / เสมอ / ปิด" ได้เหมือน Claude และส่งออก config ไปใช้ใน Claude Desktop / Cursor / VS Code ได้',
            'Connects to MCP via Streamable HTTP / SSE directly from your device — tap a server to set per-tool permissions "Ask first / Always / Off" just like Claude, and export config for Claude Desktop / Cursor / VS Code.',
          )}
        </p>
      </Card>

      <McpFormModal open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
      <Modal open={exportOpen} onClose={() => setExportOpen(false)} title={t('ส่งออก MCP Config', 'Export MCP config')} wide>
        <div className="space-y-3">
          <TextArea rows={12} readOnly value={exportMcpConfig(servers)} className="font-mono text-xs" />
          <div className="flex gap-2">
            <CopyBtn text={exportMcpConfig(servers)} label={t('คัดลอก', 'Copy')} />
            <Btn small variant="soft" onClick={() => downloadFile('mcp-config.json', exportMcpConfig(servers))}><Download size={14} /> {t('ดาวน์โหลด', 'Download')}</Btn>
          </div>
        </div>
      </Modal>
      <ImportMcpModal open={importOpen} onClose={() => setImportOpen(false)} />
      <TokenModal tpl={tokenTpl} onClose={() => setTokenTpl(null)} onSubmit={(token) => tokenTpl && connectReady(tokenTpl, token)} connecting={connectingId !== null} />
    </div>
  );
}

// ---------- สวิตช์เปิด/ปิด ----------
function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className="w-11 h-6 rounded-full p-0.5 transition-colors duration-200 shrink-0"
      style={{ background: on ? 'var(--acc1)' : 'rgba(148,163,184,0.35)' }}
    >
      <div className="w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200" style={{ transform: on ? 'translateX(20px)' : 'translateX(0)' }} />
    </button>
  );
}

// ---------- กลุ่มเครื่องมือ + ชิปสิทธิ์แบบ Claude ----------
function ToolGroup({ title, groupLabel, tools, permOf, onCycleTool, onCycleGroup }: {
  title: string;
  groupLabel: string;
  tools: { name: string; description?: string }[];
  permOf: (n: string) => McpToolPermission;
  onCycleTool: (n: string) => void;
  onCycleGroup: () => void;
}) {
  const t = useT();
  if (tools.length === 0) return null;
  return (
    <div>
      <div className="flex items-center justify-between px-1 mb-2">
        <div className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>{title}</div>
        <button onClick={onCycleGroup} className="flex items-center gap-0.5 text-xs font-medium text-sky-400">
          {groupLabel} <ChevronRight size={12} />
        </button>
      </div>
      <div className="glass rounded-2xl overflow-hidden">
        {tools.map((tool, i) => {
          const perm = permOf(tool.name);
          return (
            <button
              key={tool.name}
              onClick={() => onCycleTool(tool.name)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left transition hover:bg-white/5"
              style={i > 0 ? { borderTop: '1px solid var(--border)' } : undefined}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">{tool.name.replace(/_/g, ' ')}</div>
                {tool.description && <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--text2)' }}>{tool.description}</div>}
              </div>
              {perm === 'always' ? (
                <span className="flex items-center gap-1 text-xs font-medium text-sky-400 shrink-0"><CheckCircle2 size={13} /> {t('เสมอ', 'Always')} <ChevronRight size={11} className="opacity-60" /></span>
              ) : perm === 'block' ? (
                <span className="flex items-center gap-1 text-xs font-medium text-red-400 shrink-0"><Ban size={13} /> {t('ปิด', 'Off')} <ChevronRight size={11} className="opacity-60" /></span>
              ) : (
                <span className="flex items-center gap-1 text-xs font-medium text-sky-300 shrink-0"><Hand size={13} /> {t('ถามก่อน', 'Ask first')} <ChevronRight size={11} className="opacity-60" /></span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Modal ใส่ Token สำหรับเซิร์ฟเวอร์ที่ต้องยืนยันตัวตน ----------
function TokenModal({ tpl, onClose, onSubmit, connecting }: { tpl: McpReadyTemplate | null; onClose: () => void; onSubmit: (token: string) => void; connecting: boolean }) {
  const t = useT();
  const [token, setToken] = useState('');
  const [lastId, setLastId] = useState<string | null>(null);
  if (tpl && tpl.id !== lastId) { setLastId(tpl.id); setToken(''); }
  return (
    <Modal open={tpl !== null} onClose={onClose} title={tpl ? `${t('เชื่อมต่อ', 'Connect')} ${tpl.name}` : ''}>
      <div className="space-y-3">
        <p className="text-xs" style={{ color: 'var(--text2)' }}>
          {tpl ? (tpl.authHint ? t(tpl.authHint.th, tpl.authHint.en) : t('เซิร์ฟเวอร์นี้ต้องใช้ Access Token', 'This server needs an access token')) : ''}
        </p>
        <Field label={tpl?.tokenLabel ?? 'Access Token'}>
          <Input value={token} onChange={(e) => setToken(e.target.value)} className="font-mono" placeholder={tpl?.auth === 'github-token' ? 'ghp_... / github_pat_...' : 'token...'} />
        </Field>
        {tpl?.docsUrl && (
          <a href={tpl.docsUrl} target="_blank" rel="noreferrer" className="text-xs flex items-center gap-1 text-sky-400">
            <ExternalLink size={11} /> {t('วิธีสร้าง Token', 'How to create a token')}
          </a>
        )}
        <Btn onClick={() => token.trim() && onSubmit(token.trim())} disabled={!token.trim() || connecting} className="w-full">
          {connecting ? <Spinner size={14} /> : <LinkIcon size={14} />} {t('เชื่อมต่อและบันทึกอัตโนมัติ', 'Connect & auto-save')}
        </Btn>
      </div>
    </Modal>
  );
}

function LinkIcon({ size = 14 }: { size?: number }) {
  return <Plus size={size} />;
}

// ========== Modal เพิ่ม/แก้ไข MCP Server (กำหนดเอง) ==========
function McpFormModal({ open, onClose, editing }: { open: boolean; onClose: () => void; editing: McpServerEntry | null }) {
  const t = useT();
  const toast = useToast();
  const addMcp = useVault((s) => s.addMcp);
  const updateMcp = useVault((s) => s.updateMcp);
  const [name, setName] = useState('');
  const [transport, setTransport] = useState<'http' | 'sse'>('http');
  const [url, setUrl] = useState('');
  const [headers, setHeaders] = useState<{ key: string; value: string }[]>([]);
  const [note, setNote] = useState('');
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const k = editing?.id ?? (open ? 'new' : null);
  if (open && k && loadedKey !== k) {
    setLoadedKey(k);
    setName(editing?.name ?? '');
    setTransport(editing?.transport ?? 'http');
    setUrl(editing?.url ?? '');
    setHeaders(editing?.headers ?? []);
    setNote(editing?.note ?? '');
  }
  if (!open && loadedKey !== null) setLoadedKey(null);

  const save = () => {
    if (!name.trim() || !url.trim()) { toast(t('กรอกชื่อและ URL ให้ครบ', 'Name and URL required'), 'error'); return; }
    const data = { name: name.trim(), transport, url: url.trim(), headers: headers.filter((h) => h.key.trim()), note: note.trim() || undefined, enabled: true };
    if (editing) { updateMcp(editing.id, data); toast(t('บันทึกแล้ว', 'Saved')); }
    else { addMcp(data); toast(t('เพิ่ม MCP Server แล้ว — ระบบบันทึกให้แล้ว', 'MCP server added — saved automatically')); }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? t('แก้ไข MCP Server', 'Edit MCP server') : t('เพิ่ม MCP Server กำหนดเอง', 'Add custom MCP server')}>
      <div className="space-y-3">
        <Field label={t('ชื่อ', 'Name')}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My MCP Server" /></Field>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label={t('ประเภท', 'Transport')}>
            <Select value={transport} onChange={(e) => setTransport(e.target.value as 'http' | 'sse')}>
              <option value="http">Streamable HTTP</option>
              <option value="sse">SSE</option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="URL" hint={t('เช่น https://mcp.example.com/mcp', 'e.g. https://mcp.example.com/mcp')}>
              <Input value={url} onChange={(e) => setUrl(e.target.value)} className="font-mono" placeholder="https://..." />
            </Field>
          </div>
        </div>
        <Field label={t('Headers (เช่น Authorization)', 'Headers (e.g. Authorization)')}>
          <div className="space-y-2">
            {headers.map((h, i) => (
              <div key={i} className="flex gap-2">
                <Input value={h.key} placeholder="Authorization" className="font-mono flex-1" onChange={(e) => { const hs = [...headers]; hs[i] = { ...hs[i], key: e.target.value }; setHeaders(hs); }} />
                <Input value={h.value} placeholder="Bearer ..." className="font-mono flex-1" onChange={(e) => { const hs = [...headers]; hs[i] = { ...hs[i], value: e.target.value }; setHeaders(hs); }} />
                <Btn small variant="ghost" onClick={() => setHeaders(headers.filter((_, j) => j !== i))}><Trash2 size={13} /></Btn>
              </div>
            ))}
            <Btn small variant="ghost" onClick={() => setHeaders([...headers, { key: '', value: '' }])}><Plus size={13} /> {t('เพิ่ม Header', 'Add header')}</Btn>
          </div>
        </Field>
        <Field label={t('โน้ต', 'Note')}><TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <Btn onClick={save} className="w-full">{editing ? t('บันทึกการแก้ไข', 'Save changes') : t('เพิ่ม Server', 'Add server')}</Btn>
      </div>
    </Modal>
  );
}

// ========== Modal นำเข้า MCP Config ==========
function ImportMcpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const addMcp = useVault((s) => s.addMcp);
  const [text, setText] = useState('');

  const doImport = () => {
    try {
      const list = parseMcpConfig(text);
      if (list.length === 0) throw new Error('empty');
      list.forEach((m) => addMcp({ ...m, note: 'imported', enabled: true }));
      toast(t(`นำเข้า ${list.length} server แล้ว`, `Imported ${list.length} server(s)`));
      setText('');
      onClose();
    } catch {
      toast(t('JSON ไม่ถูกต้อง — รองรับรูปแบบ {"mcpServers": {...}}', 'Invalid JSON — supports {"mcpServers": {...}} format'), 'error');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('นำเข้า MCP Config', 'Import MCP config')} wide>
      <div className="space-y-3">
        <Field label="JSON" hint={t('วาง config จาก Claude Desktop / Cursor / ที่นี่', 'Paste config from Claude Desktop / Cursor etc.')}>
          <TextArea rows={10} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-xs" placeholder='{ "mcpServers": { "github": { "url": "https://api.githubcopilot.com/mcp/" } } }' />
        </Field>
        <Btn onClick={doImport} className="w-full"><Upload size={15} /> {t('นำเข้า', 'Import')}</Btn>
      </div>
    </Modal>
  );
}
