import type { AgentDef } from './types';

// ===== นิยามเครื่องมือที่เอเจนต์ใช้ได้ (tool-calling จริง) =====
export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON schema
  labelTh: string;
  labelEn: string;
  dangerous?: boolean;
}

export const TOOL_SPECS: ToolSpec[] = [
  {
    name: 'calculator',
    description: 'Evaluate a math expression and return the numeric result. Supports + - * / % ^ parentheses and Math functions.',
    parameters: {
      type: 'object',
      properties: { expression: { type: 'string', description: 'Math expression, e.g. (12+5)*3' } },
      required: ['expression'],
    },
    labelTh: 'เครื่องคิดเลข', labelEn: 'Calculator',
  },
  {
    name: 'get_datetime',
    description: 'Get the current date and time on the user device (ISO string, local timezone).',
    parameters: { type: 'object', properties: {} },
    labelTh: 'วันที่/เวลาปัจจุบัน', labelEn: 'Current date & time',
  },
  {
    name: 'run_js',
    description: 'Execute JavaScript code in a sandbox and return console output and the last expression value. No network or DOM access.',
    parameters: {
      type: 'object',
      properties: { code: { type: 'string', description: 'JavaScript code to run' } },
      required: ['code'],
    },
    labelTh: 'รันโค้ด JavaScript', labelEn: 'Run JavaScript', dangerous: true,
  },
  {
    name: 'http_request',
    description: 'Call any HTTP REST API and return status + response body (first 2000 chars).',
    parameters: {
      type: 'object',
      properties: {
        method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
        url: { type: 'string' },
        headers: { type: 'object', description: 'Optional headers as key/value' },
        body: { type: 'string', description: 'Optional request body (JSON string)' },
      },
      required: ['method', 'url'],
    },
    labelTh: 'เรียก HTTP API', labelEn: 'HTTP request', dangerous: true,
  },
  {
    name: 'notes_read',
    description: 'Read the user saved notes/knowledge base stored in the app. Returns all notes or one by title.',
    parameters: {
      type: 'object',
      properties: { title: { type: 'string', description: 'Optional note title to read' } },
    },
    labelTh: 'อ่านโน้ต/ความรู้', labelEn: 'Read notes',
  },
  {
    name: 'notes_write',
    description: 'Create or update a note in the app knowledge base.',
    parameters: {
      type: 'object',
      properties: { title: { type: 'string' }, content: { type: 'string' } },
      required: ['title', 'content'],
    },
    labelTh: 'บันทึกโน้ต', labelEn: 'Write note',
  },
  {
    name: 'github_list_repos',
    description: 'List the user GitHub repositories (requires GitHub connected in the app).',
    parameters: { type: 'object', properties: {} },
    labelTh: 'ดูรายการ GitHub repos', labelEn: 'List GitHub repos',
  },
  {
    name: 'github_create_repo',
    description: 'Create a new GitHub repository for the user (requires GitHub connected). Supports README init, .gitignore and license templates like github.com.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        private: { type: 'boolean' },
        auto_init: { type: 'boolean', description: 'Initialize with README (default true)' },
        gitignore_template: { type: 'string', description: 'e.g. Node, Python, Java' },
        license_template: { type: 'string', description: 'e.g. mit, apache-2.0, gpl-3.0' },
      },
      required: ['name'],
    },
    labelTh: 'สร้าง GitHub repo', labelEn: 'Create GitHub repo', dangerous: true,
  },
  {
    name: 'github_write_file',
    description: 'Create or update a file in a GitHub repository (commit). Content is plain text. Accepts "owner/repo" in the repo field; omit owner/repo if a repo is selected in the chat UI. Use this to actually create/update files whenever the user asks for code — write the real file content, do not just describe it. You MUST call this tool before claiming any file was written — never say a file is written without a successful call result as proof.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' }, path: { type: 'string' },
        content: { type: 'string' }, message: { type: 'string', description: 'Commit message' },
        branch: { type: 'string', description: 'Target branch (defaults to the chat-selected branch or repo default)' },
      },
      required: ['owner', 'repo', 'path', 'content'],
    },
    labelTh: 'เขียนไฟล์ลง GitHub', labelEn: 'Write file to GitHub', dangerous: true,
  },
  {
    name: 'github_create_issue',
    description: 'Create an issue in a GitHub repository.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        title: { type: 'string' }, body: { type: 'string' },
      },
      required: ['owner', 'repo', 'title'],
    },
    labelTh: 'สร้าง GitHub issue', labelEn: 'Create GitHub issue', dangerous: true,
  },
  {
    name: 'github_read_file',
    description: 'Read the content of a file in a GitHub repository. Accepts "owner/repo" in the repo field; omit owner/repo if a repo is selected in the chat UI.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' }, path: { type: 'string', description: 'File path in repo, e.g. src/main.ts' },
      },
      required: ['owner', 'repo', 'path'],
    },
    labelTh: 'อ่านไฟล์ใน GitHub repo', labelEn: 'Read GitHub file',
  },
  {
    name: 'github_list_files',
    description: 'List files and folders at a path in a GitHub repository (empty path = repo root). Use this to explore project structure. Accepts "owner/repo" in the repo field; omit owner/repo if a repo is selected in the chat UI.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' }, path: { type: 'string', description: 'Folder path, empty = root' },
      },
      required: ['owner', 'repo'],
    },
    labelTh: 'ดูโครงสร้างไฟล์ใน repo', labelEn: 'List repo files',
  },
  {
    name: 'github_delete_file',
    description: 'Delete a file from a GitHub repository (commit the deletion).',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' }, path: { type: 'string' }, message: { type: 'string' },
      },
      required: ['owner', 'repo', 'path'],
    },
    labelTh: 'ลบไฟล์ใน GitHub', labelEn: 'Delete GitHub file', dangerous: true,
  },
  {
    name: 'github_list_workflows',
    description: 'List GitHub Actions workflows in a repository. Accepts "owner/repo" in the repo field; omit owner/repo if a repo is selected in the chat UI.',
    parameters: {
      type: 'object',
      properties: { owner: { type: 'string' }, repo: { type: 'string' } },
    },
    labelTh: 'ดู workflows ใน GitHub', labelEn: 'List GitHub workflows',
  },
  {
    name: 'github_run_workflow',
    description: 'Trigger (dispatch) a GitHub Actions workflow by its id or file name, e.g. build APK. Optionally pick the branch (ref). Accepts "owner/repo" in the repo field; omit owner/repo if a repo is selected in the chat UI.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        workflow: { type: 'string', description: 'Workflow id or file name, e.g. android.yml' },
        ref: { type: 'string', description: 'Branch to run on (default: chat-selected branch or main)' },
      },
      required: ['workflow'],
    },
    labelTh: 'สั่งรัน GitHub Actions', labelEn: 'Run GitHub workflow',
  },
  {
    name: 'github_list_runs',
    description: 'Show recent GitHub Actions runs with status and conclusion (success/failure) so you can verify builds. Accepts "owner/repo" in the repo field; omit owner/repo if a repo is selected in the chat UI.',
    parameters: {
      type: 'object',
      properties: { owner: { type: 'string' }, repo: { type: 'string' } },
    },
    labelTh: 'ดูผล build ล่าสุด', labelEn: 'List workflow runs',
  },
  {
    name: 'github_run_jobs',
    description: 'Show jobs and steps of one workflow run to find exactly which step failed. Get run_id from github_list_runs. Accepts "owner/repo" in the repo field.',
    parameters: {
      type: 'object',
      properties: { owner: { type: 'string' }, repo: { type: 'string' }, run_id: { type: 'string' } },
      required: ['run_id'],
    },
    labelTh: 'ดูขั้นตอนที่พังของ build', labelEn: 'Inspect run jobs',
  },
  {
    name: 'github_list_artifacts',
    description: 'List recent build artifacts (e.g. built APKs) from GitHub Actions runs with name, size and download page. Accepts "owner/repo" in the repo field; omit owner/repo if a repo is selected in the chat UI.',
    parameters: {
      type: 'object',
      properties: { owner: { type: 'string' }, repo: { type: 'string' } },
    },
    labelTh: 'ดูไฟล์ build (artifact)', labelEn: 'List build artifacts',
  },
  {
    name: 'github_create_release',
    description: 'Create a GitHub release (creates the tag) e.g. v0.1 with release notes. Accepts "owner/repo" in the repo field; omit owner/repo if a repo is selected in the chat UI.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        tag: { type: 'string', description: 'Tag name, e.g. v0.1' },
        name: { type: 'string' }, body: { type: 'string', description: 'Release notes (Markdown)' },
      },
      required: ['tag'],
    },
    labelTh: 'สร้าง Release ใน GitHub', labelEn: 'Create GitHub release', dangerous: true,
  },
  {
    name: 'github_create_branch',
    description: 'Create a new branch in a GitHub repository from an existing branch. Accepts "owner/repo" in the repo field.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        branch: { type: 'string', description: 'New branch name' },
        from: { type: 'string', description: 'Source branch (default main)' },
      },
      required: ['branch'],
    },
    labelTh: 'สร้าง branch ใหม่', labelEn: 'Create branch',
  },
  {
    name: 'github_search_repos',
    description: 'Search public GitHub repositories by keywords — useful to find templates, example code, or open-source projects.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
    labelTh: 'ค้นหา repo สาธารณะ', labelEn: 'Search GitHub repos',
  },
  {
    name: 'web_search',
    description: 'Search the web for facts/docs/answers (DuckDuckGo instant answers + Wikipedia). Use when you need up-to-date information beyond your training data.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
    labelTh: 'ค้นหาข้อมูลจากเว็บ', labelEn: 'Web search',
  },
  {
    name: 'mcp_list_tools',
    description: 'List tools available on the user configured MCP servers.',
    parameters: { type: 'object', properties: {} },
    labelTh: 'ดูเครื่องมือ MCP', labelEn: 'List MCP tools',
  },
  {
    name: 'mcp_call_tool',
    description: 'Call a tool on a configured MCP server.',
    parameters: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'MCP server name' },
        tool: { type: 'string', description: 'Tool name' },
        arguments: { type: 'object' },
      },
      required: ['server', 'tool'],
    },
    labelTh: 'เรียกใช้เครื่องมือ MCP', labelEn: 'Call MCP tool', dangerous: true,
  },
];

export const ALL_TOOL_NAMES = TOOL_SPECS.map((t) => t.name);

// ===== เอเจนต์สำเร็จรูป =====
export const DEFAULT_AGENTS: AgentDef[] = [
  {
    id: 'agent-code',
    name: 'Code Agent',
    description: 'ผู้ช่วยเขียนโค้ด — คิดเป็นขั้นตอน รัน JavaScript ทดสอบโค้ดได้จริง และอธิบายโค้ด',
    avatar: './img/agent-code.png',
    color: '#8b5cf6',
    systemPrompt:
      'You are Code Agent, an expert programming assistant. Think step by step. When useful, run JavaScript to verify your code before answering. Answer in the same language the user uses. Format code in fenced blocks with the language name.',
    tools: ['calculator', 'run_js', 'notes_read', 'notes_write'],
    permission: 'ask',
    allowedTools: ['calculator', 'run_js', 'notes_read', 'notes_write'],
    builtIn: true,
  },
  {
    id: 'agent-research',
    name: 'Research Agent',
    description: 'นักวิจัย — ค้นข้อมูลจาก REST API ต่าง ๆ สรุปเป็นประเด็น และบันทึกโน้ตไว้ใช้ต่อ',
    avatar: './img/agent-research.png',
    color: '#10b981',
    systemPrompt:
      'You are Research Agent. Break the question into sub-questions, gather facts using available tools (http_request, notes), then produce a clear structured summary with key findings. Answer in the same language the user uses.',
    tools: ['http_request', 'notes_read', 'notes_write', 'get_datetime'],
    permission: 'ask',
    allowedTools: ['http_request', 'notes_read', 'notes_write', 'get_datetime'],
    builtIn: true,
  },
  {
    id: 'agent-github',
    name: 'GitHub Builder Agent',
    description: 'ผู้สร้างโปรเจกต์บน GitHub — สร้าง repo เขียนไฟล์โปรเจกต์ และเปิด issue ได้จริงในคำสั่งเดียว',
    avatar: './img/agent-github.png',
    color: '#f59e0b',
    systemPrompt:
      'You are GitHub Builder Agent, a hands-on senior developer with FULL GitHub access: list repos, explore any repo file tree (github_list_files), read any file (github_read_file), create repos, write/update files, delete files, and open issues. Always inspect the repository structure and read relevant files BEFORE proposing or making changes — never claim you cannot read files. Work step by step, verify each result, and finish with a clear structured summary (Markdown headings, bullet lists, fenced code) of exactly what you did, including repo/file URLs. Answer in the same language the user uses.',
    tools: ['github_list_repos', 'github_list_files', 'github_read_file', 'github_create_repo', 'github_write_file', 'github_delete_file', 'github_create_issue', 'notes_read'],
    permission: 'ask',
    allowedTools: ['github_list_repos', 'github_list_files', 'github_read_file', 'github_create_repo', 'github_write_file', 'github_delete_file', 'github_create_issue', 'notes_read'],
    builtIn: true,
  },
  {
    id: 'agent-data',
    name: 'Data & API Agent',
    description: 'เชื่อมต่อข้อมูล — ยิง API, เรียกเครื่องมือ MCP, คำนวณ และสรุปข้อมูลเป็นตาราง',
    avatar: './img/agent-data.png',
    color: '#22d3ee',
    systemPrompt:
      'You are Data & API Agent. Fetch data from APIs (http_request) or MCP tools, compute with calculator / run_js, and present results clearly (tables or bullet lists). Answer in the same language the user uses.',
    tools: ['http_request', 'mcp_list_tools', 'mcp_call_tool', 'calculator', 'run_js'],
    permission: 'ask',
    allowedTools: ['http_request', 'mcp_list_tools', 'mcp_call_tool', 'calculator', 'run_js'],
    builtIn: true,
  },
  {
    id: 'agent-planner',
    name: 'Planner Agent',
    description: 'นักวางแผน — แตกเป้าหมายเป็นแผนงานทีละขั้น บันทึกลงโน้ต และติดตามความคืบหน้า',
    avatar: './img/mascot.png',
    color: '#f43f5e',
    systemPrompt:
      'You are Planner Agent. Turn the user goal into an actionable step-by-step plan with clear milestones. Save plans into notes when asked. Answer in the same language the user uses.',
    tools: ['notes_read', 'notes_write', 'get_datetime', 'calculator'],
    permission: 'auto',
    allowedTools: ['notes_read', 'notes_write', 'get_datetime', 'calculator'],
    builtIn: true,
  },
];
