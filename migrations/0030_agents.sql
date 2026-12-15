-- Agent engine: storefront messages, per-store agents, run log, approvals.
--
-- Apply manually BEFORE deploying (idempotent):
--   psql $DATABASE_URL -f migrations/0030_agents.sql

CREATE TABLE IF NOT EXISTS store_messages (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id varchar(64) NOT NULL,
  email varchar(255) NOT NULL,
  name varchar(120),
  body text NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'new',
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_messages_store_idx ON store_messages (store_id, created_at);

CREATE TABLE IF NOT EXISTS agents (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id varchar(64) NOT NULL,
  kind varchar(40) NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  autonomy varchar(10) NOT NULL DEFAULT 'ask',
  instructions text,
  monthly_budget_cents integer NOT NULL DEFAULT 500,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS agents_store_kind_idx ON agents (store_id, kind);

CREATE TABLE IF NOT EXISTS agent_runs (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id varchar(64) NOT NULL,
  store_id varchar(64) NOT NULL,
  trigger_type varchar(60) NOT NULL,
  trigger_ref varchar(64),
  status varchar(20) NOT NULL DEFAULT 'queued',
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  summary text,
  error text,
  model varchar(60),
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  cost_micros integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now(),
  finished_at timestamp
);
CREATE INDEX IF NOT EXISTS agent_runs_store_idx ON agent_runs (store_id, created_at);
CREATE INDEX IF NOT EXISTS agent_runs_agent_idx ON agent_runs (agent_id, created_at);

CREATE TABLE IF NOT EXISTS agent_actions (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id varchar(64) NOT NULL,
  agent_id varchar(64) NOT NULL,
  store_id varchar(64) NOT NULL,
  tool varchar(60) NOT NULL,
  input jsonb NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  preview text NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'pending',
  result text,
  created_at timestamp NOT NULL DEFAULT now(),
  decided_at timestamp
);
CREATE INDEX IF NOT EXISTS agent_actions_store_status_idx ON agent_actions (store_id, status, created_at);
