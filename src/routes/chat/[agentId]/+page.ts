import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, fetch }) => {
  const { supabase } = await import('$lib/supabase');
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token ?? '';

  const [agentsRes, promptsRes] = await Promise.all([
    fetch('/api/agents', { headers: { Authorization: `Bearer ${token}` } }),
    fetch(`/api/prompts?agentId=${params.agentId}`, { headers: { Authorization: `Bearer ${token}` } })
  ]);

  const agentsData = await agentsRes.json();
  const promptsData = await promptsRes.json();
  const currentAgent = agentsData.agents?.find((a: any) => a.id === params.agentId) ?? null;

  return {
    agents: agentsData.agents ?? [],
    currentAgent,
    shortcuts: promptsData.prompts ?? []
  };
};
