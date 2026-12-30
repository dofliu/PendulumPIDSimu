CREATE TABLE users (
  username TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  salt TEXT, digest TEXT,
  role TEXT NOT NULL CHECK(role IN ('student','teacher')),
  active INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  username TEXT NOT NULL REFERENCES users(username),
  expires INTEGER NOT NULL,
  owner_id TEXT
);
--> statement-breakpoint
CREATE INDEX session_user ON sessions(username);
--> statement-breakpoint
CREATE TABLE results (
  username TEXT NOT NULL REFERENCES users(username),
  id TEXT NOT NULL, score INTEGER NOT NULL, attempts INTEGER NOT NULL, updatedAt INTEGER NOT NULL,
  PRIMARY KEY (username, id)
);
--> statement-breakpoint
CREATE TABLE experiments (
  key TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES users(username), title TEXT NOT NULL,
  lab TEXT NOT NULL, params TEXT NOT NULL, date INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX experiment_owner ON experiments(username, date DESC);
--> statement-breakpoint
CREATE TABLE closed (id TEXT PRIMARY KEY);
--> statement-breakpoint
CREATE TABLE throttle (bucket TEXT PRIMARY KEY, counter INTEGER NOT NULL, expiry INTEGER NOT NULL);
