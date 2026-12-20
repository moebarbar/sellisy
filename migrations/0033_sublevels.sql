-- Sublevels: interactive, AI-reviewed products.
--
-- Apply manually BEFORE deploying (idempotent):
--   psql $DATABASE_URL -f migrations/0033_sublevels.sql

CREATE TABLE IF NOT EXISTS sublevels (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id varchar(64) NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status varchar(12) NOT NULL DEFAULT 'draft',
  spec jsonb NOT NULL,
  ai_budget_cents integer NOT NULL DEFAULT 300,
  ai_spend_micros integer NOT NULL DEFAULT 0,
  ai_spend_period varchar(7) NOT NULL DEFAULT '',
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now(),
  deleted_at timestamp
);
CREATE INDEX IF NOT EXISTS sublevels_store_idx ON sublevels (store_id, created_at);

CREATE TABLE IF NOT EXISTS sublevel_progress (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  sublevel_id varchar(64) NOT NULL,
  player_key varchar(64) NOT NULL,
  completed jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_calls integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS sublevel_progress_player_idx ON sublevel_progress (sublevel_id, player_key);
