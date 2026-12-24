// ===== Tool Definitions + Executor (แยกจาก UI — เพิ่ม tool ใหม่ได้ที่นี่ที่เดียว) =====
// โครงสร้าง: TOOL_SPECS (นิยามพารามิเตอร์จาก agentsCatalog) + EXECUTORS (ตัวรันจริง) → รวมเป็น AGENT_TOOLS
import type { McpServerEntry, NoteItem } from '../types';
import { TOOL_SPECS } from '../agentsCatalog';
import type { GeminiToolDeclaration } from '../gemini/client';
import * as api from '../api';

export interface AgentCtx {
  githubToken?: string;
  githubBranch?: string; // branch เป้าหมายที่ผู้ใช้เลือกไว้ในแชท
  githubRepo?: { owner: string; repo: string; branch: string }; // repo ที่ผู้ใช้เลือกจากชิปในแชท (ค่าเริ่มต้นของทุกเครื่องมือ GitHub)
  mcpServers: McpServerEntry[];
  notes: NoteItem[];
  upsertNote: (title: string, content: string) => void;
}

// ----- แปลง owner/repo ให้ถูกต้อง: รองรับ "owner/repo" ในช่องเดียว + ใช้ repo ที่เลือกในแชทเป็นค่าเริ่มต้น -----
function resolveRepoTarget(args: Record<string, any>, ctx: AgentCtx): { owner: string; repo: string } | { error: string } {
  let owner = String(args.owner ?? '').trim();
  let repo = String(args.repo ?? '').trim();
  if (repo.includes('/')) {
    const parts = repo.split('/').filter(Boolean);
    if (parts.length >= 2) { owner = parts[0]; repo = parts[1]; }
  }
  if (owner.includes('/')) {
    const parts = owner.split('/').filter(Boolean);
    if (parts.length >= 2 && !repo) { owner = parts[0]; repo = parts[1]; }
    else if (parts.length >= 2) { owner = parts[0]; }
  }
  if ((!owner || !repo) && ctx.githubRepo) {
    return { owner: ctx.githubRepo.owner, repo: ctx.githubRepo.repo };
  }
  if (!owner || !repo) {
    return { error: 'ต้องระบุ owner และ repo ให้ครบ (เช่น owner="HaruZaki-Natari", repo="TestAppai") หรือให้ผู้ใช้เลือก repo จากชิป GitHub เหนือช่องพิมพ์ก่อน' };
  }
  return { owner, repo };
}

// แปลง error 404 เป็นข้อความภาษาคน + แนบรายชื่อ repo จริงให้โมเดลแก้ตัวเองได้
async function ghFriendlyError(e: unknown, token?: string): Promise<string> {
  const msg = (e as Error).message;
  if (/403|forbidden|resource not accessible/i.test(msg)) {
    return 'Tool error: HTTP 403 — token ไม่มีสิทธิ์ทำสิ่งนี้ (ต้องมีสิทธิ์ repo + workflow) — ให้ผู้ใช้เปิดหน้าปลั๊กอิน → การ์ด GitHub → กดปุ่ม "ตรวจสิทธิ์ token" แล้วสร้าง token ใหม่จากปุ่ม "สร้าง Token สิทธิ์ครบ" หรือ "เชื่อมต่อแบบเด้งหน้าอนุญาต" แล้ววาง token ใหม่';
  }
  if (!/404|Not Found/i.test(msg)) return 'Tool error: ' + msg;
  let hint = 'HTTP 404 — ไม่พบ repo/ไฟล์ที่ขอ (ชื่ออาจสะกดผิด หรือ repo ว่างเปล่ายังไม่มี commit แรก)';
  if (token) {
    try {
      const repos = await api.ghRepos(token);
      hint += ' · repo ที่มีจริงในบัญชีนี้: ' + repos.slice(0, 8).map((r: any) => r.full_name).join(', ') + ' — ใช้ชื่อจากรายการนี้เท่านั้น';
    } catch { /* ข้าม */ }
  }
  return 'Tool error: ' + hint;
}

export interface AgentToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  dangerous?: boolean; // true = ต้องรอผู้ใช้กด Approve/Reject ก่อนรันจริง (แก้ไข/ลบข้อมูลสำคัญ)
  execute: (args: Record<string, any>, ctx: AgentCtx) => Promise<string>;
}

// ---------- รัน JavaScript ใน sandbox (Web Worker + timeout 3s) ----------
function runJsSandbox(code: string): Promise<string> {
  return new Promise((resolve) => {
    const workerSrc = `
      self.onmessage = function() {
        const logs = [];
        const console = { log: (...a) => logs.push(a.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')) };
        try {
          const result = (function(console){
${code}
          })(console);
          self.postMessage(logs.join('\\n') + (result !== undefined && result !== null ? '\\n=> ' + (typeof result === 'object' ? JSON.stringify(result) : String(result)) : ''));
        } catch (e) { self.postMessage('Error: ' + String(e)); }
      };`;
    let url = '';
    try {
      url = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));
      const w = new Worker(url);
      const timer = setTimeout(() => {
        w.terminate();
        URL.revokeObjectURL(url);
        resolve('Error: หมดเวลารันโค้ด (3 วินาที)');
      }, 3000);
      w.onmessage = (e) => {
        clearTimeout(timer);
        w.terminate();
        URL.revokeObjectURL(url);
        resolve(String(e.data ?? '(ไม่มี output)').slice(0, 2000) || '(ไม่มี output)');
      };
      w.onerror = (e) => {
        clearTimeout(timer);
        w.terminate();
        URL.revokeObjectURL(url);
        resolve('Error: ' + e.message);
      };
      w.postMessage(1);
    } catch (e) {
      if (url) URL.revokeObjectURL(url);
      resolve('Error: ' + (e as Error).message);
    }
  });
}

// ---------- ตัวรันจริงของแต่ละ tool ----------
// เพิ่ม tool ใหม่: 1) เติมนิยามใน TOOL_SPECS (agentsCatalog.ts)  2) เติม executor ที่นี่
const EXECUTORS: Record<string, (args: Record<string, any>, ctx: AgentCtx) => Promise<string>> = {
  calculator: async (args) => {
    const expr = String(args.expression ?? '');
    if (!/^[\d\s+\-*/%^().,eE]*$/.test(expr)) return 'Error: นิพจน์มีอักขระที่ไม่อนุญาต';
    const val = Function('"use strict"; return (' + expr.replace(/\^/g, '**') + ')')();
    return String(val);
  },
  get_datetime: async () => `${new Date().toString()} | ISO: ${new Date().toISOString()}`,
  run_js: async (args) => runJsSandbox(String(args.code ?? '')),
  http_request: async (args) => {
    const method = String(args.method ?? 'GET');
    const res = await fetch(String(args.url), {
      method,
      headers: (args.headers as Record<string, string>) ?? {},
      body: method === 'GET' || !args.body ? undefined : String(args.body),
    });
    const text = await res.text();
    return `HTTP ${res.status}\n${text.slice(0, 2000)}`;
  },
  notes_read: async (args, ctx) => {
    const q = args.title ? String(args.title).toLowerCase() : null;
    const list = q ? ctx.notes.filter((n) => n.title.toLowerCase().includes(q)) : ctx.notes;
    if (!list.length) return 'ยังไม่มีโน้ต';
    return list.map((n) => `# ${n.title}\n${n.content}`).join('\n\n').slice(0, 3000);
  },
  notes_write: async (args, ctx) => {
    ctx.upsertNote(String(args.title ?? 'Untitled'), String(args.content ?? ''));
    return `บันทึกโน้ตแล้ว: ${args.title}`;
  },
  github_list_repos: async (_args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const r = await api.ghRepos(ctx.githubToken);
    return r.slice(0, 15).map((x: any) => `${x.full_name} ★${x.stargazers_count} — ${x.description ?? ''}`).join('\n');
  },
  github_create_repo: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const r = await api.ghCreateRepo(ctx.githubToken, {
      name: String(args.name), description: args.description ? String(args.description) : undefined, private: !!args.private,
      auto_init: args.auto_init === undefined ? true : !!args.auto_init,
      gitignore_template: args.gitignore_template ? String(args.gitignore_template) : undefined,
      license_template: args.license_template ? String(args.license_template) : undefined,
    });
    return `สร้าง repo สำเร็จ: ${r.html_url}`;
  },
  github_write_file: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const r = await api.ghWriteFile(ctx.githubToken, tgt.owner, tgt.repo, String(args.path), String(args.content), args.message ? String(args.message) : undefined, args.branch ? String(args.branch) : (ctx.githubRepo?.branch ?? ctx.githubBranch));
      return `commit สำเร็จ: ${r.content?.html_url ?? args.path}`;
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_create_issue: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const r = await api.ghCreateIssue(ctx.githubToken, tgt.owner, tgt.repo, String(args.title), args.body ? String(args.body) : undefined);
      return `สร้าง issue สำเร็จ: ${r.html_url}`;
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_read_file: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const r = await api.ghReadFile(ctx.githubToken, tgt.owner, tgt.repo, String(args.path));
      return r.content.slice(0, 6000);
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_list_files: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const r = await api.ghRepoContents(ctx.githubToken, tgt.owner, tgt.repo, String(args.path ?? ''));
      if (Array.isArray(r)) return r.slice(0, 60).map((x: any) => `${x.type === 'dir' ? '[dir] ' : '[file]'} ${x.path}${x.size ? ' (' + x.size + ' B)' : ''}`).join('\n') || '(โฟลเดอร์ว่าง)';
      return `ไฟล์: ${r.path} (${r.size ?? '?'} ไบต์)`;
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_delete_file: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      await api.ghDeleteFile(ctx.githubToken, tgt.owner, tgt.repo, String(args.path), args.message ? String(args.message) : undefined);
      return `ลบไฟล์ ${args.path} ออกจาก ${tgt.owner}/${tgt.repo} แล้ว`;
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_list_workflows: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const r = await api.ghListWorkflows(ctx.githubToken, tgt.owner, tgt.repo);
      const wf = (r.workflows ?? []).filter((w: any) => w.state === 'active');
      if (!wf.length) return 'repo นี้ยังไม่มี GitHub Actions workflow — สร้างไฟล์ .github/workflows/*.yml ด้วย github_write_file ก่อน (ตั้ง trigger on: push แล้วมันจะรันเองอัตโนมัติ)';
      return wf.map((w: any) => `${w.name} (id: ${w.id}) — ${w.path}`).join('\n');
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_run_workflow: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const ref = args.ref ? String(args.ref) : (ctx.githubRepo?.branch ?? ctx.githubBranch ?? 'main');
      await api.ghDispatchWorkflow(ctx.githubToken, tgt.owner, tgt.repo, String(args.workflow), ref);
      return `สั่งรัน workflow ${args.workflow} บน branch ${ref} สำเร็จ — ดูผลด้วย github_list_runs ในอีก 1-3 นาที`;
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_list_runs: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const r = await api.ghListRuns(ctx.githubToken, tgt.owner, tgt.repo);
      const runs = r.workflow_runs ?? [];
      if (!runs.length) return 'ยังไม่มีประวัติการรัน workflow ใน repo นี้';
      return runs.map((x: any) => `#${x.id} ${x.name} — ${x.status}${x.conclusion ? ' / ' + x.conclusion : ''} (branch ${x.head_branch})${x.conclusion === 'failure' ? ' ← ใช้ github_run_jobs ดูว่าพังขั้นไหน' : ''}`).join('\n');
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_run_jobs: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const r = await api.ghRunJobs(ctx.githubToken, tgt.owner, tgt.repo, String(args.run_id));
      const jobs = r.jobs ?? [];
      if (!jobs.length) return 'ไม่พบงานย่อยของ run นี้';
      return jobs.map((j: any) => `${j.name}: ${j.conclusion ?? j.status}\n  ขั้นตอน: ${(j.steps ?? []).map((s: any) => `${s.name}=${s.conclusion ?? s.status}`).join(', ')}`).join('\n');
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_list_artifacts: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const r = await api.ghListArtifacts(ctx.githubToken, tgt.owner, tgt.repo);
      const arts = r.artifacts ?? [];
      if (!arts.length) return 'ยังไม่มี artifact จากการ build — สั่งรัน workflow ด้วย github_run_workflow ก่อน แล้วรอ 1-3 นาที';
      return arts.map((a: any) => `${a.name} (${Math.round((a.size_in_bytes ?? 0) / 1024)} KB, สร้างเมื่อ ${a.created_at}) — ดาวน์โหลดได้ที่ ${tgt.owner}/${tgt.repo} แท็บ Actions → run → Artifacts`).join('\n');
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_create_release: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const tag = String(args.tag ?? '').trim();
      if (!tag) return 'Tool error: ต้องระบุ tag เช่น v0.1';
      const r = await api.ghCreateRelease(ctx.githubToken, tgt.owner, tgt.repo, tag, args.name ? String(args.name) : tag, args.body ? String(args.body) : undefined);
      return `สร้าง release ${tag} สำเร็จ: ${r.html_url}`;
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_create_branch: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    const tgt = resolveRepoTarget(args, ctx);
    if ('error' in tgt) return 'Tool error: ' + tgt.error;
    try {
      const branch = String(args.branch ?? '').trim();
      if (!branch) return 'Tool error: ต้องระบุชื่อ branch ใหม่';
      await api.ghCreateBranch(ctx.githubToken, tgt.owner, tgt.repo, branch, args.from ? String(args.from) : undefined);
      return `สร้าง branch ${branch} ใน ${tgt.owner}/${tgt.repo} สำเร็จ`;
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  github_search_repos: async (args, ctx) => {
    if (!ctx.githubToken) return 'Error: ยังไม่ได้เชื่อมต่อ GitHub (ไปที่หน้าปลั๊กอิน)';
    try {
      const r = await api.ghSearchRepos(ctx.githubToken, String(args.query));
      const items = r.items ?? [];
      if (!items.length) return 'ไม่พบ repo ที่ตรงคำค้น';
      return items.map((x: any) => `${x.full_name} ★${x.stargazers_count} — ${(x.description ?? '').slice(0, 100)}`).join('\n');
    } catch (e) { return ghFriendlyError(e, ctx.githubToken); }
  },
  web_search: async (args) => {
    const q = String(args.query ?? '').trim();
    if (!q) return 'Tool error: ต้องมีคำค้น (query)';
    // DuckDuckGo Instant Answer (JSON ทางการ ฟรี ไม่ใช้คีย์)
    try {
      const j = await api.webGetJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`);
      const parts: string[] = [];
      if (j.AbstractText) parts.push(j.AbstractText + (j.AbstractURL ? ` (${j.AbstractURL})` : ''));
      if (j.Answer) parts.push('คำตอบ: ' + j.Answer);
      const rel = (j.RelatedTopics ?? []).slice(0, 5).map((t: any) => t.Text).filter(Boolean);
      if (rel.length) parts.push('ที่เกี่ยวข้อง:\n- ' + rel.join('\n- '));
      if (parts.length) return parts.join('\n').slice(0, 1500);
    } catch { /* ต่อไป Wikipedia */ }
    try {
      const lang = /[\u0E00-\u0E7F]/.test(q) ? 'th' : 'en';
      const j = await api.webGetJson(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&srlimit=4&origin=*`);
      const hits = (j.query?.search ?? []).map((s: any) => `${s.title}: ${String(s.snippet ?? '').replace(/<[^>]+>/g, '')}`);
      if (hits.length) return 'ผลจาก Wikipedia:\n- ' + hits.join('\n- ');
    } catch { /* เน็ตล่ม */ }
    return 'ไม่พบผลการค้นหาสำหรับคำนี้ ลองใช้คำอื่น';
  },
  mcp_list_tools: async (_args, ctx) => {
    if (!ctx.mcpServers.length) return 'ยังไม่ได้ตั้งค่า MCP server';
    const out: string[] = [];
    for (const s of ctx.mcpServers.slice(0, 4)) {
      const init = await api.mcpInitialize(s);
      const r = await api.mcpListTools(s, init.sessionId);
      const names = (r.tools ?? []).map((tl) => tl.name);
      const shown = names.slice(0, 15).join(', ');
      out.push(`${s.name}: ${shown || r.message}${names.length > 15 ? ` …และอีก ${names.length - 15} ตัว (เรียกผ่าน mcp_call_tool ได้ — แต่เครื่องมือ github_* ในตัวแอปทำได้ครบกว่า ให้ใช้ตัวนั้นก่อน)` : ''}`);
    }
    return out.join('\n');
  },
  mcp_call_tool: async (args, ctx) => {
    const q = String(args.server ?? '').toLowerCase();
    const s = ctx.mcpServers.find((m) => m.name.toLowerCase().includes(q) && m.enabled !== false);
    if (!s) return `ไม่พบ MCP server ที่เปิดใช้งาน: ${args.server}`;
    const toolName = String(args.tool);
    if (s.toolPerms?.[toolName] === 'block') return `เครื่องมือ ${toolName} ถูกผู้ใช้ปิดไว้ในหน้า MCP — ห้ามเรียก`;
    return api.mcpCallTool(s, toolName, (args.arguments as Record<string, unknown>) ?? {});
  },
};

// ---------- Registry กลาง ----------
export const AGENT_TOOLS: AgentToolDef[] = TOOL_SPECS.map((s) => ({
  name: s.name,
  description: s.description,
  parameters: s.parameters as Record<string, unknown>,
  dangerous: s.dangerous,
  execute:
    EXECUTORS[s.name] ??
    (async () => `tool นี้ยังไม่มี executor: ${s.name}`),
}));

export const getTool = (name: string): AgentToolDef | undefined => AGENT_TOOLS.find((t) => t.name === name);

export const isDangerousTool = (name: string): boolean => !!getTool(name)?.dangerous;

// แปลงเป็น functionDeclarations สำหรับ Gemini
export function toGeminiDeclarations(names?: string[]): GeminiToolDeclaration[] {
  return AGENT_TOOLS.filter((t) => !names || names.includes(t.name)).map((t) => ({
    name: t.name,
    description: t.description,
    parameters: t.parameters,
  }));
}

// ตัวรัน tool เดียว (ห่อ error ให้เสมอ)
export async function executeToolByName(name: string, args: Record<string, any>, ctx: AgentCtx): Promise<string> {
  const tool = getTool(name);
  if (!tool) return `ไม่รู้จักเครื่องมือ: ${name}`;
  try {
    return await tool.execute(args ?? {}, ctx);
  } catch (e) {
    return 'Tool error: ' + (e as Error).message;
  }
}
