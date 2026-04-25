<script lang="ts">
  import { listPrompts, createPrompt, updatePrompt, deletePrompt } from '$lib/prompts';
  import { listAgents } from '$lib/agents';
  import { onMount } from 'svelte';
  import type { PromptShortcut, PromptShortcutFormData, Agent } from '$lib/types';

  let prompts = $state<PromptShortcut[]>([]);
  let agents = $state<Agent[]>([]);
  let editing: PromptShortcut | null = $state(null);
  let showForm = $state(false);
  let form = $state<PromptShortcutFormData>({ name: '', content: '', agent_ids: [] });
  let error = $state('');

  onMount(async () => {
    await Promise.all([loadPrompts(), loadAgents()]);
  });

  async function loadPrompts() {
    try { prompts = await listPrompts(); } catch (e: any) { error = e.message; }
  }

  async function loadAgents() {
    try { agents = await listAgents(); } catch (e: any) { error = e.message; }
  }

  function resetForm() {
    form = { name: '', content: '', agent_ids: [] };
    editing = null;
    showForm = false;
  }

  function startEdit(p: PromptShortcut) {
    editing = p;
    form = { name: p.name, content: p.content, agent_ids: p.agent_ids ?? [] };
    showForm = true;
  }

  function toggleAgentId(id: string) {
    const idx = form.agent_ids.indexOf(id);
    if (idx >= 0) form.agent_ids.splice(idx, 1);
    else form.agent_ids.push(id);
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    try {
      if (editing) { await updatePrompt(editing.id, form); }
      else { await createPrompt(form); }
      resetForm();
      await loadPrompts();
    } catch (e: any) { error = e.message; }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this shortcut?')) return;
    try { await deletePrompt(id); await loadPrompts(); } catch (e: any) { error = e.message; }
  }

  function agentName(id: string) {
    return agents.find(a => a.id === id)?.name ?? id;
  }
</script>

<svelte:head><title>Settings — Prompt Shortcuts</title></svelte:head>

<div class="max-w-3xl mx-auto p-8">
  <div class="flex items-center justify-between mb-6">
    <h1 class="text-2xl font-semibold">Prompt Shortcuts</h1>
    <div class="flex gap-3">
      <a href="/settings/agents" class="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Agents</a>
      <button onclick={() => { resetForm(); showForm = true; }} class="px-4 py-2 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] transition-colors">+ Add Shortcut</button>
    </div>
  </div>

  {#if error}
    <p class="text-red-500 mb-4">{error}</p>
  {/if}

  {#if showForm}
    <div class="bg-white dark:bg-[#252540] rounded-2xl shadow-lg p-6 mb-6">
      <h2 class="text-lg font-medium mb-4">{editing ? 'Edit Shortcut' : 'New Shortcut'}</h2>
      <form onsubmit={handleSubmit} class="space-y-4">
        <div>
          <label class="block text-sm font-medium mb-1">Command Name</label>
          <div class="flex items-center gap-1">
            <span class="text-gray-400">/</span>
            <input bind:value={form.name} required placeholder="review" class="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Prompt Content</label>
          <textarea bind:value={form.content} required rows="4" placeholder="You are an expert code reviewer..." class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757] resize-y"></textarea>
        </div>
        <div>
          <label class="block text-sm font-medium mb-2">Available for Agents</label>
          <p class="text-xs text-gray-500 dark:text-gray-400 mb-2">Leave empty for all agents</p>
          <div class="flex flex-wrap gap-2">
            {#each agents as agent (agent.id)}
              <button type="button" onclick={() => toggleAgentId(agent.id)} class="px-3 py-1.5 rounded-lg text-sm border transition-colors {form.agent_ids.includes(agent.id) ? 'bg-[#D97757] text-white border-[#D97757]' : 'border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'}">
                {agent.type === 'openclaw' ? '🦞' : '🤖'} {agent.name}
              </button>
            {/each}
          </div>
        </div>
        <div class="flex gap-3">
          <button type="submit" class="px-6 py-2.5 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] transition-colors">{editing ? 'Update' : 'Create'}</button>
          <button type="button" onclick={resetForm} class="px-6 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Cancel</button>
        </div>
      </form>
    </div>
  {/if}

  <div class="space-y-3">
    {#each prompts as prompt (prompt.id)}
      <div class="bg-white dark:bg-[#252540] rounded-2xl shadow p-5">
        <div class="flex items-center justify-between">
          <div>
            <span class="font-medium font-mono">/{prompt.name}</span>
            {#if prompt.agent_ids && prompt.agent_ids.length > 0}
              <span class="ml-2 text-xs text-gray-500 dark:text-gray-400">→ {prompt.agent_ids.map(id => agentName(id)).join(', ')}</span>
            {:else}
              <span class="ml-2 text-xs px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">All agents</span>
            {/if}
          </div>
          <div class="flex gap-2">
            <button onclick={() => startEdit(prompt)} class="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Edit</button>
            <button onclick={() => handleDelete(prompt.id)} class="px-3 py-1.5 rounded-lg text-red-500 text-sm hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">Delete</button>
          </div>
        </div>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-2 line-clamp-2">{prompt.content}</p>
      </div>
    {:else}
      <p class="text-gray-500 dark:text-gray-400 text-center py-8">No shortcuts yet. Click "+ Add Shortcut" to create one.</p>
    {/each}
  </div>
  <div class="mt-6">
    <a href="/chat" class="text-[#D97757] hover:underline">← Back to Chat</a>
  </div>
</div>
