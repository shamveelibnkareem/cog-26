-- 01_competition_schema.sql

-- Student Art Festival Competition Database Migration Schema
-- File: supabase/migrations/01_competition_schema.sql

-- Enums
CREATE TYPE event_status AS ENUM ('pending', 'live', 'completed');
CREATE TYPE checkin_status AS ENUM ('pending', 'checked_in');
CREATE TYPE cert_type AS ENUM ('first_place', 'second_place', 'third_place', 'participation');
CREATE TYPE user_role AS ENUM ('admin', 'organizer', 'judge', 'desk_volunteer', 'candidate');

-- 1. Profiles Table (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'candidate',
  candidate_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Teams / Houses Table
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#3B82F6',
  logo_url TEXT,
  total_points INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Candidates Table
CREATE TABLE IF NOT EXISTS public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_no TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  class_grade TEXT,
  qr_hash TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  total_points INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Events Table
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General Art',
  venue TEXT NOT NULL,
  scheduled_time TIMESTAMPTZ NOT NULL,
  max_judges INT NOT NULL DEFAULT 3,
  status event_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Event Candidates Junction Table
CREATE TABLE IF NOT EXISTS public.event_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  checkin_status checkin_status NOT NULL DEFAULT 'pending',
  checked_in_at TIMESTAMPTZ,
  rank INT CHECK (rank IN (1, 2, 3)),
  points_awarded INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(event_id, candidate_id)
);

-- 6. Scores Table
CREATE TABLE IF NOT EXISTS public.scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  judge_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  points_awarded NUMERIC(5, 2) NOT NULL CHECK (points_awarded >= 0 AND points_awarded <= 100),
  criteria_breakdown JSONB DEFAULT '{}'::jsonb,
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(event_id, candidate_id, judge_id)
);

-- 7. Certificates Table
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  certificate_type cert_type NOT NULL,
  certificate_number TEXT UNIQUE NOT NULL DEFAULT 'CERT-' || UPPER(encode(gen_random_bytes(4), 'hex')),
  pdf_url TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Branding Settings Table
CREATE TABLE IF NOT EXISTS public.branding_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  festival_name TEXT NOT NULL DEFAULT 'Annual Inter-House Art Festival',
  festival_year TEXT NOT NULL DEFAULT '2026',
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#F59E0B',
  secondary_color TEXT NOT NULL DEFAULT '#6366F1',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branding_settings ENABLE ROW LEVEL SECURITY;

-- Public Read Policies for Competition Transparency
CREATE POLICY "Public teams viewable by all" ON public.teams FOR SELECT USING (true);
CREATE POLICY "Public candidates viewable by all" ON public.candidates FOR SELECT USING (true);
CREATE POLICY "Public events viewable by all" ON public.events FOR SELECT USING (true);
CREATE POLICY "Public event candidates viewable by all" ON public.event_candidates FOR SELECT USING (true);
CREATE POLICY "Public certificates viewable by all" ON public.certificates FOR SELECT USING (true);
CREATE POLICY "Public branding viewable by all" ON public.branding_settings FOR SELECT USING (true);

-- Recalculate Event Ranks Function
CREATE OR REPLACE FUNCTION public.recalculate_event_ranks(p_event_id UUID)
RETURNS VOID AS $$
DECLARE
  rec RECORD;
  current_rank INT := 1;
  pts INT;
BEGIN
  FOR rec IN
    SELECT candidate_id, AVG(points_awarded) as avg_score
    FROM public.scores
    WHERE event_id = p_event_id
    GROUP BY candidate_id
    ORDER BY avg_score DESC
  LOOP
    IF current_rank = 1 THEN pts := 10;
    ELSIF current_rank = 2 THEN pts := 7;
    ELSIF current_rank = 3 THEN pts := 5;
    ELSE pts := 1;
    END IF;

    UPDATE public.event_candidates
    SET rank = CASE WHEN current_rank <= 3 THEN current_rank ELSE NULL END,
        points_awarded = pts
    WHERE event_id = p_event_id AND candidate_id = rec.candidate_id;

    current_rank := current_rank + 1;
  END LOOP;

  -- Recalculate Team Totals
  UPDATE public.teams t
  SET total_points = (
    SELECT COALESCE(SUM(ec.points_awarded), 0)
    FROM public.event_candidates ec
    JOIN public.candidates c ON ec.candidate_id = c.id
    WHERE c.team_id = t.id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 02_full_schema.sql

-- Migration: 02_full_schema.sql
-- File: supabase/migrations/02_full_schema.sql

-- 1. Custom Types & Enums
DO $$ BEGIN
    CREATE TYPE event_status AS ENUM ('pending', 'live', 'completed');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE checkin_status AS ENUM ('pending', 'checked_in');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE event_bucket AS ENUM ('HI_ZONE_CAMPUS', 'HI_ZONE_INTER', 'D_ZONE', 'P_ZONE', 'GENERAL');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE competition_section AS ENUM ('Hizone', 'Pzone', 'Dzone');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE cert_type AS ENUM ('first_place', 'second_place', 'third_place', 'participation');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE prize_status AS ENUM ('Pending', 'Achieved', 'Claimed');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- 2. Teams Table
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  house_code TEXT NOT NULL,
  passcode TEXT NOT NULL,
  team_index INT NOT NULL DEFAULT 1,
  color_hex TEXT NOT NULL DEFAULT '#3B82F6',
  logo_symbol TEXT DEFAULT '🦅',
  logo_url TEXT,
  zone TEXT NOT NULL DEFAULT 'HI_ZONE',
  participating_zones TEXT[] NOT NULL DEFAULT '{}',
  zone_points JSONB NOT NULL DEFAULT '{"HI_ZONE_CAMPUS":0,"HI_ZONE_INTER":0,"D_ZONE":0,"P_ZONE":0}'::jsonb,
  total_points INT NOT NULL DEFAULT 0,
  gold_count INT NOT NULL DEFAULT 0,
  silver_count INT NOT NULL DEFAULT 0,
  bronze_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Candidates Master Table
CREATE TABLE IF NOT EXISTS public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_no TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE,
  team_name TEXT,
  team_color TEXT,
  class_grade TEXT,
  qr_hash TEXT UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  total_points INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Events Table
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General Art',
  bucket event_bucket NOT NULL DEFAULT 'HI_ZONE_CAMPUS',
  venue TEXT NOT NULL,
  scheduled_time TIMESTAMPTZ NOT NULL,
  max_judges INT NOT NULL DEFAULT 3,
  status event_status NOT NULL DEFAULT 'pending',
  enrolled_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Event Candidates Table (Includes Smart Chest Number format COG4032 and Section)
CREATE TABLE IF NOT EXISTS public.event_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  candidate_id TEXT,
  candidate_name TEXT NOT NULL,
  registration_no TEXT DEFAULT '',
  team_name TEXT NOT NULL,
  team_color TEXT NOT NULL DEFAULT '#3B82F6',
  checkin_status checkin_status NOT NULL DEFAULT 'pending',
  checked_in_at TIMESTAMPTZ,
  rank INT CHECK (rank IN (1, 2, 3)),
  points_awarded INT NOT NULL DEFAULT 0,
  avg_score NUMERIC(5, 2),
  chest_number TEXT NOT NULL,
  section competition_section NOT NULL DEFAULT 'Hizone',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Prize Claims Table
CREATE TABLE IF NOT EXISTS public.prize_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id TEXT,
  candidate_name TEXT NOT NULL,
  chest_number TEXT NOT NULL DEFAULT 'COG4011',
  team_name TEXT NOT NULL,
  team_color TEXT NOT NULL DEFAULT '#3B82F6',
  total_points INT NOT NULL DEFAULT 0,
  prize_tier TEXT NOT NULL,
  status prize_status NOT NULL DEFAULT 'Pending',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Realtime Publication Setup
ALTER PUBLICATION supabase_realtime ADD TABLE public.event_candidates;
ALTER PUBLICATION supabase_realtime ADD TABLE public.teams;
ALTER PUBLICATION supabase_realtime ADD TABLE public.events;

-- 8. Row Level Security Policies
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read teams" ON public.teams FOR SELECT USING (true);
CREATE POLICY "Public read candidates" ON public.candidates FOR SELECT USING (true);
CREATE POLICY "Public read events" ON public.events FOR SELECT USING (true);
CREATE POLICY "Public read event_candidates" ON public.event_candidates FOR SELECT USING (true);
CREATE POLICY "Public insert event_candidates" ON public.event_candidates FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update event_candidates" ON public.event_candidates FOR UPDATE USING (true);
CREATE POLICY "Public delete event_candidates" ON public.event_candidates FOR DELETE USING (true);
CREATE POLICY "Public read prize_claims" ON public.prize_claims FOR SELECT USING (true);
CREATE POLICY "Public write prize_claims" ON public.prize_claims FOR ALL USING (true);

-- 03_add_results_scoring_and_publication_columns.sql

-- Migration: Add Results Scoring, Evaluation, and Publication Columns
-- File: supabase/migrations/03_add_results_scoring_and_publication_columns.sql

-- 1. Update events table with publication & group event fields
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS publication_status TEXT DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS is_group_event BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS group_size INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS event_type TEXT DEFAULT 'Individual',
  ADD COLUMN IF NOT EXISTS participant_count INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS bucket TEXT DEFAULT 'HI_ZONE_CAMPUS';

-- 2. Update event_candidates table with raw scores, grades, positions, and points
ALTER TABLE public.event_candidates
  ADD COLUMN IF NOT EXISTS raw_judge_score NUMERIC(5, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS admin_override_score NUMERIC(5, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS publication_status TEXT DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS grade TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS grade_points NUMERIC(6, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS position_points NUMERIC(6, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_calculated_points NUMERIC(6, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS marks_out_of_100 NUMERIC(5, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS avg_score NUMERIC(5, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS section TEXT DEFAULT NULL;

-- 3. Relax old check constraints if needed
DO $$
BEGIN
    ALTER TABLE public.event_candidates DROP CONSTRAINT IF EXISTS event_candidates_rank_check;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- 04_seed_official_campus_fest_events.sql

-- Migration 04: Add event_type & max_per_team columns and insert official Campus Fest (Hi Zone) 40 Malayalam Events

-- 1. Ensure dedicated columns exist in public.events table
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS event_type text DEFAULT 'Individual';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS max_per_team integer DEFAULT 2;

-- 2. Clear dummy / old events (optional clean slate)
TRUNCATE TABLE public.events CASCADE;

-- 3. Insert Official 40 Malayalam Events (14 Stage + 26 Off-Stage)
INSERT INTO public.events (id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, event_type, max_per_team) VALUES
-- Stage Events (14)
(gen_random_uuid(), 'ഖിറാഅത്ത്', 'Stage', 'HI_ZONE_CAMPUS', 'Main Auditorium', '2026-08-12 09:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'സ്വർഫ് ടെസ്റ്റ്', 'Stage', 'HI_ZONE_CAMPUS', 'Hall A', '2026-08-12 09:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'ഫിക്വസ്റ്റ്', 'Stage', 'HI_ZONE_CAMPUS', 'Hall B', '2026-08-12 10:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'ഹിഫ്ളുൽ മുതൂൻ', 'Stage', 'HI_ZONE_CAMPUS', 'Main Auditorium', '2026-08-12 10:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പ്രസംഗം മലയാളം', 'Stage', 'HI_ZONE_CAMPUS', 'Stage 1', '2026-08-12 11:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പ്രസംഗം ഇംഗ്ലീഷ്', 'Stage', 'HI_ZONE_CAMPUS', 'Stage 2', '2026-08-12 11:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പ്രസംഗം അറബി', 'Stage', 'HI_ZONE_CAMPUS', 'Stage 1', '2026-08-12 12:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പോഡ്കാസ്റ്റ്', 'Stage', 'HI_ZONE_CAMPUS', 'Media Studio', '2026-08-12 14:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'മാപ്പിളപ്പാട്ട്', 'Stage', 'HI_ZONE_CAMPUS', 'Main Stage', '2026-08-12 14:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'മദ്ഹ് ഗാനം', 'Stage', 'HI_ZONE_CAMPUS', 'Main Stage', '2026-08-12 15:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'സംഘഗാനം', 'Stage', 'HI_ZONE_CAMPUS', 'Main Stage', '2026-08-12 15:30:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'ഖവാലി', 'Stage', 'HI_ZONE_CAMPUS', 'Open Amphitheatre', '2026-08-12 16:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'ക്വിസ്സ്', 'Stage', 'HI_ZONE_CAMPUS', 'Seminar Hall', '2026-08-12 16:30:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'മൗലിദ് വിസ്റ്റ', 'Stage', 'HI_ZONE_CAMPUS', 'Main Stage', '2026-08-12 17:00:00+00', 3, 'pending', 0, 'Group', 1),

-- Off-Stage Events (26)
(gen_random_uuid(), 'ഉപന്യാസം', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 1', '2026-08-13 09:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'ആർട്ടിക്കിൾ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 2', '2026-08-13 09:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'മഖാല', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 1', '2026-08-13 09:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'വിവർത്തനം (അറബി-മലയാളം)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Translation Lab', '2026-08-13 10:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'വിവർത്തനം (ഇംഗ്ലീഷ്-മലയാളം)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Translation Lab', '2026-08-13 10:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'കവിതാ രചന മലയാളം', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Creative Studio', '2026-08-13 11:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'കഥാ രചന മലയാളം', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Creative Studio', '2026-08-13 11:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'ഇൻതിബാഖ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 2', '2026-08-13 12:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'മുദ്രാവാക്യ രചന', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 1', '2026-08-13 13:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'പിക് തോട്ട് (മലയാളം)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Art Studio', '2026-08-13 13:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'സോഷ്യൽ ട്വീറ്റ് (മലയാളം)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Digital Media Lab', '2026-08-13 14:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'കലിഗ്രഫി', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Calligraphy Studio', '2026-08-13 14:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'സ്പോട്ട് മാഗസിൻ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Publication Workshop', '2026-08-13 15:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'ഹിവാർ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Discussion Room A', '2026-08-13 15:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'പെൻസിൽ ഡ്രോയിങ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Fine Arts Studio', '2026-08-13 16:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'ബുക് ടെസ്റ്റ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Library Hall', '2026-08-13 16:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പോസ്റ്റർ ഡിസൈനിംഗ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Design Studio', '2026-08-14 09:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'ഫീച്ചർ റൈറ്റിംഗ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Journalism Lab', '2026-08-14 09:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'കൊളാഷ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Craft Center', '2026-08-14 10:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'വോളി വേഡ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Linguistics Room', '2026-08-14 10:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'ആഡ് ക്രിയേഷൻ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Media Studio', '2026-08-14 11:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'ഇ-പോസ്റ്റർ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Computer Lab 1', '2026-08-14 11:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'റീൽ മേക്കിംഗ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Digital Studio', '2026-08-14 12:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'എക്കോ ക്വസ്റ്റ് ഇംഗ്ലീഷ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Seminar Room 2', '2026-08-14 14:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'കവിത റിവ്യൂ (ഇംഗ്ലീഷ്)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Room 3', '2026-08-14 14:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'ഇംലാഅ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Calligraphy Room', '2026-08-14 15:00:00+00', 3, 'pending', 0, 'Individual', 2);

-- 05_add_blind_judging_secret_code.sql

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

-- 06_fix_event_candidates_rls_and_permissions.sql

-- Migration: 06_fix_event_candidates_rls_and_permissions.sql
-- Purpose: Ensure secret_code column exists for Blind Judging anonymity in event_candidates,
-- and set up complete Row Level Security (RLS) policies & full table permissions.

-- 1. Ensure secret_code column exists on public.event_candidates table
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS secret_code TEXT;

-- 2. Backfill existing records to assign sequential secret_code per event if null
WITH ranked_candidates AS (
  SELECT id, event_id,
    'Code ' || chr(65 + ((ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY created_at, id) - 1) % 26)) AS generated_code
  FROM public.event_candidates
)
UPDATE public.event_candidates ec
SET secret_code = rc.generated_code
FROM ranked_candidates rc
WHERE ec.id = rc.id AND (ec.secret_code IS NULL OR ec.secret_code = '');

-- 3. Enable Row Level Security on all core tables
ALTER TABLE public.event_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_claims ENABLE ROW LEVEL SECURITY;

-- 4. Drop existing policies to prevent conflicts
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

-- 5. Create explicit RLS policies for event_candidates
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

-- 6. Create explicit RLS policies for candidates table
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

-- 7. Create explicit RLS policies for events table
CREATE POLICY "Public read events" 
  ON public.events 
  FOR SELECT 
  USING (true);

CREATE POLICY "Public update events" 
  ON public.events 
  FOR UPDATE 
  USING (true);

-- 8. Grant full table access to default Supabase roles (anon, authenticated, service_role)
GRANT ALL ON public.event_candidates TO anon, authenticated, service_role;
GRANT ALL ON public.candidates TO anon, authenticated, service_role;
GRANT ALL ON public.events TO anon, authenticated, service_role;
GRANT ALL ON public.teams TO anon, authenticated, service_role;
GRANT ALL ON public.prize_claims TO anon, authenticated, service_role;

-- 9. Ensure realtime publication includes event_candidates, candidates, events, teams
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

-- 07_add_multi_judge_scores.sql

-- Migration 07: Add multi-judge independent scoring columns and final mark to public.event_candidates
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS mark_judge_1 NUMERIC;
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS mark_judge_2 NUMERIC;
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS mark_judge_3 NUMERIC;
ALTER TABLE public.event_candidates ADD COLUMN IF NOT EXISTS final_mark NUMERIC;

-- 08_add_event_judge_locks.sql

-- Migration 08: Add locked_judges column to events for real-time tablet slot locking
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS locked_judges JSONB DEFAULT '[]'::jsonb;

-- 09_add_judge_status_and_defaults.sql

-- Migration 09: Add judge_status JSONB column to events table for real-time slot tracking and lock status
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS judge_status JSONB DEFAULT '{}'::jsonb;

-- Ensure max_judges defaults to 1 for new evaluations if not set
UPDATE public.events SET max_judges = 1 WHERE max_judges IS NULL OR max_judges > 3;

-- 10_reset_max_judges_to_1.sql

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

-- 11_add_system_settings_to_realtime.sql

-- Migration 11: Enable Realtime Postgres Changes for system_settings table
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.system_settings;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Set replica identity to full so old and new rows are broadcast properly
ALTER TABLE public.system_settings REPLICA IDENTITY FULL;

-- 12_truncate_and_reset_prize_claims.sql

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

-- 13_add_absent_to_checkin_status.sql

-- Migration 13: Add 'absent' to checkin_status enum if not already present
DO $$
BEGIN
  ALTER TYPE checkin_status ADD VALUE IF NOT EXISTS 'absent';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 14_add_schedule_fields_to_events.sql

-- Migration 14: Add start_time, end_time, and venue_name columns to events table for Schedule Manager & Clash Detection
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS start_time TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS end_time TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS venue_name TEXT;

-- Helpful index for timetable range lookups
CREATE INDEX IF NOT EXISTS idx_events_start_end ON public.events(start_time, end_time);

-- 15_create_media_assets_table.sql

-- Migration 15: Create media_assets table and RLS policies for Festival Media Crew
-- Stores uploaded festival photos, captions, and attribution

CREATE TABLE IF NOT EXISTS public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_url TEXT NOT NULL,
  caption TEXT,
  uploaded_by TEXT DEFAULT 'Media Team',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for ordering by recency
CREATE INDEX IF NOT EXISTS idx_media_assets_created_at ON public.media_assets(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;

-- 1. Allow public / anon read access so photos can be displayed
CREATE POLICY "Allow public read access to media_assets"
ON public.media_assets FOR SELECT
USING (true);

-- 2. Allow insert for authenticated users and anon media crew
CREATE POLICY "Allow public and authenticated insert to media_assets"
ON public.media_assets FOR INSERT
WITH CHECK (true);

-- 3. Allow delete for authenticated users and anon media crew
CREATE POLICY "Allow public and authenticated delete to media_assets"
ON public.media_assets FOR DELETE
USING (true);

-- 16_create_admin_logs_table.sql

-- Migration 16: Create admin_logs table for Admin Activity Audit Trail
-- Tracks all administrative actions across the platform

CREATE TABLE IF NOT EXISTS public.admin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_type TEXT NOT NULL,
  description TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  admin_user_id TEXT DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for ordering chronologically (newest first)
CREATE INDEX IF NOT EXISTS idx_admin_logs_created_at ON public.admin_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_logs_action_type ON public.admin_logs(action_type);

-- Enable Row Level Security
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;

-- 1. Allow public / anon read access so logs can be displayed in Admin Drawer
CREATE POLICY "Allow public read access to admin_logs"
ON public.admin_logs FOR SELECT
USING (true);

-- 2. Allow insert for authenticated and anon official admins
CREATE POLICY "Allow public insert to admin_logs"
ON public.admin_logs FOR INSERT
WITH CHECK (true);

-- 3. Allow delete for clearing log history
CREATE POLICY "Allow public delete to admin_logs"
ON public.admin_logs FOR DELETE
USING (true);

-- Add admin_logs to Supabase Realtime publication if publication exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_logs;
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 17_festival_media_storage_and_table_rls.sql

-- ============================================================================
-- Migration 17: Storage & Database RLS Policies for festival_media and media_assets
-- ============================================================================
-- Fixes: StorageApiError: new row violates row-level security policy
-- Enables public/anon upload, update, delete, and read on 'festival_media' bucket
-- and the 'media_assets' database table.

-- ============================================================================
-- 1. STORAGE BUCKET: festival_media & storage.objects POLICIES
-- ============================================================================

-- Ensure the festival_media bucket exists, is public, and accepts standard images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'festival_media',
  'festival_media',
  true,
  52428800, -- 50 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE SET 
  public = true,
  file_size_limit = 52428800;

-- Drop any conflicting legacy policies on storage.objects for festival_media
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

-- Note: storage.objects already has RLS enabled by default by Supabase.
-- DO NOT run 'ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;' because storage.objects
-- is owned by 'supabase_storage_admin', which causes Postgres ERROR 42501.

-- Policy A: Allow anyone (anon + authenticated) to SELECT objects from festival_media
CREATE POLICY "Allow public select on festival_media"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'festival_media');

-- Policy B: Allow anyone (anon + authenticated) to INSERT objects into festival_media
CREATE POLICY "Allow public insert on festival_media"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'festival_media');

-- Policy C: Allow anyone (anon + authenticated) to UPDATE objects in festival_media
CREATE POLICY "Allow public update on festival_media"
ON storage.objects FOR UPDATE
TO public
USING (bucket_id = 'festival_media')
WITH CHECK (bucket_id = 'festival_media');

-- Policy D: Allow anyone (anon + authenticated) to DELETE objects from festival_media
CREATE POLICY "Allow public delete on festival_media"
ON storage.objects FOR DELETE
TO public
USING (bucket_id = 'festival_media');


-- ============================================================================
-- 2. DATABASE TABLE: public.media_assets & RLS POLICIES
-- ============================================================================

-- Create table public.media_assets if not already present
CREATE TABLE IF NOT EXISTS public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_url TEXT NOT NULL,
  caption TEXT,
  uploaded_by TEXT DEFAULT 'Media Team',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index on created_at for fast descending gallery queries
CREATE INDEX IF NOT EXISTS idx_media_assets_created_at ON public.media_assets(created_at DESC);

-- Enable Row Level Security on public.media_assets
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;

-- Drop any conflicting legacy policies on public.media_assets
DROP POLICY IF EXISTS "Allow public select on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public insert on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public update on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public delete on media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public read access to media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public and authenticated insert to media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public and authenticated update to media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Allow public and authenticated delete to media_assets" ON public.media_assets;

-- Policy 1: Allow public/anon to SELECT records
CREATE POLICY "Allow public select on media_assets"
ON public.media_assets FOR SELECT
TO public
USING (true);

-- Policy 2: Allow public/anon to INSERT records
CREATE POLICY "Allow public insert on media_assets"
ON public.media_assets FOR INSERT
TO public
WITH CHECK (true);

-- Policy 3: Allow public/anon to UPDATE records
CREATE POLICY "Allow public update on media_assets"
ON public.media_assets FOR UPDATE
TO public
USING (true)
WITH CHECK (true);

-- Policy 4: Allow public/anon to DELETE records
CREATE POLICY "Allow public delete on media_assets"
ON public.media_assets FOR DELETE
TO public
USING (true);

-- Grant schema table permissions to anon, authenticated, and service_role
GRANT ALL ON TABLE public.media_assets TO anon, authenticated, service_role;

-- 18_add_attendance_finalized_to_events.sql

-- Migration 18: Add attendance_finalized and attendance_finalized_at columns to events table
ALTER TABLE events ADD COLUMN IF NOT EXISTS attendance_finalized BOOLEAN DEFAULT FALSE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS attendance_finalized_at TIMESTAMPTZ DEFAULT NULL;

-- Also ensure 'absent' value is present in checkin_status enum
DO $$
BEGIN
  ALTER TYPE checkin_status ADD VALUE IF NOT EXISTS 'absent';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 19_add_is_announced_to_events.sql

-- Migration 19: Add is_announced and announced_at columns to events table
-- File: supabase/migrations/19_add_is_announced_to_events.sql

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_announced BOOLEAN DEFAULT FALSE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS announced_at TIMESTAMPTZ DEFAULT NULL;

-- Optional index for quick filtering of announced vs pending events
CREATE INDEX IF NOT EXISTS idx_events_is_announced ON public.events (is_announced);

-- 20_enforce_secret_code_null_until_checked_in.sql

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

-- 21_add_candidate_profile_and_social_fields.sql

﻿-- ============================================================================
-- Migration 21: Add Candidate Profile & Social Links Fields
-- ============================================================================
-- Enables candidates to personalize their profile with a bio and social links
-- (Instagram, LinkedIn, Portfolio/Website, GitHub, Twitter/X) for their public profile.

ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS instagram_url TEXT,
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT,
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT,
  ADD COLUMN IF NOT EXISTS github_url TEXT,
  ADD COLUMN IF NOT EXISTS twitter_url TEXT;

COMMENT ON COLUMN public.candidates.bio IS 'Personal bio or introduction for public candidate profile';
COMMENT ON COLUMN public.candidates.instagram_url IS 'Instagram profile URL or handle';
COMMENT ON COLUMN public.candidates.linkedin_url IS 'LinkedIn profile URL';
COMMENT ON COLUMN public.candidates.portfolio_url IS 'Personal portfolio or website URL';
COMMENT ON COLUMN public.candidates.github_url IS 'GitHub profile URL';
COMMENT ON COLUMN public.candidates.twitter_url IS 'Twitter or X profile URL';

-- 22_enable_rls_on_candidates_and_event_candidates.sql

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

-- 23_hardened_rls.sql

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

