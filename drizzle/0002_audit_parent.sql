-- phase1_0X_audit_parent.sql
-- Adds UA sibling support to audits table.

ALTER TABLE audits
  ADD COLUMN parent_audit_id UUID REFERENCES audits(id),
  ADD COLUMN ua_preset TEXT NOT NULL DEFAULT 'desktop';

CREATE INDEX audits_parent_audit_id_idx ON audits(parent_audit_id);

-- Rollback (manual):
-- DROP INDEX audits_parent_audit_id_idx;
-- ALTER TABLE audits DROP COLUMN ua_preset;
-- ALTER TABLE audits DROP COLUMN parent_audit_id;
