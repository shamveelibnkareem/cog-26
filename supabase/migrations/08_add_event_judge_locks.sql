-- Migration 08: Add locked_judges column to events for real-time tablet slot locking
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS locked_judges JSONB DEFAULT '[]'::jsonb;
