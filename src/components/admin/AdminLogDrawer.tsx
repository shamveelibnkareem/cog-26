"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  X,
  History,
  RotateCcw,
  Trash2,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  Sparkles,
  ShieldCheck,
  Calendar,
  Lock,
  RefreshCw,
  ChevronRight,
  Filter,
} from "lucide-react";
import { AdminLogItem } from "@/lib/types";
import { fetchAdminLogs, clearAdminLogs, subscribeToAdminLogs } from "@/lib/supabaseData";
import { cn } from "@/lib/utils";

interface AdminLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

function getActionBadgeStyle(actionType: string): { bg: string; text: string; border: string; label: string } {
  const t = (actionType || "").toUpperCase();

  if (t.includes("APPROV")) {
    return { bg: "bg-emerald-500/15", text: "text-emerald-400", border: "border-emerald-500/30", label: "Approved" };
  }
  if (t.includes("REVOK")) {
    return { bg: "bg-rose-500/15", text: "text-rose-400", border: "border-rose-500/30", label: "Revoked" };
  }
  if (t.includes("PUBLISH")) {
    return { bg: "bg-purple-500/15", text: "text-purple-400", border: "border-purple-500/30", label: "Published" };
  }
  if (t.includes("STATUS")) {
    return { bg: "bg-cyan-500/15", text: "text-cyan-400", border: "border-cyan-500/30", label: "Status" };
  }
  if (t.includes("SLOT") || t.includes("JUDGE")) {
    return { bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/30", label: "Judges" };
  }
  if (t.includes("STAGE")) {
    return { bg: "bg-indigo-500/15", text: "text-indigo-400", border: "border-indigo-500/30", label: "Stage" };
  }
  if (t.includes("LOCK") || t.includes("PORTAL")) {
    return { bg: "bg-pink-500/15", text: "text-pink-400", border: "border-pink-500/30", label: "Security" };
  }
  if (t.includes("RANK") || t.includes("POINT") || t.includes("RECALCULAT")) {
    return { bg: "bg-teal-500/15", text: "text-teal-400", border: "border-teal-500/30", label: "Leaderboard" };
  }
  if (t.includes("SCHEDULE") || t.includes("TIME")) {
    return { bg: "bg-yellow-500/15", text: "text-yellow-400", border: "border-yellow-500/30", label: "Schedule" };
  }

  return { bg: "bg-zinc-800/60", text: "text-zinc-300", border: "border-zinc-700/50", label: t };
}

function formatRelativeTime(isoString: string): string {
  try {
    const time = new Date(isoString).getTime();
    if (isNaN(time)) return "Recently";
    const diffSeconds = Math.max(0, Math.floor((Date.now() - time) / 1000));

    if (diffSeconds < 10) return "Just now";
    if (diffSeconds < 60) return `${diffSeconds}s ago`;

    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;

    return new Date(isoString).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "Recently";
  }
}

export function AdminLogDrawer({ isOpen, onClose }: AdminLogDrawerProps) {
  const [logs, setLogs] = useState<AdminLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<"ALL" | "APPROV" | "STATUS" | "SLOT" | "STAGE" | "OTHER">("ALL");
  const [isClearing, setIsClearing] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Load initial logs when drawer opens
  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const fetched = await fetchAdminLogs(100);
      setLogs(fetched);
    } catch (err) {
      console.warn("Could not load admin logs:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadLogs();
    }
  }, [isOpen]);

  // Realtime subscription for incoming logs
  useEffect(() => {
    const unsubscribe = subscribeToAdminLogs(
      (newLog) => {
        setLogs((prev) => {
          // Avoid duplicate entries
          if (prev.some((item) => item.id === newLog.id)) {
            return prev;
          }
          return [newLog, ...prev].slice(0, 100);
        });
      },
      () => {
        setLogs([]);
      }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const handleClearHistory = async () => {
    setIsClearing(true);
    try {
      const ok = await clearAdminLogs();
      if (ok) {
        setLogs([]);
        setShowClearConfirm(false);
      }
    } catch (err) {
      console.warn("Error clearing logs:", err);
    } finally {
      setIsClearing(false);
    }
  };

  // Filter and search
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      // Filter by category
      if (selectedFilter !== "ALL") {
        const type = (log.action_type || "").toUpperCase();
        if (selectedFilter === "OTHER") {
          const isStandard =
            type.includes("APPROV") ||
            type.includes("STATUS") ||
            type.includes("SLOT") ||
            type.includes("JUDGE") ||
            type.includes("STAGE");
          if (isStandard) return false;
        } else if (!type.includes(selectedFilter)) {
          return false;
        }
      }

      // Search query
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        log.description.toLowerCase().includes(q) ||
        log.action_type.toLowerCase().includes(q) ||
        (log.admin_user_id || "").toLowerCase().includes(q)
      );
    });
  }, [logs, selectedFilter, searchQuery]);

  return (
    <>
      {/* Backdrop overlay */}
      <div
        onClick={onClose}
        className={cn(
          "fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300",
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        aria-hidden="true"
      />

      {/* Slide-out Sidebar Drawer */}
      <aside
        className={cn(
          "fixed top-0 right-0 h-full w-[85vw] max-w-sm sm:w-96 bg-zinc-950 border-l border-zinc-800/90 z-50 shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out font-sans text-white select-none print:hidden",
          isOpen ? "translate-x-0" : "translate-x-full"
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Admin Activity Log"
      >
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-800/80 bg-zinc-900/50 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-extrabold text-white font-mono tracking-tight">
                  Activity Audit Trail
                </h3>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Realtime Sync Active" />
              </div>
              <p className="text-[0.625rem] text-zinc-400 font-mono">
                {logs.length} logged event{logs.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={loadLogs}
              disabled={isLoading}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              title="Refresh Logs"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin text-amber-400")} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Close Drawer (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="p-3 border-b border-zinc-800/60 bg-zinc-950/60 space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search audit trail..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-white text-xs rounded-xl pl-8 pr-7 py-1.5 focus:outline-none focus:border-amber-500/50 font-mono placeholder:text-zinc-600 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 custom-scrollbar text-[0.625rem] font-mono">
            {(
              [
                { id: "ALL", label: "All" },
                { id: "APPROV", label: "Approvals" },
                { id: "STATUS", label: "Status" },
                { id: "SLOT", label: "Judges" },
                { id: "STAGE", label: "Stages" },
                { id: "OTHER", label: "Other" },
              ] as const
            ).map((filter) => (
              <button
                key={filter.id}
                onClick={() => setSelectedFilter(filter.id)}
                className={cn(
                  "px-2 py-0.5 rounded-md border whitespace-nowrap transition-all font-semibold cursor-pointer",
                  selectedFilter === filter.id
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/50"
                    : "bg-zinc-900/80 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {/* Log Entries List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
          {isLoading && logs.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-xs font-mono space-y-2">
              <RefreshCw className="w-5 h-5 mx-auto animate-spin text-amber-400" />
              <p>Loading activity audit trail...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-xs font-mono space-y-2">
              <History className="w-8 h-8 mx-auto text-zinc-600 opacity-50" />
              <p className="font-bold text-zinc-400">No activity logged yet</p>
              <p className="text-[0.6875rem] text-zinc-600 max-w-xs mx-auto">
                Administrative actions like approvals, status changes, and slot resets will appear here in real-time.
              </p>
            </div>
          ) : (
            filteredLogs.map((log) => {
              const badge = getActionBadgeStyle(log.action_type);
              const relativeTime = formatRelativeTime(log.created_at);
              const exactTime = new Date(log.created_at).toLocaleString();

              return (
                <div
                  key={log.id}
                  className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3 hover:border-zinc-700/80 transition-all space-y-1.5 text-xs font-mono group"
                  title={`Logged: ${exactTime}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-[0.625rem] font-extrabold uppercase px-2 py-0.5 rounded-md border",
                        badge.bg,
                        badge.text,
                        badge.border
                      )}
                    >
                      {badge.label}
                    </span>
                    <span className="text-[0.625rem] text-zinc-500 font-normal shrink-0">
                      {relativeTime}
                    </span>
                  </div>

                  <p className="text-zinc-200 leading-snug font-sans text-xs break-words">
                    {log.description}
                  </p>

                  <div className="flex items-center justify-between text-[0.625rem] text-zinc-500 pt-0.5 border-t border-zinc-800/40">
                    <span className="truncate max-w-[150px]">
                      By: <span className="text-zinc-400">{log.admin_user_id || "admin"}</span>
                    </span>
                    <span className="text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity">
                      {exactTime.split(",")[1]?.trim()}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-3.5 border-t border-zinc-800/80 bg-zinc-900/40 shrink-0 space-y-2">
          {showClearConfirm ? (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2 text-center text-xs font-mono">
              <p className="text-rose-300 font-bold">Clear entire activity log?</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={isClearing}
                  onClick={handleClearHistory}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[0.6875rem] transition-all cursor-pointer"
                >
                  {isClearing ? "Clearing..." : "Yes, Clear All"}
                </button>
                <button
                  type="button"
                  disabled={isClearing}
                  onClick={() => setShowClearConfirm(false)}
                  className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[0.6875rem] transition-all cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[0.6875rem] text-zinc-500">
                Auto-saved audit trail
              </span>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="text-zinc-500 hover:text-rose-400 text-[0.6875rem] inline-flex items-center gap-1 transition-colors cursor-pointer"
                  title="Clear history"
                >
                  <Trash2 className="w-3 h-3" /> Clear History
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
