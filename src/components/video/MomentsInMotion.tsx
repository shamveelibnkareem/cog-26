"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import {
  Play,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Instagram,
  Youtube,
  Sparkles,
} from "lucide-react";
import { VideoSectionSettings, VideoShowcaseItem } from "@/lib/types";
import {
  fetchVideoShowcasesAction,
  fetchVideoSectionSettingsAction,
} from "@/app/actions/mediaVideoActions";

interface MomentsInMotionProps {
  initialVideos?: VideoShowcaseItem[];
  initialSettings?: VideoSectionSettings;
}

export function MomentsInMotion({
  initialVideos,
  initialSettings,
}: MomentsInMotionProps) {
  const [videos, setVideos] = useState<VideoShowcaseItem[]>(initialVideos || []);
  const [settings, setSettings] = useState<VideoSectionSettings | null>(
    initialSettings || null
  );
  const [isLoading, setIsLoading] = useState<boolean>(!initialVideos);
  const [hasOverflow, setHasOverflow] = useState<boolean>(false);

  // References for layout, continuous auto-scroll, and pause handling
  const containerRef = useRef<HTMLDivElement>(null);
  const singleTrackRef = useRef<HTMLDivElement>(null);
  const animFrameId = useRef<number | null>(null);
  const singleTrackWidthRef = useRef<number>(0);
  const isPausedRef = useRef<boolean>(false);
  const isVisibleRef = useRef<boolean>(true);
  const isReducedMotionRef = useRef<boolean>(false);
  const resumeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Drag / swipe discrimination (suppress external click when user drags)
  const isDraggingRef = useRef<boolean>(false);
  const startPointerXRef = useRef<number>(0);
  const dragDistanceRef = useRef<number>(0);

  useEffect(() => {
    if (!initialVideos || !initialSettings) {
      loadData();
    }
  }, [initialVideos, initialSettings]);

  // Reduced motion preference detection
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    isReducedMotionRef.current = mediaQuery.matches;

    const handleChange = (e: MediaQueryListEvent) => {
      isReducedMotionRef.current = e.matches;
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  async function loadData() {
    setIsLoading(true);
    try {
      const [vRes, sRes] = await Promise.all([
        fetchVideoShowcasesAction({
          destination: "moments_in_motion",
          status: "published",
        }),
        fetchVideoSectionSettingsAction(),
      ]);

      if (vRes.success && Array.isArray(vRes.data)) {
        setVideos(vRes.data);
      } else {
        setVideos([]);
      }

      if (sRes.success) {
        setSettings(sRes.data);
      }
    } catch {
      setVideos([]);
    } finally {
      setIsLoading(false);
    }
  }

  // Measure container and track width to determine whether overflow auto-scrolling is needed
  const measureOverflow = useCallback(() => {
    if (!containerRef.current || !singleTrackRef.current) return;

    const containerWidth = containerRef.current.clientWidth;
    const trackWidth = singleTrackRef.current.scrollWidth;
    singleTrackWidthRef.current = trackWidth;

    const isMobile = window.innerWidth < 640;
    // On mobile: activate auto-movement if > 2 items and track overflows container
    // On desktop: activate auto-movement if total track width exceeds available container
    const overflowDetected = isMobile
      ? videos.length > 2 && trackWidth > containerWidth
      : trackWidth > containerWidth;

    setHasOverflow(overflowDetected);
  }, [videos.length]);

  useEffect(() => {
    measureOverflow();

    const resizeObserver = new ResizeObserver(() => {
      measureOverflow();
    });

    if (containerRef.current) resizeObserver.observe(containerRef.current);
    if (singleTrackRef.current) resizeObserver.observe(singleTrackRef.current);
    window.addEventListener("resize", measureOverflow);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", measureOverflow);
    };
  }, [measureOverflow, videos]);

  // IntersectionObserver to pause auto-scrolling when section is offscreen
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
      },
      { threshold: 0.05 }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Continuous, seamless horizontal auto-scroll loop via requestAnimationFrame
  useEffect(() => {
    if (!hasOverflow) {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      return;
    }

    let lastTimestamp = performance.now();
    const SCROLL_SPEED_PX_PER_SEC = 35; // Gentle, fluid auto-scroll speed

    const step = (timestamp: number) => {
      const dt = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      const container = containerRef.current;
      const singleWidth = singleTrackWidthRef.current;

      if (
        container &&
        singleWidth > 0 &&
        !isPausedRef.current &&
        isVisibleRef.current &&
        !isReducedMotionRef.current &&
        !isDraggingRef.current
      ) {
        // Move forward smoothly
        container.scrollLeft += SCROLL_SPEED_PX_PER_SEC * dt;

        // Perfectly seamless wrap when Set 1 has fully rolled past
        if (container.scrollLeft >= singleWidth) {
          container.scrollLeft -= singleWidth;
        }
      }

      animFrameId.current = requestAnimationFrame(step);
    };

    animFrameId.current = requestAnimationFrame(step);

    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, [hasOverflow]);

  // Pause & Resume Helpers
  const pauseAutoScroll = () => {
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    isPausedRef.current = true;
  };

  const resumeAutoScrollAfterDelay = (delayMs: number = 1000) => {
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    resumeTimeoutRef.current = setTimeout(() => {
      isPausedRef.current = false;
    }, delayMs);
  };

  // Manual Prev / Next Navigation buttons
  const scrollManual = (direction: "left" | "right") => {
    if (!containerRef.current) return;
    pauseAutoScroll();

    const scrollAmount = 304; // Card width (280px) + gap (24px)
    containerRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });

    resumeAutoScrollAfterDelay(2200);
  };

  // Pointer / Touch Swipe gesture handling
  const handlePointerDown = (e: React.PointerEvent) => {
    startPointerXRef.current = e.clientX;
    dragDistanceRef.current = 0;
    isDraggingRef.current = true;
    pauseAutoScroll();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const currentDist = Math.abs(e.clientX - startPointerXRef.current);
    dragDistanceRef.current = currentDist;
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
    resumeAutoScrollAfterDelay(1500);
  };

  // Suppress accidental navigation if the user was swiping/dragging
  const handleCardClick = (e: React.MouseEvent) => {
    if (dragDistanceRef.current > 8) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // If disabled by administrator in Section Settings, do not render
  if (settings && !settings.moments_in_motion_enabled) {
    return null;
  }

  const subtitle =
    settings?.moments_in_motion_subtitle ||
    "Fast pulses, short clips, and festival energy on the fly.";

  // Render individual Reel Card (reused for primary set and seamless clone set)
  const renderReelCard = (
    item: VideoShowcaseItem,
    isClone: boolean = false,
    keySuffix: string = "primary"
  ) => {
    const isInstagram = item.platform === "instagram";

    return (
      <a
        key={`${item.id}-${keySuffix}`}
        href={item.original_url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleCardClick}
        aria-hidden={isClone ? "true" : undefined}
        tabIndex={isClone ? -1 : 0}
        aria-label={
          isClone
            ? undefined
            : `Watch ${item.title} on ${isInstagram ? "Instagram" : "YouTube"}`
        }
        className="block w-[260px] sm:w-[280px] shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cognizium-gradient-start)] rounded-2xl cursor-pointer select-none transition-transform duration-300 hover:-translate-y-1"
      >
        {/* 1. EXACT EXISTING 9:16 THUMBNAIL CONTAINER */}
        <div className="w-[260px] sm:w-[280px] aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-950 border border-white/[0.12] group-hover:border-white/30 transition-all duration-300 shadow-xl relative flex flex-col justify-between p-4 sm:p-5">
          {/* Background Poster Image or Branded Fallback */}
          {item.thumbnail_url ? (
            <Image
              src={item.thumbnail_url}
              alt={item.title}
              fill
              sizes="(max-width: 640px) 260px, 280px"
              className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-b from-purple-950/80 via-zinc-950 to-black flex items-center justify-center p-6 text-center">
              <div className="space-y-2 opacity-60">
                {isInstagram ? (
                  <Instagram className="w-10 h-10 text-pink-400 mx-auto" />
                ) : (
                  <Youtube className="w-10 h-10 text-red-500 mx-auto" />
                )}
                <p className="text-[0.6875rem] font-mono text-zinc-400">
                  Cognizium 2026
                </p>
              </div>
            </div>
          )}

          {/* Ambient Vignette Overlay (Leaves thumbnail clear; no bottom caption text overlay) */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30 pointer-events-none" />

          {/* Top Platform Badge & External-Link Pill */}
          <div className="relative z-10 flex items-center justify-between">
            {isInstagram ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-600/90 to-pink-600/90 text-white text-[0.6875rem] font-bold shadow-md backdrop-blur-sm">
                <Instagram className="w-3 h-3" />
                <span>Reel</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600/90 text-white text-[0.6875rem] font-bold shadow-md backdrop-blur-sm">
                <Youtube className="w-3 h-3" />
                <span>Short</span>
              </div>
            )}

            <span
              className="w-7 h-7 rounded-full bg-black/60 group-hover:bg-black text-zinc-300 group-hover:text-white border border-white/20 flex items-center justify-center transition-all shadow-sm backdrop-blur-sm group-hover:scale-110"
              title={isInstagram ? "View on Instagram" : "View on YouTube"}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </div>

          {/* Center External Play / Watch Glyph */}
          <div className="relative z-10 my-auto flex items-center justify-center pointer-events-none">
            <div className="w-14 h-14 rounded-full bg-white/20 group-hover:bg-white/30 text-white flex items-center justify-center backdrop-blur-md transition-all duration-300 group-hover:scale-110 ring-2 ring-white/20 shadow-lg">
              <Play className="w-6 h-6 ml-0.5 fill-white" />
            </div>
          </div>

          {/* Bottom Thumbnail Badge: Quick External Link Indicator */}
          <div className="relative z-10 flex justify-end">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 border border-white/15 text-[0.625rem] font-mono text-zinc-300 group-hover:text-white backdrop-blur-sm transition-colors">
              <span>{isInstagram ? "Instagram ↗" : "YouTube ↗"}</span>
            </span>
          </div>
        </div>

        {/* 2. DEDICATED CAPTION AREA OUTSIDE & BELOW THUMBNAIL */}
        <div className="mt-3 sm:mt-3.5 space-y-1 px-1">
          {item.channel_name && (
            <span className="text-[0.6875rem] font-mono text-zinc-400 font-semibold block truncate">
              @{item.channel_name}
            </span>
          )}
          <h4 className="text-sm sm:text-base font-bold text-white group-hover:text-[var(--cognizium-gradient-start)] transition-colors line-clamp-2 leading-snug">
            {item.title}
          </h4>
        </div>
      </a>
    );
  };

  return (
    <section
      id="moments-in-motion"
      className="relative z-10 w-full py-10 sm:py-16 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 font-sans"
      aria-label="Moments in Motion Video Showcase"
    >
      {/* Section Header & Carousel Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-10 lg:mb-14">
        <div className="text-left space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/20 text-purple-300 text-xs font-mono uppercase tracking-widest">
            <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse" />
            <span>9:16 Vertical Energy • Reels & Shorts</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Moments in{" "}
            <span className="text-transparent bg-clip-text bg-[image:var(--cognizium-gradient-linear)]">
              Motion
            </span>
          </h2>
          <p className="text-zinc-400 text-sm sm:text-base font-light leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Desktop Prev / Next Carousel Controls */}
        {videos.length > 0 && (
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => scrollManual("left")}
              aria-label="Scroll clips left"
              className="w-10 h-10 rounded-xl bg-zinc-900/90 border border-white/10 hover:border-white/30 text-white flex items-center justify-center transition-all hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cognizium-gradient-start)]"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollManual("right")}
              aria-label="Scroll clips right"
              className="w-10 h-10 rounded-xl bg-zinc-900/90 border border-white/10 hover:border-white/30 text-white flex items-center justify-center transition-all hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cognizium-gradient-start)]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="flex gap-4 sm:gap-6 overflow-hidden">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="w-[260px] sm:w-[280px] shrink-0 space-y-3"
            >
              <div className="w-[260px] sm:w-[280px] aspect-[9/16] rounded-2xl bg-zinc-900/70 border border-white/[0.08] animate-pulse" />
              <div className="h-4 w-24 bg-zinc-800 rounded animate-pulse" />
              <div className="h-5 w-48 bg-zinc-800 rounded animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && videos.length === 0 && (
        <div className="p-6 sm:p-12 lg:p-16 rounded-2xl bg-zinc-950/60 border border-white/[0.08] text-center space-y-4 max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-pink-400">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-white tracking-tight">
              Vertical Reels Incoming
            </h3>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-md mx-auto">
              Fast-paced backstage moments, stage shorts, and Instagram Reels will be published throughout festival days.
            </p>
          </div>
        </div>
      )}

      {/* Populated Horizontal Carousel */}
      {!isLoading && videos.length > 0 && (
        <div
          ref={containerRef}
          onMouseEnter={pauseAutoScroll}
          onMouseLeave={() => resumeAutoScrollAfterDelay(600)}
          onFocus={pauseAutoScroll}
          onBlur={() => resumeAutoScrollAfterDelay(600)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="relative w-full overflow-x-auto scrollbar-none pb-6 pt-2 -mx-4 px-4 sm:mx-0 sm:px-0"
          style={{
            scrollbarWidth: "none",
            msOverflowStyle: "none",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {/* Main Track containing single row of existing-sized cards */}
          <div className="flex flex-nowrap gap-4 sm:gap-6 w-max">
            {/* Primary Track Set */}
            <div
              ref={singleTrackRef}
              className="flex flex-nowrap gap-4 sm:gap-6 shrink-0"
            >
              {videos.map((item) => renderReelCard(item, false, "primary"))}
            </div>

            {/* Seamless Infinite Clone Set (Active ONLY when overflow exists) */}
            {hasOverflow && (
              <div
                className="flex flex-nowrap gap-4 sm:gap-6 shrink-0"
                aria-hidden="true"
              >
                {videos.map((item) => renderReelCard(item, true, "clone"))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
