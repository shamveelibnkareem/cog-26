-- ============================================================================
-- Migration 20: Enforce Secret Code Null Until Checked In
-- ============================================================================
-- Fixes: Mystery card code letter mismatch issue.
-- Guarantees that candidates who have not checked in ALWAYS have secret_code = NULL.
-- Prevents any legacy client or background task from writing synthetic codes.

-- 1. Clear out all existing fake / pre-assigned secret codes for candidates who are not checked in
UPDATE public.event_candidates
SET secret_code = NULL
WHERE checkin_status IS DISTINCT FROM 'checked_in';

-- 2. Create a trigger function that guarantees secret_code is ALWAYS NULL unless checkin_status = 'checked_in'
CREATE OR REPLACE FUNCTION public.trg_enforce_secret_code_on_checkin()
RETURNS TRIGGER AS $$
BEGIN
  -- If candidate is not officially checked in, force secret_code to NULL
  IF NEW.checkin_status IS DISTINCT FROM 'checked_in' THEN
    NEW.secret_code := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Attach trigger to public.event_candidates
DROP TRIGGER IF EXISTS enforce_secret_code_on_checkin ON public.event_candidates;

CREATE TRIGGER enforce_secret_code_on_checkin
BEFORE INSERT OR UPDATE ON public.event_candidates
FOR EACH ROW
EXECUTE FUNCTION public.trg_enforce_secret_code_on_checkin();
