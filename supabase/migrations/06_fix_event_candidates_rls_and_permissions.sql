-- Migration: 06_fix_event_candidates_rls_and_permissions.sql
-- Purpose: Ensure Row Level Security (RLS) policies and full table permissions are granted
-- for linking candidates to competition events (event_candidates table) and candidates master table.

-- 1. Enable Row Level Security on all core tables
ALTER TABLE public.event_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_claims ENABLE ROW LEVEL SECURITY;

-- 2. Drop existing policies to prevent conflicts
DROP POLICY IF EXISTS "Public select event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public read event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public insert event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public update event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public delete event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable all access for event_candidates" ON public.event_candidates;

DROP POLICY IF EXISTS "Public select candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public read candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public insert candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public update candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public delete candidates" ON public.candidates;

DROP POLICY IF EXISTS "Public select events" ON public.events;
DROP POLICY IF EXISTS "Public read events" ON public.events;
DROP POLICY IF EXISTS "Public update events" ON public.events;

-- 3. Create explicit RLS policies for event_candidates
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
  USING (true);

CREATE POLICY "Public delete event_candidates" 
  ON public.event_candidates 
  FOR DELETE 
  USING (true);

-- 4. Create explicit RLS policies for candidates table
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
  USING (true);

CREATE POLICY "Public delete candidates" 
  ON public.candidates 
  FOR DELETE 
  USING (true);

-- 5. Create explicit RLS policies for events table
CREATE POLICY "Public read events" 
  ON public.events 
  FOR SELECT 
  USING (true);

CREATE POLICY "Public update events" 
  ON public.events 
  FOR UPDATE 
  USING (true);

-- 6. Grant full table access to default Supabase roles (anon, authenticated, service_role)
GRANT ALL ON public.event_candidates TO anon, authenticated, service_role;
GRANT ALL ON public.candidates TO anon, authenticated, service_role;
GRANT ALL ON public.events TO anon, authenticated, service_role;
GRANT ALL ON public.teams TO anon, authenticated, service_role;
GRANT ALL ON public.prize_claims TO anon, authenticated, service_role;

-- 7. Ensure realtime publication includes event_candidates, candidates, events, teams
DO $$ 
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.event_candidates;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ 
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.candidates;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ 
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.events;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
