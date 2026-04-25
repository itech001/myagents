import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const POST: RequestHandler = async ({ request }) => {
  const { access_token } = await request.json();
  await supabaseServer.auth.admin.signOut(access_token);
  return json({ success: true });
};
