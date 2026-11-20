-- Migration 28: Add publication, archive, and display ordering controls to media_assets table
--
-- Objectives:
-- 1. Support selective publication (is_published) so only approved photographs appear on the public gallery.
-- 2. Support non-destructive archival (is_archived) so historical/legacy photographs are preserved indefinitely
--    without deletion, remaining accessible to administrators in the Historical Archive view.
-- 3. Support custom display ordering (display_order) for curated presentation order.
-- 4. Transition all existing historical photographs to is_archived = true and is_published = false
--    so the new public gallery starts completely fresh without destroying historical data.

-- Step 1: Add is_published column (defaults to true for subsequent new uploads)
ALTER TABLE public.media_assets
ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT true;

-- Step 2: Add is_archived column (defaults to false for subsequent new uploads)
ALTER TABLE public.media_assets
ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false;

-- Step 3: Add display_order column (defaults to 0)
ALTER TABLE public.media_assets
ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

-- Step 4: Add descriptive comments
COMMENT ON COLUMN public.media_assets.is_published IS 'Whether the photograph is visible in the public gallery. Defaults to true for new uploads.';
COMMENT ON COLUMN public.media_assets.is_archived IS 'Whether the photograph is archived / historical. Preserved indefinitely but excluded from active public gallery.';
COMMENT ON COLUMN public.media_assets.display_order IS 'Custom sort position in public gallery (ascending). Default 0.';

-- Step 5: Indexes for high-performance public filtering and ordering
CREATE INDEX IF NOT EXISTS idx_media_assets_publication_status
ON public.media_assets (is_published, is_archived, display_order ASC, created_at DESC);

-- Step 6: Non-destructive historical preservation:
-- Mark existing legacy records in the table as archived and unpublished.
-- This ensures existing photos remain 100% intact with their original IDs and files,
-- while the public gallery starts fresh.
UPDATE public.media_assets
SET is_archived = true, is_published = false
WHERE is_archived = false;
