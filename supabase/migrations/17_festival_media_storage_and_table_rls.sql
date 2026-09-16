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
