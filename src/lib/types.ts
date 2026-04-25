export type AgentType = 'openclaw' | 'hermes';

export interface Agent {
  id: string;
  user_id: string;
  name: string;
  type: AgentType;
  base_url: string;
  api_key: string;
  model: string;
  created_at: string;
}

export interface AgentFormData {
  name: string;
  type: AgentType;
  base_url: string;
  api_key: string;
  model: string;
}

export interface PromptShortcut {
  id: string;
  user_id: string;
  name: string;
  content: string;
  created_at: string;
  agent_ids?: string[];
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

export interface ChatRequest {
  agent_id: string;
  messages: ChatMessage[];
  shortcut_name?: string;
  custom_input?: string;
}
