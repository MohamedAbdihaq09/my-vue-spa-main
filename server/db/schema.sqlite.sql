-- ─────────────────────────────────────────────────────────────
-- Waypoints – samme tabel i SQLite (bruges lokalt, indtil SQL Server er klar).
-- Backend kører filen automatisk ved opstart.
-- ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS waypoints (
  id             TEXT    NOT NULL PRIMARY KEY,
  visitor_id     TEXT    NOT NULL,
  place_id       TEXT    NOT NULL,
  level_id       TEXT,
  room_number    TEXT,
  object_number  TEXT,
  title          TEXT    NOT NULL,
  artist         TEXT,
  image_url      TEXT,
  visited        INTEGER NOT NULL DEFAULT 0,
  note           TEXT,
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_waypoints_visitor ON waypoints (visitor_id, created_at);
