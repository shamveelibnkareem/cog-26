-- C5: Restrictive RLS for remaining core tables
-- Candidates and event_candidates already have RLS enabled (migration 22);
-- this hardens events, teams, prize_claims, and media_assets.

-- Drop legacy permissive policies (defense-in-depth; REVOKE below takes precedence,
-- but removing the policies avoids any ambiguity)
DROP POLICY IF EXISTS "Public update events" ON public.events;
DROP POLICY IF EXISTS "Public write prize_claims" ON public.prize_claims;
DROP POLICY IF EXISTS "Allow public and authenticated insert to media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public and authenticated delete to media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public insert on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public update on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public delete on media_assets" ON public.media_assets;

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;

-- Revoke all client-role mutations; service-role server actions bypass RLS and remain the only write path
REVOKE INSERT, UPDATE, DELETE ON public.candidates FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.event_candidates FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.events FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.prize_claims FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.media_assets FROM anon, authenticated;
REVOKE ALL ON public.teams FROM anon, authenticated;

-- Public read-only policies for tables the public UI genuinely needs to see
CREATE POLICY "read_only_events" ON public.events FOR SELECT TO public USING (true);
CREATE POLICY "read_only_prize_claims" ON public.prize_claims FOR SELECT TO public USING (true);
CREATE POLICY "read_only_media_assets" ON public.media_assets FOR SELECT TO public USING (true);

-- C6: Revoke public execute on SECURITY DEFINER functions; grant only to service_role
REVOKE EXECUTE ON FUNCTION public.reset_prize_claims() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.recalculate_event_ranks(uuid) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_prize_claims(), public.recalculate_event_ranks(uuid) TO service_role;
