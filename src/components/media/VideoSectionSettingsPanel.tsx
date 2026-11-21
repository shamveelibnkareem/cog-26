"use client";

import React, { useState, useEffect } from "react";
import { Sliders, Check, RefreshCw, AlertCircle, Sparkles, Youtube, Film } from "lucide-react";
import { VideoSectionSettings, DEFAULT_VIDEO_SECTION_SETTINGS } from "@/lib/types";
import {
  fetchVideoSectionSettingsAction,
  updateVideoSectionSettingsAction,
} from "@/app/actions/mediaVideoActions";
import { GalleryHdFolderConfigCard } from "./GalleryHdFolderConfigCard";

export function VideoSectionSettingsPanel() {
  const [settings, setSettings] = useState<VideoSectionSettings>(DEFAULT_VIDEO_SECTION_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    async function init() {
      setIsLoading(true);
      const res = await fetchVideoSectionSettingsAction();
      if (res.success) {
        setSettings(res.data);
      }
      setIsLoading(false);
    }
    init();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await updateVideoSectionSettingsAction(settings);
      if (res.success && res.data) {
        setSettings(res.data);
        setFeedback({
          type: "success",
          text: "Section settings successfully updated and revalidated across public routes.",
        });
      } else {
        setFeedback({ type: "error", text: res.error || "Failed to update settings." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Failed to save settings." });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-16 text-center space-y-2">
        <RefreshCw className="w-6 h-6 animate-spin text-cyan-400 mx-auto" />
        <p className="text-xs text-zinc-500 font-mono">Loading section configurations...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-8 font-sans">
      <div className="pb-4 border-b border-zinc-800">
        <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
          Public Section Configuration
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Control section visibility, subtitles, and official YouTube channel links on the homepage.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-3 text-xs sm:text-sm ${
            feedback.type === "success"
              ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-300"
              : "bg-rose-950/40 border-rose-500/30 text-rose-300"
          }`}
        >
          {feedback.type === "success" ? (
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Beyond the Frame Config */}
        <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950/90 border border-zinc-800 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center">
                <Youtube className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Beyond the Frame (16:9 Landscape)
                </h3>
                <p className="text-xs text-zinc-400">
                  YouTube cinematic showcase section on the homepage
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.beyond_the_frame_enabled}
                onChange={(e) =>
                  setSettings({ ...settings, beyond_the_frame_enabled: e.target.checked })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
            </label>
          </div>

          <div className="space-y-4 pt-2 border-t border-zinc-900">
            <div className="space-y-1">
              <label className="text-xs font-mono text-zinc-400 uppercase">
                Section Subtitle
              </label>
              <input
                type="text"
                value={settings.beyond_the_frame_subtitle}
                onChange={(e) =>
                  setSettings({ ...settings, beyond_the_frame_subtitle: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs sm:text-sm text-white"
                placeholder="Stories, visions, and moments from Cognizium."
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-mono text-zinc-400 uppercase">
                Official HIDA YouTube Channel URL
              </label>
              <input
                type="url"
                value={settings.hida_youtube_channel_url}
                onChange={(e) =>
                  setSettings({ ...settings, hida_youtube_channel_url: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs sm:text-sm text-white font-mono"
                placeholder="https://www.youtube.com/@hidafoundation"
              />
            </div>
          </div>
        </div>

        {/* Moments in Motion Config */}
        <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950/90 border border-zinc-800 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-pink-500/20 text-pink-400 border border-pink-500/30 flex items-center justify-center">
                <Film className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Moments in Motion (9:16 Vertical)
                </h3>
                <p className="text-xs text-zinc-400">
                  Vertical carousel for Instagram Reels & YouTube Shorts
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.moments_in_motion_enabled}
                onChange={(e) =>
                  setSettings({ ...settings, moments_in_motion_enabled: e.target.checked })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
            </label>
          </div>

          <div className="space-y-4 pt-2 border-t border-zinc-900">
            <div className="space-y-1">
              <label className="text-xs font-mono text-zinc-400 uppercase">
                Section Subtitle
              </label>
              <input
                type="text"
                value={settings.moments_in_motion_subtitle}
                onChange={(e) =>
                  setSettings({ ...settings, moments_in_motion_subtitle: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs sm:text-sm text-white"
                placeholder="Fast pulses, short clips, and festival energy on the fly."
              />
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs sm:text-sm font-bold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-lg"
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Saving Settings...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Save Section Settings</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Supabase Gallery HD Drive Central Configuration */}
      <div className="pt-6 border-t border-zinc-800">
        <GalleryHdFolderConfigCard />
      </div>
    </div>
  );
}
