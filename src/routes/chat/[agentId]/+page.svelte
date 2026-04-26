<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { streamChat, resolveShortcut } from '$lib/chat';
  import { listAgents, listShortcuts } from '$lib/storage';
  import type { Agent, PromptShortcut, ChatMessage } from '$lib/types';
  import { marked } from 'marked';
  import hljs from 'highlight.js';
  import 'highlight.js/styles/github-dark.css';

  let { params } = $props();

  let agents: Agent[] = $state([]);
  let currentAgent: Agent | null = $state(null);
  let shortcuts: PromptShortcut[] = $state([]);
  let messages: ChatMessage[] = $state([]);
  let input = $state('');
  let streaming = $state(false);
  let streamingContent = $state('');
  let showShortcuts = $state(false);
  let shortcutFilter = $state('');
  let messagesEl: HTMLDivElement | undefined = $state();
  let sidebarOpen = $state(true);

  const filteredShortcuts = $derived(
    shortcuts.filter(s => s.name.toLowerCase().includes(shortcutFilter.toLowerCase()))
  );

  const renderer = new marked.Renderer();
  renderer.code = function ({ text, lang }: { text: string; lang?: string }) {
    const language = lang && hljs.getLanguage(lang) ? lang : undefined;
    const highlighted = language
      ? hljs.highlight(text, { language }).value
      : hljs.highlightAuto(text).value;
    return '<pre><code class="hljs' + (language ? ' language-' + language : '') + '">' + highlighted + '</code></pre>';
  };
  marked.setOptions({ renderer });

  onMount(() => { loadData(); });

  function loadData() {
    agents = listAgents();
    shortcuts = listShortcuts();
    currentAgent = agents.find(a => a.id === params.agentId) ?? null;
    if (!currentAgent && agents.length > 0) goto('/chat/' + agents[0].id);
  }

  function scrollToBottom() {
    if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function handleInput(e: Event) {
    const target = e.target as HTMLInputElement;
    input = target.value;
    if (input.startsWith('/') && !input.includes(' ')) {
      showShortcuts = true;
      shortcutFilter = input.slice(1);
    } else {
      showShortcuts = false;
    }
  }

  function selectShortcut(name: string) {
    input = '/' + name + ' ';
    showShortcuts = false;
  }

  async function send() {
    const trimmed = input.trim();
    if (!trimmed || streaming || !currentAgent) return;
    const resolved = resolveShortcut(trimmed, shortcuts);
    const userMsg: ChatMessage = { role: 'user', content: resolved.content };
    messages = [...messages, userMsg];
    input = '';
    showShortcuts = false;
    streaming = true;
    streamingContent = '';
    setTimeout(scrollToBottom, 0);
    try {
      const chatMessages = messages.map(m => ({ role: m.role, content: m.content }));
      const generator = streamChat(currentAgent, chatMessages);
      for await (const chunk of generator) {
        streamingContent += chunk;
        scrollToBottom();
      }
      messages = [...messages, { role: 'assistant', content: streamingContent }];
    } catch (e: any) {
      messages = [...messages, { role: 'assistant', content: 'Error: ' + e.message }];
    } finally {
      streaming = false;
      streamingContent = '';
      scrollToBottom();
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (showShortcuts && filteredShortcuts.length === 1) {
        selectShortcut(filteredShortcuts[0].name);
      } else {
        send();
      }
    }
    if (e.key === 'Escape') showShortcuts = false;
  }

  function renderMd(content: string): string {
    return marked.parse(content) as string;
  }

  function switchAgent(agentId: string) {
    messages = [];
    streamingContent = '';
    goto('/chat/' + agentId);
  }

  function newChat() {
    messages = [];
    streamingContent = '';
  }

  function fillShortcut(name: string) {
    input = '/' + name + ' ';
  }

  let sendDisabled = $derived(streaming || !input.trim());
</script>

<svelte:head><title>ClawChat{currentAgent ? ' — ' + currentAgent.name : ''}</title></svelte:head>

<div class="chat-root">
  {#if sidebarOpen}
    <div class="chat-sidebar">
      <div class="sidebar-header">
        <button class="btn-brand" onclick={newChat}>+ New Chat</button>
      </div>
      <div class="sidebar-agents">
        {#each agents as agent (agent.id)}
          <button
            class="sidebar-agent-btn {agent.id === currentAgent?.id ? 'active' : ''}"
            onclick={() => switchAgent(agent.id)}
          >
            🤖 {agent.name}
          </button>
        {/each}
      </div>
      {#if shortcuts.length > 0}
        <div class="sidebar-shortcuts">
          <p class="sidebar-shortcuts-label">SHORTCUTS</p>
          {#each shortcuts.slice(0, 8) as s}
            <button class="sidebar-shortcut-btn" onclick={() => fillShortcut(s.name)}>
              /{s.name}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  <div class="chat-main">
    {#if currentAgent}
      <div class="chat-topbar">
        <div class="topbar-left">
          {#if !sidebarOpen}
            <button class="topbar-toggle" onclick={() => sidebarOpen = true}>☰</button>
          {/if}
          <span class="topbar-agent">🤖 {currentAgent.name}</span>
          <span class="topbar-model">{currentAgent.model}</span>
        </div>
        <button class="topbar-toggle" onclick={() => sidebarOpen = !sidebarOpen}>
          {sidebarOpen ? '◀ Hide' : '▶ Show'} sidebar
        </button>
      </div>

      <div bind:this={messagesEl} class="chat-messages">
        {#if messages.length === 0 && !streaming}
          <div class="chat-empty">
            <p class="chat-empty-icon">🦞</p>
            <p class="chat-empty-title">ClawChat</p>
            <p class="chat-empty-sub">Type a message or use <code class="inline-code">/</code> for shortcuts</p>
            {#if shortcuts.length > 0}
              <div class="chat-empty-shortcuts">
                {#each shortcuts.slice(0, 6) as s}
                  <button class="shortcut-pill" onclick={() => fillShortcut(s.name)}>
                    <span class="shortcut-pill-name">/{s.name}</span>
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        {/if}

        <div class="messages-list">
          {#each messages as msg}
            <div class="msg-row {msg.role === 'user' ? 'msg-user' : 'msg-assistant'}">
              <div class="msg-bubble {msg.role}">
                {#if msg.role === 'assistant'}
                  <div class="chat-markdown">{@html renderMd(msg.content)}</div>
                {:else}
                  <p class="msg-text">{msg.content}</p>
                {/if}
              </div>
            </div>
          {/each}

          {#if streaming}
            <div class="msg-row msg-assistant">
              <div class="msg-bubble assistant">
                <div class="chat-markdown">{@html renderMd(streamingContent + '▌')}</div>
              </div>
            </div>
          {/if}
        </div>
      </div>

      <div class="chat-input-area">
        {#if showShortcuts && filteredShortcuts.length > 0}
          <div class="shortcuts-dropdown">
            {#each filteredShortcuts as s}
              <button class="shortcuts-dropdown-item" onclick={() => selectShortcut(s.name)}>
                <span class="shortcuts-dropdown-name">/{s.name}</span>
                <span class="shortcuts-dropdown-preview">{s.content.slice(0, 60)}...</span>
              </button>
            {/each}
          </div>
        {/if}
        <form class="chat-form" onsubmit={(e) => { e.preventDefault(); send(); }}>
          <input
            type="text"
            class="chat-input"
            value={input}
            oninput={handleInput}
            onkeydown={handleKeydown}
            placeholder="Type a message or / for shortcuts..."
            disabled={streaming}
          />
          <button type="submit" class="btn-brand send-btn" disabled={sendDisabled}>Send</button>
        </form>
      </div>
    {:else}
      <div class="chat-no-agent">
        <p class="chat-empty-icon">🦞</p>
        <p class="chat-empty-sub">No agent configured</p>
        <a href="/settings/agents" class="btn-brand">Configure Agent</a>
      </div>
    {/if}
  </div>
</div>

<style>
  .chat-root {
    display: flex;
    height: calc(100vh - 56px);
  }
  .chat-sidebar {
    width: 260px;
    border-right: 1px solid var(--color-border);
    display: flex;
    flex-direction: column;
    background: var(--color-surface);
  }
  .sidebar-header {
    padding: 12px;
    border-bottom: 1px solid var(--color-border);
  }
  .sidebar-agents {
    flex: 1;
    overflow-y: auto;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .sidebar-shortcuts {
    padding: 12px;
    border-top: 1px solid var(--color-border);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .sidebar-shortcuts-label {
    font-size: 10px;
    font-weight: 500;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
    margin: 0 0 8px 0;
  }
  .sidebar-agent-btn {
    width: 100%;
    text-align: left;
    padding: 10px 12px;
    border-radius: var(--radius-md);
    border: none;
    cursor: pointer;
    font-size: 14px;
    font-family: var(--font-sans);
    transition: all 0.15s;
    background: transparent;
    color: var(--color-text);
  }
  .sidebar-agent-btn:hover {
    background: var(--color-surface-warm);
  }
  .sidebar-agent-btn.active {
    background: rgba(201,100,66,0.1);
    color: var(--color-brand);
  }
  .sidebar-shortcut-btn {
    text-align: left;
    font-size: 13px;
    padding: 4px 8px;
    border-radius: 6px;
    border: none;
    cursor: pointer;
    font-family: monospace;
    color: var(--color-text-tertiary);
    background: transparent;
    transition: all 0.15s;
  }
  .sidebar-shortcut-btn:hover {
    background: var(--color-surface-warm);
  }
  .chat-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    position: relative;
  }
  .chat-topbar {
    padding: 0 24px;
    height: 44px;
    border-bottom: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .topbar-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .topbar-agent { font-size: 14px; font-weight: 500; }
  .topbar-model { font-size: 12px; color: var(--color-text-tertiary); }
  .topbar-toggle {
    font-size: 12px;
    color: var(--color-text-tertiary);
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 6px;
    font-family: var(--font-sans);
  }
  .topbar-toggle:hover { background: var(--color-surface-warm); }
  .chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 20px 24px;
  }
  .chat-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    text-align: center;
    color: var(--color-text-tertiary);
  }
  .chat-empty-icon { font-size: 40px; margin: 0 0 12px 0; }
  .chat-empty-title {
    font-family: var(--font-serif);
    font-size: 20px;
    font-weight: 500;
    color: var(--color-text);
    margin: 0 0 8px 0;
  }
  .chat-empty-sub { font-size: 14px; margin: 0 0 16px 0; }
  .inline-code {
    background: var(--color-surface-warm);
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 13px;
  }
  .chat-empty-shortcuts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: center;
  }
  .shortcut-pill {
    font-size: 13px;
    padding: 6px 14px;
    border-radius: var(--radius-2xl);
    border: 1px solid var(--color-border-warm);
    background: var(--color-surface);
    cursor: pointer;
    transition: all 0.15s;
    font-family: var(--font-sans);
  }
  .shortcut-pill:hover {
    background: var(--color-surface-warm);
  }
  .shortcut-pill-name { color: var(--color-brand); }
  .messages-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .msg-row { display: flex; }
  .msg-user { justify-content: flex-end; }
  .msg-assistant { justify-content: flex-start; }
  .msg-bubble.user {
    max-width: 75%;
    background: var(--color-dark);
    color: var(--color-surface-elevated);
    border-radius: 16px 16px 4px 16px;
    padding: 10px 16px;
  }
  .msg-bubble.assistant {
    max-width: 75%;
    background: var(--color-surface);
    border-radius: 16px 16px 16px 4px;
    padding: 12px 16px;
    border: 1px solid var(--color-border);
  }
  .msg-text {
    margin: 0;
    white-space: pre-wrap;
    font-size: 15px;
    line-height: 1.5;
  }
  .chat-input-area {
    padding: 16px 24px;
    border-top: 1px solid var(--color-border);
    position: relative;
  }
  .shortcuts-dropdown {
    position: absolute;
    bottom: 100%;
    left: 24px;
    right: 24px;
    margin-bottom: 8px;
    background: var(--color-surface);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-whisper);
    border: 1px solid var(--color-border);
    max-height: 200px;
    overflow-y: auto;
    z-index: 10;
  }
  .shortcuts-dropdown-item {
    width: 100%;
    text-align: left;
    padding: 10px 16px;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    transition: background 0.1s;
    background: transparent;
    font-family: var(--font-sans);
  }
  .shortcuts-dropdown-item:hover {
    background: var(--color-surface-warm);
  }
  .shortcuts-dropdown-name {
    font-family: monospace;
    color: var(--color-brand);
  }
  .shortcuts-dropdown-preview {
    font-size: 14px;
    color: var(--color-text-tertiary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chat-form {
    display: flex;
    gap: 8px;
  }
  .chat-input {
    flex: 1;
    font-size: 15px;
  }
  .send-btn {
    padding: 8px 20px;
    font-size: 14px;
    font-weight: 500;
  }
  .send-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .chat-no-agent {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 4px;
  }
  .btn-brand {
    padding: 8px 20px;
    border-radius: var(--radius-lg);
    background: var(--color-brand);
    color: var(--color-surface-elevated);
    border: none;
    font-weight: 500;
    font-size: 14px;
    cursor: pointer;
    font-family: var(--font-sans);
    transition: background 0.15s;
    text-decoration: none;
    display: inline-block;
  }
  .btn-brand:hover {
    background: var(--color-brand-hover);
  }
</style>
