<script lang="ts">
  import { page } from '$app/state';

  let { children } = $props();

  const navItems = [
    { href: '/chat', label: 'Chat', icon: '💬' },
    { href: '/settings/agents', label: 'Agents', icon: '🤖' },
    { href: '/settings/prompts', label: 'Shortcuts', icon: '⚡' }
  ];

  function isActive(href: string): boolean {
    if (href === '/chat') return page.url.pathname.startsWith('/chat');
    return page.url.pathname === href;
  }
</script>

<svelte:head>
  <title>ClawChat</title>
</svelte:head>

<div style="background: var(--color-bg); min-height: 100vh; color: var(--color-text); font-family: var(--font-sans);">
  <nav style="position: fixed; top: 0; left: 0; right: 0; height: 56px; background: var(--color-surface-elevated); border-bottom: 1px solid var(--color-border); display: flex; align-items: center; padding: 0 24px; z-index: 50;">
    <a href="/chat" style="display: flex; align-items: center; gap: 8px; margin-right: 32px; text-decoration: none;">
      <span style="font-size: 22px;">🦞</span>
      <span style="font-family: var(--font-serif); font-weight: 500; font-size: 18px; color: var(--color-text);">ClawChat</span>
    </a>
    <div style="display: flex; align-items: center; gap: 4px;">
      {#each navItems as item}
        <a
          href={item.href}
          style="padding: 6px 12px; border-radius: var(--radius-lg); font-size: 14px; font-weight: 500; text-decoration: none; transition: all 0.15s; {isActive(item.href) ? 'background: var(--color-brand); color: var(--color-surface-elevated);' : 'color: var(--color-text-secondary);'}"
        >
          {item.icon} {item.label}
        </a>
      {/each}
    </div>
  </nav>
  <div style="padding-top: 56px;">
    {@render children()}
  </div>
</div>
