import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';

const isValidUrl = (url: string) => {
  try { new URL(url); return url.startsWith('http'); } catch { return false; }
};

export const supabaseServer = isValidUrl(PUBLIC_SUPABASE_URL)
  ? createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
  : createClient('https://placeholder.supabase.co', 'placeholder');
