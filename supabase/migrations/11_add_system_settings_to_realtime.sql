-- Migration 11: Enable Realtime Postgres Changes for system_settings table
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.system_settings;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Set replica identity to full so old and new rows are broadcast properly
ALTER TABLE public.system_settings REPLICA IDENTITY FULL;
