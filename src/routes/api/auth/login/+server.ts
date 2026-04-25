import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const POST: RequestHandler = async ({ request }) => {
  const { email, password } = await request.json();
  const { data, error } = await supabaseServer.auth.signInWithPassword({ email, password });
  if (error) return json({ error: error.message }, { status: 401 });
  return json({ user: data.user, session: data.session });
};
