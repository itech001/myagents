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
