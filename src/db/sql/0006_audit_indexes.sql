-- Audit log viewer filters (2026-12-15): newest entries in one section or of one action.
CREATE INDEX IF NOT EXISTS audit_log_table_at_idx ON audit_log (table_name, at DESC);
CREATE INDEX IF NOT EXISTS audit_log_action_at_idx ON audit_log (action, at DESC);
