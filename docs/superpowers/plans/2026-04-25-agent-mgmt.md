# Agent Management Console — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a SvelteKit web console to manage remote OpenClaw and Hermes Agent instances with login, agent configuration, prompt shortcuts, and streaming chat.

**Architecture:** SvelteKit BFF — API routes proxy to agents via OpenAI-compatible HTTP API. Supabase provides Auth + Postgres with RLS. Agent keys stay server-side.

**Tech Stack:** SvelteKit (Svelte 5 + runes), Supabase, Tailwind CSS, marked, highlight.js

---

## File Structure

```
src/
├── lib/
│   ├── supabase.ts              # Supabase client init (browser + server)
│   ├── server/
│   │   └── supabase.ts          # Supabase server client (service role)
│   ├── types.ts                 # TypeScript types (Agent, PromptShortcut, Message)
│   ├── agents.ts                # Agent CRUD helpers (browser-side, calls /api/agents)
│   ├── prompts.ts               # Prompt shortcut CRUD helpers
│   ├── chat.ts                  # Chat fetch + streaming helper
│   └── auth.ts                  # Auth helpers (login, register, logout, session)
├── routes/
│   ├── +layout.server.ts        # Load session for all pages
│   ├── +page.ts                 # Redirect to /chat
│   ├── login/
│   │   └── +page.svelte         # Login/Register page
│   ├── chat/
│   │   ├── +page.svelte         # Chat page shell (redirect if no agent selected)
│   │   └── [agentId]/
│   │       ├── +page.ts         # Load agent + shortcuts data
│   │       └── +page.svelte     # Chat UI with sidebar, messages, input
│   ├── settings/
│   │   ├── +page.svelte         # Settings shell with tabs
│   │   ├── agents/
│   │   │   └── +page.svelte     # Agent config CRUD
│   │   └── prompts/
│   │       └── +page.svelte     # Prompt shortcuts CRUD
│   └── api/
│       ├── auth/
│       │   ├── login/+server.ts
│       │   ├── register/+server.ts
│       │   ├── logout/+server.ts
│       │   └── me/+server.ts
│       ├── agents/
│       │   ├── +server.ts       # GET (list), POST (create)
│       │   └── [id]/+server.ts  # PATCH (update), DELETE
│       ├── prompts/
│       │   ├── +server.ts       # GET (list/filter), POST (create)
│       │   └── [id]/+server.ts  # PATCH (update), DELETE
│       └── chat/
│           └── +server.ts       # POST — SSE proxy to agent
├── app.html                     # HTML shell
└── app.css                      # Global styles + Tailwind directives
```

---

### Task 1: Scaffolding & Dependencies

**Files:**
- Create: `package.json`, `svelte.config.js`, `vite.config.ts`, `tsconfig.json`, `src/app.html`, `src/app.css`, `tailwind.config.ts`, `postcss.config.js`, `.env.example`

- [ ] **Step 1: Scaffold SvelteKit project**

```bash
npx sv create . --template minimal --types ts
```

- [ ] **Step 2: Install dependencies**

```bash
npm install @supabase/supabase-js @supabase/ssrc marked highlight.js
npm install -D tailwindcss @tailwindcss/vite postcss
```

- [ ] **Step 3: Configure Tailwind**

`src/app.css`:
```css
@import "tailwindcss";
```

`vite.config.ts`:
```ts
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()]
});
```

- [ ] **Step 4: Create .env.example**

```
PUBLIC_SUPABASE_URL=https://your-project.supabase.co
PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

- [ ] **Step 5: Create app.html with Claude-style font**

`src/app.html`:
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div style="display: contents">%sveltekit.body%</div>
  </body>
</html>
```

- [ ] **Step 6: Verify dev server starts**

```bash
npm run dev
```

Expected: Server starts at localhost:5173 without errors.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "chore: scaffold SvelteKit project with Tailwind"
```

---

### Task 2: Types & Supabase Client

**Files:**
- Create: `src/lib/types.ts`, `src/lib/supabase.ts`, `src/lib/server/supabase.ts`

- [ ] **Step 1: Create types**

`src/lib/types.ts`:
```ts
export type AgentType = 'openclaw' | 'hermes';

export interface Agent {
  id: string;
  user_id: string;
  name: string;
  type: AgentType;
  base_url: string;
  api_key: string;
  model: string;
  created_at: string;
}

export interface AgentFormData {
  name: string;
  type: AgentType;
  base_url: string;
  api_key: string;
  model: string;
}

export interface PromptShortcut {
  id: string;
  user_id: string;
  name: string;
  content: string;
  created_at: string;
  agent_ids?: string[];
}

export interface PromptShortcutFormData {
  name: string;
  content: string;
  agent_ids: string[];
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatRequest {
  agent_id: string;
  messages: ChatMessage[];
  shortcut_name?: string;
  custom_input?: string;
}
```

- [ ] **Step 2: Create browser Supabase client**

`src/lib/supabase.ts`:
```ts
import { createBrowserClient } from '@supabase/ssr';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';

export const supabase = createBrowserClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY);
```

- [ ] **Step 3: Create server Supabase client**

`src/lib/server/supabase.ts`:
```ts
import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';

export const supabaseServer = createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
```

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: add types and Supabase client setup"
```

---

### Task 3: Auth API Routes

**Files:**
- Create: `src/routes/api/auth/login/+server.ts`, `src/routes/api/auth/register/+server.ts`, `src/routes/api/auth/logout/+server.ts`, `src/routes/api/auth/me/+server.ts`

- [ ] **Step 1: Create login route**

`src/routes/api/auth/login/+server.ts`:
```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const POST: RequestHandler = async ({ request }) => {
  const { email, password } = await request.json();

  const { data, error } = await supabaseServer.auth.signInWithPassword({ email, password });

  if (error) {
    return json({ error: error.message }, { status: 401 });
  }

  return json({ user: data.user, session: data.session });
};
```

- [ ] **Step 2: Create register route**

`src/routes/api/auth/register/+server.ts`:
```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const POST: RequestHandler = async ({ request }) => {
  const { email, password } = await request.json();

  const { data, error } = await supabaseServer.auth.signUp({ email, password });

  if (error) {
    return json({ error: error.message }, { status: 400 });
  }

  return json({ user: data.user, session: data.session });
};
```

- [ ] **Step 3: Create logout route**

`src/routes/api/auth/logout/+server.ts`:
```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const POST: RequestHandler = async ({ request }) => {
  const { access_token } = await request.json();

  await supabaseServer.auth.admin.signOut(access_token);

  return json({ success: true });
};
```

- [ ] **Step 4: Create me route**

`src/routes/api/auth/me/+server.ts`:
```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const GET: RequestHandler = async ({ request }) => {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');

  if (!token) {
    return json({ error: 'No token' }, { status: 401 });
  }

  const { data, error } = await supabaseServer.auth.getUser(token);

  if (error) {
    return json({ error: error.message }, { status: 401 });
  }

  return json({ user: data.user });
};
```

- [ ] **Step 5: Create auth helper**

`src/lib/auth.ts`:
```ts
import { supabase } from './supabase';

export async function login(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function register(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}
```

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: add auth API routes and helpers"
```

---

### Task 4: Agents CRUD API Routes

**Files:**
- Create: `src/routes/api/agents/+server.ts`, `src/routes/api/agents/[id]/+server.ts`

- [ ] **Step 1: Create agents list/create route**

`src/routes/api/agents/+server.ts`:
```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const GET: RequestHandler = async ({ request }) => {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await supabaseServer
    .from('agents')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  if (error) return json({ error: error.message }, { status: 500 });
  return json({ agents: data });
};

export const POST: RequestHandler = async ({ request }) => {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const { name, type, base_url, api_key, model } = body;

  const { data, error } = await supabaseServer
    .from('agents')
    .insert({ user_id: user.id, name, type, base_url, api_key, model })
    .select()
    .single();

  if (error) return json({ error: error.message }, { status: 500 });
  return json({ agent: data }, { status: 201 });
};

async function getUserFromRequest(request: Request) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return null;

  const { data } = await supabaseServer.auth.getUser(token);
  return data.user;
}
```

- [ ] **Step 2: Create agent update/delete route**

`src/routes/api/agents/[id]/+server.ts`:
```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

async function getUserFromRequest(request: Request) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return null;
  const { data } = await supabaseServer.auth.getUser(token);
  return data.user;
}

export const PATCH: RequestHandler = async ({ params, request }) => {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();

  const { data, error } = await supabaseServer
    .from('agents')
    .update(body)
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return json({ error: error.message }, { status: 500 });
  return json({ agent: data });
};

export const DELETE: RequestHandler = async ({ params, request }) => {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { error } = await supabaseServer
    .from('agents')
    .delete()
    .eq('id', params.id)
    .eq('user_id', user.id);

  if (error) return json({ error: error.message }, { status: 500 });
  return json({ success: true });
};
```

- [ ] **Step 3: Create agents helper**

`src/lib/agents.ts`:
```ts
import { supabase } from './supabase';
import type { Agent, AgentFormData } from './types';

function getAuthHeader() {
  const session = supabase.auth.getSession();
  return { Authorization: `Bearer ${session}` };
}

export async function listAgents(): Promise<Agent[]> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/agents', {
    headers: { Authorization: `Bearer ${session?.access_token}` }
  });
  const json = await res.json();
  return json.agents ?? [];
}

export async function createAgent(agent: AgentFormData): Promise<Agent> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/agents', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session?.access_token}`
    },
    body: JSON.stringify(agent)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.agent;
}

export async function updateAgent(id: string, updates: Partial<AgentFormData>): Promise<Agent> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`/api/agents/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session?.access_token}`
    },
    body: JSON.stringify(updates)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.agent;
}

export async function deleteAgent(id: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`/api/agents/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${session?.access_token}` }
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error);
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: add agents CRUD API routes and helpers"
```

---

### Task 5: Prompt Shortcuts CRUD API Routes

**Files:**
- Create: `src/routes/api/prompts/+server.ts`, `src/routes/api/prompts/[id]/+server.ts`

- [ ] **Step 1: Create prompts list/create route**

`src/routes/api/prompts/+server.ts`:
```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

async function getUserFromRequest(request: Request) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return null;
  const { data } = await supabaseServer.auth.getUser(token);
  return data.user;
}

export const GET: RequestHandler = async ({ url, request }) => {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const agentId = url.searchParams.get('agentId');

  if (agentId) {
    const { data, error } = await supabaseServer
      .from('prompt_shortcuts')
      .select('id, user_id, name, content, created_at')
      .eq('user_id', user.id)
      .or(`and(id.not.in.(select prompt_id from prompt_shortcut_agents),user_id.eq.${user.id}),id.in.(select prompt_id from prompt_shortcut_agents where agent_id.eq.${agentId})`);
    if (error) return json({ error: error.message }, { status: 500 });
    return json({ prompts: data });
  }

  const { data, error } = await supabaseServer
    .from('prompt_shortcuts')
    .select('id, user_id, name, content, created_at, prompt_shortcut_agents(agent_id)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  if (error) return json({ error: error.message }, { status: 500 });

  const prompts = (data ?? []).map((p: any) => ({
    ...p,
    agent_ids: p.prompt_shortcut_agents?.map((a: any) => a.agent_id) ?? []
  }));

  return json({ prompts });
};

export const POST: RequestHandler = async ({ request }) => {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { name, content, agent_ids } = await request.json();

  const { data: prompt, error } = await supabaseServer
    .from('prompt_shortcuts')
    .insert({ user_id: user.id, name, content })
    .select()
    .single();

  if (error) return json({ error: error.message }, { status: 500 });

  if (agent_ids && agent_ids.length > 0) {
    const links = agent_ids.map((aid: string) => ({ prompt_id: prompt.id, agent_id: aid }));
    const { error: linkError } = await supabaseServer
      .from('prompt_shortcut_agents')
      .insert(links);
    if (linkError) return json({ error: linkError.message }, { status: 500 });
  }

  return json({ prompt }, { status: 201 });
};
```

- [ ] **Step 2: Create prompt update/delete route**

`src/routes/api/prompts/[id]/+server.ts`:
```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

async function getUserFromRequest(request: Request) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return null;
  const { data } = await supabaseServer.auth.getUser(token);
  return data.user;
}

export const PATCH: RequestHandler = async ({ params, request }) => {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { name, content, agent_ids } = await request.json();

  const { data: prompt, error } = await supabaseServer
    .from('prompt_shortcuts')
    .update({ name, content })
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return json({ error: error.message }, { status: 500 });

  await supabaseServer
    .from('prompt_shortcut_agents')
    .delete()
    .eq('prompt_id', params.id);

  if (agent_ids && agent_ids.length > 0) {
    const links = agent_ids.map((aid: string) => ({ prompt_id: params.id, agent_id: aid }));
    await supabaseServer.from('prompt_shortcut_agents').insert(links);
  }

  return json({ prompt });
};

export const DELETE: RequestHandler = async ({ params, request }) => {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  await supabaseServer
    .from('prompt_shortcut_agents')
    .delete()
    .eq('prompt_id', params.id);

  const { error } = await supabaseServer
    .from('prompt_shortcuts')
    .delete()
    .eq('id', params.id)
    .eq('user_id', user.id);

  if (error) return json({ error: error.message }, { status: 500 });
  return json({ success: true });
};
```

- [ ] **Step 3: Create prompts helper**

`src/lib/prompts.ts`:
```ts
import { supabase } from './supabase';
import type { PromptShortcut, PromptShortcutFormData } from './types';

async function getToken() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? '';
}

export async function listPrompts(): Promise<PromptShortcut[]> {
  const res = await fetch('/api/prompts', {
    headers: { Authorization: `Bearer ${await getToken()}` }
  });
  const data = await res.json();
  return data.prompts ?? [];
}

export async function listPromptsForAgent(agentId: string): Promise<PromptShortcut[]> {
  const res = await fetch(`/api/prompts?agentId=${agentId}`, {
    headers: { Authorization: `Bearer ${await getToken()}` }
  });
  const data = await res.json();
  return data.prompts ?? [];
}

export async function createPrompt(prompt: PromptShortcutFormData): Promise<PromptShortcut> {
  const res = await fetch('/api/prompts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await getToken()}`
    },
    body: JSON.stringify(prompt)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.prompt;
}

export async function updatePrompt(id: string, updates: PromptShortcutFormData): Promise<PromptShortcut> {
  const res = await fetch(`/api/prompts/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await getToken()}`
    },
    body: JSON.stringify(updates)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.prompt;
}

export async function deletePrompt(id: string): Promise<void> {
  const res = await fetch(`/api/prompts/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${await getToken()}` }
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error);
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: add prompt shortcuts CRUD API routes and helpers"
```

---

### Task 6: Chat SSE Proxy API Route

**Files:**
- Create: `src/routes/api/chat/+server.ts`, `src/lib/chat.ts`

- [ ] **Step 1: Create chat SSE proxy route**

`src/routes/api/chat/+server.ts`:
```ts
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

async function getUserFromRequest(request: Request) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return null;
  const { data } = await supabaseServer.auth.getUser(token);
  return data.user;
}

export const POST: RequestHandler = async ({ request }) => {
  const user = await getUserFromRequest(request);
  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const body = await request.json();
  const { agent_id, messages, shortcut_name, custom_input } = body;

  const { data: agent, error: agentError } = await supabaseServer
    .from('agents')
    .select('base_url, api_key, model')
    .eq('id', agent_id)
    .eq('user_id', user.id)
    .single();

  if (agentError || !agent) {
    return new Response(JSON.stringify({ error: 'Agent not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  let resolvedMessages = [...messages];

  if (shortcut_name) {
    const { data: shortcut } = await supabaseServer
      .from('prompt_shortcuts')
      .select('content')
      .eq('user_id', user.id)
      .eq('name', shortcut_name)
      .single();

    if (shortcut) {
      const lastMsg = resolvedMessages[resolvedMessages.length - 1];
      if (lastMsg?.role === 'user') {
        lastMsg.content = `${shortcut.content}\n\n${custom_input ?? lastMsg.content}`;
      }
    }
  }

  const agentUrl = agent.base_url.replace(/\/$/, '');
  const upstreamRes = await fetch(`${agentUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${agent.api_key}`
    },
    body: JSON.stringify({
      model: agent.model,
      messages: resolvedMessages,
      stream: true
    })
  });

  if (!upstreamRes.ok) {
    const errText = await upstreamRes.text();
    return new Response(errText, {
      status: upstreamRes.status,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  return new Response(upstreamRes.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    }
  });
};
```

- [ ] **Step 2: Create chat streaming helper**

`src/lib/chat.ts`:
```ts
import { supabase } from './supabase';
import type { ChatMessage, ChatRequest } from './types';

async function getToken() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? '';
}

export async function* streamChat(req: ChatRequest): AsyncGenerator<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await getToken()}`
    },
    body: JSON.stringify(req)
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(err);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === 'data: [DONE]') continue;
      if (!trimmed.startsWith('data: ')) continue;

      try {
        const json = JSON.parse(trimmed.slice(6));
        const content = json.choices?.[0]?.delta?.content;
        if (content) yield content;
      } catch {
        // skip malformed chunks
      }
    }
  }
}

export function resolveShortcut(
  input: string,
  shortcuts: { name: string; content: string }[]
): { shortcut_name?: string; custom_input?: string; content: string } {
  const match = input.match(/^\/(\S+)(?:\s+(.*))?$/s);
  if (!match) return { content: input };

  const [, name, rest] = match;
  const shortcut = shortcuts.find((s) => s.name === name);
  if (!shortcut) return { content: input };

  return {
    shortcut_name: name,
    custom_input: rest ?? '',
    content: `${shortcut.content}\n\n${rest ?? ''}`
  };
}
```

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: add chat SSE proxy route and streaming helper"
```

---

### Task 7: Root Layout & Auth Guard

**Files:**
- Create: `src/routes/+layout.server.ts`, `src/routes/+layout.svelte`

- [ ] **Step 1: Create layout server load**

`src/routes/+layout.server.ts`:
```ts
import type { LayoutServerLoad } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const load: LayoutServerLoad = async ({ cookies }) => {
  const token = cookies.get('sb-access-token');

  if (!token) {
    return { user: null };
  }

  const { data } = await supabaseServer.auth.getUser(token);
  return { user: data.user ?? null };
};
```

- [ ] **Step 2: Create root layout with session store**

`src/routes/+layout.svelte`:
```svelte
<script lang="ts">
  import { supabase } from '$lib/supabase';
  import { setContext } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';

  let { data, children } = $props();
  let user = $state(data.user);

  supabase.auth.onAuthStateChange((event, session) => {
    user = session?.user ?? null;
  });

  setContext('user', () => user);
</script>

<div class="min-h-screen bg-[#FAF9F6] dark:bg-[#1A1A2E] text-gray-900 dark:text-gray-100 font-['Inter']">
  {#if user}
    {@render children()}
  {:else if page.url.pathname !== '/login'}
    {goto('/login')}
    <p class="p-8">Redirecting to login...</p>
  {:else}
    {@render children()}
  {/if}
</div>
```

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: add root layout with auth guard"
```

---

### Task 8: Login Page

**Files:**
- Create: `src/routes/login/+page.svelte`

- [ ] **Step 1: Create login page**

`src/routes/login/+page.svelte`:
```svelte
<script lang="ts">
  import { supabase } from '$lib/supabase';
  import { goto } from '$app/navigation';

  let email = $state('');
  let password = $state('');
  let isRegister = $state(false);
  let error = $state('');
  let loading = $state(false);

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    loading = true;

    try {
      if (isRegister) {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
      goto('/chat');
    } catch (e: any) {
      error = e.message || 'Authentication failed';
    } finally {
      loading = false;
    }
  }
</script>

<div class="flex items-center justify-center min-h-screen">
  <div class="w-full max-w-md p-8">
    <div class="bg-white dark:bg-[#252540] rounded-2xl shadow-lg p-8">
      <h1 class="text-2xl font-semibold text-center mb-6">
        {isRegister ? 'Create Account' : 'Welcome Back'}
      </h1>

      <form onsubmit={handleSubmit} class="space-y-4">
        <div>
          <label for="email" class="block text-sm font-medium mb-1">Email</label>
          <input
            id="email"
            type="email"
            bind:value={email}
            required
            class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]"
          />
        </div>
        <div>
          <label for="password" class="block text-sm font-medium mb-1">Password</label>
          <input
            id="password"
            type="password"
            bind:value={password}
            required
            minlength="6"
            class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]"
          />
        </div>

        {#if error}
          <p class="text-red-500 text-sm">{error}</p>
        {/if}

        <button
          type="submit"
          disabled={loading}
          class="w-full py-2.5 rounded-xl bg-[#D97757] text-white font-medium hover:bg-[#C86A4A] disabled:opacity-50 transition-colors"
        >
          {loading ? 'Please wait...' : isRegister ? 'Sign Up' : 'Sign In'}
        </button>
      </form>

      <button
        onclick={() => { isRegister = !isRegister; error = ''; }}
        class="w-full mt-4 text-sm text-[#D97757] hover:underline text-center"
      >
        {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
      </button>
    </div>
  </div>
</div>
```

- [ ] **Step 2: Verify login page renders**

```bash
npm run dev
```

Open http://localhost:5173/login — should show login form with Claude-style design.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: add login/register page"
```

---

### Task 9: Settings — Agent Config Page

**Files:**
- Create: `src/routes/settings/+page.svelte`, `src/routes/settings/agents/+page.svelte`

- [ ] **Step 1: Create settings shell**

`src/routes/settings/+page.svelte`:
```svelte
<script lang="ts">
  import { goto } from '$app/navigation';

  goto('/settings/agents');
</svelte
```

- [ ] **Step 2: Create agents settings page**

`src/routes/settings/agents/+page.svelte`:
```svelte
<script lang="ts">
  import { listAgents, createAgent, updateAgent, deleteAgent } from '$lib/agents';
  import { onMount } from 'svelte';
  import type { Agent, AgentFormData } from '$lib/types';

  let agents = $state<Agent[]>([]);
  let editing: Agent | null = $state(null);
  let showForm = $state(false);
  let form = $state<AgentFormData>({ name: '', type: 'openclaw', base_url: '', api_key: '', model: '' });
  let error = $state('');

  onMount(async () => {
    await loadAgents();
  });

  async function loadAgents() {
    try {
      agents = await listAgents();
    } catch (e: any) {
      error = e.message;
    }
  }

  function resetForm() {
    form = { name: '', type: 'openclaw', base_url: '', api_key: '', model: '' };
    editing = null;
    showForm = false;
  }

  function startEdit(agent: Agent) {
    editing = agent;
    form = { name: agent.name, type: agent.type, base_url: agent.base_url, api_key: agent.api_key, model: agent.model };
    showForm = true;
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    try {
      if (editing) {
        await updateAgent(editing.id, form);
      } else {
        await createAgent(form);
      }
      resetForm();
      await loadAgents();
    } catch (e: any) {
      error = e.message;
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this agent?')) return;
    try {
      await deleteAgent(id);
      await loadAgents();
    } catch (e: any) {
      error = e.message;
    }
  }
</script>

<svelte:head><title>Settings — Agents</title></svelte:head>

<div class="max-w-3xl mx-auto p-8">
  <div class="flex items-center justify-between mb-6">
    <h1 class="text-2xl font-semibold">Agent Configurations</h1>
    <div class="flex gap-3">
      <a href="/settings/prompts" class="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Prompt Shortcuts</a>
      <button onclick={() => { resetForm(); showForm = true; }} class="px-4 py-2 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] transition-colors">
        + Add Agent
      </button>
    </div>
  </div>

  {#if error}
    <p class="text-red-500 mb-4">{error}</p>
  {/if}

  {#if showForm}
    <div class="bg-white dark:bg-[#252540] rounded-2xl shadow-lg p-6 mb-6">
      <h2 class="text-lg font-medium mb-4">{editing ? 'Edit Agent' : 'New Agent'}</h2>
      <form onsubmit={handleSubmit} class="space-y-4">
        <div>
          <label class="block text-sm font-medium mb-1">Name</label>
          <input bind:value={form.name} required class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Type</label>
          <select bind:value={form.type} class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]">
            <option value="openclaw">OpenClaw</option>
            <option value="hermes">Hermes Agent</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Base URL</label>
          <input type="url" bind:value={form.base_url} required placeholder="http://192.168.1.10:18789" class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">API Key</label>
          <input type="password" bind:value={form.api_key} required class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Model</label>
          <input bind:value={form.model} required placeholder="openclaw/default" class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div class="flex gap-3">
          <button type="submit" class="px-6 py-2.5 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] transition-colors">
            {editing ? 'Update' : 'Create'}
          </button>
          <button type="button" onclick={resetForm} class="px-6 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
            Cancel
          </button>
        </div>
      </form>
    </div>
  {/if}

  <div class="space-y-3">
    {#each agents as agent (agent.id)}
      <div class="bg-white dark:bg-[#252540] rounded-2xl shadow p-5 flex items-center justify-between">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-lg">{agent.type === 'openclaw' ? '🦞' : '🤖'}</span>
            <span class="font-medium">{agent.name}</span>
            <span class="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700">{agent.type}</span>
          </div>
          <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">{agent.base_url} · {agent.model}</p>
        </div>
        <div class="flex gap-2">
          <a href="/chat/{agent.id}" class="px-3 py-1.5 rounded-lg bg-[#D97757] text-white text-sm hover:bg-[#C86A4A] transition-colors">Chat</a>
          <button onclick={() => startEdit(agent)} class="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Edit</button>
          <button onclick={() => handleDelete(agent.id)} class="px-3 py-1.5 rounded-lg text-red-500 text-sm hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">Delete</button>
        </div>
      </div>
    {:else}
      <p class="text-gray-500 dark:text-gray-400 text-center py-8">No agents configured yet. Click "+ Add Agent" to get started.</p>
    {/each}
  </div>

  <div class="mt-6">
    <a href="/chat" class="text-[#D97757] hover:underline">← Back to Chat</a>
  </div>
</div>
```

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: add settings pages for agent config"
```

---

### Task 10: Settings — Prompt Shortcuts Page

**Files:**
- Create: `src/routes/settings/prompts/+page.svelte`

- [ ] **Step 1: Create prompts settings page**

`src/routes/settings/prompts/+page.svelte`:
```svelte
<script lang="ts">
  import { listPrompts, createPrompt, updatePrompt, deletePrompt } from '$lib/prompts';
  import { listAgents } from '$lib/agents';
  import { onMount } from 'svelte';
  import type { PromptShortcut, PromptShortcutFormData, Agent } from '$lib/types';

  let prompts = $state<PromptShortcut[]>([]);
  let agents = $state<Agent[]>([]);
  let editing: PromptShortcut | null = $state(null);
  let showForm = $state(false);
  let form = $state<PromptShortcutFormData>({ name: '', content: '', agent_ids: [] });
  let error = $state('');

  onMount(async () => {
    await Promise.all([loadPrompts(), loadAgents()]);
  });

  async function loadPrompts() {
    try { prompts = await listPrompts(); } catch (e: any) { error = e.message; }
  }

  async function loadAgents() {
    try { agents = await listAgents(); } catch (e: any) { error = e.message; }
  }

  function resetForm() {
    form = { name: '', content: '', agent_ids: [] };
    editing = null;
    showForm = false;
  }

  function startEdit(p: PromptShortcut) {
    editing = p;
    form = { name: p.name, content: p.content, agent_ids: p.agent_ids ?? [] };
    showForm = true;
  }

  function toggleAgentId(id: string) {
    const idx = form.agent_ids.indexOf(id);
    if (idx >= 0) form.agent_ids.splice(idx, 1);
    else form.agent_ids.push(id);
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    try {
      if (editing) {
        await updatePrompt(editing.id, form);
      } else {
        await createPrompt(form);
      }
      resetForm();
      await loadPrompts();
    } catch (e: any) {
      error = e.message;
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this shortcut?')) return;
    try { await deletePrompt(id); await loadPrompts(); } catch (e: any) { error = e.message; }
  }

  function agentName(id: string) {
    return agents.find(a => a.id === id)?.name ?? id;
  }
</script>

<svelte:head><title>Settings — Prompt Shortcuts</title></svelte:head>

<div class="max-w-3xl mx-auto p-8">
  <div class="flex items-center justify-between mb-6">
    <h1 class="text-2xl font-semibold">Prompt Shortcuts</h1>
    <div class="flex gap-3">
      <a href="/settings/agents" class="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Agents</a>
      <button onclick={() => { resetForm(); showForm = true; }} class="px-4 py-2 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] transition-colors">
        + Add Shortcut
      </button>
    </div>
  </div>

  {#if error}
    <p class="text-red-500 mb-4">{error}</p>
  {/if}

  {#if showForm}
    <div class="bg-white dark:bg-[#252540] rounded-2xl shadow-lg p-6 mb-6">
      <h2 class="text-lg font-medium mb-4">{editing ? 'Edit Shortcut' : 'New Shortcut'}</h2>
      <form onsubmit={handleSubmit} class="space-y-4">
        <div>
          <label class="block text-sm font-medium mb-1">Command Name</label>
          <div class="flex items-center gap-1">
            <span class="text-gray-400">/</span>
            <input bind:value={form.name} required placeholder="review" class="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Prompt Content</label>
          <textarea bind:value={form.content} required rows="4" placeholder="You are an expert code reviewer..." class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757] resize-y"></textarea>
        </div>
        <div>
          <label class="block text-sm font-medium mb-2">Available for Agents</label>
          <p class="text-xs text-gray-500 dark:text-gray-400 mb-2">Leave empty for all agents</p>
          <div class="flex flex-wrap gap-2">
            {#each agents as agent (agent.id)}
              <button
                type="button"
                onclick={() => toggleAgentId(agent.id)}
                class="px-3 py-1.5 rounded-lg text-sm border transition-colors {form.agent_ids.includes(agent.id) ? 'bg-[#D97757] text-white border-[#D97757]' : 'border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'}"
              >
                {agent.type === 'openclaw' ? '🦞' : '🤖'} {agent.name}
              </button>
            {/each}
          </div>
        </div>
        <div class="flex gap-3">
          <button type="submit" class="px-6 py-2.5 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] transition-colors">
            {editing ? 'Update' : 'Create'}
          </button>
          <button type="button" onclick={resetForm} class="px-6 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
            Cancel
          </button>
        </div>
      </form>
    </div>
  {/if}

  <div class="space-y-3">
    {#each prompts as prompt (prompt.id)}
      <div class="bg-white dark:bg-[#252540] rounded-2xl shadow p-5">
        <div class="flex items-center justify-between">
          <div>
            <span class="font-medium font-mono">/{prompt.name}</span>
            {#if prompt.agent_ids && prompt.agent_ids.length > 0}
              <span class="ml-2 text-xs text-gray-500 dark:text-gray-400">
                → {prompt.agent_ids.map(id => agentName(id)).join(', ')}
              </span>
            {:else}
              <span class="ml-2 text-xs px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">All agents</span>
            {/if}
          </div>
          <div class="flex gap-2">
            <button onclick={() => startEdit(prompt)} class="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Edit</button>
            <button onclick={() => handleDelete(prompt.id)} class="px-3 py-1.5 rounded-lg text-red-500 text-sm hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">Delete</button>
          </div>
        </div>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-2 line-clamp-2">{prompt.content}</p>
      </div>
    {:else}
      <p class="text-gray-500 dark:text-gray-400 text-center py-8">No shortcuts yet. Click "+ Add Shortcut" to create one.</p>
    {/each}
  </div>

  <div class="mt-6">
    <a href="/chat" class="text-[#D97757] hover:underline">← Back to Chat</a>
  </div>
</div>
```

- [ ] **Step 2: Commit**

```bash
git add -A && git commit -m "feat: add prompt shortcuts settings page"
```

---

### Task 11: Chat Page — Main UI

**Files:**
- Create: `src/routes/chat/+page.svelte`, `src/routes/chat/[agentId]/+page.ts`, `src/routes/chat/[agentId]/+page.svelte`

- [ ] **Step 1: Create chat index (redirect)**

`src/routes/chat/+page.svelte`:
```svelte
<script lang="ts">
  import { listAgents } from '$lib/agents';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  onMount(async () => {
    const agents = await listAgents();
    if (agents.length > 0) {
      goto(`/chat/${agents[0].id}`);
    } else {
      goto('/settings/agents');
    }
  });
</script>

<div class="flex items-center justify-center h-screen">
  <p class="text-gray-500">Loading...</p>
</div>
```

- [ ] **Step 2: Create chat page data loader**

`src/routes/chat/[agentId]/+page.ts`:
```ts
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, fetch }) => {
  const { data: { session } } = await (await import('$lib/supabase')).supabase.auth.getSession();
  const token = session?.access_token ?? '';

  const [agentsRes, promptsRes] = await Promise.all([
    fetch('/api/agents', { headers: { Authorization: `Bearer ${token}` } }),
    fetch(`/api/prompts?agentId=${params.agentId}`, { headers: { Authorization: `Bearer ${token}` } })
  ]);

  const agentsData = await agentsRes.json();
  const promptsData = await promptsRes.json();

  const currentAgent = agentsData.agents?.find((a: any) => a.id === params.agentId) ?? null;

  return {
    agents: agentsData.agents ?? [],
    currentAgent,
    shortcuts: promptsData.prompts ?? []
  };
};
```

- [ ] **Step 3: Create main chat page**

`src/routes/chat/[agentId]/+page.svelte`:
```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { streamChat, resolveShortcut } from '$lib/chat';
  import type { Agent, PromptShortcut, ChatMessage } from '$lib/types';
  import { marked } from 'marked';
  import hljs from 'highlight.js';
  import 'highlight.js/styles/github-dark.css';

  let { data } = $props();

  let agents: Agent[] = $state(data.agents);
  let currentAgent: Agent | null = $state(data.currentAgent);
  let shortcuts: PromptShortcut[] = $state(data.shortcuts);
  let messages: ChatMessage[] = $state([]);
  let input = $state('');
  let streaming = $state(false);
  let streamingContent = $state('');
  let showShortcuts = $state(false);
  let shortcutFilter = $state('');
  let messagesEl: HTMLDivElement | undefined = $state();

  const filteredShortcuts = $derived(
    shortcuts.filter(s => s.name.toLowerCase().startsWith(shortcutFilter.toLowerCase()))
  );

  marked.setOptions({
    highlight(code: string, lang: string) {
      if (lang && hljs.getLanguage(lang)) {
        return hljs.highlight(code, { language: lang }).value;
      }
      return hljs.highlightAuto(code).value;
    }
  });

  function scrollToBottom() {
    if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function handleInput(e: InputEvent) {
    const target = e.target as HTMLInputElement;
    input = target.value;

    if (input.startsWith('/') && !input.includes(' ')) {
      showShortcuts = true;
      shortcutFilter = input.slice(1);
    } else {
      showShortcuts = false;
    }
  }

  function selectShortcut(name: string) {
    input = `/${name} `;
    showShortcuts = false;
  }

  async function send() {
    const trimmed = input.trim();
    if (!trimmed || streaming || !currentAgent) return;

    const resolved = resolveShortcut(trimmed, shortcuts);

    const userMsg: ChatMessage = { role: 'user', content: resolved.content };
    messages.push(userMsg);
    input = '';
    showShortcuts = false;
    streaming = true;
    streamingContent = '';

    scrollToBottom();

    try {
      const chatMessages = messages.map(m => ({ role: m.role, content: m.content }));

      const generator = streamChat({
        agent_id: currentAgent.id,
        messages: chatMessages,
        shortcut_name: resolved.shortcut_name,
        custom_input: resolved.custom_input
      });

      for await (const chunk of generator) {
        streamingContent += chunk;
        scrollToBottom();
      }

      messages.push({ role: 'assistant', content: streamingContent });
    } catch (e: any) {
      messages.push({ role: 'assistant', content: `Error: ${e.message}` });
    } finally {
      streaming = false;
      streamingContent = '';
      scrollToBottom();
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (showShortcuts && filteredShortcuts.length === 1) {
        selectShortcut(filteredShortcuts[0].name);
      } else {
        send();
      }
    }
    if (e.key === 'Escape') showShortcuts = false;
  }

  function renderMarkdown(content: string): string {
    return marked.parse(content) as string;
  }

  function switchAgent(agentId: string) {
    messages = [];
    streamingContent = '';
    goto(`/chat/${agentId}`);
  }
</script>

<svelte:head><title>Chat{currentAgent ? ` — ${currentAgent.name}` : ''}</title></svelte:head>

<div class="flex h-screen">
  <!-- Sidebar -->
  <div class="w-64 border-r border-gray-200 dark:border-gray-700 flex flex-col bg-white dark:bg-[#252540]">
    <div class="p-4 border-b border-gray-200 dark:border-gray-700">
      <h2 class="font-semibold text-lg">Agents</h2>
    </div>
    <div class="flex-1 overflow-y-auto p-2 space-y-1">
      {#each agents as agent (agent.id)}
        <button
          onclick={() => switchAgent(agent.id)}
          class="w-full text-left px-3 py-2.5 rounded-xl transition-colors {agent.id === currentAgent?.id ? 'bg-[#D97757]/10 text-[#D97757]' : 'hover:bg-gray-100 dark:hover:bg-gray-700'}"
        >
          <span>{agent.type === 'openclaw' ? '🦞' : '🤖'}</span>
          <span class="ml-2">{agent.name}</span>
        </button>
      {/each}
    </div>
    <div class="p-4 border-t border-gray-200 dark:border-gray-700 space-y-2">
      <a href="/settings/agents" class="block text-sm text-gray-500 dark:text-gray-400 hover:text-[#D97757]">Settings</a>
      <a href="/settings/prompts" class="block text-sm text-gray-500 dark:text-gray-400 hover:text-[#D97757]">Prompt Shortcuts</a>
    </div>
  </div>

  <!-- Chat Area -->
  <div class="flex-1 flex flex-col">
    {#if currentAgent}
      <!-- Header -->
      <div class="px-6 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div>
          <span class="font-medium">{currentAgent.type === 'openclaw' ? '🦞' : '🤖'} {currentAgent.name}</span>
          <span class="ml-2 text-sm text-gray-500">{currentAgent.model}</span>
        </div>
      </div>

      <!-- Messages -->
      <div bind:this={messagesEl} class="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {#if messages.length === 0 && !streaming}
          <div class="flex items-center justify-center h-full">
            <div class="text-center text-gray-400 dark:text-gray-500">
              <p class="text-lg mb-2">Start a conversation</p>
              <p class="text-sm">Type a message or use <span class="font-mono bg-gray-100 dark:bg-gray-700 px-1 rounded">/</span> for shortcuts</p>
              {#if shortcuts.length > 0}
                <div class="mt-4 flex flex-wrap gap-2 justify-center">
                  {#each shortcuts.slice(0, 5) as s}
                    <button onclick={() => { input = `/${s.name} `; }} class="text-xs px-3 py-1 rounded-full border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700">
                    /{s.name}
                  </button>
                  {/each}
                </div>
              {/if}
            </div>
          </div>
        {/if}

        {#each messages as msg}
          <div class="flex {msg.role === 'user' ? 'justify-end' : 'justify-start'}">
            <div class="max-w-[75%] {msg.role === 'user' ? 'bg-[#D97757] text-white rounded-2xl rounded-br-md px-4 py-2.5' : 'bg-white dark:bg-[#252540] rounded-2xl rounded-bl-md px-4 py-2.5 shadow-sm border border-gray-100 dark:border-gray-700'}">
              {#if msg.role === 'assistant'}
                <div class="prose prose-sm dark:prose-invert max-w-none chat-markdown">
                  {@html renderMarkdown(msg.content)}
                </div>
              {:else}
                <p class="whitespace-pre-wrap">{msg.content}</p>
              {/if}
            </div>
          </div>
        {/each}

        {#if streaming}
          <div class="flex justify-start">
            <div class="max-w-[75%] bg-white dark:bg-[#252540] rounded-2xl rounded-bl-md px-4 py-2.5 shadow-sm border border-gray-100 dark:border-gray-700">
              <div class="prose prose-sm dark:prose-invert max-w-none chat-markdown">
                {@html renderMarkdown(streamingContent + '▌')}
              </div>
            </div>
          </div>
        {/if}
      </div>

      <!-- Input -->
      <div class="px-6 py-4 border-t border-gray-200 dark:border-gray-700 relative">
        {#if showShortcuts && filteredShortcuts.length > 0}
          <div class="absolute bottom-full left-6 right-6 mb-2 bg-white dark:bg-[#252540] rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 max-h-48 overflow-y-auto z-10">
            {#each filteredShortcuts as s}
              <button
                onclick={() => selectShortcut(s.name)}
                class="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2 transition-colors"
              >
                <span class="font-mono text-[#D97757]">/{s.name}</span>
                <span class="text-sm text-gray-500 dark:text-gray-400 truncate">{s.content.slice(0, 60)}...</span>
              </button>
            {/each}
          </div>
        {/if}

        <form onsubmit={(e) => { e.preventDefault(); send(); }} class="flex gap-2">
          <div class="flex-1 relative">
            <input
              type="text"
              {value=input}
              oninput={handleInput}
              onkeydown={handleKeydown}
              placeholder="Type a message or / for shortcuts..."
              disabled={streaming}
              class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757] disabled:opacity-50 pr-12"
            />
          </div>
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            class="px-4 py-2.5 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] disabled:opacity-50 transition-colors"
          >
            Send
          </button>
        </form>
      </div>
    {:else}
      <div class="flex-1 flex items-center justify-center">
        <div class="text-center">
          <p class="text-gray-500 mb-4">No agent selected</p>
          <a href="/settings/agents" class="text-[#D97757] hover:underline">Configure an agent</a>
        </div>
      </div>
    {/if}
  </div>
</div>
```

- [ ] **Step 4: Verify chat page renders**

```bash
npm run dev
```

Open http://localhost:5173/chat — should show sidebar + chat area with Claude style.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add chat page with streaming, shortcuts, and sidebar"
```

---

### Task 12: Root Page Redirect & Global Styles

**Files:**
- Create: `src/routes/+page.ts`
- Modify: `src/app.css`

- [ ] **Step 1: Create root page redirect**

`src/routes/+page.ts`:
```ts
import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const load: PageLoad = async () => {
  throw redirect(302, '/chat');
};
```

- [ ] **Step 2: Add global styles for chat markdown**

Append to `src/app.css`:
```css
@import "tailwindcss";

.chat-markdown pre {
  background: #1e1e2e;
  border-radius: 0.75rem;
  padding: 1rem;
  overflow-x: auto;
  margin: 0.5rem 0;
}

.chat-markdown code {
  font-size: 0.875rem;
}

.chat-markdown p code {
  background: rgba(0, 0, 0, 0.06);
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.875rem;
}

.chat-markdown p {
  margin: 0.25rem 0;
  line-height: 1.6;
}

.chat-markdown ul, .chat-markdown ol {
  padding-left: 1.25rem;
  margin: 0.25rem 0;
}

.chat-markdown h1, .chat-markdown h2, .chat-markdown h3 {
  font-weight: 600;
  margin: 0.75rem 0 0.25rem;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
```

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: add root redirect and global chat styles"
```

---

### Task 13: Supabase SQL Setup Script

**Files:**
- Create: `supabase-setup.sql`

- [ ] **Step 1: Create SQL migration script**

`supabase-setup.sql`:
```sql
-- Run this in Supabase SQL Editor

-- Agents table
CREATE TABLE IF NOT EXISTS agents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES auth.users NOT NULL,
  name        text NOT NULL,
  type        text NOT NULL CHECK (type IN ('openclaw', 'hermes')),
  base_url    text NOT NULL,
  api_key     text NOT NULL,
  model       text NOT NULL,
  created_at  timestamptz DEFAULT now()
);

-- Prompt shortcuts table
CREATE TABLE IF NOT EXISTS prompt_shortcuts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES auth.users NOT NULL,
  name        text NOT NULL,
  content     text NOT NULL,
  created_at  timestamptz DEFAULT now(),
  UNIQUE(user_id, name)
);

-- Prompt shortcut agents (many-to-many)
CREATE TABLE IF NOT EXISTS prompt_shortcut_agents (
  prompt_id   uuid REFERENCES prompt_shortcuts NOT NULL ON DELETE CASCADE,
  agent_id    uuid REFERENCES agents NOT NULL ON DELETE CASCADE,
  PRIMARY KEY (prompt_id, agent_id)
);

-- RLS Policies
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE prompt_shortcuts ENABLE ROW LEVEL SECURITY;
ALTER TABLE prompt_shortcut_agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own agents" ON agents
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can manage own prompts" ON prompt_shortcuts
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can manage own prompt-agent links" ON prompt_shortcut_agents
  FOR ALL USING (
    prompt_id IN (SELECT id FROM prompt_shortcuts WHERE user_id = auth.uid())
  );
```

- [ ] **Step 2: Commit**

```bash
git add -A && git commit -m "docs: add Supabase SQL setup script"
```

---

### Task 14: Build & Verify

- [ ] **Step 1: Run type check**

```bash
npm run check
```

Fix any type errors until clean.

- [ ] **Step 2: Run build**

```bash
npm run build
```

Expected: Build completes without errors, outputs to `.svelte-kit/`.

- [ ] **Step 3: Test dev server end-to-end**

```bash
npm run dev
```

Verify:
1. `/` redirects to `/chat`
2. `/chat` redirects to `/login` (no session)
3. `/login` shows login form
4. `/settings/agents` shows agent config page
5. `/settings/prompts` shows shortcuts page

- [ ] **Step 4: Commit any fixes**

```bash
git add -A && git commit -m "fix: resolve build issues"
```
