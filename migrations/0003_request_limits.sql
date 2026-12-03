-- Apply only to the NEW database for Văn hiến Kinh Bắc.
CREATE TABLE IF NOT EXISTS request_limits (
  id TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_request_limits_expires ON request_limits(expires_at);
