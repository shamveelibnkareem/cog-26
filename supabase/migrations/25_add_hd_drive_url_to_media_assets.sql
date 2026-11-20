-- Migration 25: Add hd_drive_url column to media_assets table
-- Supports high-resolution original photograph downloads from Google Drive
-- while maintaining fast WebP previews in Supabase Storage.

ALTER TABLE public.media_assets 
ADD COLUMN IF NOT EXISTS hd_drive_url TEXT NULL;

COMMENT ON COLUMN public.media_assets.hd_drive_url IS 'Optional Google Drive sharing URL for downloading the original high-resolution photograph';

CREATE INDEX IF NOT EXISTS idx_media_assets_hd_drive_url 
ON public.media_assets (hd_drive_url) 
WHERE hd_drive_url IS NOT NULL;
