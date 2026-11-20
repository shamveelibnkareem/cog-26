-- ============================================================================
-- staging_schema.sql
-- Recreates the exact live database structure on an empty Supabase project
-- Source: schema_info and schema_info2 metadata (Live Database Ground Truth)
-- ============================================================================

\set ON_ERROR_STOP on

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. EXTENSIONS
-- ----------------------------------------------------------------------------
-- pgcrypto is required for encode(gen_random_bytes(16), 'hex')
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ENUMS (Exact labels and order from schema_info2)
-- ----------------------------------------------------------------------------
CREATE TYPE public.cert_type AS ENUM ('first_place', 'second_place', 'third_place', 'participation');
CREATE TYPE public.checkin_status AS ENUM ('pending', 'checked_in');
CREATE TYPE public.competition_section AS ENUM ('Hizone', 'Pzone', 'Dzone');
CREATE TYPE public.event_bucket AS ENUM ('HI_ZONE_CAMPUS', 'HI_ZONE_INTER', 'D_ZONE', 'P_ZONE', 'GENERAL');
CREATE TYPE public.event_status AS ENUM ('pending', 'live', 'completed', 'PUBLISHED', 'published', 'PENDING_ADMIN_APPROVAL');
CREATE TYPE public.prize_status AS ENUM ('Pending', 'Achieved', 'Claimed');

-- ----------------------------------------------------------------------------
-- 2. TABLES AND CONSTRAINTS
-- ----------------------------------------------------------------------------
-- Table: public.teams
CREATE TABLE public.teams (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL,
  passcode text NOT NULL,
  team_index integer NOT NULL DEFAULT 1,
  color_hex text NOT NULL DEFAULT '#3B82F6'::text,
  logo_symbol text DEFAULT '🦅'::text,
  logo_url text,
  zone text NOT NULL DEFAULT 'HI_ZONE'::text,
  participating_zones text[] NOT NULL DEFAULT '{}'::text[],
  zone_points jsonb NOT NULL DEFAULT '{"D_ZONE": 0, "P_ZONE": 0, "HI_ZONE_INTER": 0, "HI_ZONE_CAMPUS": 0}'::jsonb,
  total_points integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  published_score integer DEFAULT 0,
  CONSTRAINT teams_code_key UNIQUE (code),
  CONSTRAINT teams_pkey PRIMARY KEY (id)
);

-- Table: public.events
CREATE TABLE public.events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'General Art'::text,
  bucket public.event_bucket NOT NULL DEFAULT 'HI_ZONE_CAMPUS'::event_bucket,
  venue text NOT NULL,
  scheduled_time timestamp with time zone NOT NULL,
  max_judges integer NOT NULL DEFAULT 3,
  status public.event_status NOT NULL DEFAULT 'pending'::event_status,
  enrolled_count integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  publication_status text DEFAULT 'draft'::text,
  is_group_event boolean DEFAULT false,
  group_size integer DEFAULT 1,
  event_type text DEFAULT 'Individual'::text,
  participant_count integer DEFAULT 1,
  max_per_team integer DEFAULT 2,
  publish_sequence integer,
  CONSTRAINT events_pkey PRIMARY KEY (id)
);

-- Table: public.candidates
CREATE TABLE public.candidates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  team_id uuid,
  team_name text,
  team_color text,
  class_grade text,
  qr_hash text DEFAULT encode(gen_random_bytes(16), 'hex'::text),
  total_points integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  chest_number text,
  chest_no text,
  zone text,
  place text,
  CONSTRAINT candidates_pkey PRIMARY KEY (id),
  CONSTRAINT candidates_qr_hash_key UNIQUE (qr_hash),
  CONSTRAINT candidates_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
);

-- Table: public.event_candidates
CREATE TABLE public.event_candidates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id text NOT NULL,
  candidate_id text,
  candidate_name text NOT NULL,
  team_name text NOT NULL,
  team_color text NOT NULL DEFAULT '#3B82F6'::text,
  checkin_status public.checkin_status NOT NULL DEFAULT 'pending'::checkin_status,
  checked_in_at timestamp with time zone,
  rank integer,
  points_awarded integer NOT NULL DEFAULT 0,
  avg_score numeric,
  chest_number text NOT NULL,
  section public.competition_section NOT NULL DEFAULT 'Hizone'::competition_section,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  raw_judge_score numeric DEFAULT NULL::numeric,
  admin_override_score numeric DEFAULT NULL::numeric,
  publication_status text DEFAULT 'draft'::text,
  status text DEFAULT 'pending'::text,
  grade text,
  grade_points numeric DEFAULT 0,
  position_points numeric DEFAULT 0,
  total_calculated_points numeric DEFAULT 0,
  marks_out_of_100 numeric DEFAULT 0,
  secret_code text,
  CONSTRAINT event_candidates_pkey PRIMARY KEY (id)
);

-- Table: public.prize_claims
CREATE TABLE public.prize_claims (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  candidate_id text,
  candidate_name text NOT NULL,
  registration_no text,
  team_name text NOT NULL,
  team_color text NOT NULL DEFAULT '#3B82F6'::text,
  total_points integer NOT NULL DEFAULT 0,
  prize_tier text NOT NULL,
  status public.prize_status NOT NULL DEFAULT 'Pending'::prize_status,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  chest_number text,
  CONSTRAINT prize_claims_pkey PRIMARY KEY (id)
);

-- Table: public.media_assets
CREATE TABLE public.media_assets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  file_url text NOT NULL,
  caption text,
  uploaded_by text DEFAULT 'Media Team'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT media_assets_pkey PRIMARY KEY (id)
);

-- Table: public.system_settings
CREATE TABLE public.system_settings (
  setting_key text NOT NULL,
  setting_value text NOT NULL,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT system_settings_pkey PRIMARY KEY (setting_key)
);

-- ----------------------------------------------------------------------------
-- 3. SECONDARY INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX idx_media_assets_created_at ON public.media_assets USING btree (created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. STORED PROCEDURES & TRIGGER FUNCTIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reset_prize_claims()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.prize_claims;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_enforce_secret_code_on_checkin()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.checkin_status IS DISTINCT FROM 'checked_in' THEN
    NEW.secret_code := NULL;
  END IF;
  RETURN NEW;
end;
$function$;

-- ----------------------------------------------------------------------------
-- 5. TRIGGERS
-- ----------------------------------------------------------------------------
CREATE TRIGGER enforce_secret_code_on_checkin BEFORE INSERT OR UPDATE ON public.event_candidates FOR EACH ROW EXECUTE FUNCTION trg_enforce_secret_code_on_checkin();

-- ----------------------------------------------------------------------------
-- 6. STORAGE BUCKET
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public) VALUES ('festival_media','festival_media',true) ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. ENABLE ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 8. LIVE POLICIES (Exact recreation of current pre-lockdown policies)
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read teams" ON public.teams FOR SELECT TO public USING (true);
CREATE POLICY "Public read events" ON public.events FOR SELECT TO public USING (true);
CREATE POLICY "Public read prize_claims" ON public.prize_claims FOR SELECT TO public USING (true);
CREATE POLICY "Public write prize_claims" ON public.prize_claims FOR ALL TO public USING (true);
CREATE POLICY "Enable read access for all users" ON public.events FOR SELECT TO public USING (true);
CREATE POLICY "Enable insert access for all users" ON public.events FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Enable update access for all users" ON public.events FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Enable delete access for all users" ON public.events FOR DELETE TO public USING (true);
CREATE POLICY "Enable read access for all users" ON public.teams FOR SELECT TO public USING (true);
CREATE POLICY "Enable insert access for all users" ON public.teams FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Enable update access for all users" ON public.teams FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Enable delete access for all users" ON public.teams FOR DELETE TO public USING (true);
CREATE POLICY "Enable read access for all users" ON public.prize_claims FOR SELECT TO public USING (true);
CREATE POLICY "Enable insert access for all users" ON public.prize_claims FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Enable update access for all users" ON public.prize_claims FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Enable delete access for all users" ON public.prize_claims FOR DELETE TO public USING (true);
CREATE POLICY "Allow public read" ON public.system_settings FOR SELECT TO public USING (true);
CREATE POLICY "Allow public select on festival_media" ON storage.objects FOR SELECT TO public USING ((bucket_id = 'festival_media'::text));
CREATE POLICY "Allow public insert on festival_media" ON storage.objects FOR INSERT TO public WITH CHECK ((bucket_id = 'festival_media'::text));
CREATE POLICY "Allow public update on festival_media" ON storage.objects FOR UPDATE TO public USING ((bucket_id = 'festival_media'::text)) WITH CHECK ((bucket_id = 'festival_media'::text));
CREATE POLICY "Allow public delete on festival_media" ON storage.objects FOR DELETE TO public USING ((bucket_id = 'festival_media'::text));
CREATE POLICY "Allow public select on media_assets" ON public.media_assets FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on media_assets" ON public.media_assets FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on media_assets" ON public.media_assets FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on media_assets" ON public.media_assets FOR DELETE TO public USING (true);
CREATE POLICY "Public read candidates" ON public.candidates FOR SELECT TO public USING (true);
CREATE POLICY "Public insert candidates" ON public.candidates FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public update candidates" ON public.candidates FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public delete candidates" ON public.candidates FOR DELETE TO public USING (true);
CREATE POLICY "Public read event_candidates" ON public.event_candidates FOR SELECT TO public USING (true);
CREATE POLICY "Public insert event_candidates" ON public.event_candidates FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public update event_candidates" ON public.event_candidates FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public delete event_candidates" ON public.event_candidates FOR DELETE TO public USING (true);
CREATE POLICY "read_only_events" ON public.events FOR SELECT TO public USING (true);
CREATE POLICY "read_only_prize_claims" ON public.prize_claims FOR SELECT TO public USING (true);
CREATE POLICY "read_only_media_assets" ON public.media_assets FOR SELECT TO public USING (true);

-- ----------------------------------------------------------------------------
-- 9. LIVE TABLE GRANTS (Exact recreation from schema_info2)
-- ----------------------------------------------------------------------------
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.candidates TO anon;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.candidates TO authenticated;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.event_candidates TO anon;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.event_candidates TO authenticated;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.events TO anon;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.events TO authenticated;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.prize_claims TO anon;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.prize_claims TO authenticated;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.media_assets TO anon;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.media_assets TO authenticated;
GRANT INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.system_settings TO anon;
GRANT INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.system_settings TO authenticated;

COMMIT;
