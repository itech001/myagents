# Deployment Guide

## Prerequisites

- Node.js 22+ or 24+
- A Supabase account (free tier works)
- OpenClaw and/or Hermes Agent running remotely with OpenAI-compatible API enabled

## 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign up / log in
2. Click "New Project", choose a name and password
3. Wait for the project to provision
4. Go to **Settings > API** and copy:
   - **Project URL** (e.g. `https://xxxx.supabase.co`)
   - **anon public** key
   - **service_role** key

## 2. Initialize Database

In Supabase Dashboard, go to **SQL Editor** and run the contents of `supabase-setup.sql` from this project's root directory.

This creates:
- `agents` table
- `prompt_shortcuts` table
- `prompt_shortcut_agents` table (many-to-many)
- Row Level Security policies (users can only access their own data)

## 3. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase credentials:

```bash
cp .env.example .env
```

```
PUBLIC_SUPABASE_URL=https://your-project.supabase.co
PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

## 4. Local Development

```bash
npm install
npm run dev
```

Open http://localhost:5173

## 5. Production Build

```bash
npm run build
npm run preview
```

To deploy to a specific platform, install the appropriate adapter:

```bash
# For Vercel
npm install -D @sveltejs/adapter-vercel

# For Cloudflare Pages
npm install -D @sveltejs/adapter-cloudflare

# For Node.js server
npm install -D @sveltejs/adapter-node
```

Then update `svelte.config.js` to use the adapter and rebuild.

### Node.js Server Deployment

```bash
npm install -D @sveltejs/adapter-node
# Update svelte.config.js: import adapter from '@sveltejs/adapter-node'
npm run build
node build
```

The server starts on port 3000 by default. Set `PORT` env var to change.

## 6. Agent Configuration

After logging in:

1. Go to **Settings > Agents**, click "+ Add Agent"
2. Fill in:
   - **Name**: display name (e.g. "My OpenClaw")
   - **Type**: OpenClaw or Hermes
   - **Base URL**: agent's API endpoint
   - **API Key**: Bearer token for the agent
   - **Model**: model identifier

| Agent | Default Base URL | How to get API Key |
|-------|-----------------|-------------------|
| OpenClaw | `http://host:18789` | `gateway.auth.token` in openclaw.json |
| Hermes | `http://host:8642` | `API_SERVER_KEY` env var |

### Remote Access Tips

If agents are on a remote machine, use one of:

- **Tailscale**: `http://tailscale-ip:port`
- **SSH tunnel**: `ssh -N -L 18789:127.0.0.1:18789 user@host`, then use `http://localhost:18789`
- **Direct**: ensure the agent port is accessible from your network

## 7. Prompt Shortcuts

Go to **Settings > Prompt Shortcuts**, click "+ Add Shortcut":

- **Command Name**: the shortcut (e.g. `review`)
- **Prompt Content**: full prompt template
- **Available for Agents**: select specific agents or leave empty for all

In chat, type `/review your custom text` to use. The final message sent will be:

```
{prompt content}

{your custom text}
```
