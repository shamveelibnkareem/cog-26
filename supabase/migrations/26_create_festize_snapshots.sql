-- =============================================================================
-- Migration 26: Create festize_snapshots Table
-- COGNIZIUM 2026 — FIND-01 Remediation: Durable Festize Cache on Supabase
--
-- Authoritative Source: Festize API remains the exclusive authority for all
-- festival competition scoring, results, and candidate identities.
-- Supabase is used here strictly as durable infrastructure storage for validated
-- public festival data snapshots, replacing ephemeral serverless filesystem caches.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.festize_snapshots (
    dataset_id TEXT PRIMARY KEY,
    payload JSONB NOT NULL,
    last_sync_time TIMESTAMPTZ NOT NULL,
    schema_version INTEGER NOT NULL DEFAULT 1,
    validation_status TEXT NOT NULL DEFAULT 'valid',
    upstream_freshness TEXT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Documentation metadata
COMMENT ON TABLE public.festize_snapshots IS 'Durable persistent cache snapshots for verified Festize API public festival datasets.';
COMMENT ON COLUMN public.festize_snapshots.dataset_id IS 'Unique identifier for the dataset (e.g. results, categories, team-scores:overall, schedule, gallery)';
COMMENT ON COLUMN public.festize_snapshots.payload IS 'Validated JSON payload from Festize API';
COMMENT ON COLUMN public.festize_snapshots.last_sync_time IS 'Timestamp of the last successful synchronization with Festize API';
COMMENT ON COLUMN public.festize_snapshots.schema_version IS 'Snapshot schema version for future-proof migrations';
COMMENT ON COLUMN public.festize_snapshots.validation_status IS 'Validation status: valid, stale, or unvalidated';
COMMENT ON COLUMN public.festize_snapshots.upstream_freshness IS 'Upstream generatedAt timestamp if supplied by Festize';
COMMENT ON COLUMN public.festize_snapshots.updated_at IS 'Local timestamp when this snapshot was persisted';

-- Indexing for rapid primary key lookups
CREATE INDEX IF NOT EXISTS idx_festize_snapshots_dataset_id ON public.festize_snapshots (dataset_id);
CREATE INDEX IF NOT EXISTS idx_festize_snapshots_last_sync ON public.festize_snapshots (last_sync_time DESC);

-- Security: Enable Row Level Security (RLS)
ALTER TABLE public.festize_snapshots ENABLE ROW LEVEL SECURITY;

-- Explicit Security Directives:
-- Zero public policies are created.
-- Anonymous visitors and public API callers have NO direct access to this table.
-- All operations are performed exclusively server-side via trusted service-role credentials.
