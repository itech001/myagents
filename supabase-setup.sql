CREATE TABLE IF NOT EXISTS agents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES auth.users NOT NULL,
  name        text NOT NULL,
  type        text NOT NULL CHECK (type IN ('openclaw', 'hermes')),
  base_url    text NOT NULL,
  api_key     text NOT NULL,
  model       text NOT NULL,
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS prompt_shortcuts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES auth.users NOT NULL,
  name        text NOT NULL,
  content     text NOT NULL,
  created_at  timestamptz DEFAULT now(),
  UNIQUE(user_id, name)
);

CREATE TABLE IF NOT EXISTS prompt_shortcut_agents (
  prompt_id   uuid REFERENCES prompt_shortcuts NOT NULL ON DELETE CASCADE,
  agent_id    uuid REFERENCES agents NOT NULL ON DELETE CASCADE,
  PRIMARY KEY (prompt_id, agent_id)
);

ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE prompt_shortcuts ENABLE ROW LEVEL SECURITY;
ALTER TABLE prompt_shortcut_agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own agents" ON agents FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users can manage own prompts" ON prompt_shortcuts FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users can manage own prompt-agent links" ON prompt_shortcut_agents FOR ALL USING (prompt_id IN (SELECT id FROM prompt_shortcuts WHERE user_id = auth.uid()));
