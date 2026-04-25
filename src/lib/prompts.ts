import { supabase } from './supabase';
import type { PromptShortcut, PromptShortcutFormData } from './types';

async function getToken() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? '';
}

export async function listPrompts(): Promise<PromptShortcut[]> {
  const res = await fetch('/api/prompts', {
    headers: { Authorization: `Bearer ${await getToken()}` }
  });
  const data = await res.json();
  return data.prompts ?? [];
}

export async function listPromptsForAgent(agentId: string): Promise<PromptShortcut[]> {
  const res = await fetch(`/api/prompts?agentId=${agentId}`, {
    headers: { Authorization: `Bearer ${await getToken()}` }
  });
  const data = await res.json();
  return data.prompts ?? [];
}

export async function createPrompt(prompt: PromptShortcutFormData): Promise<PromptShortcut> {
  const res = await fetch('/api/prompts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await getToken()}`
    },
    body: JSON.stringify(prompt)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.prompt;
}

export async function updatePrompt(id: string, updates: PromptShortcutFormData): Promise<PromptShortcut> {
  const res = await fetch(`/api/prompts/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await getToken()}`
    },
    body: JSON.stringify(updates)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.prompt;
}

export async function deletePrompt(id: string): Promise<void> {
  const res = await fetch(`/api/prompts/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${await getToken()}` }
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error);
  }
}
