-- Migration 07: Add multi-judge independent scoring columns and final mark to public.event_candidates
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS mark_judge_1 NUMERIC;
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS mark_judge_2 NUMERIC;
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS mark_judge_3 NUMERIC;
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS final_mark NUMERIC;
