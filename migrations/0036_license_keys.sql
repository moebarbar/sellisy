-- Licence keys: one key per purchased item, for products that turn them on.
-- Idempotent. Apply by hand with psql (RUN_MIGRATIONS stays off).
-- Kept in its own tables on purpose: nothing is added to products or
-- order_items, so the rest of the app runs unchanged before this is applied.

CREATE TABLE IF NOT EXISTS license_settings (
  product_id varchar(64) PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS license_keys (
  id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(),
  license_key varchar(40) NOT NULL,
  order_id varchar(64) NOT NULL,
  order_item_id varchar(64) NOT NULL,
  product_id varchar(64) NOT NULL,
  store_id varchar(64) NOT NULL,
  revoked_at timestamp,
  check_count integer NOT NULL DEFAULT 0,
  last_checked_at timestamp,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS license_keys_key_idx ON license_keys (license_key);
CREATE UNIQUE INDEX IF NOT EXISTS license_keys_order_item_idx ON license_keys (order_item_id);
CREATE INDEX IF NOT EXISTS license_keys_product_idx ON license_keys (product_id);
