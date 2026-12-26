CREATE TABLE players (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT COLLATE NOCASE UNIQUE,
  key_hash TEXT UNIQUE,
  created INTEGER NOT NULL,
  CHECK ((name IS NULL) = (key_hash IS NULL))
);
--> statement-breakpoint
CREATE TABLE sessions (
  digest TEXT PRIMARY KEY NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id),
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX session_expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE matches (
  code TEXT PRIMARY KEY NOT NULL,
  x_id TEXT NOT NULL REFERENCES players(id),
  o_id TEXT REFERENCES players(id),
  moves TEXT NOT NULL DEFAULT '',
  result TEXT CHECK (result IN ('X','O','D','cancelled')),
  resigned INTEGER NOT NULL DEFAULT 0,
  ranked INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL,
  CHECK (x_id <> o_id),
  CHECK (length(moves) <= 9)
);
--> statement-breakpoint
CREATE INDEX history_x ON matches(x_id, updated DESC);
--> statement-breakpoint
CREATE INDEX history_o ON matches(o_id, updated DESC);
--> statement-breakpoint
CREATE INDEX standings ON matches(ranked, result);
