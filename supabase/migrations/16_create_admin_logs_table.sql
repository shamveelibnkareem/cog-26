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
