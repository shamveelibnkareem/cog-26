-- Migration: 27_create_festize_rate_limits.sql
-- Description: Creates persistent distributed rate limiting table and atomic check function for Festize API endpoints
-- Author: Cognizium Core Security Team
-- Date: 2026-11-20

-- 1. Create dedicated rate limits table
CREATE TABLE IF NOT EXISTS public.festize_rate_limits (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 1,
    window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Index on expires_at for efficient automated maintenance and pruning
CREATE INDEX IF NOT EXISTS idx_festize_rate_limits_expires_at 
    ON public.festize_rate_limits (expires_at);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.festize_rate_limits ENABLE ROW LEVEL SECURITY;

-- Note: Zero public policies granted. Anonymous access is strictly prohibited.
-- All operations occur server-side using service_role credentials.

-- 4. Atomic PostgreSQL rate limiting function (concurrency-safe sliding/fixed window)
CREATE OR REPLACE FUNCTION public.check_rate_limit(
    p_key TEXT,
    p_max_requests INT,
    p_window_seconds INT
)
RETURNS TABLE (
    allowed BOOLEAN,
    current_count INT,
    remaining INT,
    retry_after INT,
    reset_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_now TIMESTAMPTZ := now();
    v_expires_at TIMESTAMPTZ;
    v_count INT;
    v_window_start TIMESTAMPTZ;
BEGIN
    -- Atomic insert or update with PostgreSQL row-level lock
    INSERT INTO public.festize_rate_limits (key, count, window_start, expires_at, updated_at)
    VALUES (
        p_key,
        1,
        v_now,
        v_now + (p_window_seconds || ' seconds')::INTERVAL,
        v_now
    )
    ON CONFLICT (key) DO UPDATE
    SET
        -- Reset window and count if existing window has expired
        count = CASE
            WHEN public.festize_rate_limits.expires_at <= v_now THEN 1
            ELSE public.festize_rate_limits.count + 1
        END,
        window_start = CASE
            WHEN public.festize_rate_limits.expires_at <= v_now THEN v_now
            ELSE public.festize_rate_limits.window_start
        END,
        expires_at = CASE
            WHEN public.festize_rate_limits.expires_at <= v_now THEN v_now + (p_window_seconds || ' seconds')::INTERVAL
            ELSE public.festize_rate_limits.expires_at
        END,
        updated_at = v_now
    RETURNING public.festize_rate_limits.count, public.festize_rate_limits.expires_at
    INTO v_count, v_expires_at;

    -- Return evaluation
    IF v_count <= p_max_requests THEN
        RETURN QUERY SELECT
            TRUE AS allowed,
            v_count AS current_count,
            (p_max_requests - v_count) AS remaining,
            0 AS retry_after,
            v_expires_at AS reset_at;
    ELSE
        RETURN QUERY SELECT
            FALSE AS allowed,
            v_count AS current_count,
            0 AS remaining,
            GREATEST(1, EXTRACT(EPOCH FROM (v_expires_at - v_now))::INT) AS retry_after,
            v_expires_at AS reset_at;
    END IF;
END;
$$;

-- 5. Maintenance cleanup function to prune expired rate limit records older than 1 hour
CREATE OR REPLACE FUNCTION public.cleanup_expired_rate_limits()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    deleted_count INT;
BEGIN
    DELETE FROM public.festize_rate_limits
    WHERE expires_at < now() - INTERVAL '1 hour';
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$;
