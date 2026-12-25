-- Revoked admin session IDs. Rows can be deleted once expires_at has passed.
CREATE TABLE IF NOT EXISTS admin_session_revocations (
  sid TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_session_revocations_expires_at
  ON admin_session_revocations (expires_at);
