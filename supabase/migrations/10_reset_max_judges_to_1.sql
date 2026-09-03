-- Migration 10: Reset max_judges default to 1 for all events
ALTER TABLE public.events ALTER COLUMN max_judges SET DEFAULT 1;

-- Reset legacy events with max_judges = 3 that don't have active Judge 2 or Judge 3 status
UPDATE public.events
SET max_judges = 1
WHERE max_judges IS NULL 
   OR (
     (judge_status IS NULL OR judge_status = '{}'::jsonb OR (judge_status->>'2' IS NULL AND judge_status->>'3' IS NULL))
     AND (locked_judges IS NULL OR locked_judges = '[]'::jsonb OR (NOT (locked_judges @> '[2]'::jsonb) AND NOT (locked_judges @> '[3]'::jsonb)))
   );
