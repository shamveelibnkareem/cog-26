"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Play, ExternalLink, Youtube, Sparkles, AlertCircle, X } from "lucide-react";
import { VideoSectionSettings, VideoShowcaseItem } from "@/lib/types";
import { fetchVideoShowcasesAction, fetchVideoSectionSettingsAction } from "@/app/actions/mediaVideoActions";

interface BeyondTheFrameProps {
  initialVideos?: VideoShowcaseItem[];
  initialSettings?: VideoSectionSettings;
}

export function BeyondTheFrame({ initialVideos, initialSettings }: BeyondTheFrameProps) {
  const [videos, setVideos] = useState<VideoShowcaseItem[]>(initialVideos || []);
  const [settings, setSettings] = useState<VideoSectionSettings | null>(initialSettings || null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialVideos);
  const [error, setError] = useState<string | null>(null);

  // Active playing video modal (loaded strictly on user interaction)
  const [activeModalVideo, setActiveModalVideo] = useState<VideoShowcaseItem | null>(null);

  useEffect(() => {
    if (!initialVideos || !initialSettings) {
      loadData();
    }
  }, [initialVideos, initialSettings]);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && activeModalVideo) {
        setActiveModalVideo(null);
      }
    };
    if (activeModalVideo) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [activeModalVideo]);

  async function loadData() {
    setIsLoading(true);
    setError(null);
    try {
      const [vRes, sRes] = await Promise.all([
        fetchVideoShowcasesAction({ destination: "beyond_the_frame", status: "published" }),
        fetchVideoSectionSettingsAction(),
      ]);

      if (vRes.success) {
        // Sort strictly by display_order (1 to 6)
        const sorted = [...vRes.data].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
        setVideos(sorted);
      } else {
        setError(vRes.error || "Unable to load videos.");
      }

      if (sRes.success) {
        setSettings(sRes.data);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load video showcase.");
    } finally {
      setIsLoading(false);
    }
  }

  // If the admin disabled the section in settings, do not render it
  if (settings && !settings.beyond_the_frame_enabled) {
    return null;
  }

  // Only take up to 6 published cards
  const displayVideos = videos.slice(0, 6);

  const channelUrl = settings?.hida_youtube_channel_url || "https://www.youtube.com/@hidaofficialkty";
  const subtitle = settings?.beyond_the_frame_subtitle || "Stories, visions, and moments from Cognizium.";

  return (
    <section
      id="beyond-the-frame"
      className="relative z-10 w-full py-10 sm:py-16 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 font-sans"
    >
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-10 lg:mb-16">
        <div className="text-left space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono uppercase tracking-widest">
            <Youtube className="w-3.5 h-3.5" />
            <span>HIDA Media • 16:9 Showcase</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Beyond the{" "}
            <span className="text-transparent bg-clip-text bg-[image:var(--cognizium-gradient-linear)]">
              Frame
            </span>
          </h2>
          <p className="text-zinc-400 text-sm sm:text-base font-light leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* HIDA Channel Link */}
        <a
          href={channelUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-white/10 hover:border-red-500/40 text-xs sm:text-sm font-medium text-zinc-200 transition-all duration-200 self-start md:self-auto group shadow-lg"
        >
          <Youtube className="w-4 h-4 text-red-500 group-hover:scale-110 transition-transform" />
          <span>Visit Official HIDA Channel</span>
          <ExternalLink className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white" />
        </a>
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="w-full flex flex-col rounded-2xl overflow-hidden bg-zinc-950/70 border border-white/[0.08]"
            >
              <div className="w-full aspect-video bg-zinc-900/80 relative flex items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-zinc-800/80 flex items-center justify-center">
                  <Play className="w-5 h-5 text-zinc-600 ml-0.5" />
                </div>
              </div>
              <div className="p-4 sm:p-5 space-y-3">
                <div className="h-5 w-3/4 bg-zinc-800 rounded" />
                <div className="h-4 w-1/2 bg-zinc-800/60 rounded" />
                <div className="h-8 w-full bg-zinc-800/40 rounded mt-2" />
              </div>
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
      {!isLoading && !error && displayVideos.length === 0 && (
        <div className="p-6 sm:p-12 lg:p-16 rounded-2xl bg-zinc-950/60 border border-white/[0.08] text-center space-y-4 max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-zinc-400">
            <Sparkles className="w-6 h-6 text-[var(--cognizium-gradient-start)]" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-white tracking-tight">
              Premieres Coming Soon
            </h3>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-md mx-auto">
              Official Cognizium features, teasers, and event recaps are being prepared by the HIDA Media Team.
            </p>
          </div>
          <div className="pt-2">
            <a
              href={channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-xs font-semibold text-red-300 transition-colors"
            >
              <Youtube className="w-4 h-4 text-red-400" />
              <span>Explore HIDA YouTube Channel</span>
            </a>
          </div>
        </div>
      )}

      {/* Compact Responsive Six-Card Video Grid */}
      {!isLoading && !error && displayVideos.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
          {displayVideos.map((video, idx) => {
            const highResThumb = video.thumbnail_url || `https://i.ytimg.com/vi/${video.platform_id}/hqdefault.jpg`;
            const slotLabel = `0${idx + 1}`.slice(-2);

            return (
              <div
                key={video.id}
                className="group flex flex-col rounded-2xl overflow-hidden bg-zinc-950/80 border border-white/[0.08] hover:border-white/20 transition-all duration-300 hover:shadow-[0_0_25px_rgba(255,255,255,0.06)]"
              >
                {/* 16:9 Thumbnail Box */}
                <div
                  onClick={() => setActiveModalVideo(video)}
                  className="relative w-full aspect-video bg-zinc-900 overflow-hidden cursor-pointer"
                >
                  <Image
                    src={highResThumb}
                    alt={video.title}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    unoptimized
                  />

                  {/* Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

                  {/* Slot & Duration Badge */}
                  <div className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md border border-white/10 text-[0.625rem] font-mono text-zinc-300">
                    SLOT {slotLabel}
                  </div>

                  {/* YouTube Tag Badge */}
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-red-600/80 backdrop-blur-md border border-red-500/30 text-[0.625rem] font-mono font-bold text-white flex items-center gap-1">
                    <Youtube className="w-3 h-3" />
                    <span>16:9</span>
                  </div>

                  {/* Centered Play Overlay Button */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/60 group-hover:bg-red-600 border border-white/20 group-hover:border-red-500 flex items-center justify-center text-white backdrop-blur-sm transition-all duration-300 group-hover:scale-110 shadow-lg">
                      <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-white ml-1" />
                    </div>
                  </div>
                </div>

                {/* Card Content & Metadata */}
                <div className="flex-1 p-3.5 sm:p-5 flex flex-col justify-between space-y-3 sm:space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                      <span className="text-red-400 font-semibold">{video.channel_name || "HIDA Media"}</span>
                      <span>•</span>
                      <span>YouTube</span>
                    </div>
                    <h3
                      onClick={() => setActiveModalVideo(video)}
                      className="text-sm sm:text-base font-bold text-white leading-snug line-clamp-2 cursor-pointer hover:text-[var(--cognizium-gradient-start)] transition-colors"
                      title={video.title}
                    >
                      {video.title}
                    </h3>
                  </div>

                  {/* Dual Action Buttons */}
                  <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveModalVideo(video)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono font-medium text-white transition-all duration-200 hover:border-white/20 active:scale-95"
                    >
                      <Play className="w-3.5 h-3.5 fill-current text-[var(--cognizium-gradient-start)]" />
                      <span>Play Video</span>
                    </button>
                    <a
                      href={video.original_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-mono font-medium text-zinc-300 hover:text-white transition-all duration-200 group/link"
                      title="Open in YouTube"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-zinc-400 group-hover/link:text-white" />
                      <span className="hidden sm:inline">YouTube</span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* In-Site Video Playback Modal */}
      {activeModalVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeModalVideo.title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-black/90 backdrop-blur-xl animate-fade-in"
          onClick={() => setActiveModalVideo(null)}
        >
          <div
            className="relative w-full max-w-4xl rounded-2xl overflow-hidden bg-zinc-950 border border-white/20 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10 bg-zinc-900/60">
              <div className="flex items-center gap-2.5 max-w-[80%]">
                <Youtube className="w-5 h-5 text-red-500 shrink-0" />
                <h4 className="text-sm sm:text-base font-bold text-white truncate">
                  {activeModalVideo.title}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activeModalVideo.original_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-mono text-zinc-300 hover:text-white border border-white/10"
                >
                  <span>Watch on YouTube</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setActiveModalVideo(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors"
                  aria-label="Close video player"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Strict 16:9 Player Frame */}
            <div className="relative w-full aspect-video bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeModalVideo.platform_id}?autoplay=1&rel=0&modestbranding=1`}
                title={activeModalVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-3 bg-zinc-950 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-400">
              <span>Channel: {activeModalVideo.channel_name || "HIDA Media"}</span>
              <a
                href={activeModalVideo.original_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-red-400 hover:underline inline-flex items-center gap-1 sm:hidden"
              >
                <span>YouTube</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
