"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import {
  Camera,
  UploadCloud,
  Trash2,
  Image as ImageIcon,
  Copy,
  Check,
  X,
  Search,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Eye,
  EyeOff,
  FileText,
  Tag,
  Maximize2,
  Youtube,
  Film,
  Sliders,
  Edit3,
  HardDrive,
  Archive,
  ArchiveRestore,
  ArrowUp,
  ArrowDown,
  Sparkles,
} from "lucide-react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { createClient } from "@/lib/supabase/client";
import {
  fetchMediaAssetsServerAction,
  insertMediaAssetServerAction,
  deleteMediaAssetServerAction,
  uploadMediaFileServerAction,
  updateMediaAssetServerAction,
  toggleMediaAssetPublicationServerAction,
  toggleMediaAssetArchivalServerAction,
  reorderMediaAssetsServerAction,
} from "@/app/actions/mediaActions";
import { isValidGoogleDriveUrl } from "@/lib/mediaUrlParser";
import { MediaAsset } from "@/lib/types";
import { VideoShowcaseManager } from "./VideoShowcaseManager";
import { VideoSectionSettingsPanel } from "./VideoSectionSettingsPanel";

interface QueuedFile {
  id: string;
  file: File;
  previewUrl: string;
  caption: string;
  hdDriveUrl: string;
}

export type MediaConsoleTab =
  | "photos"
  | "beyond_the_frame"
  | "moments_in_motion"
  | "settings";

export function MediaConsole() {
  const [activeTab, setActiveTab] = useState<MediaConsoleTab>("photos");
  const [galleryView, setGalleryView] = useState<"active" | "archived" | "all">("active");
  const [mediaList, setMediaList] = useState<MediaAsset[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null);

  // Upload state
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgressText, setUploadProgressText] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Lightbox modal state
  const [activeLightboxAsset, setActiveLightboxAsset] = useState<MediaAsset | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Edit photo modal state
  const [editingAsset, setEditingAsset] = useState<MediaAsset | null>(null);
  const [editCaption, setEditCaption] = useState<string>("");
  const [editDriveUrl, setEditDriveUrl] = useState<string>("");
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [editError, setEditError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load existing media assets
  const loadMedia = useCallback(async () => {
    try {
      const serverRes = await fetchMediaAssetsServerAction({ view: "all" });
      if (serverRes.success && Array.isArray(serverRes.data)) {
        setMediaList(serverRes.data);
        return;
      }

      const supabase = createClient();
      const { data, error } = await supabase
        .from("media_assets")
        .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url, is_published, is_archived, display_order")
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        setMediaList(data as MediaAsset[]);
        return;
      }

      // Legacy fallback
      const fallbackRes = await fetchMediaAssetsServerAction();
      if (fallbackRes.success) {
        setMediaList(fallbackRes.data);
      }
    } catch {
      const serverRes = await fetchMediaAssetsServerAction();
      if (serverRes.success) {
        setMediaList(serverRes.data);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      setIsLoading(true);
      await loadMedia();
      setIsLoading(false);
    }
    init();
  }, [loadMedia]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadMedia();
    setIsRefreshing(false);
  };

  // Queue files from input or drag-drop
  const handleFilesAdded = (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter((file) =>
      file.type.startsWith("image/")
    );

    if (validFiles.length === 0) {
      setStatusMessage({
        type: "error",
        text: "Please select valid image files (JPG, PNG, WebP, GIF, etc.).",
      });
      return;
    }

    const newQueued: QueuedFile[] = validFiles.map((f) => ({
      id: `${f.name}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      file: f,
      previewUrl: URL.createObjectURL(f),
      caption: "",
      hdDriveUrl: "",
    }));

    setQueuedFiles((prev) => [...prev, ...newQueued]);
    setStatusMessage(null);
  };

  const updateQueuedItemCaption = (id: string, caption: string) => {
    setQueuedFiles((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption } : item))
    );
  };

  const updateQueuedItemHdUrl = (id: string, hdDriveUrl: string) => {
    setQueuedFiles((prev) =>
      prev.map((item) => (item.id === id ? { ...item, hdDriveUrl } : item))
    );
  };

  const removeQueuedFile = (id: string) => {
    setQueuedFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearQueue = () => {
    queuedFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    setQueuedFiles([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Open Edit Modal for a selected photo
  const openEditModal = (asset: MediaAsset) => {
    setEditingAsset(asset);
    setEditCaption(asset.caption || "");
    setEditDriveUrl(asset.hd_drive_url || "");
    setEditError(null);
  };

  // Save changes to caption and/or Google Drive HD link
  const handleSaveEdit = async () => {
    if (!editingAsset) return;
    const trimmedDriveUrl = editDriveUrl.trim();
    if (trimmedDriveUrl && !isValidGoogleDriveUrl(trimmedDriveUrl)) {
      setEditError("Invalid Google Drive URL. Please enter a valid drive.google.com link.");
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);
    try {
      const res = await updateMediaAssetServerAction({
        id: editingAsset.id,
        caption: editCaption.trim() || null,
        hd_drive_url: trimmedDriveUrl || null,
      });

      if (res.success && res.data) {
        const updated = res.data;
        setMediaList((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        if (activeLightboxAsset?.id === updated.id) {
          setActiveLightboxAsset(updated);
        }
        setStatusMessage({
          type: "success",
          text: "Photo details and Google Drive HD link updated successfully!",
        });
        setEditingAsset(null);
      } else {
        setEditError(res.error || "Failed to save photo changes.");
      }
    } catch (err: any) {
      setEditError(err?.message || "Failed to update photo details.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Drag-and-drop handlers
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  // Upload all queued images directly to Supabase festival_media bucket
  const handleUploadAll = async () => {
    if (queuedFiles.length === 0) return;

    // Pre-validate all queued files for Google Drive URLs
    const invalidItem = queuedFiles.find(
      (qf) => qf.hdDriveUrl.trim() && !isValidGoogleDriveUrl(qf.hdDriveUrl.trim())
    );
    if (invalidItem) {
      setStatusMessage({
        type: "error",
        text: `Invalid Google Drive link for "${invalidItem.file.name}". Please enter a valid drive.google.com URL or leave the field blank.`,
      });
      return;
    }

    setIsUploading(true);
    setStatusMessage(null);
    const supabase = createClient();
    let uploadedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < queuedFiles.length; i++) {
      const qf = queuedFiles[i];
      setUploadProgressText(`Uploading ${i + 1} of ${queuedFiles.length}...`);

      try {
        const file = qf.file;
        const fileExt = file.name.split(".").pop() || "jpg";
        const cleanName = file.name
          .toLowerCase()
          .replace(/[^a-z0-9.]/g, "_")
          .substring(0, 30);
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}_${cleanName}.${fileExt}`;
        const filePath = `uploads/${fileName}`;

        // 1. Upload to festival_media bucket (with automatic server action fallback if client RLS blocks)
        let publicUrl = "";
        const { error: uploadError } = await supabase.storage
          .from("festival_media")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
          });

        if (!uploadError) {
          const { data: urlData } = supabase.storage
            .from("festival_media")
            .getPublicUrl(filePath);
          publicUrl = urlData.publicUrl;
        } else {
          // If direct client-side upload encounters RLS or policy error, seamlessly upload via Server Action
          const fd = new FormData();
          fd.append("file", file);
          fd.append("filePath", filePath);
          const serverRes = await uploadMediaFileServerAction(fd);
          if (serverRes.success && serverRes.publicUrl) {
            publicUrl = serverRes.publicUrl;
          } else {
            console.error(`Upload error for ${file.name}:`, serverRes.error || uploadError);
            failedCount++;
            continue;
          }
        }

        const itemCaption = qf.caption.trim() || null;
        const itemHdUrl = qf.hdDriveUrl.trim() || null;
        const activeMediaCount = mediaList.filter((m) => !m.is_archived).length;

        // 2. Insert row into media_assets table with publication and ordering controls
        const res = await insertMediaAssetServerAction({
          file_url: publicUrl,
          caption: itemCaption,
          uploaded_by: "Media Team",
          hd_drive_url: itemHdUrl,
          is_published: true,
          is_archived: false,
          display_order: activeMediaCount + uploadedCount,
        });

        if (!res.success) {
          console.error(`Insert failed for ${file.name}:`, res.error);
          failedCount++;
          continue;
        }

        uploadedCount++;
      } catch (err) {
        console.error("Upload loop error:", err);
        failedCount++;
      }
    }

    setIsUploading(false);
    setUploadProgressText("");

    // Revoke object URLs and clear queue
    clearQueue();

    if (uploadedCount > 0) {
      setStatusMessage({
        type: "success",
        text: `Successfully uploaded ${uploadedCount} photo${
          uploadedCount > 1 ? "s" : ""
        } to festival_media bucket and published to the gallery!${
          failedCount > 0 ? ` (${failedCount} failed)` : ""
        }`,
      });
      await loadMedia();
    } else {
      setStatusMessage({
        type: "error",
        text: `Failed to upload files. Please check network and permissions.`,
      });
    }
  };

  // Toggle photo publication status (Published vs Draft)
  const handleTogglePublication = async (asset: MediaAsset) => {
    const newStatus = !asset.is_published;
    setIsUpdatingStatus(asset.id);
    try {
      const res = await toggleMediaAssetPublicationServerAction(asset.id, newStatus);
      if (res.success && res.data) {
        const updated = res.data;
        setMediaList((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setStatusMessage({
          type: "success",
          text: `Photo ${newStatus ? "published to public gallery" : "unpublished (moved to draft)"}!`,
        });
      } else {
        setStatusMessage({
          type: "error",
          text: res.error || "Failed to toggle publication status.",
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to toggle publication status.",
      });
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  // Toggle photo archival status (Active vs Historical Archive)
  const handleToggleArchival = async (asset: MediaAsset) => {
    const newArchived = !asset.is_archived;
    setIsUpdatingStatus(asset.id);
    try {
      const res = await toggleMediaAssetArchivalServerAction(asset.id, newArchived);
      if (res.success && res.data) {
        const updated = res.data;
        setMediaList((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setStatusMessage({
          type: "success",
          text: newArchived
            ? "Photo moved to Historical Archive. It is safely preserved and excluded from the active public gallery."
            : "Photo restored to Active Gallery!",
        });
      } else {
        setStatusMessage({
          type: "error",
          text: res.error || "Failed to toggle archival status.",
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to toggle archival status.",
      });
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  // Reorder photos in active gallery
  const handleMoveOrder = async (asset: MediaAsset, direction: "up" | "down") => {
    const list = mediaList.filter((m) => !m.is_archived);
    const currentIndex = list.findIndex((m) => m.id === asset.id);
    if (currentIndex === -1) return;
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    const targetAsset = list[targetIndex];
    const newOrderCurrent = targetAsset.display_order ?? targetIndex;
    const newOrderTarget = asset.display_order ?? currentIndex;

    const updatedList = list.map((item) => {
      if (item.id === asset.id) return { ...item, display_order: newOrderCurrent };
      if (item.id === targetAsset.id) return { ...item, display_order: newOrderTarget };
      return item;
    });

    setMediaList((prev) =>
      prev.map((item) => {
        const found = updatedList.find((u) => u.id === item.id);
        return found ? found : item;
      })
    );

    try {
      await reorderMediaAssetsServerAction([
        { id: asset.id, display_order: newOrderCurrent },
        { id: targetAsset.id, display_order: newOrderTarget },
      ]);
    } catch (err: any) {
      console.error("Reorder failed:", err);
    }
  };

  // Delete an uploaded photo from storage and database
  const handleDelete = async (asset: MediaAsset) => {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this photo from the festival media storage and database?"
    );
    if (!confirmed) return;

    setDeletingId(asset.id);
    try {
      // 1. Client-side storage removal attempt
      const supabase = createClient();
      if (asset.file_url.includes("/festival_media/")) {
        const parts = asset.file_url.split("/festival_media/");
        if (parts[1]) {
          const storagePath = decodeURIComponent(parts[1].split("?")[0]);
          await supabase.storage.from("festival_media").remove([storagePath]);
        }
      }

      // 2. Client-side db deletion attempt
      let deletedDb = false;
      try {
        const { error } = await supabase
          .from("media_assets")
          .delete()
          .eq("id", asset.id);
        if (!error) deletedDb = true;
      } catch {}

      // 3. Server action ensures complete cleanup across RLS and storage
      if (!deletedDb) {
        await deleteMediaAssetServerAction(asset.id, asset.file_url);
      }

      // Optimistically update local state
      setMediaList((prev) => prev.filter((item) => item.id !== asset.id));

      if (activeLightboxAsset?.id === asset.id) {
        setActiveLightboxAsset(null);
      }

      setStatusMessage({
        type: "success",
        text: "Photo deleted successfully from storage and database.",
      });
    } catch (err: any) {
      console.error("Deletion error:", err);
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to delete photo.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const copyPublicUrl = (id: string, url: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const activeMedia = mediaList.filter((m) => !m.is_archived);
  const archivedMedia = mediaList.filter((m) => m.is_archived);
  const currentCollection =
    galleryView === "active"
      ? activeMedia
      : galleryView === "archived"
      ? archivedMedia
      : mediaList;

  const filteredMedia = currentCollection.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (item.caption && item.caption.toLowerCase().includes(q)) ||
      (item.uploaded_by && item.uploaded_by.toLowerCase().includes(q)) ||
      item.file_url.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
      <IsolatedOfficialHeader
        portalTitle="Official Media Operations"
        roleBadge="Media Team Portal"
        badgeColor="media"
        icon={Camera}
      />

      {/* Lightbox Modal */}
      {activeLightboxAsset && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="max-w-4xl w-full bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-black/50">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                <Camera className="w-4 h-4 text-[#86f5f6]" />
                <span>Media Asset Preview</span>
              </div>
              <button
                onClick={() => setActiveLightboxAsset(null)}
                className="p-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Image Preview Container */}
            <div className="relative flex-1 min-h-[300px] max-h-[60vh] bg-black flex items-center justify-center overflow-hidden p-2">
              <img
                src={activeLightboxAsset.file_url}
                alt={activeLightboxAsset.caption || "Festival photo"}
                className="max-h-full max-w-full object-contain rounded-xl"
              />
            </div>

            {/* Lightbox Details & Actions */}
            <div className="p-5 border-t border-zinc-800 bg-zinc-950 space-y-3">
              <div>
                <p className="text-sm font-semibold text-white">
                  {activeLightboxAsset.caption || "No caption provided"}
                </p>
                <div className="flex items-center gap-3 text-xs text-zinc-400 font-mono mt-1">
                  <span>Uploaded by: <strong className="text-zinc-300">{activeLightboxAsset.uploaded_by || "Media Team"}</strong></span>
                  <span>•</span>
                  <span>{new Date(activeLightboxAsset.created_at).toLocaleString()}</span>
                </div>
              </div>

              {/* Google Drive HD original link status */}
              {activeLightboxAsset.hd_drive_url ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl bg-black/60 border border-zinc-800/80">
                  <div className="flex items-center gap-2 min-w-0">
                    <HardDrive className="w-4 h-4 text-[#86f5f6] shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[0.625rem] font-mono uppercase text-zinc-400 block font-bold">Google Drive HD Original</span>
                      <a
                        href={activeLightboxAsset.hd_drive_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono text-[#86f5f6] hover:underline truncate block"
                      >
                        {activeLightboxAsset.hd_drive_url}
                      </a>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={activeLightboxAsset.hd_drive_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 hover:bg-[#86f5f6]/20 flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Test Open Drive</span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-2xl bg-zinc-900/30 border border-zinc-800/60">
                  <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
                    <HardDrive className="w-4 h-4 text-zinc-600" />
                    <span>No Google Drive HD link attached</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditModal(activeLightboxAsset)}
                    className="px-3 py-1 rounded-xl text-xs font-mono font-bold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 hover:bg-[#86f5f6]/20 transition-colors cursor-pointer"
                  >
                    + Attach Drive Link
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-900">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyPublicUrl(activeLightboxAsset.id, activeLightboxAsset.file_url)}
                    className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-zinc-900 border border-zinc-800 hover:border-[#86f5f6]/40 text-zinc-300 hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    {copiedId === activeLightboxAsset.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">URL Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#86f5f6]" />
                        <span>Copy Public URL</span>
                      </>
                    )}
                  </button>

                  <a
                    href={activeLightboxAsset.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white flex items-center gap-1.5 transition-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Preview</span>
                  </a>

                  <button
                    onClick={() => openEditModal(activeLightboxAsset)}
                    className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-zinc-900 border border-zinc-800 hover:border-amber-400/50 text-zinc-300 hover:text-amber-300 flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Edit Details</span>
                  </button>
                </div>

                <button
                  onClick={() => handleDelete(activeLightboxAsset)}
                  disabled={deletingId === activeLightboxAsset.id}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingId === activeLightboxAsset.id ? "Deleting..." : "Delete Photo"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Photo Details Modal */}
      {editingAsset && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="max-w-xl w-full bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-black/50">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
                <Edit3 className="w-4 h-4 text-amber-400" />
                <span className="font-bold">Edit Photo Details & HD Link</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                disabled={isSavingEdit}
                className="p-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 space-y-5">
              {/* Thumbnail and metadata summary */}
              <div className="flex items-center gap-4 p-3 rounded-2xl bg-black/50 border border-zinc-900">
                <img
                  src={editingAsset.file_url}
                  alt={editingAsset.caption || "Thumbnail"}
                  className="w-16 h-16 object-cover rounded-xl border border-zinc-800 shrink-0"
                />
                <div className="min-w-0 flex-1 text-xs font-mono text-zinc-400 space-y-1">
                  <p className="text-white font-sans font-semibold truncate">
                    {editingAsset.caption || "No caption set"}
                  </p>
                  <p className="text-[0.6875rem] text-zinc-500">
                    Uploaded: {new Date(editingAsset.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {editError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              {/* Caption field */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono font-bold text-zinc-300 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#86f5f6]" /> Caption / Event Tags
                </label>
                <input
                  type="text"
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  disabled={isSavingEdit}
                  placeholder="e.g. Stage 1 - Western Vocal Finals • #Stage1"
                  className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#86f5f6]/50 font-mono placeholder:text-zinc-600"
                />
              </div>

              {/* Google Drive HD URL field */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-mono font-bold text-zinc-300 flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-[#86f5f6]" /> Google Drive HD Link
                  </label>
                  {editDriveUrl.trim() && (
                    isValidGoogleDriveUrl(editDriveUrl) ? (
                      <span className="text-[0.625rem] font-mono text-emerald-400 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Valid Drive link
                      </span>
                    ) : (
                      <span className="text-[0.625rem] font-mono text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Must be drive.google.com
                      </span>
                    )
                  )}
                </div>
                <input
                  type="url"
                  value={editDriveUrl}
                  onChange={(e) => setEditDriveUrl(e.target.value)}
                  disabled={isSavingEdit}
                  placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                  className={`w-full bg-black border text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none font-mono placeholder:text-zinc-600 ${
                    editDriveUrl.trim() && !isValidGoogleDriveUrl(editDriveUrl)
                      ? "border-rose-500/60 focus:border-rose-500"
                      : "border-zinc-800 focus:border-[#86f5f6]/50"
                  }`}
                />
                <div className="flex items-center justify-between text-[0.6875rem] font-mono text-zinc-500 pt-1">
                  <span>Enter the shareable Google Drive link to the original high-resolution photo.</span>
                  {editDriveUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => setEditDriveUrl("")}
                      className="text-zinc-400 hover:text-rose-400 transition-colors underline cursor-pointer shrink-0 ml-2"
                    >
                      Clear Link
                    </button>
                  )}
                </div>

                {/* Test button if valid link is entered */}
                {editDriveUrl.trim() && isValidGoogleDriveUrl(editDriveUrl) && (
                  <div className="pt-1">
                    <a
                      href={editDriveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 hover:bg-[#86f5f6]/20 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Test Open Drive Link in New Tab</span>
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 border-t border-zinc-800 bg-black/60 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                disabled={isSavingEdit}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={isSavingEdit || (editDriveUrl.trim() !== "" && !isValidGoogleDriveUrl(editDriveUrl))}
                className="px-5 py-2 rounded-xl text-xs font-mono font-bold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.02] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSavingEdit ? (
                  <>
                    <LoadingSpinner size="sm" color="black" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 text-black" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8 font-sans">
        {/* Banner */}
        <div className="bg-zinc-950 p-6 sm:p-8 rounded-3xl border border-zinc-800/80 shadow-2xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                Festival Media Operations
              </h1>
            </div>

            {/* Quick Stats Pill */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="bg-black/60 border border-zinc-800 rounded-2xl p-4 text-center min-w-[120px]">
                <span className="text-[0.625rem] font-mono uppercase tracking-wider text-zinc-500 block">
                  Total Photos
                </span>
                <span className="text-2xl font-black text-white font-mono">
                  {mediaList.length}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Notifications Toast */}
        {statusMessage && (
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between text-xs font-mono ${
              statusMessage.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/30 text-rose-300"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {statusMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button
              onClick={() => setStatusMessage(null)}
              className="p-1 rounded-lg hover:bg-black/20 text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* MEDIA CONSOLE NAVIGATION TABS */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-zinc-800 scrollbar-none font-sans">
          <button
            type="button"
            onClick={() => setActiveTab("photos")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
              activeTab === "photos"
                ? "bg-[#86f5f6] text-black shadow-lg shadow-[#86f5f6]/10"
                : "bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800"
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Photos & Gallery ({mediaList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("beyond_the_frame")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
              activeTab === "beyond_the_frame"
                ? "bg-red-500 text-white shadow-lg shadow-red-500/20"
                : "bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800"
            }`}
          >
            <Youtube className="w-4 h-4" />
            <span>Beyond the Frame (16:9)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("moments_in_motion")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
              activeTab === "moments_in_motion"
                ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg"
                : "bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800"
            }`}
          >
            <Film className="w-4 h-4" />
            <span>Moments in Motion (9:16)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
              activeTab === "settings"
                ? "bg-zinc-200 text-black shadow-lg"
                : "bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800"
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Section Settings</span>
          </button>
        </div>

        {activeTab === "photos" && (
          <>
            {/* UPLOAD SECTION */}
            <section className="bg-zinc-950 p-6 sm:p-8 rounded-3xl border border-zinc-800/90 shadow-2xl space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#86f5f6]/10 text-[#86f5f6]">
                <UploadCloud className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white tracking-tight">
                  Upload Event Photos
                </h2>
                <p className="text-xs text-zinc-400 font-mono">
                  Select or drag multiple event pictures to publish directly to festival storage.
                </p>
              </div>
            </div>

            {queuedFiles.length > 0 && (
              <button
                type="button"
                onClick={clearQueue}
                disabled={isUploading}
                className="text-xs font-mono text-zinc-400 hover:text-rose-400 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Clear Queue ({queuedFiles.length})
              </button>
            )}
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all cursor-pointer flex flex-col items-center justify-center space-y-4 ${
              isDragging
                ? "border-[#86f5f6] bg-[#86f5f6]/10 scale-[1.01]"
                : "border-zinc-800 hover:border-[#86f5f6]/40 bg-black/40 hover:bg-zinc-900/30"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFilesAdded(e.target.files);
                }
              }}
              multiple
              accept="image/*"
              className="hidden"
            />

            <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[#86f5f6] shadow-lg">
              <UploadCloud className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-bold text-white">
                Drag and drop your event photos here, or{" "}
                <span className="text-[#86f5f6] underline underline-offset-4">browse files</span>
              </p>
              <p className="text-xs text-zinc-500 font-mono">
                Support multiple files. Add webP file
              </p>
            </div>
          </div>

          {/* Queued Photos List with Individual 1-to-1 Metadata */}
          {queuedFiles.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-bold text-zinc-300">
                    Queued for upload ({queuedFiles.length} {queuedFiles.length === 1 ? "photo" : "photos"}):
                  </span>
                  <span className="text-[0.6875rem] font-mono text-zinc-500">
                    Each photo has its own independent caption and dedicated Google Drive HD link.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearQueue}
                  disabled={isUploading}
                  className="self-start sm:self-auto text-[0.6875rem] font-mono text-zinc-400 hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" /> Clear Queue
                </button>
              </div>

              {/* Individual Item Cards */}
              <div className="space-y-3 max-h-[35rem] overflow-y-auto pr-1">
                {queuedFiles.map((qf, index) => {
                  const trimmedUrl = qf.hdDriveUrl.trim();
                  const isHdUrlValid = trimmedUrl ? isValidGoogleDriveUrl(trimmedUrl) : null;
                  const sizeKb = (qf.file.size / 1024).toFixed(0);

                  return (
                    <div
                      key={qf.id}
                      className="bg-black/60 rounded-2xl border border-zinc-800/80 p-3.5 sm:p-4 flex flex-col md:flex-row gap-4 items-start transition-all hover:border-zinc-700/80"
                    >
                      {/* Thumbnail & File Details */}
                      <div className="flex items-center md:flex-col gap-3 w-full md:w-[7.5rem] shrink-0">
                        <div className="relative w-20 h-20 md:w-[7.5rem] md:h-[7.5rem] rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 shrink-0">
                          <img
                            src={qf.previewUrl}
                            alt={qf.file.name}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1 left-1 bg-black/80 text-[0.5625rem] font-mono text-[#86f5f6] px-1.5 py-0.5 rounded">
                            #{index + 1}
                          </span>
                        </div>
                        <div className="flex-1 md:w-full overflow-hidden">
                          <p className="text-xs font-mono font-medium text-zinc-200 truncate" title={qf.file.name}>
                            {qf.file.name}
                          </p>
                          <p className="text-[0.6875rem] font-mono text-zinc-500">
                            {sizeKb} KB
                          </p>
                          <button
                            type="button"
                            onClick={() => removeQueuedFile(qf.id)}
                            disabled={isUploading}
                            className="mt-1 md:mt-2 text-[0.6875rem] font-mono text-rose-400 hover:text-rose-300 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3 h-3" /> Remove
                          </button>
                        </div>
                      </div>

                      {/* Inputs: Caption and HD Drive URL */}
                      <div className="flex-1 w-full space-y-3">
                        {/* Caption */}
                        <div className="space-y-1">
                          <label className="text-[0.75rem] font-bold text-zinc-300 flex items-center gap-1.5 font-mono">
                            <Tag className="w-3 h-3 text-[#86f5f6]" /> Caption / Tags (Optional)
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Stage 1 - Western Vocal Finals • #Stage1 #Finals"
                            value={qf.caption}
                            onChange={(e) => updateQueuedItemCaption(qf.id, e.target.value)}
                            disabled={isUploading}
                            className="w-full bg-zinc-950 border border-zinc-800 text-white rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#86f5f6]/50 font-mono placeholder:text-zinc-600"
                          />
                        </div>

                        {/* Dedicated HD Link */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-[0.75rem] font-bold text-zinc-300 flex items-center gap-1.5 font-mono">
                              <HardDrive className="w-3 h-3 text-[#86f5f6]" /> Dedicated Google Drive HD Link (Optional)
                            </label>
                            {trimmedUrl && (
                              isHdUrlValid ? (
                                <span className="text-[0.625rem] font-mono text-emerald-400 flex items-center gap-1">
                                  <Check className="w-3 h-3" /> Valid Drive link
                                </span>
                              ) : (
                                <span className="text-[0.625rem] font-mono text-rose-400 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" /> Must be drive.google.com link
                                </span>
                              )
                            )}
                          </div>
                          <input
                            type="url"
                            placeholder="https://drive.google.com/file/d/1.../view?usp=sharing"
                            value={qf.hdDriveUrl}
                            onChange={(e) => updateQueuedItemHdUrl(qf.id, e.target.value)}
                            disabled={isUploading}
                            className={`w-full bg-zinc-950 border text-white rounded-xl px-3.5 py-2 text-xs focus:outline-none font-mono placeholder:text-zinc-600 ${
                              trimmedUrl && !isHdUrlValid
                                ? "border-rose-500/60 focus:border-rose-500"
                                : "border-zinc-800 focus:border-[#86f5f6]/50"
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Submit Upload Button */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <p className="text-[0.6875rem] text-zinc-500 font-mono">
                  Each photo is stored with its own dedicated Google Drive HD link for high-resolution gallery downloads.
                </p>
                <button
                  type="button"
                  onClick={handleUploadAll}
                  disabled={isUploading || queuedFiles.length === 0}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl font-extrabold text-xs sm:text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-[1.01] flex items-center justify-center gap-2 shadow-xl cursor-pointer disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <LoadingSpinner size="sm" color="black" />
                      <span>{uploadProgressText || "Uploading Photos..."}</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4 text-black" />
                      <span>Upload {queuedFiles.length} Photo{queuedFiles.length > 1 ? "s" : ""} to Cloud</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* MEDIA LIBRARY VIEW */}
        <section className="bg-zinc-950 p-6 sm:p-8 rounded-3xl border border-zinc-800/90 shadow-2xl space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-900 pb-5">
            <div>
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#86f5f6]" /> Uploaded Media Assets
                <span className="text-xs font-mono text-zinc-400 font-normal ml-2">
                  ({filteredMedia.length} {filteredMedia.length === 1 ? "photo" : "photos"})
                </span>
              </h2>
              <p className="text-xs text-zinc-400 font-mono mt-1">
                Manage live gallery curation, historical archives, and Google Drive HD links.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Search filter input */}
              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter by caption / tags..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-black border border-zinc-800 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 font-mono"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Refresh button */}
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 transition-colors cursor-pointer"
                title="Refresh library"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-[#86f5f6]" : ""}`} />
              </button>
            </div>
          </div>

          {/* Collection Filter Tabs: Active Gallery vs Historical Archive */}
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-900/80 pb-4">
            <button
              type="button"
              onClick={() => setGalleryView("active")}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                galleryView === "active"
                  ? "bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/40 shadow-sm"
                  : "bg-zinc-900/60 text-zinc-400 hover:text-white border border-zinc-800/80"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" />
              <span>Active Gallery</span>
              <span className="text-[0.625rem] px-1.5 py-0.5 rounded-full bg-black/60 border border-zinc-800">
                {activeMedia.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setGalleryView("archived")}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                galleryView === "archived"
                  ? "bg-violet-500/10 text-violet-300 border border-violet-500/40 shadow-sm"
                  : "bg-zinc-900/60 text-zinc-400 hover:text-white border border-zinc-800/80"
              }`}
            >
              <Archive className="w-3.5 h-3.5 text-violet-400" />
              <span>Historical Archive</span>
              <span className="text-[0.625rem] px-1.5 py-0.5 rounded-full bg-black/60 border border-zinc-800">
                {archivedMedia.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setGalleryView("all")}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                galleryView === "all"
                  ? "bg-white/10 text-white border border-white/30 shadow-sm"
                  : "bg-zinc-900/60 text-zinc-400 hover:text-white border border-zinc-800/80"
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 text-zinc-400" />
              <span>All Photos</span>
              <span className="text-[0.625rem] px-1.5 py-0.5 rounded-full bg-black/60 border border-zinc-800">
                {mediaList.length}
              </span>
            </button>
          </div>

          {/* Historical Archive Notice Banner */}
          {galleryView === "archived" && (
            <div className="bg-violet-950/30 border border-violet-800/50 rounded-2xl p-4 flex items-start gap-3">
              <Archive className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-violet-200">
                  Historical Media Archive — Safe Preservation Active
                </p>
                <p className="text-[0.6875rem] font-mono text-violet-300/80 leading-relaxed">
                  These historical photographs are preserved indefinitely in Supabase Storage and database records. They are safely excluded from the active public gallery to provide a clean showcase for 2026. You can restore or republish any photo at any time.
                </p>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center">
              <LoadingSpinner size="lg" label="Loading Media Assets..." />
            </div>
          ) : filteredMedia.length === 0 ? (
            <div className="p-12 text-center rounded-3xl border border-zinc-900 bg-black/40 space-y-3">
              <Camera className="w-10 h-10 text-zinc-600 mx-auto" />
              <h3 className="text-base font-bold text-white">
                {galleryView === "active"
                  ? "No Active Photos in Public Gallery"
                  : galleryView === "archived"
                  ? "No Archived Photos"
                  : "No Media Photos Found"}
              </h3>
              <p className="text-xs text-zinc-400 font-mono max-w-sm mx-auto">
                {searchQuery
                  ? `No photos matched your filter query "${searchQuery}".`
                  : galleryView === "active"
                  ? "The public gallery has been cleanly reset. Upload new photographs using the upload zone above to publish your first highlights!"
                  : "No photographs are currently archived."}
              </p>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="mt-2 px-4 py-2 text-xs font-mono font-bold bg-zinc-900 hover:bg-zinc-800 text-[#86f5f6] border border-zinc-800 rounded-xl transition-all cursor-pointer"
                >
                  Clear Filter
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredMedia.map((asset, index) => (
                <div
                  key={asset.id}
                  className="group rounded-2xl border border-zinc-800/80 bg-zinc-900/40 hover:border-[#86f5f6]/40 transition-all overflow-hidden flex flex-col justify-between shadow-lg hover:shadow-[#86f5f6]/5"
                >
                  {/* Image card preview */}
                  <div
                    onClick={() => setActiveLightboxAsset(asset)}
                    className="relative aspect-video sm:aspect-square bg-black overflow-hidden cursor-pointer"
                  >
                    <img
                      src={asset.file_url}
                      alt={asset.caption || "Festival photo"}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />

                    {/* Status Badges: Top Left */}
                    <div className="absolute top-2 left-2 z-10 flex flex-col gap-1 items-start">
                      {asset.is_archived ? (
                        <span className="text-[0.5625rem] font-mono font-bold text-violet-300 bg-violet-950/90 border border-violet-500/50 px-2 py-0.5 rounded-md shadow flex items-center gap-1 backdrop-blur-md">
                          <Archive className="w-2.5 h-2.5 text-violet-400" /> HISTORICAL ARCHIVE
                        </span>
                      ) : asset.is_published ? (
                        <span className="text-[0.5625rem] font-mono font-bold text-emerald-300 bg-emerald-950/90 border border-emerald-500/50 px-2 py-0.5 rounded-md shadow flex items-center gap-1 backdrop-blur-md">
                          <Check className="w-2.5 h-2.5 text-emerald-400" /> PUBLISHED
                        </span>
                      ) : (
                        <span className="text-[0.5625rem] font-mono font-bold text-amber-300 bg-amber-950/90 border border-amber-500/50 px-2 py-0.5 rounded-md shadow flex items-center gap-1 backdrop-blur-md">
                          <EyeOff className="w-2.5 h-2.5 text-amber-400" /> DRAFT (UNPUBLISHED)
                        </span>
                      )}
                    </div>

                    {/* HD Drive Indicator Chip: Top Right */}
                    {asset.hd_drive_url && (
                      <span className="absolute top-2 right-2 z-10 text-[0.5625rem] font-mono font-bold text-[#86f5f6] bg-black/85 px-2 py-0.5 rounded-md border border-[#86f5f6]/40 flex items-center gap-1 shadow backdrop-blur-md">
                        <HardDrive className="w-2.5 h-2.5" /> HD DRIVE
                      </span>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-3">
                      <span className="text-[0.625rem] font-mono font-bold text-white bg-black/60 px-2 py-1 rounded-lg backdrop-blur-sm flex items-center gap-1">
                        <Maximize2 className="w-3 h-3 text-[#86f5f6]" /> Click to view
                      </span>
                    </div>
                  </div>

                  {/* Caption & Metadata */}
                  <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      {asset.caption ? (
                        <p className="text-xs font-medium text-zinc-200 line-clamp-2">
                          {asset.caption}
                        </p>
                      ) : (
                        <p className="text-xs text-zinc-500 italic font-mono">
                          No caption provided
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-zinc-900/80 flex items-center justify-between text-[0.6875rem] font-mono text-zinc-400">
                      <span className="truncate max-w-[120px] text-zinc-500">
                        {asset.uploaded_by || "Media Team"}
                      </span>
                      <span>
                        {new Date(asset.created_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Actions footer */}
                  <div className="px-3.5 py-2.5 bg-black/40 border-t border-zinc-900 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => copyPublicUrl(asset.id, asset.file_url)}
                      className="text-[0.6875rem] font-mono font-bold text-zinc-400 hover:text-[#86f5f6] flex items-center gap-1 transition-colors cursor-pointer"
                      title="Copy Public URL"
                    >
                      {copiedId === asset.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1">
                      {/* Active Gallery actions */}
                      {!asset.is_archived ? (
                        <>
                          {/* Reordering Controls (Active view only) */}
                          {galleryView === "active" && activeMedia.length > 1 && (
                            <div className="flex items-center border border-zinc-800 rounded-lg overflow-hidden bg-black/40 mr-1">
                              <button
                                type="button"
                                onClick={() => handleMoveOrder(asset, "up")}
                                disabled={index === 0}
                                className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
                                title="Move up in display order"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveOrder(asset, "down")}
                                disabled={index === activeMedia.length - 1}
                                className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
                                title="Move down in display order"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {/* Toggle Publication Button */}
                          <button
                            type="button"
                            onClick={() => handleTogglePublication(asset)}
                            disabled={isUpdatingStatus === asset.id}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                              asset.is_published
                                ? "text-emerald-400 hover:bg-emerald-500/10 hover:text-amber-400"
                                : "text-zinc-500 hover:text-emerald-400 hover:bg-emerald-500/10"
                            }`}
                            title={asset.is_published ? "Unpublish from public gallery" : "Publish to public gallery"}
                          >
                            {asset.is_published ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {/* Archive Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleArchival(asset)}
                            disabled={isUpdatingStatus === asset.id}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-violet-300 hover:bg-violet-500/10 transition-colors cursor-pointer disabled:opacity-50"
                            title="Move to Historical Archive"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        /* Historical Archive actions */
                        <>
                          {/* Restore to Active Gallery */}
                          <button
                            type="button"
                            onClick={() => handleToggleArchival(asset)}
                            disabled={isUpdatingStatus === asset.id}
                            className="p-1.5 rounded-lg text-violet-400 hover:text-violet-200 hover:bg-violet-500/20 transition-colors cursor-pointer disabled:opacity-50"
                            title="Restore to Active Gallery"
                          >
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          </button>

                          {/* Publish directly to Live Gallery */}
                          <button
                            type="button"
                            onClick={() => handleTogglePublication(asset)}
                            disabled={isUpdatingStatus === asset.id}
                            className="p-1.5 rounded-lg text-emerald-400 hover:text-emerald-200 hover:bg-emerald-500/20 transition-colors cursor-pointer disabled:opacity-50"
                            title="Publish to Live Gallery"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {/* Edit Details */}
                      <button
                        type="button"
                        onClick={() => openEditModal(asset)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
                        title="Edit caption and Google Drive HD link"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={() => handleDelete(asset)}
                        disabled={deletingId === asset.id}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                        title="Delete photo permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </>
    )}

    {activeTab === "beyond_the_frame" && (
      <VideoShowcaseManager
        destination="beyond_the_frame"
        title="Beyond the Frame — 16:9 Landscape Showcase"
        description="Manage YouTube cinematic videos, featured spotlight selection, and official channel links."
      />
    )}

    {activeTab === "moments_in_motion" && (
      <VideoShowcaseManager
        destination="moments_in_motion"
        title="Moments in Motion — 9:16 Vertical Clips"
        description="Manage Instagram Reels and YouTube Shorts for the homepage vertical carousel."
      />
    )}

    {activeTab === "settings" && (
      <VideoSectionSettingsPanel />
    )}
      </main>
    </div>
  );
}
export default MediaConsole;
