-- Migration 14: Add start_time, end_time, and venue_name columns to events table for Schedule Manager & Clash Detection
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS start_time TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS end_time TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS venue_name TEXT;

-- Helpful index for timetable range lookups
CREATE INDEX IF NOT EXISTS idx_events_start_end ON public.events(start_time, end_time);
