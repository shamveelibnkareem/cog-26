"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { Play, ExternalLink, ChevronLeft, ChevronRight, Instagram, Youtube, Sparkles, AlertCircle } from "lucide-react";
import { VideoSectionSettings, VideoShowcaseItem } from "@/lib/types";
import { fetchVideoShowcasesAction, fetchVideoSectionSettingsAction } from "@/app/actions/mediaVideoActions";

interface MomentsInMotionProps {
  initialVideos?: VideoShowcaseItem[];
  initialSettings?: VideoSectionSettings;
}

export function MomentsInMotion({ initialVideos, initialSettings }: MomentsInMotionProps) {
  const [videos, setVideos] = useState<VideoShowcaseItem[]>(initialVideos || []);
  const [settings, setSettings] = useState<VideoSectionSettings | null>(initialSettings || null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialVideos);
  const [error, setError] = useState<string | null>(null);

  // Single active player policy: only one card plays in-page at a time
  const [activePlayingId, setActivePlayingId] = useState<string | null>(null);

  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialVideos || !initialSettings) {
      loadData();
    }
  }, [initialVideos, initialSettings]);

  async function loadData() {
    setIsLoading(true);
    setError(null);
    try {
      const [vRes, sRes] = await Promise.all([
        fetchVideoShowcasesAction({ destination: "moments_in_motion", status: "published" }),
        fetchVideoSectionSettingsAction(),
      ]);

      if (vRes.success) {
        setVideos(vRes.data);
      } else {
        setError(vRes.error || "Unable to load vertical clips.");
      }

      if (sRes.success) {
        setSettings(sRes.data);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load moments in motion.");
    } finally {
      setIsLoading(false);
    }
  }

  const scrollCarousel = (direction: "left" | "right") => {
    if (!carouselRef.current) return;
    const scrollAmount = 300;
    carouselRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  // If the admin disabled the section in settings, do not render it
  if (settings && !settings.moments_in_motion_enabled) {
    return null;
  }

  const subtitle =
    settings?.moments_in_motion_subtitle ||
    "Fast pulses, short clips, and festival energy on the fly.";

  return (
    <section
      id="moments-in-motion"
      className="relative z-10 w-full py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 font-sans"
    >
      {/* Section Header & Carousel Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 sm:mb-14">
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
              onClick={() => scrollCarousel("left")}
              aria-label="Scroll clips left"
              className="w-10 h-10 rounded-xl bg-zinc-900/90 border border-white/10 hover:border-white/30 text-white flex items-center justify-center transition-all hover:bg-zinc-800"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel("right")}
              aria-label="Scroll clips right"
              className="w-10 h-10 rounded-xl bg-zinc-900/90 border border-white/10 hover:border-white/30 text-white flex items-center justify-center transition-all hover:bg-zinc-800"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="flex gap-5 overflow-hidden">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="w-[260px] sm:w-[280px] shrink-0 aspect-[9/16] rounded-2xl bg-zinc-900/70 border border-white/[0.08] animate-pulse flex flex-col justify-end p-5 space-y-3"
            >
              <div className="h-4 w-20 bg-zinc-800 rounded" />
              <div className="h-6 w-44 bg-zinc-800 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!isLoading && error && (
        <div className="p-8 rounded-2xl bg-zinc-950 border border-red-500/20 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
          <p className="text-sm text-zinc-300">{error}</p>
          <button
            onClick={loadData}
            className="px-4 py-2 text-xs font-mono uppercase bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg border border-white/10"
          >
            Retry Loading
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && videos.length === 0 && (
        <div className="p-12 sm:p-16 rounded-2xl bg-zinc-950/60 border border-white/[0.08] text-center space-y-4 max-w-2xl mx-auto">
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
      {!isLoading && !error && videos.length > 0 && (
        <div
          ref={carouselRef}
          className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory pb-6 pt-2 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {videos.map((item) => {
            const isPlaying = activePlayingId === item.id;
            const isShort = item.media_type === "short" || item.platform === "youtube";
            const isInstagram = item.platform === "instagram";

            return (
              <div
                key={item.id}
                className="w-[260px] sm:w-[280px] shrink-0 aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-950 border border-white/[0.12] hover:border-white/25 transition-all duration-300 shadow-xl snap-start relative flex flex-col group"
              >
                {/* 1. Playing State for YouTube Shorts */}
                {isPlaying && isShort ? (
                  <div className="relative w-full h-full bg-black">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${item.platform_id}?autoplay=1&rel=0&modestbranding=1&loop=1`}
                      title={item.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                    <button
                      type="button"
                      onClick={() => setActivePlayingId(null)}
                      className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/80 hover:bg-black text-white text-[0.625rem] font-mono border border-white/20 backdrop-blur-sm z-20"
                    >
                      Close ✕
                    </button>
                  </div>
                ) : isPlaying && isInstagram ? (
                  /* Playing State for Instagram Reels */
                  <div className="relative w-full h-full bg-black">
                    <iframe
                      src={`https://www.instagram.com/reel/${item.platform_id}/embed/`}
                      title={item.title}
                      className="w-full h-full border-0"
                      allowFullScreen
                    />
                    <button
                      type="button"
                      onClick={() => setActivePlayingId(null)}
                      className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/80 hover:bg-black text-white text-[0.625rem] font-mono border border-white/20 backdrop-blur-sm z-20"
                    >
                      Close ✕
                    </button>
                  </div>
                ) : (
                  /* 2. Poster / Card Preview State */
                  <div
                    className="relative w-full h-full cursor-pointer flex flex-col justify-between p-4 sm:p-5"
                    onClick={() => {
                      if (isShort) {
                        setActivePlayingId(item.id);
                      } else {
                        // For Instagram, can open reel link directly or trigger embed
                        setActivePlayingId(item.id);
                      }
                    }}
                  >
                    {/* Background Poster Image or Branded Fallback */}
                    {item.thumbnail_url ? (
                      <Image
                        src={item.thumbnail_url}
                        alt={item.title}
                        fill
                        sizes="280px"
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

                    {/* Gradient Overlay for Readable Text */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-black/30 pointer-events-none" />

                    {/* Top Platform & Media Badge */}
                    <div className="relative z-10 flex items-center justify-between">
                      {isInstagram ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-600/80 to-pink-600/80 text-white text-[0.6875rem] font-bold shadow-md backdrop-blur-sm">
                          <Instagram className="w-3 h-3" />
                          <span>Reel</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600/90 text-white text-[0.6875rem] font-bold shadow-md backdrop-blur-sm">
                          <Youtube className="w-3 h-3" />
                          <span>Short</span>
                        </div>
                      )}

                      <a
                        href={item.original_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label="Open original reel"
                        className="w-7 h-7 rounded-full bg-black/60 hover:bg-black text-zinc-300 hover:text-white border border-white/10 flex items-center justify-center transition-colors shadow-sm"
                        title="Watch original post"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    {/* Center Play Button Overlay */}
                    <div className="relative z-10 my-auto flex items-center justify-center pointer-events-none">
                      <div className="w-14 h-14 rounded-full bg-white/20 group-hover:bg-white/30 text-white flex items-center justify-center backdrop-blur-md transition-all duration-300 group-hover:scale-110 ring-2 ring-white/20">
                        <Play className="w-6 h-6 ml-0.5 fill-white" />
                      </div>
                    </div>

                    {/* Bottom Metadata & CTAs */}
                    <div className="relative z-10 space-y-2 pointer-events-auto">
                      {item.channel_name && (
                        <p className="text-[0.6875rem] font-mono text-zinc-300 truncate">
                          @{item.channel_name}
                        </p>
                      )}
                      <h4 className="text-sm font-bold text-white line-clamp-2 leading-snug drop-shadow-sm">
                        {item.title}
                      </h4>

                      <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setActivePlayingId(item.id)}
                          className="text-[0.6875rem] font-bold uppercase tracking-wider text-white hover:text-[var(--cognizium-gradient-start)] flex items-center gap-1 transition-colors"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Play Clip</span>
                        </button>

                        <a
                          href={item.original_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-[0.625rem] font-mono text-zinc-400 hover:text-zinc-200 transition-colors"
                        >
                          {isInstagram ? "Instagram ↗" : "YouTube ↗"}
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
