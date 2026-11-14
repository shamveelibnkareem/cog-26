-- ============================================================================
-- Migration 22: Enable RLS on Candidates and Event Candidates
-- ============================================================================
-- Resolves Supabase Database Linter Errors:
-- 1. policy_exists_rls_disabled (public.candidates)
-- 2. policy_exists_rls_disabled (public.event_candidates)
-- 3. rls_disabled_in_public (public.candidates)
-- 4. rls_disabled_in_public (public.event_candidates)
--
-- Actions:
-- - Enables Row Level Security (RLS) on public.candidates and public.event_candidates.
-- - Drops redundant duplicate policies ("Enable ... access for all users").
-- - Ensures comprehensive, idempotent policies for SELECT, INSERT, UPDATE, and DELETE.
-- - Preserves normal application workflows (Public Roster, Invigilator, Judge, Leaderboard, Student Profile).
-- - Grants explicit table permissions to anon, authenticated, and service_role.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ENABLE ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_candidates ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 2. CLEAN UP & CONSOLIDATE CANDIDATES POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Enable read access for all users" ON public.candidates;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.candidates;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.candidates;
DROP POLICY IF EXISTS "Enable delete access for all users" ON public.candidates;
DROP POLICY IF EXISTS "Enable all access for candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public select candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public read candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public insert candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public update candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public delete candidates" ON public.candidates;

-- Recreate canonical candidates policies
CREATE POLICY "Public read candidates"
  ON public.candidates
  FOR SELECT
  USING (true);

CREATE POLICY "Public insert candidates"
  ON public.candidates
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Public update candidates"
  ON public.candidates
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public delete candidates"
  ON public.candidates
  FOR DELETE
  USING (true);

-- ----------------------------------------------------------------------------
-- 3. CLEAN UP & CONSOLIDATE EVENT_CANDIDATES POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Enable read access for all users" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable delete access for all users" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable all access for event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public select event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public read event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public insert event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public update event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public delete event_candidates" ON public.event_candidates;

-- Recreate canonical event_candidates policies
CREATE POLICY "Public read event_candidates"
  ON public.event_candidates
  FOR SELECT
  USING (true);

CREATE POLICY "Public insert event_candidates"
  ON public.event_candidates
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Public update event_candidates"
  ON public.event_candidates
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public delete event_candidates"
  ON public.event_candidates
  FOR DELETE
  USING (true);

-- ----------------------------------------------------------------------------
-- 4. GRANT EXPLICIT PERMISSIONS TO STANDARD ROLES
-- ----------------------------------------------------------------------------
GRANT ALL ON public.candidates TO anon, authenticated, service_role;
GRANT ALL ON public.event_candidates TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. VERIFICATION NOTICE
-- ----------------------------------------------------------------------------
COMMENT ON TABLE public.candidates IS 'Fest candidates roster with RLS enabled and public read/write policies.';
COMMENT ON TABLE public.event_candidates IS 'Fest event enrollments with RLS enabled and public read/write policies.';
