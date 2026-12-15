-- Speeds up the per-workspace send limit check (COUNT of recent outbox rows).
CREATE INDEX klivo_outbox_workspace_created ON klivo_outbox(workspace_id, created_at);
