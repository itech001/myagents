<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { streamChat, resolveShortcut } from '$lib/chat';
  import type { Agent, PromptShortcut, ChatMessage } from '$lib/types';
  import { marked } from 'marked';
  import hljs from 'highlight.js';
  import 'highlight.js/styles/github-dark.css';

  let { data } = $props();

  let agents: Agent[] = $state(data.agents);
  let currentAgent: Agent | null = $state(data.currentAgent);
  let shortcuts: PromptShortcut[] = $state(data.shortcuts);
  let messages: ChatMessage[] = $state([]);
  let input = $state('');
  let streaming = $state(false);
  let streamingContent = $state('');
  let showShortcuts = $state(false);
  let shortcutFilter = $state('');
  let messagesEl: HTMLDivElement | undefined = $state();

  const filteredShortcuts = $derived(
    shortcuts.filter(s => s.name.toLowerCase().startsWith(shortcutFilter.toLowerCase()))
  );

  const renderer = new marked.Renderer();
  renderer.code = function ({ text, lang }: { text: string; lang?: string }) {
    const language = lang && hljs.getLanguage(lang) ? lang : undefined;
    const highlighted = language
      ? hljs.highlight(text, { language }).value
      : hljs.highlightAuto(text).value;
    return `<pre><code class="hljs${language ? ` language-${language}` : ''}">${highlighted}</code></pre>`;
  };
  marked.setOptions({ renderer });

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
    input = `/${name} `;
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
      const generator = streamChat({
        agent_id: currentAgent.id,
        messages: chatMessages,
        shortcut_name: resolved.shortcut_name,
        custom_input: resolved.custom_input
      });
      for await (const chunk of generator) {
        streamingContent += chunk;
        scrollToBottom();
      }
      messages = [...messages, { role: 'assistant', content: streamingContent }];
    } catch (e: any) {
      messages = [...messages, { role: 'assistant', content: `Error: ${e.message}` }];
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
    goto(`/chat/${agentId}`);
  }
</script>

<svelte:head><title>Chat{currentAgent ? ` — ${currentAgent.name}` : ''}</title></svelte:head>

<div class="flex h-screen">
  <div class="w-64 border-r border-gray-200 dark:border-gray-700 flex flex-col bg-white dark:bg-[#252540]">
    <div class="p-4 border-b border-gray-200 dark:border-gray-700">
      <h2 class="font-semibold text-lg">Agents</h2>
    </div>
    <div class="flex-1 overflow-y-auto p-2 space-y-1">
      {#each agents as agent (agent.id)}
        <button onclick={() => switchAgent(agent.id)} class="w-full text-left px-3 py-2.5 rounded-xl transition-colors {agent.id === currentAgent?.id ? 'bg-[#D97757]/10 text-[#D97757]' : 'hover:bg-gray-100 dark:hover:bg-gray-700'}">
          <span>{agent.type === 'openclaw' ? '🦞' : '🤖'}</span>
          <span class="ml-2">{agent.name}</span>
        </button>
      {/each}
    </div>
    <div class="p-4 border-t border-gray-200 dark:border-gray-700 space-y-2">
      <a href="/settings/agents" class="block text-sm text-gray-500 dark:text-gray-400 hover:text-[#D97757]">Settings</a>
      <a href="/settings/prompts" class="block text-sm text-gray-500 dark:text-gray-400 hover:text-[#D97757]">Prompt Shortcuts</a>
    </div>
  </div>

  <div class="flex-1 flex flex-col">
    {#if currentAgent}
      <div class="px-6 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div>
          <span class="font-medium">{currentAgent.type === 'openclaw' ? '🦞' : '🤖'} {currentAgent.name}</span>
          <span class="ml-2 text-sm text-gray-500">{currentAgent.model}</span>
        </div>
      </div>

      <div bind:this={messagesEl} class="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {#if messages.length === 0 && !streaming}
          <div class="flex items-center justify-center h-full">
            <div class="text-center text-gray-400 dark:text-gray-500">
              <p class="text-lg mb-2">Start a conversation</p>
              <p class="text-sm">Type a message or use <span class="font-mono bg-gray-100 dark:bg-gray-700 px-1 rounded">/</span> for shortcuts</p>
              {#if shortcuts.length > 0}
                <div class="mt-4 flex flex-wrap gap-2 justify-center">
                  {#each shortcuts.slice(0, 5) as s}
                    <button onclick={() => { input = `/${s.name} `; }} class="text-xs px-3 py-1 rounded-full border border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700">
                      /{s.name}
                    </button>
                  {/each}
                </div>
              {/if}
            </div>
          </div>
        {/if}

        {#each messages as msg}
          <div class="flex {msg.role === 'user' ? 'justify-end' : 'justify-start'}">
            <div class="max-w-[75%] {msg.role === 'user' ? 'bg-[#D97757] text-white rounded-2xl rounded-br-md px-4 py-2.5' : 'bg-white dark:bg-[#252540] rounded-2xl rounded-bl-md px-4 py-2.5 shadow-sm border border-gray-100 dark:border-gray-700'}">
              {#if msg.role === 'assistant'}
                <div class="prose prose-sm dark:prose-invert max-w-none chat-markdown">
                  {@html renderMd(msg.content)}
                </div>
              {:else}
                <p class="whitespace-pre-wrap">{msg.content}</p>
              {/if}
            </div>
          </div>
        {/each}

        {#if streaming}
          <div class="flex justify-start">
            <div class="max-w-[75%] bg-white dark:bg-[#252540] rounded-2xl rounded-bl-md px-4 py-2.5 shadow-sm border border-gray-100 dark:border-gray-700">
              <div class="prose prose-sm dark:prose-invert max-w-none chat-markdown">
                {@html renderMd(streamingContent + '▌')}
              </div>
            </div>
          </div>
        {/if}
      </div>

      <div class="px-6 py-4 border-t border-gray-200 dark:border-gray-700 relative">
        {#if showShortcuts && filteredShortcuts.length > 0}
          <div class="absolute bottom-full left-6 right-6 mb-2 bg-white dark:bg-[#252540] rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 max-h-48 overflow-y-auto z-10">
            {#each filteredShortcuts as s}
              <button onclick={() => selectShortcut(s.name)} class="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2 transition-colors">
                <span class="font-mono text-[#D97757]">/{s.name}</span>
                <span class="text-sm text-gray-500 dark:text-gray-400 truncate">{s.content.slice(0, 60)}...</span>
              </button>
            {/each}
          </div>
        {/if}
        <form onsubmit={(e) => { e.preventDefault(); send(); }} class="flex gap-2">
          <div class="flex-1 relative">
            <input type="text" value={input} oninput={handleInput} onkeydown={handleKeydown} placeholder="Type a message or / for shortcuts..." disabled={streaming} class="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#D97757] disabled:opacity-50" />
          </div>
          <button type="submit" disabled={streaming || !input.trim()} class="px-4 py-2.5 rounded-xl bg-[#D97757] text-white hover:bg-[#C86A4A] disabled:opacity-50 transition-colors">Send</button>
        </form>
      </div>
    {:else}
      <div class="flex-1 flex items-center justify-center">
        <div class="text-center">
          <p class="text-gray-500 mb-4">No agent selected</p>
          <a href="/settings/agents" class="text-[#D97757] hover:underline">Configure an agent</a>
        </div>
      </div>
    {/if}
  </div>
</div>
