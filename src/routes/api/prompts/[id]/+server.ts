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
