-- ============================================================================
-- Migration 24: Comprehensive Partial Lockdown for Third-Party Scoring Migration
-- ============================================================================
-- Context:
-- Management, scoring, check-in, and administration have moved to an external
-- platform (Festize). This Supabase instance is locked down to serve ONLY as the
-- backend for the public-facing showcase website and the kept media/announce/student
-- portals.
--
-- Security Controls Enforced:
-- 1. Enable Row Level Security (RLS) on all real live application tables:
--    teams, events, candidates, event_candidates, prize_claims, media_assets, system_settings.
-- 2. Revoke table-level and column-level mutation permissions (INSERT, UPDATE,
--    DELETE, TRUNCATE) from `anon` and `authenticated` across all operational tables.
-- 3. Revoke EXECUTE on administrative stored procedures (reset_prize_claims,
--    trg_enforce_secret_code_on_checkin) from anon, authenticated, public.
-- 4. Strip table-level SELECT on `candidates`, `event_candidates`, and `teams`
--    prior to granting explicit column-level SELECT:
--    - candidates: strictly hiding candidate security hash (`qr_hash`).
--    - event_candidates: strictly hiding blind judging codes (`secret_code`),
--      and judge marks (`raw_judge_score`, `admin_override_score`).
--    - teams: strictly hiding internal house authentication secrets (`passcode`).
-- 5. Revoke all access on `prize_claims` from `anon` and `authenticated`.
-- 6. Lock down storage bucket `festival_media` to SELECT-only for public/anon users.
-- 7. Grant `service_role` full administrative authority to bypass RLS for server actions.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ENABLE ROW LEVEL SECURITY ON ALL ACTIVE TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 2. DROP ALL EXISTING PERMISSIVE / OBSOLETE POLICIES
-- ----------------------------------------------------------------------------
-- Part A: Dynamic cleanup loop across public schema tables and storage.objects
DO $$
DECLARE
    pol RECORD;
BEGIN
    -- Drop all live policies on public operational tables and storage.objects for festival_media
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE (
          schemaname = 'public'
          AND tablename IN (
            'candidates',
            'event_candidates',
            'events',
            'teams',
            'prize_claims',
            'media_assets',
            'system_settings'
          )
        ) OR (
          schemaname = 'storage'
          AND tablename = 'objects'
          AND (
            policyname ILIKE '%festival_media%'
            OR policyname ILIKE '%media bucket%'
            OR policyname ILIKE '%public%'
            OR COALESCE(qual, '') ILIKE '%festival_media%'
            OR COALESCE(with_check, '') ILIKE '%festival_media%'
          )
        )
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

-- Part B: Explicit drops for all known historical policy names from migrations 01-23
-- Candidates
DROP POLICY IF EXISTS "Public candidates viewable by all" ON public.candidates;
DROP POLICY IF EXISTS "Public read candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public insert candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public update candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public delete candidates" ON public.candidates;
DROP POLICY IF EXISTS "Public select candidates" ON public.candidates;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.candidates;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.candidates;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.candidates;
DROP POLICY IF EXISTS "Enable delete access for all users" ON public.candidates;
DROP POLICY IF EXISTS "Enable all access for candidates" ON public.candidates;

-- Event Candidates
DROP POLICY IF EXISTS "Public event candidates viewable by all" ON public.event_candidates;
DROP POLICY IF EXISTS "Public read event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public insert event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public update event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public delete event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Public select event_candidates" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable delete access for all users" ON public.event_candidates;
DROP POLICY IF EXISTS "Enable all access for event_candidates" ON public.event_candidates;

-- Events
DROP POLICY IF EXISTS "Public events viewable by all" ON public.events;
DROP POLICY IF EXISTS "Public read events" ON public.events;
DROP POLICY IF EXISTS "Public update events" ON public.events;
DROP POLICY IF EXISTS "Public select events" ON public.events;
DROP POLICY IF EXISTS "read_only_events" ON public.events;

-- Teams
DROP POLICY IF EXISTS "Public teams viewable by all" ON public.teams;
DROP POLICY IF EXISTS "Public read teams" ON public.teams;

-- System Settings
DROP POLICY IF EXISTS "Allow public read" ON public.system_settings;
DROP POLICY IF EXISTS "public_read_safe_system_settings" ON public.system_settings;

-- Prize Claims
DROP POLICY IF EXISTS "Public read prize_claims" ON public.prize_claims;
DROP POLICY IF EXISTS "Public write prize_claims" ON public.prize_claims;
DROP POLICY IF EXISTS "read_only_prize_claims" ON public.prize_claims;

-- Media Assets
DROP POLICY IF EXISTS "Allow public read access to media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public and authenticated insert to media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public and authenticated delete to media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public select on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public insert on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public update on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public delete on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "read_only_media_assets" ON public.media_assets;

-- Storage Objects (festival_media bucket)
DROP POLICY IF EXISTS "Allow public select on festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Allow public insert on festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Allow public update on festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Allow public delete on festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access to festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Allow public insert to festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Allow public update to festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Allow public delete to festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Give public access to festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Public Access festival_media" ON storage.objects;
DROP POLICY IF EXISTS "Public media bucket read" ON storage.objects;
DROP POLICY IF EXISTS "Public media bucket insert" ON storage.objects;
DROP POLICY IF EXISTS "Public media bucket delete" ON storage.objects;

-- ----------------------------------------------------------------------------
-- 3. REVOKE MUTATION PRIVILEGES FROM CLIENT ROLES (ANON & AUTHENTICATED)
-- ----------------------------------------------------------------------------
-- Revoke all table-level write/mutation capabilities
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.teams FROM anon, authenticated, public;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.events FROM anon, authenticated, public;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.candidates FROM anon, authenticated, public;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.event_candidates FROM anon, authenticated, public;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.prize_claims FROM anon, authenticated, public;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.media_assets FROM anon, authenticated, public;
REVOKE ALL ON TABLE public.system_settings FROM anon, authenticated, public;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.system_settings FROM anon, authenticated, public;

-- Revoke all access on closed operational table (prize_claims)
REVOKE ALL ON public.prize_claims FROM anon, authenticated, public;

-- ----------------------------------------------------------------------------
-- 4. REVOKE STORED PROCEDURE (RPC) EXECUTION PRIVILEGES
-- ----------------------------------------------------------------------------
-- Revoke execute on administrative stored procedures from anon, authenticated, and public
REVOKE EXECUTE ON FUNCTION public.reset_prize_claims() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.trg_enforce_secret_code_on_checkin() FROM anon, authenticated, public;

-- Explicitly allow service_role to execute background maintenance RPCs
GRANT EXECUTE ON FUNCTION public.reset_prize_claims() TO service_role;

-- ----------------------------------------------------------------------------
-- 5. SECURE CANDIDATES & EVENT_CANDIDATES (COLUMN-LEVEL SECURITY)
-- ----------------------------------------------------------------------------
-- IMPORTANT SECURITY ENFORCEMENT:
-- In PostgreSQL, granting column-level SELECT has NO effect if the role already
-- possesses table-level SELECT. We must first explicitly REVOKE ALL and REVOKE SELECT
-- on the entire table from anon, authenticated, and public.

REVOKE ALL ON TABLE public.candidates FROM anon, authenticated, public;
REVOKE SELECT ON TABLE public.candidates FROM anon, authenticated, public;

REVOKE ALL ON TABLE public.event_candidates FROM anon, authenticated, public;
REVOKE SELECT ON TABLE public.event_candidates FROM anon, authenticated, public;

-- 5a. Candidates: Grant SELECT ONLY on safe, non-sensitive columns
-- Sensitive columns EXCLUDED: `qr_hash` (candidate check-in authentication hash)
GRANT SELECT (
  id,
  name,
  team_id,
  team_name,
  team_color,
  class_grade,
  total_points,
  created_at,
  chest_number,
  chest_no,
  zone,
  place
) ON public.candidates TO anon, authenticated;

-- Create RLS read policy for candidates
CREATE POLICY "public_read_safe_candidates"
  ON public.candidates
  FOR SELECT
  TO public
  USING (true);

-- 5b. Event Candidates: Grant SELECT ONLY on safe, non-sensitive columns
-- Sensitive columns EXCLUDED:
--   - `secret_code`: Blind judging anonymity letter/code
--   - `raw_judge_score`: Raw non-moderated marks
--   - `admin_override_score`: Internal administrative override
GRANT SELECT (
  id,
  event_id,
  candidate_id,
  candidate_name,
  team_name,
  team_color,
  checkin_status,
  checked_in_at,
  rank,
  points_awarded,
  avg_score,
  chest_number,
  section,
  created_at,
  publication_status,
  status,
  grade,
  grade_points,
  position_points,
  total_calculated_points,
  marks_out_of_100
) ON public.event_candidates TO anon, authenticated;

-- Create RLS read policy for event_candidates
CREATE POLICY "public_read_safe_event_candidates"
  ON public.event_candidates
  FOR SELECT
  TO public
  USING (true);

-- ----------------------------------------------------------------------------
-- 6. PUBLIC READ POLICIES FOR GENERAL SHOWCASE TABLES
-- ----------------------------------------------------------------------------
-- 6a. Teams: Column-level SELECT (strictly hiding `passcode`)
REVOKE ALL ON TABLE public.teams FROM anon, authenticated, public;
REVOKE SELECT ON TABLE public.teams FROM anon, authenticated, public;

GRANT SELECT (
  id,
  name,
  code,
  team_index,
  color_hex,
  logo_symbol,
  logo_url,
  zone,
  participating_zones,
  zone_points,
  total_points,
  created_at,
  published_score
) ON public.teams TO anon, authenticated;

CREATE POLICY "public_read_teams"
  ON public.teams
  FOR SELECT
  TO public
  USING (true);

-- 6b. Events (Public festival schedules, categories, venues, published statuses)
GRANT SELECT ON public.events TO anon, authenticated;
CREATE POLICY "public_read_events"
  ON public.events
  FOR SELECT
  TO public
  USING (true);

-- 6c. Media Assets (Public festival photo gallery & carousel)
GRANT SELECT ON public.media_assets TO anon, authenticated;
CREATE POLICY "public_read_media_assets"
  ON public.media_assets
  FOR SELECT
  TO public
  USING (true);

-- 6d. System Settings (Only safe public keys: announced status, schedule fallback, public telemetry)
GRANT SELECT ON public.system_settings TO anon, authenticated;
CREATE POLICY "public_read_safe_system_settings"
  ON public.system_settings
  FOR SELECT
  TO public
  USING (
    setting_key LIKE 'event_announced_%'
    OR setting_key LIKE 'event_schedule_%'
    OR setting_key LIKE 'attendance_%'
    OR setting_key IN (
      'last_published_team_points',
      'last_published_telemetry',
      'media_assets_data',
      'festival_media_assets_store',
      'portal_locked_state'
    )
  );

-- ----------------------------------------------------------------------------
-- 7. STORAGE BUCKET SECURITY (festival_media)
-- ----------------------------------------------------------------------------
-- Revoke table-level mutation capabilities on storage.objects from anon, authenticated, public
REVOKE INSERT, UPDATE, DELETE ON TABLE storage.objects FROM anon, authenticated, public;

-- Allow public / anon users ONLY to read (SELECT) photos from the festival_media bucket.
-- Direct uploads, updates, or deletions are strictly prohibited for client roles.
-- Any media uploads from the media console are handled via server actions using service_role.

CREATE POLICY "Allow public select on festival_media"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'festival_media');

-- ----------------------------------------------------------------------------
-- 8. SERVICE ROLE PRIVILEGES (SERVER-SIDE ACTIONS)
-- ----------------------------------------------------------------------------
-- The service_role key used by trusted Next.js server actions bypasses RLS
-- and retains full operational access.
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;
