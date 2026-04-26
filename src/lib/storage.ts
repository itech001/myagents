import type { Agent, AgentFormData, PromptShortcut, PromptShortcutFormData, ClawChatConfig } from './types';

const STORAGE_KEYS = {
  agents: 'clawchat_agents',
  shortcuts: 'clawchat_shortcuts'
};

function uid(): string {
  return crypto.randomUUID();
}

function read<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function write<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data));
}

export function listAgents(): Agent[] {
  return read<Agent>(STORAGE_KEYS.agents);
}

export function getAgent(id: string): Agent | undefined {
  return listAgents().find(a => a.id === id);
}

export function createAgent(data: AgentFormData): Agent {
  const agents = listAgents();
  const agent: Agent = { id: uid(), ...data };
  agents.push(agent);
  write(STORAGE_KEYS.agents, agents);
  return agent;
}

export function updateAgent(id: string, data: Partial<AgentFormData>): Agent | undefined {
  const agents = listAgents();
  const idx = agents.findIndex(a => a.id === id);
  if (idx < 0) return undefined;
  agents[idx] = { ...agents[idx], ...data };
  write(STORAGE_KEYS.agents, agents);
  return agents[idx];
}

export function deleteAgent(id: string): void {
  const agents = listAgents().filter(a => a.id !== id);
  write(STORAGE_KEYS.agents, agents);
}

export function listShortcuts(): PromptShortcut[] {
  return read<PromptShortcut>(STORAGE_KEYS.shortcuts);
}

export function createShortcut(data: PromptShortcutFormData): PromptShortcut {
  const shortcuts = listShortcuts();
  const shortcut: PromptShortcut = { id: uid(), ...data };
  shortcuts.push(shortcut);
  write(STORAGE_KEYS.shortcuts, shortcuts);
  return shortcut;
}

export function updateShortcut(id: string, data: Partial<PromptShortcutFormData>): PromptShortcut | undefined {
  const shortcuts = listShortcuts();
  const idx = shortcuts.findIndex(s => s.id === id);
  if (idx < 0) return undefined;
  shortcuts[idx] = { ...shortcuts[idx], ...data };
  write(STORAGE_KEYS.shortcuts, shortcuts);
  return shortcuts[idx];
}

export function deleteShortcut(id: string): void {
  const shortcuts = listShortcuts().filter(s => s.id !== id);
  write(STORAGE_KEYS.shortcuts, shortcuts);
}

export function exportConfig(): ClawChatConfig {
  return {
    agents: listAgents(),
    shortcuts: listShortcuts()
  };
}

export function importConfig(config: ClawChatConfig): void {
  if (config.agents) write(STORAGE_KEYS.agents, config.agents);
  if (config.shortcuts) write(STORAGE_KEYS.shortcuts, config.shortcuts);
}

export function downloadConfigJson(): void {
  const config = exportConfig();
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'clawchat-config-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  URL.revokeObjectURL(url);
}

export function readConfigFile(file: File): Promise<ClawChatConfig> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const config = JSON.parse(reader.result as string) as ClawChatConfig;
        if (!config.agents && !config.shortcuts) {
          reject(new Error('Invalid config file'));
          return;
        }
        resolve(config);
      } catch {
        reject(new Error('Invalid JSON'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}
