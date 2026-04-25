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
    const { data: linked, error: e1 } = await supabaseServer
      .from('prompt_shortcut_agents')
      .select('prompt_id')
      .eq('agent_id', agentId);
    if (e1) return json({ error: e1.message }, { status: 500 });

    const linkedIds = (linked ?? []).map((r: any) => r.prompt_id);

    let query = supabaseServer
      .from('prompt_shortcuts')
      .select('id, user_id, name, content, created_at')
      .eq('user_id', user.id);

    if (linkedIds.length > 0) {
      const { data, error } = await supabaseServer
        .from('prompt_shortcuts')
        .select('id, user_id, name, content, created_at')
        .eq('user_id', user.id)
        .or(`id.in.(${linkedIds.join(',')})`);
      if (error) return json({ error: error.message }, { status: 500 });

      const { data: globals, error: e2 } = await supabaseServer
        .from('prompt_shortcuts')
        .select('id, user_id, name, content, created_at')
        .eq('user_id', user.id)
        .not('id', 'in', `(${linkedIds.length > 0 ? linkedIds.join(',') : '00000000-0000-0000-0000-000000000000'})`);
      if (e2) return json({ error: e2.message }, { status: 500 });

      const globalIds = new Set((globals ?? []).map((g: any) => g.id));
      const linkedSet = new Set(linkedIds);
      const combined = [...(globals ?? []), ...(data ?? []).filter((d: any) => !globalIds.has(d.id) || linkedSet.has(d.id))];
      const unique = Array.from(new Map(combined.map((c: any) => [c.id, c])).values());
      return json({ prompts: unique });
    }

    const { data: all, error } = await supabaseServer
      .from('prompt_shortcuts')
      .select('id, user_id, name, content, created_at')
      .eq('user_id', user.id);
    if (error) return json({ error: error.message }, { status: 500 });
    return json({ prompts: all });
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
