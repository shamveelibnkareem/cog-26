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
