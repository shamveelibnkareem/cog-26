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
