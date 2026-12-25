-- Migration 0008: Compliance, Data Privacy Requests, and Marketing Consent Records

CREATE TABLE IF NOT EXISTS compliance_consent_records (
  id TEXT PRIMARY KEY,
  customer_name TEXT,
  mobile TEXT,
  terms_accepted INTEGER NOT NULL DEFAULT 1,
  terms_version TEXT NOT NULL DEFAULT '2026.1',
  marketing_consent INTEGER NOT NULL DEFAULT 0,
  ip_hash TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS compliance_consent_created_idx ON compliance_consent_records(created_at);

CREATE TABLE IF NOT EXISTS privacy_data_requests (
  id TEXT PRIMARY KEY,
  request_type TEXT NOT NULL, -- 'access', 'deletion', 'rectification'
  customer_name TEXT NOT NULL,
  contact_info TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'in_review', 'completed', 'rejected'
  created_at TEXT NOT NULL,
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS privacy_data_requests_created_idx ON privacy_data_requests(created_at);

CREATE TABLE IF NOT EXISTS marketing_unsubscribes (
  id TEXT PRIMARY KEY,
  contact_value TEXT NOT NULL, -- mobile or email
  channel TEXT NOT NULL DEFAULT 'all' CHECK (channel IN ('all', 'whatsapp', 'email')),
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS marketing_unsubscribes_contact_idx ON marketing_unsubscribes(contact_value);
