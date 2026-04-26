export interface Agent {
  id: string;
  name: string;
  type: string;
  base_url: string;
  api_key: string;
  model: string;
}

export interface AgentFormData {
  name: string;
  type: string;
  base_url: string;
  api_key: string;
  model: string;
}

export interface PromptShortcut {
  id: string;
  name: string;
  content: string;
  agent_ids: string[];
}

export interface PromptShortcutFormData {
  name: string;
  content: string;
  agent_ids: string[];
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ClawChatConfig {
  agents: Agent[];
  shortcuts: PromptShortcut[];
}
