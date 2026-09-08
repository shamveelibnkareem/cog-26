-- Migration 13: Add 'absent' to checkin_status enum if not already present
DO $$
BEGIN
  ALTER TYPE checkin_status ADD VALUE IF NOT EXISTS 'absent';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
