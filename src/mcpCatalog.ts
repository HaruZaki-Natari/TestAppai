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
