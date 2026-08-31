-- Migration 05: Add secret_code column for Blind Judging anonymity in event_candidates
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS secret_code TEXT;

-- Update existing records to assign sequential secret_code per event if null
WITH ranked_candidates AS (
  SELECT id, event_id,
    'Code ' || chr(65 + ((ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY created_at, id) - 1) % 26)) AS generated_code
  FROM public.event_candidates
)
UPDATE public.event_candidates ec
SET secret_code = rc.generated_code
FROM ranked_candidates rc
WHERE ec.id = rc.id AND (ec.secret_code IS NULL OR ec.secret_code = '');
