-- Migration 04: Add event_type & max_per_team columns and insert official Campus Fest (Hi Zone) 40 Malayalam Events

-- 1. Ensure dedicated columns exist in public.events table
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS event_type text DEFAULT 'Individual';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS max_per_team integer DEFAULT 2;

-- 2. Clear dummy / old events (optional clean slate)
TRUNCATE TABLE public.events CASCADE;

-- 3. Insert Official 40 Malayalam Events (14 Stage + 26 Off-Stage)
INSERT INTO public.events (id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, event_type, max_per_team) VALUES
-- Stage Events (14)
(gen_random_uuid(), 'ഖിറാഅത്ത്', 'Stage', 'HI_ZONE_CAMPUS', 'Main Auditorium', '2026-08-12 09:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'സ്വർഫ് ടെസ്റ്റ്', 'Stage', 'HI_ZONE_CAMPUS', 'Hall A', '2026-08-12 09:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'ഫിക്വസ്റ്റ്', 'Stage', 'HI_ZONE_CAMPUS', 'Hall B', '2026-08-12 10:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'ഹിഫ്ളുൽ മുതൂൻ', 'Stage', 'HI_ZONE_CAMPUS', 'Main Auditorium', '2026-08-12 10:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പ്രസംഗം മലയാളം', 'Stage', 'HI_ZONE_CAMPUS', 'Stage 1', '2026-08-12 11:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പ്രസംഗം ഇംഗ്ലീഷ്', 'Stage', 'HI_ZONE_CAMPUS', 'Stage 2', '2026-08-12 11:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പ്രസംഗം അറബി', 'Stage', 'HI_ZONE_CAMPUS', 'Stage 1', '2026-08-12 12:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പോഡ്കാസ്റ്റ്', 'Stage', 'HI_ZONE_CAMPUS', 'Media Studio', '2026-08-12 14:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'മാപ്പിളപ്പാട്ട്', 'Stage', 'HI_ZONE_CAMPUS', 'Main Stage', '2026-08-12 14:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'മദ്ഹ് ഗാനം', 'Stage', 'HI_ZONE_CAMPUS', 'Main Stage', '2026-08-12 15:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'സംഘഗാനം', 'Stage', 'HI_ZONE_CAMPUS', 'Main Stage', '2026-08-12 15:30:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'ഖവാലി', 'Stage', 'HI_ZONE_CAMPUS', 'Open Amphitheatre', '2026-08-12 16:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'ക്വിസ്സ്', 'Stage', 'HI_ZONE_CAMPUS', 'Seminar Hall', '2026-08-12 16:30:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'മൗലിദ് വിസ്റ്റ', 'Stage', 'HI_ZONE_CAMPUS', 'Main Stage', '2026-08-12 17:00:00+00', 3, 'pending', 0, 'Group', 1),

-- Off-Stage Events (26)
(gen_random_uuid(), 'ഉപന്യാസം', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 1', '2026-08-13 09:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'ആർട്ടിക്കിൾ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 2', '2026-08-13 09:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'മഖാല', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 1', '2026-08-13 09:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'വിവർത്തനം (അറബി-മലയാളം)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Translation Lab', '2026-08-13 10:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'വിവർത്തനം (ഇംഗ്ലീഷ്-മലയാളം)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Translation Lab', '2026-08-13 10:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'കവിതാ രചന മലയാളം', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Creative Studio', '2026-08-13 11:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'കഥാ രചന മലയാളം', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Creative Studio', '2026-08-13 11:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'ഇൻതിബാഖ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 2', '2026-08-13 12:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'മുദ്രാവാക്യ രചന', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Hall 1', '2026-08-13 13:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'പിക് തോട്ട് (മലയാളം)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Art Studio', '2026-08-13 13:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'സോഷ്യൽ ട്വീറ്റ് (മലയാളം)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Digital Media Lab', '2026-08-13 14:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'കലിഗ്രഫി', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Calligraphy Studio', '2026-08-13 14:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'സ്പോട്ട് മാഗസിൻ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Publication Workshop', '2026-08-13 15:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'ഹിവാർ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Discussion Room A', '2026-08-13 15:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'പെൻസിൽ ഡ്രോയിങ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Fine Arts Studio', '2026-08-13 16:00:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'ബുക് ടെസ്റ്റ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Library Hall', '2026-08-13 16:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'പോസ്റ്റർ ഡിസൈനിംഗ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Design Studio', '2026-08-14 09:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'ഫീച്ചർ റൈറ്റിംഗ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Journalism Lab', '2026-08-14 09:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'കൊളാഷ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Craft Center', '2026-08-14 10:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'വോളി വേഡ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Linguistics Room', '2026-08-14 10:30:00+00', 3, 'pending', 0, 'Individual', 3),
(gen_random_uuid(), 'ആഡ് ക്രിയേഷൻ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Media Studio', '2026-08-14 11:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'ഇ-പോസ്റ്റർ', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Computer Lab 1', '2026-08-14 11:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'റീൽ മേക്കിംഗ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Digital Studio', '2026-08-14 12:00:00+00', 3, 'pending', 0, 'Group', 1),
(gen_random_uuid(), 'എക്കോ ക്വസ്റ്റ് ഇംഗ്ലീഷ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Seminar Room 2', '2026-08-14 14:00:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'കവിത റിവ്യൂ (ഇംഗ്ലീഷ്)', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Writing Room 3', '2026-08-14 14:30:00+00', 3, 'pending', 0, 'Individual', 2),
(gen_random_uuid(), 'ഇംലാഅ്', 'Off-Stage', 'HI_ZONE_CAMPUS', 'Calligraphy Room', '2026-08-14 15:00:00+00', 3, 'pending', 0, 'Individual', 2);
