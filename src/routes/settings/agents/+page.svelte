<script lang="ts">
  import { listAgents, createAgent, updateAgent, deleteAgent, downloadConfigJson, readConfigFile, importConfig } from '$lib/storage';
  import type { Agent, AgentFormData } from '$lib/types';

  let agents = $state<Agent[]>([]);
  let editing: Agent | null = $state(null);
  let showForm = $state(false);
  let form = $state<AgentFormData>({ name: '', type: 'openclaw', base_url: '', api_key: '', model: '' });
  let error = $state('');
  let importFileInput: HTMLInputElement | undefined = $state();

  function loadAgents() {
    agents = listAgents();
  }
  loadAgents();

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

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    try {
      if (editing) { updateAgent(editing.id, form); }
      else { createAgent(form); }
      resetForm();
      loadAgents();
    } catch (e: any) { error = e.message; }
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this agent?')) return;
    deleteAgent(id);
    loadAgents();
  }

  function handleExport() {
    downloadConfigJson();
  }

  async function handleImport() {
    if (!importFileInput) return;
    const file = importFileInput.files?.[0];
    if (!file) return;
    try {
      const config = await readConfigFile(file);
      importConfig(config);
      loadAgents();
      error = '';
    } catch (e: any) {
      error = e.message;
    }
    importFileInput.value = '';
  }

  function btnBase(bg: string, color: string): string {
    return `padding: 6px 16px; border-radius: var(--radius-lg); font-size: 13px; font-weight: 500; border: none; cursor: pointer; transition: all 0.15s; background: ${bg}; color: ${color};`;
  }
</script>

<svelte:head><title>ClawChat — Agents</title></svelte:head>

<div style="max-width: 720px; margin: 0 auto; padding: 40px 24px;">
  <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 32px;">
    <h1 style="font-family: var(--font-serif); font-size: 28px; font-weight: 500; margin: 0;">Agents</h1>
    <div style="display: flex; gap: 8px;">
      <a href="/settings/prompts" style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)') + 'text-decoration: none; display: inline-flex; align-items: center;'}>Shortcuts</a>
      <button onclick={handleExport} style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)')}>Export</button>
      <label style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)') + 'cursor: pointer; display: inline-flex; align-items: center;'}>
    Import
    <input bind:this={importFileInput} type="file" accept=".json" onchange={handleImport} style="display: none;" />
  </label>
      <button onclick={() => { resetForm(); showForm = true; }} style={btnBase('var(--color-brand)', 'var(--color-surface-elevated)')}>+ Add Agent</button>
    </div>
  </div>

  {#if error}
    <p style="color: var(--color-error); margin-bottom: 16px; font-size: 14px;">{error}</p>
  {/if}

  {#if showForm}
    <div style="background: var(--color-surface); border-radius: var(--radius-xl); padding: 24px; margin-bottom: 24px; border: 1px solid var(--color-border);">
      <h2 style="font-family: var(--font-serif); font-size: 18px; font-weight: 500; margin: 0 0 20px 0;">{editing ? 'Edit Agent' : 'New Agent'}</h2>
      <form onsubmit={handleSubmit} style="display: flex; flex-direction: column; gap: 16px;">
        <div>
          <label style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: var(--color-text-secondary);">Name</label>
          <input bind:value={form.name} required placeholder="My Agent" style="width: 100%;" />
        </div>
        <div>
          <label style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: var(--color-text-secondary);">Type</label>
          <input bind:value={form.type} required placeholder="openclaw" style="width: 100%;" />
        </div>
        <div>
          <label style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: var(--color-text-secondary);">Base URL</label>
          <input type="url" bind:value={form.base_url} required placeholder="http://192.168.1.10:18789" style="width: 100%;" />
        </div>
        <div>
          <label style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: var(--color-text-secondary);">API Key</label>
          <input type="password" bind:value={form.api_key} required style="width: 100%;" />
        </div>
        <div>
          <label style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: var(--color-text-secondary);">Model</label>
          <input bind:value={form.model} required placeholder="gpt-4o" style="width: 100%;" />
        </div>
        <div style="display: flex; gap: 8px;">
          <button type="submit" style={btnBase('var(--color-brand)', 'var(--color-surface-elevated)') + 'padding: 8px 24px;'}>{editing ? 'Update' : 'Create'}</button>
          <button type="button" onclick={resetForm} style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)')}>Cancel</button>
        </div>
      </form>
    </div>
  {/if}

  <div style="display: flex; flex-direction: column; gap: 12px;">
    {#each agents as agent (agent.id)}
      <div style="background: var(--color-surface); border-radius: var(--radius-md); padding: 20px; display: flex; align-items: center; justify-content: space-between; border: 1px solid var(--color-border);">
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 18px;">🤖</span>
            <span style="font-weight: 500; font-size: 15px;">{agent.name}</span>
            <span style="font-size: 11px; padding: 2px 8px; border-radius: var(--radius-2xl); background: var(--color-surface-warm); color: var(--color-text-charcoal);">{agent.type}</span>
          </div>
          <p style="font-size: 13px; color: var(--color-text-tertiary); margin: 6px 0 0 0;">{agent.base_url} · {agent.model}</p>
        </div>
        <div style="display: flex; gap: 8px;">
          <a href="/chat/{agent.id}" style={btnBase('var(--color-brand)', 'var(--color-surface-elevated)') + 'text-decoration: none; display: inline-flex; align-items: center; font-size: 13px;'}>Chat</a>
          <button onclick={() => startEdit(agent)} style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)')}>Edit</button>
          <button onclick={() => handleDelete(agent.id)} style={btnBase('transparent', 'var(--color-error)') + 'padding: 6px 12px;'}>Delete</button>
        </div>
      </div>
    {:else}
      <div style="text-align: center; padding: 48px 0;">
        <p style="font-size: 36px; margin: 0 0 12px 0;">🤖</p>
        <p style="color: var(--color-text-tertiary); margin: 0 0 16px 0; font-size: 15px;">No agents configured yet.</p>
        <button onclick={() => { resetForm(); showForm = true; }} style={btnBase('var(--color-brand)', 'var(--color-surface-elevated)') + 'padding: 8px 24px;'}>+ Add Your First Agent</button>
      </div>
    {/each}
  </div>
</div>
