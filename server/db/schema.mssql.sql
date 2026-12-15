-- ─────────────────────────────────────────────────────────────
-- Waypoints – tabel til Microsoft SQL Server (T-SQL)
-- Kør denne fil én gang på jeres database, før backend startes
-- med DB_DRIVER=mssql.
-- ─────────────────────────────────────────────────────────────

IF OBJECT_ID('dbo.waypoints', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.waypoints (
    id             VARCHAR(36)    NOT NULL PRIMARY KEY,   -- UUID fra backend
    visitor_id     VARCHAR(64)    NOT NULL,               -- anonymt id fra browseren
    place_id       VARCHAR(64)    NOT NULL,               -- fx 'room-204', 'lockers'
    level_id       VARCHAR(16)    NULL,                   -- 'ground' | 'first' | 'second' | 'third'
    room_number    VARCHAR(16)    NULL,                   -- fx '204', '217A'
    object_number  VARCHAR(64)    NULL,                   -- SMK-værknummer, fx 'KMS1' (NULL = hele salen)
    title          NVARCHAR(300)  NOT NULL,
    artist         NVARCHAR(300)  NULL,
    image_url      NVARCHAR(1000) NULL,
    visited        BIT            NOT NULL DEFAULT 0,
    note           NVARCHAR(1000) NULL,
    created_at     DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at     DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME()
  );

  CREATE INDEX ix_waypoints_visitor ON dbo.waypoints (visitor_id, created_at);
END;
