import { supabase } from './supabase';
import type { ChatRequest } from './types';

async function getToken() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? '';
}

export async function* streamChat(req: ChatRequest): AsyncGenerator<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await getToken()}`
    },
    body: JSON.stringify(req)
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(err);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === 'data: [DONE]') continue;
      if (!trimmed.startsWith('data: ')) continue;

      try {
        const json = JSON.parse(trimmed.slice(6));
        const content = json.choices?.[0]?.delta?.content;
        if (content) yield content;
      } catch {
        // skip malformed chunks
      }
    }
  }
}

export function resolveShortcut(
  input: string,
  shortcuts: { name: string; content: string }[]
): { shortcut_name?: string; custom_input?: string; content: string } {
  const match = input.match(/^\/(\S+)(?:\s+(.*))?$/s);
  if (!match) return { content: input };

  const [, name, rest] = match;
  const shortcut = shortcuts.find((s) => s.name === name);
  if (!shortcut) return { content: input };

  return {
    shortcut_name: name,
    custom_input: rest ?? '',
    content: `${shortcut.content}\n\n${rest ?? ''}`
  };
}
