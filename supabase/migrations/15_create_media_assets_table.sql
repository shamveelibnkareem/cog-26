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
