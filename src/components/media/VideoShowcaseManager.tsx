"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  Youtube,
  Instagram,
  Play,
  Star,
  Trash2,
  Edit3,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Check,
  X,
  FileVideo,
  Sparkles,
} from "lucide-react";
import {
  VideoDestination,
  VideoPublicationStatus,
  VideoShowcaseItem,
} from "@/lib/types";
import {
  fetchMediaUrlMetadataAction,
  fetchVideoShowcasesAction,
  saveVideoShowcaseAction,
  deleteVideoShowcaseAction,
  reorderVideoShowcasesAction,
} from "@/app/actions/mediaVideoActions";
import { parseMediaUrl } from "@/lib/mediaUrlParser";
import { SixSlotYouTubeManager } from "./SixSlotYouTubeManager";

interface VideoShowcaseManagerProps {
  destination: VideoDestination;
  title: string;
  description: string;
}

export function VideoShowcaseManager({
  destination,
  title,
  description,
}: VideoShowcaseManagerProps) {
  const [items, setItems] = useState<VideoShowcaseItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  // Importer form state
  const [urlInput, setUrlInput] = useState<string>("");
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importWarning, setImportWarning] = useState<string | null>(null);
  const [importedPreview, setImportedPreview] = useState<{
    platform: "youtube" | "instagram" | "other";
    media_type: "video" | "reel" | "short";
    original_url: string;
    platform_id: string;
    destination: VideoDestination;
    title: string;
    description: string;
    thumbnail_url: string;
    channel_name: string;
    is_featured: boolean;
    status: VideoPublicationStatus;
  } | null>(null);

  // Edit modal state
  const [editingItem, setEditingItem] = useState<VideoShowcaseItem | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    try {
      const res = await fetchVideoShowcasesAction({ destination });
      if (res.success) {
        setItems(res.data);
      } else {
        setStatusMessage({ type: "error", text: res.error || "Failed to load videos." });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || "Failed to load videos." });
    }
  }, [destination]);

  useEffect(() => {
    async function init() {
      setIsLoading(true);
      await loadItems();
      setIsLoading(false);
    }
    init();
  }, [loadItems]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadItems();
    setIsRefreshing(false);
  };

  // Live platform detector badge as user types
  const liveUrlCheck = urlInput.trim() ? parseMediaUrl(urlInput.trim()) : null;

  // Handle URL metadata fetch
  const handleFetchMetadata = async () => {
    if (!urlInput.trim()) return;
    setIsImporting(true);
    setImportWarning(null);
    setStatusMessage(null);

    try {
      const res = await fetchMediaUrlMetadataAction(urlInput.trim());
      if (res.success && res.data) {
        setImportedPreview({
          ...res.data,
          destination: destination, // lock to current tab's destination or allow switch
          is_featured: false,
          status: "published",
        });
        if (res.warning) {
          setImportWarning(res.warning);
        }
      } else {
        setStatusMessage({
          type: "error",
          text: res.error || "Could not retrieve metadata from this URL.",
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Error processing media URL.",
      });
    } finally {
      setIsImporting(false);
    }
  };

  // Save imported video to database
  const handleSaveImported = async () => {
    if (!importedPreview) return;
    if (!importedPreview.title.trim()) {
      setStatusMessage({ type: "error", text: "Please provide a title for the video." });
      return;
    }

    setIsSaving(true);
    try {
      const res = await saveVideoShowcaseAction({
        ...importedPreview,
        display_order: items.length,
      });

      if (res.success && res.data) {
        setStatusMessage({
          type: "success",
          text: `"${res.data.title}" successfully added to showcase!`,
        });
        setImportedPreview(null);
        setUrlInput("");
        setImportWarning(null);
        await loadItems();
      } else {
        setStatusMessage({
          type: "error",
          text: res.error || "Failed to save video showcase item.",
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to save video.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle Featured state
  const handleToggleFeatured = async (item: VideoShowcaseItem) => {
    try {
      const updatedStatus = !item.is_featured;
      const res = await saveVideoShowcaseAction({
        ...item,
        is_featured: updatedStatus,
      });
      if (res.success) {
        await loadItems();
        setStatusMessage({
          type: "success",
          text: updatedStatus
            ? `"${item.title}" is now set as the primary featured video.`
            : `Featured status removed from "${item.title}".`,
        });
      }
    } catch {
      setStatusMessage({ type: "error", text: "Failed to update featured state." });
    }
  };

  // Toggle Publication status (draft <-> published)
  const handleToggleStatus = async (item: VideoShowcaseItem) => {
    try {
      const newStatus: VideoPublicationStatus =
        item.status === "published" ? "draft" : "published";
      const res = await saveVideoShowcaseAction({
        ...item,
        status: newStatus,
      });
      if (res.success) {
        await loadItems();
        setStatusMessage({
          type: "info",
          text: `Status changed to ${newStatus.toUpperCase()}`,
        });
      }
    } catch {
      setStatusMessage({ type: "error", text: "Failed to update status." });
    }
  };

  // Delete an item
  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to remove "${title}" from the showcase?`)) {
      return;
    }
    setDeletingId(id);
    try {
      const res = await deleteVideoShowcaseAction(id);
      if (res.success) {
        setStatusMessage({ type: "success", text: `Deleted "${title}".` });
        await loadItems();
      } else {
        setStatusMessage({ type: "error", text: res.error || "Failed to delete item." });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || "Delete failed." });
    } finally {
      setDeletingId(null);
    }
  };

  // Move item up / down in display order
  const handleMove = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const newItems = [...items];
    const [moved] = newItems.splice(index, 1);
    newItems.splice(targetIndex, 0, moved);

    const orderMap = newItems.map((it, idx) => ({ id: it.id, display_order: idx }));
    setItems(newItems);

    try {
      await reorderVideoShowcasesAction(orderMap);
    } catch {
      await loadItems();
    }
  };

  // Save edit modal
  const handleSaveEdit = async () => {
    if (!editingItem) return;
    setIsSaving(true);
    try {
      const res = await saveVideoShowcaseAction(editingItem);
      if (res.success) {
        setEditingItem(null);
        setStatusMessage({ type: "success", text: "Changes saved successfully." });
        await loadItems();
      } else {
        setStatusMessage({ type: "error", text: res.error || "Update failed." });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || "Update error." });
    } finally {
      setIsSaving(false);
    }
  };

  // If managing Beyond the Frame, render the dedicated Six Manual URL Slots manager
  if (destination === "beyond_the_frame") {
    return <SixSlotYouTubeManager />;
  }

  return (
    <div className="space-y-8 font-sans">
      {/* Tab Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">{description}</p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs text-zinc-300 font-mono transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Global Status Message */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${
            statusMessage.type === "success"
              ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-300"
              : statusMessage.type === "error"
              ? "bg-rose-950/40 border-rose-500/30 text-rose-300"
              : "bg-cyan-950/40 border-cyan-500/30 text-cyan-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : statusMessage.type === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            ) : (
              <Sparkles className="w-4 h-4 shrink-0 text-cyan-400" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. SMART MEDIA URL IMPORTER */}
      <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950/90 border border-zinc-800 shadow-xl space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center text-cyan-400">
            <Plus className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">
              Smart Media URL Importer
            </h3>
            <p className="text-xs text-zinc-400">
              Paste a YouTube or Instagram Reel link to automatically parse and publish.
            </p>
          </div>
        </div>

        {/* Input Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://www.instagram.com/reel/..."
              className="w-full px-4 py-2.5 pr-28 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/40 text-xs sm:text-sm text-white placeholder-zinc-500 font-mono outline-none transition-all"
            />

            {/* Live platform badge inside input */}
            {liveUrlCheck && (
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                {liveUrlCheck.success ? (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.625rem] font-bold uppercase font-mono ${
                      liveUrlCheck.data.platform === "youtube"
                        ? "bg-red-500/20 text-red-400 border border-red-500/30"
                        : "bg-pink-500/20 text-pink-400 border border-pink-500/30"
                    }`}
                  >
                    {liveUrlCheck.data.platform === "youtube" ? (
                      <Youtube className="w-3 h-3" />
                    ) : (
                      <Instagram className="w-3 h-3" />
                    )}
                    <span>{liveUrlCheck.data.mediaType}</span>
                  </span>
                ) : (
                  <span className="text-[0.625rem] text-zinc-500 font-mono">
                    Detecting...
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleFetchMetadata}
            disabled={isImporting || !urlInput.trim()}
            className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-black text-xs sm:text-sm font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-md"
          >
            {isImporting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Fetching...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Fetch Metadata</span>
              </>
            )}
          </button>
        </div>

        {/* Warning Banner if applicable */}
        {importWarning && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
            <p className="leading-relaxed">{importWarning}</p>
          </div>
        )}

        {/* Imported Metadata Preview & Edit Card */}
        {importedPreview && (
          <div className="p-5 rounded-xl bg-zinc-900/90 border border-cyan-500/30 space-y-4 animate-in fade-in duration-300">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-400">
                Metadata Preview & Publication Settings
              </span>
              <button
                type="button"
                onClick={() => setImportedPreview(null)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Thumbnail Preview */}
              <div className="space-y-2">
                <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800">
                  {importedPreview.thumbnail_url ? (
                    <Image
                      src={importedPreview.thumbnail_url}
                      alt={importedPreview.title}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 text-xs gap-1 p-2 text-center">
                      <FileVideo className="w-6 h-6" />
                      <span>No poster preview available</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[0.6875rem] font-mono text-zinc-400 uppercase">
                    Custom Thumbnail URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={importedPreview.thumbnail_url}
                    onChange={(e) =>
                      setImportedPreview({
                        ...importedPreview,
                        thumbnail_url: e.target.value,
                      })
                    }
                    placeholder="https://... image URL"
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white font-mono"
                  />
                </div>
              </div>

              {/* Form Fields */}
              <div className="md:col-span-2 space-y-3">
                <div className="space-y-1">
                  <label className="text-[0.6875rem] font-mono text-zinc-400 uppercase">
                    Title *
                  </label>
                  <input
                    type="text"
                    value={importedPreview.title}
                    onChange={(e) =>
                      setImportedPreview({
                        ...importedPreview,
                        title: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-white font-medium"
                    placeholder="Video title"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[0.6875rem] font-mono text-zinc-400 uppercase">
                    Channel / Creator Name
                  </label>
                  <input
                    type="text"
                    value={importedPreview.channel_name || ""}
                    onChange={(e) =>
                      setImportedPreview({
                        ...importedPreview,
                        channel_name: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-white font-mono"
                    placeholder="e.g. HIDA Foundation or @cognizium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[0.6875rem] font-mono text-zinc-400 uppercase">
                    Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={importedPreview.description || ""}
                    onChange={(e) =>
                      setImportedPreview({
                        ...importedPreview,
                        description: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-500"
                    placeholder="Short description..."
                  />
                </div>

                {/* Toggles & Destination */}
                <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-mono">
                  {(destination as string) === "beyond_the_frame" && (
                    <label className="flex items-center gap-2 cursor-pointer text-zinc-300">
                      <input
                        type="checkbox"
                        checked={importedPreview.is_featured}
                        onChange={(e) =>
                          setImportedPreview({
                            ...importedPreview,
                            is_featured: e.target.checked,
                          })
                        }
                        className="rounded border-zinc-700 text-cyan-500 focus:ring-cyan-500"
                      />
                      <span>Set as Featured Video</span>
                    </label>
                  )}

                  <label className="flex items-center gap-2 cursor-pointer text-zinc-300">
                    <span className="text-zinc-500">Status:</span>
                    <select
                      value={importedPreview.status}
                      onChange={(e) =>
                        setImportedPreview({
                          ...importedPreview,
                          status: e.target.value as VideoPublicationStatus,
                        })
                      }
                      className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-zinc-200"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft (Hidden)</option>
                    </select>
                  </label>
                </div>

                {/* Save CTA */}
                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setImportedPreview(null)}
                    className="px-4 py-2 rounded-lg text-xs font-mono text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveImported}
                    disabled={isSaving}
                    className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 shadow-md"
                  >
                    {isSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Publish to Showcase</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. VIDEO LISTINGS & ORDERING */}
      <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950/90 border border-zinc-800 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-white tracking-tight">
              Active Showcase Videos
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-zinc-400 text-xs font-mono">
              {items.length}
            </span>
          </div>

          <span className="text-[0.6875rem] font-mono text-zinc-500 hidden sm:inline">
            Drag or use arrows to reorder
          </span>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="py-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 animate-spin text-cyan-400 mx-auto" />
            <p className="text-xs text-zinc-500 font-mono">Loading showcase items...</p>
          </div>
        )}

        {/* Empty */}
        {!isLoading && items.length === 0 && (
          <div className="py-12 text-center space-y-3">
            <FileVideo className="w-10 h-10 text-zinc-700 mx-auto" />
            <p className="text-sm text-zinc-400 font-medium">
              No videos in this showcase yet.
            </p>
            <p className="text-xs text-zinc-600 max-w-sm mx-auto">
              Use the Smart Media URL Importer above to publish your first video.
            </p>
          </div>
        )}

        {/* Video Table / Cards */}
        {!isLoading && items.length > 0 && (
          <div className="space-y-3">
            {items.map((item, index) => {
              const isFirst = index === 0;
              const isLast = index === items.length - 1;

              return (
                <div
                  key={item.id}
                  className={`p-3 sm:p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    item.status === "draft"
                      ? "bg-zinc-950/60 border-zinc-900 opacity-70"
                      : "bg-zinc-900/60 border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  {/* Left: Thumbnail & Details */}
                  <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                    {/* Reorder Arrows */}
                    <div className="flex flex-col gap-1 text-zinc-500 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMove(index, "up")}
                        disabled={isFirst}
                        aria-label="Move item up"
                        className="p-1 hover:text-white disabled:opacity-20 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, "down")}
                        disabled={isLast}
                        aria-label="Move item down"
                        className="p-1 hover:text-white disabled:opacity-20 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Thumbnail */}
                    <div className="relative w-24 sm:w-28 aspect-video rounded-lg overflow-hidden bg-black border border-zinc-800 shrink-0">
                      {item.thumbnail_url ? (
                        <Image
                          src={item.thumbnail_url}
                          alt={item.title}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-600">
                          <Play className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Platform Badge */}
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-mono font-bold uppercase ${
                            item.platform === "youtube"
                              ? "bg-red-500/20 text-red-400 border border-red-500/30"
                              : "bg-pink-500/20 text-pink-400 border border-pink-500/30"
                          }`}
                        >
                          {item.platform === "youtube" ? (
                            <Youtube className="w-3 h-3" />
                          ) : (
                            <Instagram className="w-3 h-3" />
                          )}
                          <span>{item.media_type}</span>
                        </span>

                        {/* Status Badge */}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[0.625rem] font-mono font-bold uppercase ${
                            item.status === "published"
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                              : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          }`}
                        >
                          {item.status}
                        </span>

                        {/* Featured Star Indicator */}
                        {item.is_featured && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 text-[0.625rem] font-mono font-bold">
                            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                            <span>Featured</span>
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-white truncate">
                        {item.title}
                      </h4>

                      <div className="flex items-center gap-3 text-[0.6875rem] font-mono text-zinc-400">
                        <span>{item.channel_name || "Official Channel"}</span>
                        <span>•</span>
                        <a
                          href={item.original_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-cyan-400 flex items-center gap-1"
                        >
                          <span>Open Link</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-800">
                    {/* Featured toggle */}
                    {(destination as string) === "beyond_the_frame" && (
                      <button
                        type="button"
                        onClick={() => handleToggleFeatured(item)}
                        className={`p-2 rounded-lg border transition-colors ${
                          item.is_featured
                            ? "bg-yellow-500/20 border-yellow-500/40 text-yellow-300"
                            : "bg-zinc-800/80 border-zinc-700 text-zinc-400 hover:text-yellow-400"
                        }`}
                        title={item.is_featured ? "Remove featured" : "Set as featured"}
                      >
                        <Star
                          className={`w-4 h-4 ${
                            item.is_featured ? "fill-yellow-400 text-yellow-400" : ""
                          }`}
                        />
                      </button>
                    )}

                    {/* Status toggle */}
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-xs font-mono text-zinc-300 hover:text-white"
                      title="Toggle Draft/Published"
                    >
                      {item.status === "published" ? "Unpublish" : "Publish"}
                    </button>

                    {/* Edit button */}
                    <button
                      type="button"
                      onClick={() => setEditingItem(item)}
                      className="p-2 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500 transition-colors"
                      title="Edit metadata"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {/* Delete button */}
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id, item.title)}
                      disabled={deletingId === item.id}
                      className="p-2 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors disabled:opacity-50"
                      title="Delete video"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. EDIT METADATA MODAL */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white">Edit Video Details</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[0.6875rem] font-mono text-zinc-400 uppercase">
                  Title
                </label>
                <input
                  type="text"
                  value={editingItem.title}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, title: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[0.6875rem] font-mono text-zinc-400 uppercase">
                  Channel Name
                </label>
                <input
                  type="text"
                  value={editingItem.channel_name || ""}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, channel_name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[0.6875rem] font-mono text-zinc-400 uppercase">
                  Thumbnail URL
                </label>
                <input
                  type="url"
                  value={editingItem.thumbnail_url}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, thumbnail_url: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[0.6875rem] font-mono text-zinc-400 uppercase">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editingItem.description || ""}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, description: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
                />
              </div>

              <div className="flex items-center gap-4 pt-2 text-xs font-mono">
                <label className="flex items-center gap-2 cursor-pointer text-zinc-300">
                  <span className="text-zinc-500">Destination:</span>
                  <select
                    value={editingItem.destination}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        destination: e.target.value as VideoDestination,
                      })
                    }
                    className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-zinc-200"
                  >
                    <option value="beyond_the_frame">Beyond the Frame (16:9)</option>
                    <option value="moments_in_motion">Moments in Motion (9:16)</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-zinc-300">
                  <span className="text-zinc-500">Status:</span>
                  <select
                    value={editingItem.status}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        status: e.target.value as VideoPublicationStatus,
                      })
                    }
                    className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-zinc-200"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-lg text-xs font-mono text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={isSaving}
                className="px-5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-bold uppercase tracking-wider transition-colors"
              >
                {isSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
