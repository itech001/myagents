import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const GET: RequestHandler = async ({ request }) => {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return json({ error: 'No token' }, { status: 401 });
  const { data, error } = await supabaseServer.auth.getUser(token);
  if (error) return json({ error: error.message }, { status: 401 });
  return json({ user: data.user });
};
