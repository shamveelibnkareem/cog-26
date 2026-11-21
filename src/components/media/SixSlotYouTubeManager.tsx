"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  Youtube,
  Play,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Sparkles,
  X,
  Eye,
} from "lucide-react";
import { VideoShowcaseItem } from "@/lib/types";
import {
  fetchVideoShowcasesAction,
  saveVideoShowcaseAction,
  deleteVideoShowcaseAction,
  fetchMediaUrlMetadataAction,
} from "@/app/actions/mediaVideoActions";
import { parseMediaUrl } from "@/lib/mediaUrlParser";

interface SlotData {
  slotNumber: number; // 1 to 6
  dbId: string | null;
  url: string;
  videoId: string;
  title: string;
  channelName: string;
  thumbnailUrl: string;
  isDirty: boolean;
  isSaving: boolean;
  isClearing: boolean;
  isFetchingMeta: boolean;
  error: string | null;
  successMessage: string | null;
}

const TOTAL_SLOTS = 6;

function createEmptySlot(slotNumber: number): SlotData {
  return {
    slotNumber,
    dbId: null,
    url: "",
    videoId: "",
    title: "",
    channelName: "HIDA Media",
    thumbnailUrl: "",
    isDirty: false,
    isSaving: false,
    isClearing: false,
    isFetchingMeta: false,
    error: null,
    successMessage: null,
  };
}

export function SixSlotYouTubeManager() {
  const [slots, setSlots] = useState<SlotData[]>(() =>
    Array.from({ length: TOTAL_SLOTS }, (_, i) => createEmptySlot(i + 1))
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [previewVideo, setPreviewVideo] = useState<{ videoId: string; title: string } | null>(null);
  const [globalMessage, setGlobalMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Load items from database and populate the 6 fixed slots
  const loadSlots = useCallback(async () => {
    try {
      const res = await fetchVideoShowcasesAction({ destination: "beyond_the_frame" });
      if (res.success) {
        const items = res.data;
        // Map database items to slots 1 through 6
        const newSlots: SlotData[] = Array.from({ length: TOTAL_SLOTS }, (_, i) => {
          const slotNum = i + 1;
          // Look for item with display_order === slotNum (1-indexed or 0-indexed fallback)
          let match = items.find((item) => item.display_order === slotNum);
          if (!match) {
            match = items.find((item) => item.display_order === i);
          }
          // If still not matched, check legacy order
          if (!match && items[i] && !items.some((it) => it.display_order === slotNum)) {
            match = items[i];
          }

          if (match) {
            return {
              slotNumber: slotNum,
              dbId: match.id,
              url: match.original_url,
              videoId: match.platform_id,
              title: match.title,
              channelName: match.channel_name || "HIDA Media",
              thumbnailUrl: match.thumbnail_url || `https://i.ytimg.com/vi/${match.platform_id}/hqdefault.jpg`,
              isDirty: false,
              isSaving: false,
              isClearing: false,
              isFetchingMeta: false,
              error: null,
              successMessage: null,
            };
          }
          return createEmptySlot(slotNum);
        });
        setSlots(newSlots);
      } else {
        setGlobalMessage({ type: "error", text: res.error || "Failed to load showcase slots." });
      }
    } catch (err: any) {
      setGlobalMessage({ type: "error", text: err?.message || "Error loading showcase data." });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  // Handle URL change in a slot with automatic detection & metadata query
  const handleUrlChange = async (slotNumber: number, newUrl: string) => {
    const trimmed = newUrl.trim();

    // Update URL and mark dirty
    setSlots((prev) =>
      prev.map((s) =>
        s.slotNumber === slotNumber
          ? {
              ...s,
              url: newUrl,
              isDirty: true,
              error: null,
              successMessage: null,
            }
          : s
      )
    );

    if (!trimmed) {
      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slotNumber
            ? {
                ...s,
                videoId: "",
                thumbnailUrl: "",
                title: "",
                error: null,
              }
            : s
        )
      );
      return;
    }

    // Parse URL
    const parseRes = parseMediaUrl(trimmed);
    if (!parseRes.success || parseRes.data.platform !== "youtube") {
      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slotNumber
            ? {
                ...s,
                error: "Please enter a valid YouTube URL (e.g. youtube.com/watch?v=... or youtu.be/...)",
                videoId: "",
              }
            : s
        )
      );
      return;
    }

    const detectedId = parseRes.data.platformId;

    // Check duplicate video across other slots
    const isDuplicate = slots.some(
      (s) => s.slotNumber !== slotNumber && s.videoId.toLowerCase() === detectedId.toLowerCase()
    );

    if (isDuplicate) {
      const duplicateSlot = slots.find(
        (s) => s.slotNumber !== slotNumber && s.videoId.toLowerCase() === detectedId.toLowerCase()
      );
      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slotNumber
            ? {
                ...s,
                videoId: detectedId,
                error: `Duplicate video! This YouTube video is already assigned to Slot 0${duplicateSlot?.slotNumber}.`,
              }
            : s
        )
      );
      return;
    }

    // Set valid video ID and fallback thumbnail immediately
    const fallbackThumb = `https://i.ytimg.com/vi/${detectedId}/hqdefault.jpg`;
    setSlots((prev) =>
      prev.map((s) =>
        s.slotNumber === slotNumber
          ? {
              ...s,
              videoId: detectedId,
              thumbnailUrl: fallbackThumb,
              isFetchingMeta: true,
              error: null,
            }
          : s
      )
    );

    // Fetch live metadata via oEmbed
    try {
      const metaRes = await fetchMediaUrlMetadataAction(trimmed);
      if (metaRes.success && metaRes.data) {
        setSlots((prev) =>
          prev.map((s) =>
            s.slotNumber === slotNumber
              ? {
                  ...s,
                  title: s.title && s.title !== `Cognizium Feature (${detectedId})` ? s.title : metaRes.data!.title,
                  channelName: metaRes.data!.channel_name || s.channelName,
                  thumbnailUrl: metaRes.data!.thumbnail_url || fallbackThumb,
                  isFetchingMeta: false,
                }
              : s
          )
        );
      } else {
        setSlots((prev) =>
          prev.map((s) =>
            s.slotNumber === slotNumber
              ? {
                  ...s,
                  isFetchingMeta: false,
                  title: s.title || `Cognizium Feature (${detectedId})`,
                }
              : s
          )
        );
      }
    } catch {
      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slotNumber
            ? {
                ...s,
                isFetchingMeta: false,
                title: s.title || `Cognizium Feature (${detectedId})`,
              }
            : s
        )
      );
    }
  };

  // Update title override for a slot
  const handleTitleChange = (slotNumber: number, title: string) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.slotNumber === slotNumber
          ? {
              ...s,
              title,
              isDirty: true,
              error: null,
            }
          : s
      )
    );
  };

  // Save an individual slot
  const handleSaveSlot = async (slot: SlotData) => {
    if (!slot.url.trim() || !slot.videoId) {
      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slot.slotNumber
            ? { ...s, error: "Please enter a valid YouTube URL before saving." }
            : s
        )
      );
      return;
    }

    // Check duplicate
    const isDuplicate = slots.some(
      (s) => s.slotNumber !== slot.slotNumber && s.videoId.toLowerCase() === slot.videoId.toLowerCase()
    );
    if (isDuplicate) {
      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slot.slotNumber
            ? { ...s, error: "Cannot save duplicate video across multiple slots." }
            : s
        )
      );
      return;
    }

    setSlots((prev) =>
      prev.map((s) => (s.slotNumber === slot.slotNumber ? { ...s, isSaving: true, error: null } : s))
    );

    try {
      const res = await saveVideoShowcaseAction({
        id: slot.dbId || undefined,
        destination: "beyond_the_frame",
        platform: "youtube",
        media_type: "video",
        original_url: slot.url.trim(),
        platform_id: slot.videoId,
        title: slot.title.trim() || `Cognizium Feature (${slot.videoId})`,
        thumbnail_url: slot.thumbnailUrl || `https://i.ytimg.com/vi/${slot.videoId}/hqdefault.jpg`,
        channel_name: slot.channelName.trim() || "HIDA Media",
        display_order: slot.slotNumber,
        status: "published",
        is_featured: slot.slotNumber === 1,
      });

      if (res.success && res.data) {
        setSlots((prev) =>
          prev.map((s) =>
            s.slotNumber === slot.slotNumber
              ? {
                  ...s,
                  dbId: res.data!.id,
                  isDirty: false,
                  isSaving: false,
                  successMessage: "Saved to Slot 0" + slot.slotNumber,
                }
              : s
          )
        );
        setTimeout(() => {
          setSlots((prev) =>
            prev.map((s) =>
              s.slotNumber === slot.slotNumber ? { ...s, successMessage: null } : s
            )
          );
        }, 4000);
      } else {
        setSlots((prev) =>
          prev.map((s) =>
            s.slotNumber === slot.slotNumber
              ? { ...s, isSaving: false, error: res.error || "Failed to save slot." }
              : s
          )
        );
      }
    } catch (err: any) {
      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slot.slotNumber
            ? { ...s, isSaving: false, error: err?.message || "Save failed." }
            : s
        )
      );
    }
  };

  // Clear an individual slot
  const handleClearSlot = async (slot: SlotData) => {
    if (!confirm(`Are you sure you want to clear VIDEO SLOT 0${slot.slotNumber}?`)) {
      return;
    }

    setSlots((prev) =>
      prev.map((s) => (s.slotNumber === slot.slotNumber ? { ...s, isClearing: true } : s))
    );

    try {
      if (slot.dbId) {
        const delRes = await deleteVideoShowcaseAction(slot.dbId);
        if (!delRes.success) {
          throw new Error(delRes.error || "Failed to delete slot from database.");
        }
      }

      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slot.slotNumber
            ? {
                ...createEmptySlot(slot.slotNumber),
                successMessage: "Slot cleared successfully.",
              }
            : s
        )
      );

      setTimeout(() => {
        setSlots((prev) =>
          prev.map((s) =>
            s.slotNumber === slot.slotNumber ? { ...s, successMessage: null } : s
          )
        );
      }, 3000);
    } catch (err: any) {
      setSlots((prev) =>
        prev.map((s) =>
          s.slotNumber === slot.slotNumber
            ? { ...s, isClearing: false, error: err?.message || "Failed to clear slot." }
            : s
        )
      );
    }
  };

  const configuredCount = slots.filter((s) => s.videoId && !s.isDirty).length;

  return (
    <div className="space-y-8 font-sans">
      {/* Top Banner & Instructions */}
      <div className="p-6 rounded-2xl bg-zinc-950 border border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 font-mono text-xs uppercase tracking-wider font-semibold flex items-center gap-1.5">
              <Youtube className="w-3.5 h-3.5" />
              <span>Six Manual URL Slots</span>
            </span>
            <span className="text-xs font-mono text-zinc-500">
              {configuredCount} / 6 Configured
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Beyond the Frame — Video Management
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400">
            Paste up to 6 manual YouTube URLs. Each slot automatically fetches video title & thumbnail. Empty slots will not appear on the public website.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsLoading(true);
            loadSlots();
          }}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-mono text-zinc-200 transition-colors self-start md:self-auto shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          <span>Reload Slots</span>
        </button>
      </div>

      {globalMessage && (
        <div
          className={`p-4 rounded-xl text-xs sm:text-sm font-mono flex items-center gap-2 border ${
            globalMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-red-500/10 border-red-500/30 text-red-300"
          }`}
        >
          {globalMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{globalMessage.text}</span>
        </div>
      )}

      {/* Six Fixed URL Slots Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {slots.map((slot) => {
          const isConfigured = Boolean(slot.videoId && !slot.isDirty);
          const hasUnsaved = slot.isDirty;

          return (
            <div
              key={slot.slotNumber}
              className={`flex flex-col rounded-2xl overflow-hidden bg-zinc-950 border transition-all duration-300 ${
                hasUnsaved
                  ? "border-amber-500/40 shadow-[0_0_15px_rgba(245,158,11,0.08)]"
                  : isConfigured
                  ? "border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.05)]"
                  : "border-white/[0.08]"
              }`}
            >
              {/* Slot Header */}
              <div className="px-4 py-3 bg-zinc-900/60 border-b border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-white tracking-widest">
                    VIDEO SLOT 0{slot.slotNumber}
                  </span>
                  {hasUnsaved && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono text-[0.625rem] font-semibold">
                      Unsaved
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {isConfigured ? (
                    <span className="inline-flex items-center gap-1 text-[0.6875rem] font-mono text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Live</span>
                    </span>
                  ) : (
                    <span className="text-[0.6875rem] font-mono text-zinc-500">
                      Empty
                    </span>
                  )}
                </div>
              </div>

              {/* Slot Body */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                {/* 16:9 Thumbnail Preview Box */}
                <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-zinc-900 border border-white/[0.06] group flex items-center justify-center">
                  {slot.thumbnailUrl ? (
                    <>
                      <Image
                        src={slot.thumbnailUrl}
                        alt={slot.title || `Slot ${slot.slotNumber}`}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                        unoptimized
                      />
                      <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewVideo({
                              videoId: slot.videoId,
                              title: slot.title || `Slot 0${slot.slotNumber}`,
                            })
                          }
                          className="w-10 h-10 rounded-full bg-red-600/90 hover:bg-red-600 text-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-110"
                          title="Preview video"
                        >
                          <Play className="w-4 h-4 fill-white ml-0.5" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="text-center p-4 space-y-1 text-zinc-600">
                      <Youtube className="w-8 h-8 mx-auto stroke-1" />
                      <p className="text-[0.6875rem] font-mono uppercase tracking-wider">
                        No Video Configured
                      </p>
                    </div>
                  )}

                  {slot.isFetchingMeta && (
                    <div className="absolute inset-0 bg-black/80 flex items-center justify-center gap-2 text-xs font-mono text-zinc-300">
                      <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                      <span>Fetching metadata...</span>
                    </div>
                  )}

                  {slot.videoId && (
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/80 backdrop-blur-md border border-white/10 text-[0.625rem] font-mono text-zinc-300">
                      ID: {slot.videoId}
                    </div>
                  )}
                </div>

                {/* URL Input */}
                <div className="space-y-1.5">
                  <label className="text-[0.6875rem] font-mono uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                    <span>YouTube URL</span>
                    {slot.videoId && (
                      <span className="text-emerald-400 lowercase font-mono">Valid link</span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      type="url"
                      value={slot.url}
                      onChange={(e) => handleUrlChange(slot.slotNumber, e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3 py-2 pl-9 rounded-xl bg-zinc-900 border border-white/10 focus:border-red-500/50 text-xs text-white placeholder-zinc-600 font-mono transition-colors focus:outline-none"
                    />
                    <Youtube className="w-4 h-4 text-red-500 absolute left-3 top-2.5 pointer-events-none" />
                  </div>
                </div>

                {/* Title Input Override */}
                <div className="space-y-1.5">
                  <label className="text-[0.6875rem] font-mono uppercase tracking-wider text-zinc-400">
                    Video Title (Auto-detected or Custom)
                  </label>
                  <input
                    type="text"
                    value={slot.title}
                    onChange={(e) => handleTitleChange(slot.slotNumber, e.target.value)}
                    placeholder="Enter or customize title..."
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 focus:border-cyan-500/50 text-xs text-white placeholder-zinc-600 font-sans transition-colors focus:outline-none"
                  />
                </div>

                {/* Feedback & Error Messages */}
                {slot.error && (
                  <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-xs font-mono flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{slot.error}</span>
                  </div>
                )}

                {slot.successMessage && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-mono flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{slot.successMessage}</span>
                  </div>
                )}

                {/* Slot Actions */}
                <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveSlot(slot)}
                    disabled={slot.isSaving || !slot.videoId || !slot.isDirty}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono font-bold transition-all duration-200 ${
                      slot.isDirty && slot.videoId
                        ? "bg-emerald-500 hover:bg-emerald-400 text-black shadow-md cursor-pointer active:scale-95"
                        : "bg-white/5 text-zinc-500 cursor-not-allowed border border-white/5"
                    }`}
                  >
                    {slot.isSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Slot</span>
                      </>
                    )}
                  </button>

                  {slot.videoId && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewVideo({
                          videoId: slot.videoId,
                          title: slot.title || `Slot 0${slot.slotNumber}`,
                        })
                      }
                      className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white transition-colors"
                      title="Preview Player"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  )}

                  {slot.url && (
                    <a
                      href={slot.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white transition-colors"
                      title="Open on YouTube"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}

                  {(slot.url || slot.dbId) && (
                    <button
                      type="button"
                      onClick={() => handleClearSlot(slot)}
                      disabled={slot.isClearing}
                      className="p-2 rounded-xl bg-zinc-900 hover:bg-red-500/20 border border-white/10 hover:border-red-500/30 text-zinc-400 hover:text-red-400 transition-colors"
                      title="Clear slot URL"
                    >
                      {slot.isClearing ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-red-400" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Admin Playback Preview Modal */}
      {previewVideo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-xl animate-fade-in"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="relative w-full max-w-3xl rounded-2xl overflow-hidden bg-zinc-950 border border-white/20 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-zinc-900">
              <div className="flex items-center gap-2">
                <Youtube className="w-5 h-5 text-red-500" />
                <span className="font-bold text-sm text-white truncate max-w-md">
                  {previewVideo.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="w-full aspect-video bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${previewVideo.videoId}?autoplay=1&rel=0`}
                title={previewVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
