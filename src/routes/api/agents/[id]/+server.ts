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
