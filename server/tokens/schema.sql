-- The books of the token shop (worker.js). A balance is never stored: it is the sum of what is written in here, and lines are only ever added.
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- never given out again
  key TEXT NOT NULL UNIQUE, -- SHA-256 of his recovery code; the code itself is only on his device
  tag TEXT NOT NULL UNIQUE, -- who he is on Gumroad's page; tokens can be sent to it, and nothing else done with it
  born INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY,
  player INTEGER NOT NULL, -- 0: somebody who has deleted himself
  what TEXT NOT NULL,
  ryd INTEGER NOT NULL,
  ref TEXT NOT NULL UNIQUE, -- what makes sure that nothing is written twice: sale:…, back:…, item:…
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_player ON ledger (player, id);
CREATE TABLE IF NOT EXISTS sales (
  id TEXT PRIMARY KEY, -- Gumroad's number for the sale
  product TEXT NOT NULL,
  license TEXT NOT NULL, -- to ask later whether it was refunded
  gone INTEGER NOT NULL DEFAULT 0, -- 1: refunded or disputed, and taken back
  sold INTEGER NOT NULL,
  seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sales_seen ON sales (seen);
