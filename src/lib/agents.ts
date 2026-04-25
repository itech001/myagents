import { supabase } from './supabase';
import type { Agent, AgentFormData } from './types';

export async function listAgents(): Promise<Agent[]> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/agents', {
    headers: { Authorization: `Bearer ${session?.access_token}` }
  });
  const json = await res.json();
  return json.agents ?? [];
}

export async function createAgent(agent: AgentFormData): Promise<Agent> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/agents', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session?.access_token}`
    },
    body: JSON.stringify(agent)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.agent;
}

export async function updateAgent(id: string, updates: Partial<AgentFormData>): Promise<Agent> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`/api/agents/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session?.access_token}`
    },
    body: JSON.stringify(updates)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.agent;
}

export async function deleteAgent(id: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`/api/agents/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${session?.access_token}` }
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error);
  }
}
