import type { McpServerEntry } from './types';

export interface McpTemplate {
  name: string;
  emoji: string;
  description: string;
  transport: 'http' | 'sse';
  url: string;
  headers?: { key: string; value: string }[];
  note?: string;
  docsUrl?: string;
}

// ===== คลัง MCP Server สำเร็จรูป =====
export const MCP_TEMPLATES: McpTemplate[] = [
  {
    name: 'DeepWiki (Public)',
    emoji: '📚',
    description: 'ถาม-ตอบเอกสารของ GitHub repo ใดก็ได้ — สาธารณะ ไม่ต้องใช้คีย์ ลองกดทดสอบได้เลย',
    transport: 'http',
    url: 'https://mcp.deepwiki.com/mcp',
    docsUrl: 'https://deepwiki.com',
  },
  {
    name: 'GitHub MCP Server',
    emoji: '🐙',
    description: 'จัดการ repo, issue, PR ผ่าน MCP (ใส่ GitHub PAT ใน headers: Authorization)',
    transport: 'http',
    url: 'https://api.githubcopilot.com/mcp/',
    docsUrl: 'https://github.com/github/github-mcp-server',
  },
  {
    name: 'Hugging Face MCP',
    emoji: '🤗',
    description: 'ค้นหาโมเดล / Dataset / Space จาก Hugging Face',
    transport: 'http',
    url: 'https://huggingface.co/mcp',
    docsUrl: 'https://huggingface.co/settings/mcp',
  },
  {
    name: 'Notion MCP',
    emoji: '📝',
    description: 'ค้นหาและสร้างหน้าใน Notion workspace ของคุณ',
    transport: 'http',
    url: 'https://mcp.notion.com/mcp',
    docsUrl: 'https://developers.notion.com/docs/mcp',
  },
  {
    name: 'Stripe MCP',
    emoji: '💳',
    description: 'ดูข้อมูลการเงินแบบ read-only สำหรับผู้ใช้ Stripe',
    transport: 'http',
    url: 'https://mcp.stripe.com',
    docsUrl: 'https://docs.stripe.com/mcp',
  },
  {
    name: 'Zapier MCP',
    emoji: '⚡',
    description: 'เชื่อมต่อแอปกว่า 8,000 ตัวผ่าน Zapier',
    transport: 'http',
    url: 'https://mcp.zapier.com/api/mcp/mcp',
    docsUrl: 'https://zapier.com/mcp',
  },
];

// export เป็น config มาตรฐาน (ใช้กับ Claude Desktop / Cursor / VS Code ฯลฯ)
export function exportMcpConfig(servers: McpServerEntry[]): string {
  const mcpServers: Record<string, unknown> = {};
  servers.forEach((s) => {
    const slug = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'server';
    const headers = Object.fromEntries(s.headers.filter((h) => h.key).map((h) => [h.key, h.value]));
    mcpServers[slug] = {
      url: s.url,
      transport: s.transport === 'sse' ? 'sse' : 'streamable-http',
      ...(Object.keys(headers).length ? { headers } : {}),
    };
  });
  return JSON.stringify({ mcpServers }, null, 2);
}

// นำเข้า config MCP (รองรับรูปแบบ mcpServers ของ Claude/Cursor)
export function parseMcpConfig(
  json: string,
): { name: string; url: string; transport: 'http' | 'sse'; headers: { key: string; value: string }[] }[] {
  const d = JSON.parse(json);
  const out: { name: string; url: string; transport: 'http' | 'sse'; headers: { key: string; value: string }[] }[] = [];
  const pushOne = (name: string, v: any) => {
    if (!v?.url) return;
    out.push({
      name,
      url: String(v.url),
      transport: v.transport === 'sse' || v.type === 'sse' ? 'sse' : 'http',
      headers: v.headers ? Object.entries(v.headers).map(([key, value]) => ({ key, value: String(value) })) : [],
    });
  };
  if (d.mcpServers && typeof d.mcpServers === 'object') {
    Object.entries(d.mcpServers).forEach(([name, v]) => pushOne(name, v));
  } else if (Array.isArray(d)) {
    d.forEach((v, i) => pushOne(v?.name ?? `server-${i + 1}`, v));
  } else if (d.url) {
    pushOne(d.name ?? 'imported-server', d);
  }
  return out;
}

// ---------- เซิร์ฟเวอร์สำเร็จรูป "กดต่อได้เลย" แบบ Claude ----------
export interface McpReadyTemplate {
  id: string;
  name: string;
  icon: string; // ชื่อ Glyph
  url: string;
  docsUrl?: string;
  auth: 'none' | 'github-token' | 'bearer';
  tokenLabel?: string;
  authHint?: { th: string; en: string };
  desc: { th: string; en: string };
}

export const MCP_READY: McpReadyTemplate[] = [
  {
    id: 'github', name: 'GitHub MCP Server', icon: 'github',
    url: 'https://api.githubcopilot.com/mcp/',
    docsUrl: 'https://github.com/github/github-mcp-server',
    auth: 'github-token',
    authHint: {
      th: 'ต้องใช้ GitHub Personal Access Token — ถ้าเคยใส่ GitHub token ในปลั๊กอินของแอปแล้ว ระบบจะใช้ให้อัตโนมัติ',
      en: 'Needs a GitHub Personal Access Token — if you saved a GitHub token in the app plugin, it is used automatically.',
    },
    desc: { th: 'จัดการ repo, issue, PR, ค้นโค้ด ใน GitHub ของคุณ', en: 'Manage repos, issues, PRs and code search on your GitHub' },
  },
  {
    id: 'deepwiki', name: 'DeepWiki', icon: 'network',
    url: 'https://mcp.deepwiki.com/mcp', docsUrl: 'https://deepwiki.com', auth: 'none',
    desc: { th: 'ถาม-ตอบเอกสารของ GitHub repo ใดก็ได้ — ฟรี ไม่ต้องใช้คีย์', en: 'Ask about any GitHub repo docs — free, no key needed' },
  },
  {
    id: 'huggingface', name: 'Hugging Face', icon: 'cloud',
    url: 'https://huggingface.co/mcp', docsUrl: 'https://huggingface.co/settings/mcp', auth: 'bearer',
    tokenLabel: 'HuggingFace Token (hf_...)',
    authHint: { th: 'สร้าง token ฟรีได้ที่ huggingface.co/settings/tokens', en: 'Create a free token at huggingface.co/settings/tokens' },
    desc: { th: 'ค้นหาโมเดล / Dataset / Space จาก Hugging Face', en: 'Search models / datasets / spaces on Hugging Face' },
  },
  {
    id: 'notion', name: 'Notion', icon: 'blocks',
    url: 'https://mcp.notion.com/mcp', docsUrl: 'https://developers.notion.com/docs/mcp', auth: 'bearer',
    tokenLabel: 'Notion integration token',
    authHint: { th: 'สร้าง integration ที่ notion.so/my-integrations แล้วนำ token มาใส่', en: 'Create an integration at notion.so/my-integrations and paste the token' },
    desc: { th: 'ค้นหาและสร้างหน้าใน Notion workspace ของคุณ', en: 'Search and create pages in your Notion workspace' },
  },
  {
    id: 'stripe', name: 'Stripe', icon: 'database',
    url: 'https://mcp.stripe.com', docsUrl: 'https://docs.stripe.com/mcp', auth: 'bearer',
    tokenLabel: 'Stripe secret key (rk_... / sk_...)',
    desc: { th: 'ดูข้อมูลการเงินแบบ read-only สำหรับผู้ใช้ Stripe', en: 'Read-only financial data for Stripe users' },
  },
];

// ---------- แยกเครื่องมืออ่านอย่างเดียว vs เขียน/ลบ (สำหรับจัดกลุ่มและตั้งสิทธิ์) ----------
export function isReadOnlyTool(name: string): boolean {
  const n = name.toLowerCase();
  if (/^(get|list|search|read|fetch|view|describe|check|query|status|find|lookup)/.test(n)) return true;
  const writeWords = ['create', 'update', 'add', 'delete', 'remove', 'merge', 'push', 'write', 'edit', 'set', 'fork', 'run', 'trigger', 'cancel', 'assign', 'close', 'submit', 'reply', 'change', 'approve', 'reject', 'upload', 'patch'];
  return !writeWords.some((w) => n.includes(w));
}
