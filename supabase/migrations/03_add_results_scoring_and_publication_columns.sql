-- Migration: Add Results Scoring, Evaluation, and Publication Columns
-- File: supabase/migrations/03_add_results_scoring_and_publication_columns.sql

-- 1. Update events table with publication & group event fields
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS publication_status TEXT DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS is_group_event BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS group_size INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS event_type TEXT DEFAULT 'Individual',
  ADD COLUMN IF NOT EXISTS participant_count INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS bucket TEXT DEFAULT 'HI_ZONE_CAMPUS';

-- 2. Update event_candidates table with raw scores, grades, positions, and points
ALTER TABLE public.event_candidates
  ADD COLUMN IF NOT EXISTS raw_judge_score NUMERIC(5, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS admin_override_score NUMERIC(5, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS publication_status TEXT DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS grade TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS grade_points NUMERIC(6, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS position_points NUMERIC(6, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_calculated_points NUMERIC(6, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS marks_out_of_100 NUMERIC(5, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS avg_score NUMERIC(5, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS section TEXT DEFAULT NULL;

-- 3. Relax old check constraints if needed
DO $$
BEGIN
    ALTER TABLE public.event_candidates DROP CONSTRAINT IF EXISTS event_candidates_rank_check;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;
