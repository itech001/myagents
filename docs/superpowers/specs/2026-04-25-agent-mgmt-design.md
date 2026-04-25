# Agent Management Console — Design Spec

## Overview

A web console to manage remote OpenClaw and Hermes Agent instances. Users log in, configure agent connections, define prompt shortcuts, and chat with agents through a unified interface with streaming responses.

## Architecture

**Approach: SvelteKit BFF (Backend-for-Frontend)**

```
Browser → SvelteKit (API routes + SSR) → OpenClaw / Hermes (OpenAI HTTP API)
                    ↕
                Supabase (Auth + DB)
```

- SvelteKit API routes proxy requests to agents — agent API keys never exposed to the browser
- Supabase handles authentication (built-in Auth) and data storage (Postgres + RLS)
- Server-to-server calls avoid CORS issues entirely

## Tech Stack

| Layer | Choice |
|-------|--------|
| Framework | SvelteKit (Svelte 5 + runes) |
| Auth + DB | Supabase (@supabase/supabase-js) |
| Styling | Tailwind CSS |
| Markdown | marked + highlight.js |
| UI Style | Claude (Anthropic) — light cream/dark dual theme, clean layout, rounded cards |

## Database Schema (Supabase)

### agents

```sql
agents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES auth.users NOT NULL,
  name        text NOT NULL,          -- display name e.g. "My OpenClaw"
  type        text NOT NULL,          -- "openclaw" | "hermes"
  base_url    text NOT NULL,          -- e.g. "http://192.168.1.10:18789"
  api_key     text NOT NULL,          -- Bearer token
  model       text NOT NULL,          -- e.g. "openclaw/default"
  created_at  timestamptz DEFAULT now()
)
```

### prompt_shortcuts

```sql
prompt_shortcuts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES auth.users NOT NULL,
  name        text NOT NULL,          -- shortcut command e.g. "review"
  content     text NOT NULL,          -- full prompt template
  created_at  timestamptz DEFAULT now(),
  UNIQUE(user_id, name)
)
```

### prompt_shortcut_agents (many-to-many)

```sql
prompt_shortcut_agents (
  prompt_id   uuid REFERENCES prompt_shortcuts NOT NULL,
  agent_id    uuid REFERENCES agents NOT NULL,
  PRIMARY KEY (prompt_id, agent_id)
)
```

**Scope logic**:
- No rows in `prompt_shortcut_agents` → available to all agents (global shortcut)
- Has rows → available only to linked agents

**Query for agent-available shortcuts**:
```sql
SELECT ps.* FROM prompt_shortcuts ps
LEFT JOIN prompt_shortcut_agents psa ON ps.id = psa.prompt_id
WHERE ps.user_id = $1
AND (psa.prompt_id IS NULL OR psa.agent_id = $2)
```

**RLS**: All tables use `user_id = auth.uid()` policy. `api_key` column encrypted at rest.

## Pages

| Route | Purpose |
|-------|---------|
| `/` | Redirect to `/chat` |
| `/login` | Login page |
| `/chat` | Main chat (sidebar agent list + right chat area) |
| `/chat/[agentId]` | Chat with specific agent |
| `/settings/agents` | Agent config CRUD |
| `/settings/prompts` | Prompt shortcuts management |

## Chat Page Layout

```
┌─────────────────────────────────────────────────┐
│  Sidebar          │  Chat Area                   │
│                   │                               │
│  🦞 OpenClaw     │  Agent: OpenClaw              │
│  🤖 Hermes       │  Model: openclaw/default      │
│                   │                               │
│  ─────────────    │  ┌─────────────────────────┐ │
│  /review          │  │  Message history          │ │
│  /translate       │  │  Streaming render...      │ │
│  /summarize       │  │  Markdown + code highlight│ │
│                   │  └─────────────────────────┘ │
│                   │                               │
│                   │  ┌─────────────────────────┐ │
│                   │  │  / shortcut + custom...  │ │
│                   │  └─────────────────────────┘ │
└─────────────────────────────────────────────────┘
```

## `/` Shortcut Interaction

1. User types `/` in input → dropdown shows available shortcuts for current agent
2. Further typing filters: `/rev` → shows `/review`
3. Select `/review` → input becomes `/review `
4. User adds custom text: `/review check this PR for security issues`
5. On send, frontend resolves shortcut name → full prompt content
6. Final message sent: `{shortcut.content}\n\n{custom_input}`
7. If no shortcut matched, raw input sent as-is

## API Routes

### Auth

```
POST /api/auth/login      → Supabase signIn
POST /api/auth/register   → Supabase signUp
POST /api/auth/logout     → Supabase signOut
GET  /api/auth/me         → Current user info
```

### Agents CRUD

```
GET    /api/agents         → List user's agents
POST   /api/agents         → Create (name, type, base_url, api_key, model)
PATCH  /api/agents/:id     → Update
DELETE /api/agents/:id     → Delete
```

### Prompt Shortcuts CRUD

```
GET    /api/prompts                  → List user's shortcuts
POST   /api/prompts                  → Create (name, content, agent_ids: [])
PATCH  /api/prompts/:id              → Update
DELETE /api/prompts/:id              → Delete
GET    /api/prompts?agentId=xxx      → Shortcuts available to an agent (includes global)
```

### Chat (SSE proxy)

```
POST /api/chat
  Request:
  {
    agent_id: uuid,
    messages: [{ role: "user"|"assistant"|"system", content: string }],
    shortcut_name?: string,
    custom_input?: string
  }

  Response: text/event-stream (SSE)
    data: {"choices":[{"delta":{"content":"Hello"}}]}
    data: {"choices":[{"delta":{"content":" world"}}]}
    data: [DONE]
```

### Chat Server Logic

```
1. Validate session (Supabase Auth cookie)
2. Fetch agent config from Supabase (base_url, api_key, model)
3. If shortcut_name → fetch prompt_shortcut content from Supabase
4. Resolve messages:
   - If shortcut: prepend shortcut.content, append custom_input
   - If no shortcut: use messages as-is
5. POST ${agent.base_url}/v1/chat/completions
   Headers: { Authorization: Bearer ${agent.api_key} }
   Body: { model: agent.model, messages, stream: true }
6. Pipe ReadableStream SSE response back to client
```

## Streaming Display

- SvelteKit server uses `ReadableStream` to forward SSE chunks
- Frontend uses `fetch()` + `getReader()` to read chunks incrementally
- Markdown rendered in real-time as tokens arrive
- Code blocks highlighted with highlight.js

## Agent Connection (OpenAI-compatible API)

Both agents expose OpenAI-compatible endpoints:

| Agent | Default Port | Endpoint | Auth |
|-------|-------------|----------|------|
| OpenClaw | 18789 | `/v1/chat/completions` | Gateway token/password |
| Hermes | 8642 | `/v1/chat/completions` | Bearer token (API_SERVER_KEY) |

## UI Style: Claude (Anthropic)

- **Light mode**: Warm cream background (#FAF9F6), dark text, orange/coral accent
- **Dark mode**: Deep charcoal (#1A1A2E or similar), light text, muted accent
- **Typography**: Clean sans-serif, generous line height
- **Components**: Rounded cards (rounded-xl), subtle shadows, smooth transitions
- **Chat bubbles**: Minimal style — user messages right-aligned with subtle background, assistant messages left-aligned plain
- **Input**: Full-width bottom bar, rounded, with send button
