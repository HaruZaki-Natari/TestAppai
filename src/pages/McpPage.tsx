// ===== หน้า MCP (Model Context Protocol) =====
import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Download, ExternalLink, Network, Pencil, Plus, RefreshCw, Trash2, Upload, Wrench, Zap,
} from 'lucide-react';
import type { McpServerEntry } from '../types';
import { useVault } from '../store';
import { useT } from '../i18n';
import { mcpInitialize, mcpListTools } from '../api';
import { MCP_TEMPLATES, exportMcpConfig, parseMcpConfig } from '../mcpCatalog';
import {
  Badge, Btn, Card, ConfirmBtn, CopyBtn, EmptyState, Field, Input, Modal,
  SectionTitle, Select, Spinner, TextArea, downloadFile, useToast,
} from '../components/ui';
import { Glyph } from '../components/icons';

export default function McpPage() {
  const t = useT();
  const toast = useToast();
  const servers = useVault((s) => s.mcpServers);
  const addMcp = useVault((s) => s.addMcp);
  const updateMcp = useVault((s) => s.updateMcp);
  const deleteMcp = useVault((s) => s.deleteMcp);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<McpServerEntry | null>(null);
  const [prefill, setPrefill] = useState<Partial<McpServerEntry> | null>(null);
  const [probing, setProbing] = useState<string | null>(null);
  const [toolsView, setToolsView] = useState<{ server: McpServerEntry; loading: boolean; tools: { name: string; description?: string }[] | null; message: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const sessionRef = useRef<Record<string, string>>({});

  const probe = async (s: McpServerEntry) => {
    setProbing(s.id);
    const r = await mcpInitialize(s);
    if (r.sessionId) sessionRef.current[s.id] = r.sessionId;
    updateMcp(s.id, { lastProbe: { at: Date.now(), ok: r.ok, message: r.message, serverName: r.serverName } });
    toast(`${s.name}: ${r.message}`, r.ok ? 'success' : 'error');
    setProbing(null);
    return r;
  };

  const showTools = async (s: McpServerEntry) => {
    setToolsView({ server: s, loading: true, tools: null, message: '' });
    const r = await mcpListTools(s, sessionRef.current[s.id]);
    setToolsView({ server: s, loading: false, tools: r.tools ?? null, message: r.message });
  };

  const quickAdd = async (tpl: (typeof MCP_TEMPLATES)[number]) => {
    const id = addMcp({ name: tpl.name, transport: tpl.transport, url: tpl.url, headers: tpl.headers ?? [], note: tpl.description });
    toast(t(`เพิ่ม ${tpl.name} แล้ว — กำลังทดสอบ...`, `${tpl.name} added — probing...`), 'info');
    const s = useVault.getState().mcpServers.find((m) => m.id === id);
    if (s) probe(s);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        right={
          <div className="flex gap-1.5">
            <Btn small variant="ghost" onClick={() => setImportOpen(true)} title={t('นำเข้า JSON', 'Import JSON')}><Upload size={14} /></Btn>
            <Btn small variant="ghost" onClick={() => setExportOpen(true)} title={t('ส่งออก config', 'Export config')}><Download size={14} /></Btn>
            <Btn small onClick={() => { setEditing(null); setPrefill(null); setFormOpen(true); }}><Plus size={14} /> {t('เพิ่ม Server', 'Add server')}</Btn>
          </div>
        }
      >
        <span className="flex items-center gap-2"><Network size={17} /> {t('MCP Servers', 'MCP Servers')}</span> <span style={{ color: 'var(--text2)' }}>({servers.length})</span>
      </SectionTitle>

      {/* รายการ server */}
      {servers.length === 0 ? (
        <Card>
          <EmptyState
            title={t('ยังไม่มี MCP Server', 'No MCP servers yet')}
            desc={t('เพิ่มเซิร์ฟเวอร์ MCP เพื่อต่อเครื่องมือและข้อมูลภายนอกให้ AI ของคุณ — เริ่มจาก DeepWiki ที่ใช้ได้ฟรีทันที', 'Add MCP servers to give your AI external tools & data — start with DeepWiki, free and keyless')}
            action={<Btn onClick={() => quickAdd(MCP_TEMPLATES[0])}><Zap size={15} /> {t('ลองต่อ DeepWiki เลย', 'Try DeepWiki now')}</Btn>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {servers.map((s, i) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Card className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl btn-grad flex items-center justify-center shrink-0"><Network size={18} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm flex items-center gap-2 flex-wrap">
                      {s.name}
                      <Badge kind="neutral">{s.transport === 'sse' ? 'SSE' : 'Streamable HTTP'}</Badge>
                      {s.lastProbe && (
                        <Badge kind={s.lastProbe.ok ? 'ok' : 'err'}>
                          {s.lastProbe.ok ? t('● เชื่อมต่อได้', '● Reachable') : t('● มีปัญหา', '● Failed')}
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] font-mono truncate mt-0.5" style={{ color: 'var(--text2)' }}>{s.url}</div>
                    {s.lastProbe?.serverName && (
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--ok)' }}>🖥 {s.lastProbe.serverName}</div>
                    )}
                    {s.lastProbe && !s.lastProbe.ok && (
                      <div className="text-[11px] mt-0.5 text-red-400/90">{s.lastProbe.message}</div>
                    )}
                    {s.note && <div className="text-[11px] mt-1" style={{ color: 'var(--text2)' }}>{s.note}</div>}
                  </div>
                  <div className="flex gap-0.5 shrink-0">
                    <Btn small variant="ghost" onClick={() => { setEditing(s); setPrefill(null); setFormOpen(true); }}><Pencil size={13} /></Btn>
                    <ConfirmBtn small onConfirm={() => { deleteMcp(s.id); toast(t('ลบแล้ว', 'Deleted'), 'info'); }}><Trash2 size={13} /></ConfirmBtn>
                  </div>
                </div>
                <div className="flex gap-1.5 mt-3 flex-wrap">
                  <Btn small variant="soft" onClick={() => probe(s)} disabled={probing !== null}>
                    {probing === s.id ? <Spinner size={13} /> : <Zap size={13} />} {t('ทดสอบเชื่อมต่อ', 'Test connection')}
                  </Btn>
                  <Btn small variant="ghost" onClick={() => showTools(s)}><Wrench size={13} /> {t('ดู Tools', 'List tools')}</Btn>
                  <CopyBtn small text={s.url} label="URL" />
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* คลังสำเร็จรูป */}
      <div>
        <SectionTitle>{t('คลัง MCP สำเร็จรูป', 'MCP catalog')}</SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MCP_TEMPLATES.map((tpl) => {
            const added = servers.some((s) => s.url === tpl.url);
            return (
              <Card key={tpl.name} className="p-4 flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <Glyph name="network" size={40} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{tpl.name}</div>
                    <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text2)' }}>{tpl.url || t('กำหนดเอง', 'Custom')}</div>
                  </div>
                </div>
                <p className="text-xs flex-1" style={{ color: 'var(--text2)' }}>{tpl.description}</p>
                <div className="flex gap-1.5">
                  {tpl.url ? (
                    <Btn small variant={added ? 'ghost' : 'primary'} disabled={added} onClick={() => quickAdd(tpl)}>
                      {added ? t('✓ เพิ่มแล้ว', '✓ Added') : t('เพิ่มและทดสอบ', 'Add & test')}
                    </Btn>
                  ) : (
                    <Btn small onClick={() => { setEditing(null); setPrefill({ name: '', transport: 'http', url: '', headers: [] }); setFormOpen(true); }}>
                      {t('สร้างเอง', 'Custom')}
                    </Btn>
                  )}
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
            'แอปนี้เชื่อมต่อ MCP ผ่าน Streamable HTTP / SSE โดยตรงจากเครื่องของคุณ — บางเซิร์ฟเวอร์อาจไม่อนุญาตให้เรียกจาก browser (CORS) ปุ่ม "ส่งออก config" จะสร้างไฟล์ mcpServers มาตรฐานสำหรับ Claude Desktop, Cursor, VS Code ฯลฯ ให้คุณนำไปใช้ต่อได้ทันที',
            'This app connects to MCP via Streamable HTTP / SSE directly from your device. Some servers may block browser calls (CORS). "Export config" generates a standard mcpServers file for Claude Desktop, Cursor, VS Code and more.',
          )}
        </p>
      </Card>

      <McpFormModal open={formOpen} onClose={() => setFormOpen(false)} editing={editing} prefill={prefill} />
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
      <Modal open={toolsView !== null} onClose={() => setToolsView(null)} title={t('เครื่องมือ (Tools)', 'Tools')}>
        {toolsView?.loading ? (
          <div className="py-8 flex justify-center"><Spinner /></div>
        ) : toolsView?.tools?.length ? (
          <div className="space-y-2">
            {toolsView.tools.map((tool) => (
              <div key={tool.name} className="glass rounded-xl p-3">
                <div className="text-xs font-semibold font-mono flex items-center gap-1.5"><Wrench size={11} /> {tool.name}</div>
                {tool.description && <div className="text-[11px] mt-0.5" style={{ color: 'var(--text2)' }}>{tool.description}</div>}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm" style={{ color: 'var(--text2)' }}>{toolsView?.message}</p>
        )}
      </Modal>
    </div>
  );
}

// ========== Modal เพิ่ม/แก้ไข MCP Server ==========
function McpFormModal({ open, onClose, editing, prefill }: { open: boolean; onClose: () => void; editing: McpServerEntry | null; prefill: Partial<McpServerEntry> | null }) {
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

  const k = editing?.id ?? (prefill ? 'prefill' : open ? 'new' : null);
  if (open && k && loadedKey !== k) {
    setLoadedKey(k);
    setName(editing?.name ?? prefill?.name ?? '');
    setTransport(editing?.transport ?? prefill?.transport ?? 'http');
    setUrl(editing?.url ?? prefill?.url ?? '');
    setHeaders(editing?.headers ?? prefill?.headers ?? []);
    setNote(editing?.note ?? prefill?.note ?? '');
  }
  if (!open && loadedKey !== null) setLoadedKey(null);

  const save = () => {
    if (!name.trim() || !url.trim()) { toast(t('กรอกชื่อและ URL ให้ครบ', 'Name and URL required'), 'error'); return; }
    const data = { name: name.trim(), transport, url: url.trim(), headers: headers.filter((h) => h.key.trim()), note: note.trim() || undefined };
    if (editing) { updateMcp(editing.id, data); toast(t('บันทึกแล้ว', 'Saved')); }
    else { addMcp(data); toast(t('เพิ่ม MCP Server แล้ว 🎉', 'MCP server added 🎉')); }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? t('แก้ไข MCP Server', 'Edit MCP server') : t('เพิ่ม MCP Server', 'Add MCP server')}>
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
      list.forEach((m) => addMcp({ ...m, note: 'imported' }));
      toast(t(`นำเข้า ${list.length} server แล้ว 🎉`, `Imported ${list.length} server(s) 🎉`));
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
