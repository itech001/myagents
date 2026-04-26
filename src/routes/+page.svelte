<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  onMount(() => {
    goto('/chat');
  });
</script>

<div style="display: flex; align-items: center; justify-content: center; height: calc(100vh - 56px);">
  <p style="color: var(--color-text-tertiary);">Redirecting...</p>
</div>
