-- Growth agent: one row per proactive contact with a past customer.
-- The unique index caps contact at once per customer, per store, per month.
--
-- Apply manually BEFORE deploying (idempotent):
--   psql $DATABASE_URL -f migrations/0034_customer_touches.sql

CREATE TABLE IF NOT EXISTS customer_touches (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id varchar(64) NOT NULL,
  email varchar(255) NOT NULL,
  kind varchar(20) NOT NULL,
  period varchar(7) NOT NULL,
  status varchar(12) NOT NULL DEFAULT 'queued',
  product_id varchar(64),
  note text,
  created_at timestamp NOT NULL DEFAULT now(),
  sent_at timestamp
);
CREATE UNIQUE INDEX IF NOT EXISTS customer_touches_cap_idx ON customer_touches (store_id, email, period);
CREATE INDEX IF NOT EXISTS customer_touches_store_idx ON customer_touches (store_id, sent_at);
