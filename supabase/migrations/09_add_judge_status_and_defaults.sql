-- Migration 09: Add judge_status JSONB column to events table for real-time slot tracking and lock status
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS judge_status JSONB DEFAULT '{}'::jsonb;

-- Ensure max_judges defaults to 1 for new evaluations if not set
UPDATE public.events SET max_judges = 1 WHERE max_judges IS NULL OR max_judges > 3;
