<script lang="ts">
  import { supabase } from '$lib/supabase';
  import { goto } from '$app/navigation';

  let email = $state('');
  let password = $state('');
  let isRegister = $state(false);
  let error = $state('');
  let loading = $state(false);

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    loading = true;
    try {
      if (isRegister) {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
      goto('/chat');
    } catch (e: any) {
      error = e.message || 'Authentication failed';
    } finally {
      loading = false;
    }
  }
</script>

<div class="flex items-center justify-center min-h-screen">
  <div class="w-full max-w-md p-8">
    <div class="bg-white dark:bg-[#252540] rounded-2xl shadow-lg p-8">
      <h1 class="text-2xl font-semibold text-center mb-6">
        {isRegister ? 'Create Account' : 'Welcome Back'}
      </h1>
      <form onsubmit={handleSubmit} class="space-y-4">
        <div>
          <label for="email" class="block text-sm font-medium mb-1">Email</label>
          <input id="email" type="email" bind:value={email} required class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div>
          <label for="password" class="block text-sm font-medium mb-1">Password</label>
          <input id="password" type="password" bind:value={password} required minlength="6" class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        {#if error}
          <p class="text-red-500 text-sm">{error}</p>
        {/if}
        <button type="submit" disabled={loading} class="w-full py-2.5 rounded-xl bg-[#D97757] text-white font-medium hover:bg-[#C86A4A] disabled:opacity-50 transition-colors">
          {loading ? 'Please wait...' : isRegister ? 'Sign Up' : 'Sign In'}
        </button>
      </form>
      <button onclick={() => { isRegister = !isRegister; error = ''; }} class="w-full mt-4 text-sm text-[#D97757] hover:underline text-center">
        {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
      </button>
    </div>
  </div>
</div>
