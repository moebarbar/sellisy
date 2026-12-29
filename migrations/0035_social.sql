-- Finder agent: social connections (Pinterest first) and the posts it drafts.
-- Idempotent. Apply by hand with psql (RUN_MIGRATIONS stays off).

CREATE TABLE IF NOT EXISTS social_accounts (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id varchar(64) NOT NULL,
  platform varchar(20) NOT NULL,
  account_name varchar(120),
  access_token_enc text,
  refresh_token_enc text,
  access_expires_at timestamp,
  refresh_expires_at timestamp,
  scope text,
  board_id varchar(64),
  board_name varchar(200),
  status varchar(20) NOT NULL DEFAULT 'active',
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS social_accounts_store_platform_idx ON social_accounts (store_id, platform);

CREATE TABLE IF NOT EXISTS social_posts (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id varchar(64) NOT NULL,
  platform varchar(20) NOT NULL,
  product_id varchar(64) NOT NULL,
  run_id varchar(64),
  title varchar(100) NOT NULL,
  description text NOT NULL,
  alt_text text,
  link text NOT NULL,
  image_key text NOT NULL,
  image_url text NOT NULL,
  image_prompt text,
  image_model varchar(60),
  image_cost_micros integer NOT NULL DEFAULT 0,
  status varchar(12) NOT NULL DEFAULT 'draft',
  external_id varchar(64),
  error text,
  created_at timestamp NOT NULL DEFAULT now(),
  posted_at timestamp
);
CREATE INDEX IF NOT EXISTS social_posts_store_idx ON social_posts (store_id, created_at);
CREATE INDEX IF NOT EXISTS social_posts_run_idx ON social_posts (run_id);
