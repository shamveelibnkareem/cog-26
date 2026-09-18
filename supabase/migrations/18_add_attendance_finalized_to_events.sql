-- Migration 18: Add attendance_finalized and attendance_finalized_at columns to events table
ALTER TABLE events ADD COLUMN IF NOT EXISTS attendance_finalized BOOLEAN DEFAULT FALSE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS attendance_finalized_at TIMESTAMPTZ DEFAULT NULL;

-- Also ensure 'absent' value is present in checkin_status enum
DO $$
BEGIN
  ALTER TYPE checkin_status ADD VALUE IF NOT EXISTS 'absent';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
