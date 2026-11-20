"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Play, ExternalLink, Youtube, Sparkles, AlertCircle } from "lucide-react";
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

  // Active playing video ID for the main featured player
  const [activeFeaturedId, setActiveFeaturedId] = useState<string | null>(null);
  const [isPlayingFeatured, setIsPlayingFeatured] = useState<boolean>(false);

  // Inline playing state for secondary video cards
  const [playingCardId, setPlayingCardId] = useState<string | null>(null);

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
        fetchVideoShowcasesAction({ destination: "beyond_the_frame", status: "published" }),
        fetchVideoSectionSettingsAction(),
      ]);

      if (vRes.success) {
        setVideos(vRes.data);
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

  // Determine the featured video:
  // 1. Explicitly selected by user click (activeFeaturedId)
  // 2. OR marked as is_featured in database
  // 3. OR the first video in the list
  const featuredVideo =
    (activeFeaturedId && videos.find((v) => v.id === activeFeaturedId)) ||
    videos.find((v) => v.is_featured) ||
    videos[0] ||
    null;

  // Secondary videos: all published videos except the currently featured one
  const secondaryVideos = featuredVideo
    ? videos.filter((v) => v.id !== featuredVideo.id)
    : [];

  const channelUrl = settings?.hida_youtube_channel_url || "https://www.youtube.com/@hidafoundation";
  const subtitle = settings?.beyond_the_frame_subtitle || "Stories, visions, and moments from Cognizium.";

  return (
    <section
      id="beyond-the-frame"
      className="relative z-10 w-full py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 font-sans"
    >
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12 sm:mb-16">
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
        <div className="space-y-8 animate-pulse">
          {/* Main Featured Skeleton */}
          <div className="w-full aspect-video rounded-2xl bg-zinc-900/80 border border-white/[0.08] relative overflow-hidden flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-zinc-800/80 flex items-center justify-center">
              <Play className="w-6 h-6 text-zinc-600 ml-1" />
            </div>
            <div className="absolute bottom-6 left-6 space-y-2">
              <div className="h-6 w-64 bg-zinc-800 rounded" />
              <div className="h-4 w-40 bg-zinc-800/60 rounded" />
            </div>
          </div>
          {/* Secondary Grid Skeletons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="w-full aspect-video rounded-xl bg-zinc-900/60 border border-white/[0.06]"
              />
            ))}
          </div>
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

      {/* Populated State */}
      {!isLoading && !error && featuredVideo && (
        <div className="space-y-10 sm:space-y-14">
          {/* Main Featured Video 16:9 Card */}
          <div className="relative w-full rounded-2xl overflow-hidden bg-zinc-950 border border-white/[0.12] shadow-2xl transition-all duration-300 hover:border-white/20 group">
            <div className="relative w-full aspect-video">
              {isPlayingFeatured ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${featuredVideo.platform_id}?autoplay=1&rel=0&modestbranding=1`}
                  title={featuredVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div
                  className="relative w-full h-full cursor-pointer"
                  onClick={() => setIsPlayingFeatured(true)}
                >
                  {/* Poster Thumbnail */}
                  <Image
                    src={
                      featuredVideo.thumbnail_url ||
                      `https://i.ytimg.com/vi/${featuredVideo.platform_id}/hqdefault.jpg`
                    }
                    alt={featuredVideo.title}
                    fill
                    sizes="(max-width: 1280px) 100vw, 1280px"
                    className="object-cover group-hover:scale-[1.02] transition-transform duration-700 ease-out"
                    priority
                  />

                  {/* Cinematic Gradient Vignette */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-black/20 pointer-events-none" />

                  {/* Centered Play Button */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-2xl backdrop-blur-sm group-hover:scale-110 group-hover:bg-red-500 transition-all duration-300 ring-4 ring-white/10 group-hover:ring-red-400/40">
                      <Play className="w-7 h-7 sm:w-9 sm:h-9 ml-1 fill-white" />
                    </div>
                  </div>

                  {/* Featured Overlay Info */}
                  <div className="absolute bottom-0 inset-x-0 p-4 sm:p-8 space-y-3 pointer-events-auto">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-red-600 text-white text-[0.6875rem] font-bold uppercase tracking-wider">
                        Featured Video
                      </span>
                      {featuredVideo.channel_name && (
                        <span className="px-2.5 py-0.5 rounded-md bg-zinc-900/80 border border-white/10 text-zinc-300 text-[0.6875rem] font-mono">
                          {featuredVideo.channel_name}
                        </span>
                      )}
                    </div>

                    <h3 className="text-xl sm:text-3xl font-black text-white tracking-tight line-clamp-2 max-w-4xl drop-shadow-md">
                      {featuredVideo.title}
                    </h3>

                    {featuredVideo.description && (
                      <p className="text-xs sm:text-sm text-zinc-300 line-clamp-2 max-w-3xl font-light">
                        {featuredVideo.description}
                      </p>
                    )}

                    <div className="flex items-center gap-4 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsPlayingFeatured(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs sm:text-sm font-bold uppercase tracking-wider transition-colors shadow-lg"
                      >
                        <Play className="w-4 h-4 fill-black" />
                        <span>Play Video</span>
                      </button>

                      <a
                        href={featuredVideo.original_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-300 hover:text-white transition-colors py-2"
                      >
                        <span>Watch on YouTube</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Secondary Videos Grid */}
          {secondaryVideos.length > 0 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h4 className="text-sm font-mono uppercase tracking-widest text-zinc-400">
                  More From This Showcase ({secondaryVideos.length})
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {secondaryVideos.map((video) => {
                  const isCardPlaying = playingCardId === video.id;

                  return (
                    <div
                      key={video.id}
                      className="group relative rounded-xl overflow-hidden bg-zinc-950 border border-white/[0.08] hover:border-white/20 transition-all duration-300 flex flex-col shadow-lg"
                    >
                      <div className="relative w-full aspect-video bg-zinc-900 overflow-hidden">
                        {isCardPlaying ? (
                          <iframe
                            src={`https://www.youtube-nocookie.com/embed/${video.platform_id}?autoplay=1&rel=0&modestbranding=1`}
                            title={video.title}
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        ) : (
                          <div
                            className="relative w-full h-full cursor-pointer"
                            onClick={() => {
                              // Either play inline or promote to featured
                              setPlayingCardId(video.id);
                            }}
                          >
                            <Image
                              src={
                                video.thumbnail_url ||
                                `https://i.ytimg.com/vi/${video.platform_id}/hqdefault.jpg`
                              }
                              alt={video.title}
                              fill
                              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                              className="object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors" />

                            {/* Mini play button */}
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="w-12 h-12 rounded-full bg-red-600/90 text-white flex items-center justify-center group-hover:scale-110 group-hover:bg-red-500 transition-all shadow-md">
                                <Play className="w-5 h-5 ml-0.5 fill-white" />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Video Card Details */}
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[0.6875rem] font-mono text-zinc-400">
                            <span>{video.channel_name || "HIDA YouTube"}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveFeaturedId(video.id);
                                setIsPlayingFeatured(true);
                                setPlayingCardId(null);
                                // Smooth scroll up to featured video player
                                document
                                  .getElementById("beyond-the-frame")
                                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
                              }}
                              className="text-[var(--cognizium-gradient-start)] hover:underline"
                            >
                              Feature ↑
                            </button>
                          </div>
                          <h5 className="text-sm font-bold text-white line-clamp-2 group-hover:text-zinc-200 transition-colors">
                            {video.title}
                          </h5>
                        </div>

                        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => setPlayingCardId(video.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
                          >
                            <Play className="w-3.5 h-3.5 fill-zinc-300" />
                            <span>Watch Inline</span>
                          </button>
                          <a
                            href={video.original_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-zinc-400 hover:text-red-400 transition-colors p-1"
                            title="Open on YouTube"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
