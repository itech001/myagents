import type { LayoutServerLoad } from './$types';
import { supabaseServer } from '$lib/server/supabase';

export const load: LayoutServerLoad = async ({ cookies }) => {
  const token = cookies.get('sb-access-token');
  if (!token) return { user: null };
  const { data } = await supabaseServer.auth.getUser(token);
  return { user: data.user ?? null };
};
