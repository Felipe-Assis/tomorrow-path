ALTER TABLE settings ADD COLUMN mcp_enabled INTEGER NOT NULL DEFAULT 0 CHECK(mcp_enabled IN (0, 1));
