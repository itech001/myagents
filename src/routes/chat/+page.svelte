<script lang="ts">
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { listAgents } from '$lib/storage';

  onMount(() => {
    const agents = listAgents();
    if (agents.length > 0) goto(`/chat/${agents[0].id}`);
    else goto('/settings/agents');
  });
</script>

<div style="display: flex; align-items: center; justify-content: center; height: calc(100vh - 56px);">
  <p style="color: var(--color-text-tertiary);">Loading...</p>
</div>
