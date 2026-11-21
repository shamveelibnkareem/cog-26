"use client";

import React, { useState, useEffect, useCallback } from "react";
import { HardDrive, Check, AlertCircle, RefreshCw, ExternalLink, X, FolderCheck } from "lucide-react";
import {
  fetchGalleryHdDriveFolderUrlAction,
  saveGalleryHdDriveFolderUrlAction,
} from "@/app/actions/mediaActions";
import { isValidGoogleDriveFolderUrl } from "@/lib/mediaUrlParser";

interface GalleryHdFolderConfigCardProps {
  onSaved?: (url: string | null) => void;
  className?: string;
}

export function GalleryHdFolderConfigCard({ onSaved, className = "" }: GalleryHdFolderConfigCardProps) {
  const [folderUrl, setFolderUrl] = useState<string>("");
  const [activeUrl, setActiveUrl] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadCurrentUrl = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchGalleryHdDriveFolderUrlAction();
      if (res.success && res.url) {
        setFolderUrl(res.url);
        setActiveUrl(res.url);
      } else {
        setFolderUrl("");
        setActiveUrl("");
      }
    } catch {
      // Graceful fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrentUrl();
  }, [loadCurrentUrl]);

  const trimmedInput = folderUrl.trim();
  const isInputValid = trimmedInput ? isValidGoogleDriveFolderUrl(trimmedInput) : null;
  const hasChanges = trimmedInput !== activeUrl.trim();

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (trimmedInput && !isValidGoogleDriveFolderUrl(trimmedInput)) {
      setFeedback({
        type: "error",
        text: "Invalid Google Drive folder link. Must be a secure drive.google.com folder URL (e.g., https://drive.google.com/drive/folders/...). Direct file links are not allowed.",
      });
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await saveGalleryHdDriveFolderUrlAction(trimmedInput || null);
      if (res.success) {
        const saved = res.url || "";
        setActiveUrl(saved);
        setFolderUrl(saved);
        setFeedback({
          type: "success",
          text: saved
            ? "Gallery HD Google Drive Folder URL successfully updated and active for all Supabase photos!"
            : "Gallery HD Google Drive Folder URL cleared. HD download button is now disabled in the public gallery.",
        });
        if (onSaved) onSaved(res.url || null);
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Failed to update Google Drive folder URL.",
        });
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.message || "Failed to save Google Drive folder URL.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleClear = async () => {
    setFolderUrl("");
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await saveGalleryHdDriveFolderUrlAction(null);
      if (res.success) {
        setActiveUrl("");
        setFolderUrl("");
        setFeedback({
          type: "success",
          text: "Gallery HD Google Drive Folder URL cleared. HD download button is now disabled in the public gallery.",
        });
        if (onSaved) onSaved(null);
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Failed to clear folder URL.",
        });
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.message || "Failed to clear folder URL.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      className={`bg-zinc-950 p-5 sm:p-6 rounded-3xl border border-zinc-800/90 shadow-2xl space-y-4 font-sans ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-900 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/20 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                Gallery HD Google Drive Folder URL
              </h3>
              {isLoading ? (
                <span className="text-[0.625rem] font-mono px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
                  Loading...
                </span>
              ) : activeUrl ? (
                <span className="text-[0.625rem] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold flex items-center gap-1">
                  <FolderCheck className="w-2.5 h-2.5" /> Active
                </span>
              ) : (
                <span className="text-[0.625rem] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 font-bold">
                  Not Configured
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Centralized Google Drive folder shared across all Supabase Gallery photos for high-resolution original downloads.
            </p>
          </div>
        </div>

        {activeUrl && (
          <a
            href={activeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 hover:bg-[#86f5f6]/20 transition-colors self-start sm:self-auto shrink-0"
            title="Open current Google Drive folder in a new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Test Open Active Folder</span>
          </a>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 text-xs font-mono ${
            feedback.type === "success"
              ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-300"
              : "bg-rose-950/40 border-rose-500/30 text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-2">
        <div className="flex items-center justify-between text-xs font-mono">
          <label className="text-zinc-300 font-bold flex items-center gap-1.5">
            <span>Google Drive Folder Link</span>
          </label>
          {trimmedInput && (
            isInputValid ? (
              <span className="text-[0.625rem] font-mono text-emerald-400 flex items-center gap-1 font-bold">
                <Check className="w-3 h-3" /> Valid Google Drive folder URL
              </span>
            ) : (
              <span className="text-[0.625rem] font-mono text-rose-400 flex items-center gap-1 font-bold">
                <AlertCircle className="w-3 h-3" /> Must be a Google Drive folder link (not a file link)
              </span>
            )
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="url"
            value={folderUrl}
            onChange={(e) => setFolderUrl(e.target.value)}
            disabled={isSaving || isLoading}
            placeholder="https://drive.google.com/drive/folders/1abcXYZ... or https://drive.google.com/open?id=1abcXYZ..."
            className={`flex-1 bg-black border text-white rounded-xl px-4 py-2.5 text-xs font-mono placeholder:text-zinc-600 focus:outline-none ${
              trimmedInput && isInputValid === false
                ? "border-rose-500/60 focus:border-rose-500"
                : "border-zinc-800 focus:border-[#86f5f6]/50"
            }`}
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={
                isSaving ||
                isLoading ||
                (trimmedInput !== "" && isInputValid === false) ||
                !hasChanges
              }
              className="px-5 py-2.5 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-[1.02] disabled:opacity-40 disabled:hover:scale-100 flex items-center gap-2 cursor-pointer shadow-lg"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Folder URL</span>
              )}
            </button>
            {trimmedInput && (
              <button
                type="button"
                onClick={handleClear}
                disabled={isSaving || isLoading}
                className="px-3.5 py-2.5 rounded-xl font-mono text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 transition-colors cursor-pointer disabled:opacity-40"
                title="Clear link to disable HD downloads in public gallery"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[0.6875rem] font-mono text-zinc-500 pt-1 gap-1">
          <span>Enter the shared Google Drive folder URL containing all high-resolution festival photographs.</span>
          <span>Leave blank to cleanly disable HD download buttons in the public gallery.</span>
        </div>
      </form>
    </section>
  );
}
