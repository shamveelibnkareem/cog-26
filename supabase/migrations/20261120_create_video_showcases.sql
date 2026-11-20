-- Cognizium 2026: Video Showcases Table & RLS Policies
-- Target table for "Beyond the Frame" (16:9 YouTube) and "Moments in Motion" (9:16 Reels/Shorts)

create table if not exists public.video_showcases (
  id text primary key,
  platform text not null check (platform in ('youtube', 'instagram', 'other')),
  media_type text not null check (media_type in ('video', 'reel', 'short')),
  original_url text not null,
  platform_id text not null,
  destination text not null check (destination in ('beyond_the_frame', 'moments_in_motion')),
  title text not null,
  description text,
  thumbnail_url text not null default '',
  channel_name text,
  is_featured boolean not null default false,
  display_order integer not null default 0,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indices for rapid public filtering & sorting
create index if not exists idx_video_showcases_destination_status 
  on public.video_showcases (destination, status, display_order);

create index if not exists idx_video_showcases_platform_id 
  on public.video_showcases (platform, platform_id);

-- Enable Row Level Security
alter table public.video_showcases enable row level security;

-- Policy: Public read access for published showcase items
drop policy if exists "Public can read published video showcases" on public.video_showcases;
create policy "Public can read published video showcases" 
  on public.video_showcases 
  for select 
  using (status = 'published');

-- Policy: Full access for service role and administrative queries
drop policy if exists "Full access for service role on video showcases" on public.video_showcases;
create policy "Full access for service role on video showcases" 
  on public.video_showcases 
  for all 
  using (true) 
  with check (true);

-- Updated at trigger function
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_video_showcases_updated_at on public.video_showcases;
create trigger set_video_showcases_updated_at
  before update on public.video_showcases
  for each row
  execute function public.handle_updated_at();
