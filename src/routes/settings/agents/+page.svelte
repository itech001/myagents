<script lang="ts">
  import { listAgents, createAgent, updateAgent, deleteAgent } from '$lib/agents';
  import { onMount } from 'svelte';
  import type { Agent, AgentFormData } from '$lib/types';

  let agents = $state<Agent[]>([]);
  let editing: Agent | null = $state(null);
  let showForm = $state(false);
  let form = $state<AgentFormData>({ name: '', type: 'openclaw', base_url: '', api_key: '', model: '' });
  let error = $state('');

  onMount(async () => { await loadAgents(); });

  async function loadAgents() {
    try { agents = await listAgents(); } catch (e: any) { error = e.message; }
  }

  function resetForm() {
    form = { name: '', type: 'openclaw', base_url: '', api_key: '', model: '' };
    editing = null;
    showForm = false;
  }

  function startEdit(agent: Agent) {
    editing = agent;
    form = { name: agent.name, type: agent.type, base_url: agent.base_url, api_key: agent.api_key, model: agent.model };
    showForm = true;
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    try {
      if (editing) { await updateAgent(editing.id, form); }
      else { await createAgent(form); }
      resetForm();
      await loadAgents();
    } catch (e: any) { error = e.message; }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this agent?')) return;
    try { await deleteAgent(id); await loadAgents(); } catch (e: any) { error = e.message; }
  }
</script>

<svelte:head><title>Settings — Agents</title></svelte:head>

<div class="max-w-3xl mx-auto p-8">
  <div class="flex items-center justify-between mb-6">
    <h1 class="text-2xl font-semibold">Agent Configurations</h1>
    <div class="flex gap-3">
      <a href="/settings/prompts" class="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Prompt Shortcuts</a>
      <button onclick={() => { resetForm(); showForm = true; }} class="px-4 py-2 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] transition-colors">+ Add Agent</button>
    </div>
  </div>

  {#if error}
    <p class="text-red-500 mb-4">{error}</p>
  {/if}

  {#if showForm}
    <div class="bg-white dark:bg-[#252540] rounded-2xl shadow-lg p-6 mb-6">
      <h2 class="text-lg font-medium mb-4">{editing ? 'Edit Agent' : 'New Agent'}</h2>
      <form onsubmit={handleSubmit} class="space-y-4">
        <div>
          <label class="block text-sm font-medium mb-1">Name</label>
          <input bind:value={form.name} required class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Type</label>
          <select bind:value={form.type} class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]">
            <option value="openclaw">OpenClaw</option>
            <option value="hermes">Hermes Agent</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Base URL</label>
          <input type="url" bind:value={form.base_url} required placeholder="http://192.168.1.10:18789" class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">API Key</label>
          <input type="password" bind:value={form.api_key} required class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Model</label>
          <input bind:value={form.model} required placeholder="openclaw/default" class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757]" />
        </div>
        <div class="flex gap-3">
          <button type="submit" class="px-6 py-2.5 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] transition-colors">{editing ? 'Update' : 'Create'}</button>
          <button type="button" onclick={resetForm} class="px-6 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Cancel</button>
        </div>
      </form>
    </div>
  {/if}

  <div class="space-y-3">
    {#each agents as agent (agent.id)}
      <div class="bg-white dark:bg-[#252540] rounded-2xl shadow p-5 flex items-center justify-between">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-lg">{agent.type === 'openclaw' ? '🦞' : '🤖'}</span>
            <span class="font-medium">{agent.name}</span>
            <span class="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700">{agent.type}</span>
          </div>
          <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">{agent.base_url} · {agent.model}</p>
        </div>
        <div class="flex gap-2">
          <a href="/chat/{agent.id}" class="px-3 py-1.5 rounded-lg bg-[#D97757] text-white text-sm hover:bg-[#C86A4A] transition-colors">Chat</a>
          <button onclick={() => startEdit(agent)} class="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Edit</button>
          <button onclick={() => handleDelete(agent.id)} class="px-3 py-1.5 rounded-lg text-red-500 text-sm hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">Delete</button>
        </div>
      </div>
    {:else}
      <p class="text-gray-500 dark:text-gray-400 text-center py-8">No agents configured yet. Click "+ Add Agent" to get started.</p>
    {/each}
  </div>
  <div class="mt-6">
    <a href="/chat" class="text-[#D97757] hover:underline">← Back to Chat</a>
  </div>
</div>
