-- ==============================================================================
-- Migration 12: Force Clean & Reset Prize Claims for 100% Clean Slate
-- ==============================================================================

-- 1. Completely purge all existing rows from public.prize_claims
DELETE FROM public.prize_claims;

-- 2. Create RPC function to allow clean slate reset via Supabase API or SQL
CREATE OR REPLACE FUNCTION public.reset_prize_claims()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  DELETE FROM public.prize_claims;
END;
$$;

-- 3. Grant execution permissions for authenticated, anonymous, and service roles
GRANT EXECUTE ON FUNCTION public.reset_prize_claims() TO anon, authenticated, service_role;

-- 4. Enable RLS and verify policies
ALTER TABLE public.prize_claims ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'prize_claims' AND policyname = 'Public write prize_claims'
  ) THEN
    CREATE POLICY "Public write prize_claims" ON public.prize_claims FOR ALL USING (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'prize_claims' AND policyname = 'Public read prize_claims'
  ) THEN
    CREATE POLICY "Public read prize_claims" ON public.prize_claims FOR SELECT USING (true);
  END IF;
END $$;