<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  onMount(() => {
    goto('/chat');
  });
</script>

<div class="flex items-center justify-center h-screen">
  <p class="text-gray-500">Redirecting...</p>
</div>
