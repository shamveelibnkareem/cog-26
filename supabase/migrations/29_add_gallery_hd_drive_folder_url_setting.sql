-- Migration 29: Add Centralized Supabase Gallery Google Drive HD Folder URL Setting
--
-- Objective:
-- Replace per-photo Google Drive HD file links with a single centrally managed Google Drive
-- folder URL shared across all Supabase Gallery photographs.
--
-- Configuration Key:
-- 'gallery_hd_drive_folder_url' in public.system_settings table.
--
-- Security & Access:
-- - Public Read: Allowed via safe RLS policy for 'gallery_hd_drive_folder_url'
-- - Public Write/Update: Strictly Revoked (Mutations handled only by authorized admin/media Server Actions via service_role)
-- - Isolation: Completely isolates Supabase Gallery from Festize Gallery. Existing hd_drive_url columns remain untouched.

-- Step 1: Ensure system_settings table exists
CREATE TABLE IF NOT EXISTS public.system_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Step 2: Seed default empty setting if not present
INSERT INTO public.system_settings (setting_key, setting_value, updated_at)
VALUES ('gallery_hd_drive_folder_url', '', NOW())
ON CONFLICT (setting_key) DO NOTHING;

-- Step 3: Enable RLS on system_settings if not already enabled
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Step 4: Ensure public SELECT permission is granted on system_settings
GRANT SELECT ON public.system_settings TO anon, authenticated;

-- Step 5: Create safe public read RLS policy specifically for the gallery HD folder URL
DROP POLICY IF EXISTS "public_read_gallery_hd_drive_folder_url" ON public.system_settings;
CREATE POLICY "public_read_gallery_hd_drive_folder_url"
  ON public.system_settings
  FOR SELECT
  TO public
  USING (setting_key = 'gallery_hd_drive_folder_url');

-- Step 6: Revoke direct client mutation permissions to guarantee admin-only server action updates
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.system_settings FROM anon, authenticated, public;

COMMENT ON TABLE public.system_settings IS 'Global system and section configuration store for Cognizium 2026';
