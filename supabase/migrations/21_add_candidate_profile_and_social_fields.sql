-- ============================================================================
-- Migration 21: Add Candidate Profile & Social Links Fields
-- ============================================================================
-- Enables candidates to personalize their profile with a bio and social links
-- (Instagram, LinkedIn, Portfolio/Website, GitHub, Twitter/X) for their public profile.

ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS instagram_url TEXT,
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT,
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT,
  ADD COLUMN IF NOT EXISTS github_url TEXT,
  ADD COLUMN IF NOT EXISTS twitter_url TEXT;

COMMENT ON COLUMN public.candidates.bio IS 'Personal bio or introduction for public candidate profile';
COMMENT ON COLUMN public.candidates.instagram_url IS 'Instagram profile URL or handle';
COMMENT ON COLUMN public.candidates.linkedin_url IS 'LinkedIn profile URL';
COMMENT ON COLUMN public.candidates.portfolio_url IS 'Personal portfolio or website URL';
COMMENT ON COLUMN public.candidates.github_url IS 'GitHub profile URL';
COMMENT ON COLUMN public.candidates.twitter_url IS 'Twitter or X profile URL';
