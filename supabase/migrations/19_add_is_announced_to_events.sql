-- Migration 19: Add is_announced and announced_at columns to events table
-- File: supabase/migrations/19_add_is_announced_to_events.sql

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_announced BOOLEAN DEFAULT FALSE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS announced_at TIMESTAMPTZ DEFAULT NULL;

-- Optional index for quick filtering of announced vs pending events
CREATE INDEX IF NOT EXISTS idx_events_is_announced ON public.events (is_announced);
