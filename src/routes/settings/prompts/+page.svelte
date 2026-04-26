<script lang="ts">
  import { listShortcuts, createShortcut, updateShortcut, deleteShortcut, downloadConfigJson, readConfigFile, importConfig, listAgents } from '$lib/storage';
  import type { PromptShortcut, PromptShortcutFormData, Agent } from '$lib/types';

  let prompts = $state<PromptShortcut[]>([]);
  let agents = $state<Agent[]>([]);
  let editing: PromptShortcut | null = $state(null);
  let showForm = $state(false);
  let form = $state<PromptShortcutFormData>({ name: '', content: '', agent_ids: [] });
  let error = $state('');
  let importFileInput: HTMLInputElement | undefined = $state();

  function load() {
    prompts = listShortcuts();
    agents = listAgents();
  }
  load();

  function resetForm() {
    form = { name: '', content: '', agent_ids: [] };
    editing = null;
    showForm = false;
  }

  function startEdit(p: PromptShortcut) {
    editing = p;
    form = { name: p.name, content: p.content, agent_ids: [...p.agent_ids] };
    showForm = true;
  }

  function toggleAgentId(id: string) {
    const idx = form.agent_ids.indexOf(id);
    if (idx >= 0) form.agent_ids.splice(idx, 1);
    else form.agent_ids.push(id);
  }

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    try {
      if (editing) { updateShortcut(editing.id, form); }
      else { createShortcut(form); }
      resetForm();
      load();
    } catch (e: any) { error = e.message; }
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this shortcut?')) return;
    deleteShortcut(id);
    load();
  }

  function agentName(id: string) {
    return agents.find(a => a.id === id)?.name ?? id;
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
      load();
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

<svelte:head><title>ClawChat — Prompt Shortcuts</title></svelte:head>

<div style="max-width: 720px; margin: 0 auto; padding: 40px 24px;">
  <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 32px;">
    <h1 style="font-family: var(--font-serif); font-size: 28px; font-weight: 500; margin: 0;">Prompt Shortcuts</h1>
    <div style="display: flex; gap: 8px;">
      <a href="/settings/agents" style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)') + 'text-decoration: none; display: inline-flex; align-items: center;'}>Agents</a>
      <button onclick={handleExport} style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)')}>Export</button>
      <label style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)') + 'cursor: pointer; display: inline-flex; align-items: center;'}>
    Import
    <input bind:this={importFileInput} type="file" accept=".json" onchange={handleImport} style="display: none;" />
  </label>
      <button onclick={() => { resetForm(); showForm = true; }} style={btnBase('var(--color-brand)', 'var(--color-surface-elevated)')}>+ Add Shortcut</button>
    </div>
  </div>

  {#if error}
    <p style="color: var(--color-error); margin-bottom: 16px; font-size: 14px;">{error}</p>
  {/if}

  {#if showForm}
    <div style="background: var(--color-surface); border-radius: var(--radius-xl); padding: 24px; margin-bottom: 24px; border: 1px solid var(--color-border);">
      <h2 style="font-family: var(--font-serif); font-size: 18px; font-weight: 500; margin: 0 0 20px 0;">{editing ? 'Edit Shortcut' : 'New Shortcut'}</h2>
      <form onsubmit={handleSubmit} style="display: flex; flex-direction: column; gap: 16px;">
        <div>
          <label style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: var(--color-text-secondary);">Command Name</label>
          <div style="display: flex; align-items: center; gap: 4px;">
            <span style="color: var(--color-text-tertiary);">/</span>
            <input bind:value={form.name} required placeholder="review" style="flex: 1;" />
          </div>
        </div>
        <div>
          <label style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: var(--color-text-secondary);">Prompt Content</label>
          <textarea bind:value={form.content} required rows="4" placeholder="You are an expert code reviewer..." style="width: 100%; resize: vertical;"></textarea>
        </div>
        {#if agents.length > 0}
          <div>
            <label style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: var(--color-text-secondary);">Available for Agents</label>
            <p style="font-size: 12px; color: var(--color-text-tertiary); margin: 0 0 8px 0;">Leave empty for all agents</p>
            <div style="display: flex; flex-wrap: wrap; gap: 8px;">
              {#each agents as agent (agent.id)}
                <button
                  type="button"
                  onclick={() => toggleAgentId(agent.id)}
                  style="padding: 6px 12px; border-radius: var(--radius-md); font-size: 13px; border: 1px solid {form.agent_ids.includes(agent.id) ? 'var(--color-brand)' : 'var(--color-border-warm)'}; cursor: pointer; transition: all 0.15s; background: {form.agent_ids.includes(agent.id) ? 'var(--color-brand)' : 'var(--color-surface)'}; color: {form.agent_ids.includes(agent.id) ? 'var(--color-surface-elevated)' : 'var(--color-text)'};"
                >
                  🤖 {agent.name}
                </button>
              {/each}
            </div>
          </div>
        {/if}
        <div style="display: flex; gap: 8px;">
          <button type="submit" style={btnBase('var(--color-brand)', 'var(--color-surface-elevated)') + 'padding: 8px 24px;'}>{editing ? 'Update' : 'Create'}</button>
          <button type="button" onclick={resetForm} style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)')}>Cancel</button>
        </div>
      </form>
    </div>
  {/if}

  <div style="display: flex; flex-direction: column; gap: 12px;">
    {#each prompts as prompt (prompt.id)}
      <div style="background: var(--color-surface); border-radius: var(--radius-md); padding: 20px; border: 1px solid var(--color-border);">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-weight: 500; font-family: monospace; font-size: 15px;">/{prompt.name}</span>
            {#if prompt.agent_ids && prompt.agent_ids.length > 0}
              <span style="font-size: 12px; color: var(--color-text-tertiary);">→ {prompt.agent_ids.map(id => agentName(id)).join(', ')}</span>
            {:else}
              <span style="font-size: 11px; padding: 2px 8px; border-radius: var(--radius-2xl); background: rgba(92,184,92,0.1); color: #5cb85c;">All agents</span>
            {/if}
          </div>
          <div style="display: flex; gap: 8px;">
            <button onclick={() => startEdit(prompt)} style={btnBase('var(--color-surface-warm)', 'var(--color-text-charcoal)')}>Edit</button>
            <button onclick={() => handleDelete(prompt.id)} style={btnBase('transparent', 'var(--color-error)') + 'padding: 6px 12px;'}>Delete</button>
          </div>
        </div>
        <p style="font-size: 14px; color: var(--color-text-tertiary); margin: 8px 0 0 0; line-clamp-2: 2; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.5;">{prompt.content}</p>
      </div>
    {:else}
      <div style="text-align: center; padding: 48px 0;">
        <p style="font-size: 36px; margin: 0 0 12px 0;">⚡</p>
        <p style="color: var(--color-text-tertiary); margin: 0 0 16px 0; font-size: 15px;">No shortcuts yet.</p>
        <button onclick={() => { resetForm(); showForm = true; }} style={btnBase('var(--color-brand)', 'var(--color-surface-elevated)') + 'padding: 8px 24px;'}>+ Add Your First Shortcut</button>
      </div>
    {/each}
  </div>
</div>
