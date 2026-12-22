-- Enable UUID extension if needed (Neon usually has it)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id TEXT NOT NULL,
  url TEXT NOT NULL,
  normalized_url TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  http_status INTEGER,
  final_url TEXT,
  redirect_chain JSONB DEFAULT '[]'::jsonb,
  response_time_ms INTEGER,
  html_bytes INTEGER,
  html_hash TEXT,
  engine_version TEXT NOT NULL DEFAULT '1.0.0',
  raw_facts JSONB NOT NULL,
  findings JSONB NOT NULL,
  score INTEGER NOT NULL,
  score_breakdown JSONB NOT NULL,
  status TEXT NOT NULL,
  error_code TEXT,
  error_message TEXT,
  duration_ms INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX audits_visitor_id_idx ON audits(visitor_id);

CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_id UUID NOT NULL REFERENCES audits(id),
  visitor_id TEXT NOT NULL,
  title TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  view_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX reports_audit_id_idx ON reports(audit_id);
CREATE INDEX reports_visitor_id_idx ON reports(visitor_id);

CREATE TABLE report_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES reports(id),
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT NOT NULL
);

CREATE INDEX report_views_report_id_idx ON report_views(report_id);

CREATE TABLE rate_limit_hits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX rate_limit_hits_key_created_idx ON rate_limit_hits(key, created_at);
