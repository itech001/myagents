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
