-- Public store replies to reviews (reputation agent).
--
-- Apply manually BEFORE deploying (idempotent):
--   psql $DATABASE_URL -f migrations/0032_review_replies.sql

ALTER TABLE store_reviews ADD COLUMN IF NOT EXISTS owner_reply text;
ALTER TABLE store_reviews ADD COLUMN IF NOT EXISTS owner_reply_at timestamp;
