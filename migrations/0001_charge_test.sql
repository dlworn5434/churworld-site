-- Apply to a dedicated test D1 database. No user, game wallet or fulfillment table.
CREATE TABLE IF NOT EXISTS charge_test_orders (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  nonce TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(typeof(amount) = 'integer' AND amount BETWEEN 1000 AND 49999),
  method TEXT NOT NULL CHECK(method IN ('TRANSFER', 'VIRTUAL_ACCOUNT')),
  status TEXT NOT NULL DEFAULT 'CREATED'
    CHECK(status IN ('CREATED','WAITING_FOR_DEPOSIT','DONE','CANCELED','EXPIRED','ABORTED','PARTIAL_CANCELED')),
  created INTEGER NOT NULL,
  payment_key TEXT UNIQUE,
  webhook_hash TEXT,
  UNIQUE(owner, nonce),
  CHECK(status <> 'WAITING_FOR_DEPOSIT' OR method = 'VIRTUAL_ACCOUNT'),
  CHECK(status NOT IN ('WAITING_FOR_DEPOSIT','DONE') OR payment_key IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS charge_test_owner_recent ON charge_test_orders(owner, created DESC);
CREATE INDEX IF NOT EXISTS charge_test_expiry ON charge_test_orders(created);
