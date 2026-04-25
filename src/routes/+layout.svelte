<script lang="ts">
  import { supabase } from '$lib/supabase';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';

  let { data, children } = $props();
  let user = $state(data.user);

  supabase.auth.onAuthStateChange((event, session) => {
    user = session?.user ?? null;
    if (event === 'SIGNED_IN') goto('/chat');
    if (event === 'SIGNED_OUT') goto('/login');
  });

  $effect(() => {
    if (!user && page.url.pathname !== '/login') {
      goto('/login');
    }
  });
</script>

<div class="min-h-screen bg-[#FAF9F6] dark:bg-[#1A1A2E] text-gray-900 dark:text-gray-100" style="font-family: 'Inter', sans-serif;">
  {@render children()}
</div>
