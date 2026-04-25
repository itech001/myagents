<script lang="ts">
  import { listAgents } from '$lib/agents';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  onMount(async () => {
    const agents = await listAgents();
    if (agents.length > 0) goto(`/chat/${agents[0].id}`);
    else goto('/settings/agents');
  });
</script>

<div class="flex items-center justify-center h-screen">
  <p class="text-gray-500">Loading...</p>
</div>
