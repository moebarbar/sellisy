-- CAN-SPAM: per-store marketing opt-outs, separate from the hard
-- bounce/complaint suppression list.
--
-- Apply manually BEFORE deploying (idempotent):
--   psql $DATABASE_URL -f migrations/0031_marketing_opt_outs.sql

CREATE TABLE IF NOT EXISTS marketing_opt_outs (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(255) NOT NULL,
  store_id varchar(64) NOT NULL DEFAULT '',
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS marketing_opt_outs_email_store_idx ON marketing_opt_outs (email, store_id);

-- Unsubscribes the email provider reported used to land in email_suppression,
-- which blocked receipts too. Carry them over as platform-wide marketing
-- opt-outs; the send path no longer treats reason 'unsubscribe' as a hard block.
INSERT INTO marketing_opt_outs (email, store_id)
SELECT lower(email), '' FROM email_suppression WHERE reason = 'unsubscribe'
ON CONFLICT DO NOTHING;
