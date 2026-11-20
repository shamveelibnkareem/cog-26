"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { Navbar } from "@/components/layout/Navbar";
import {
  Calendar,
  Clock,
  MapPin,
  Search,
  X,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Layers,
  Compass,
} from "lucide-react";
import { FestizeScheduleItem, FestizeApiResponse, FestizeScheduleResponse } from "@/lib/festize";
import { cn } from "@/lib/utils";

const MAIN_STAGES = ["LOCUS 360", "VERSE SPHERE", "NEBULA POLE", "LEXICON 0.1"];
const OFF_STAGES = ["SPIRAL 01", "SPIRAL 02", "SPIRAL 03", "SPIRAL 04"];

type StageFilterType = "ALL" | "MAIN" | "OFF";

export function ScheduleClient() {
  const [items, setItems] = useState<FestizeScheduleItem[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>("ALL");
  const [stageFilter, setStageFilter] = useState<StageFilterType>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSchedule = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const res = await fetch("/api/festize/schedule");
      const json: FestizeApiResponse<FestizeScheduleResponse> = await res.json();

      if (json.success && json.data?.items) {
        setItems(json.data.items);
        setIsStale(json.isStale);
        setLastSyncTime(json.lastSyncTime || null);
        setErrorMsg(null);
      } else {
        setErrorMsg(json.error || "Festival schedule is temporarily unavailable.");
        if (!json.isStale) {
          setItems([]);
        }
      }
    } catch {
      setErrorMsg("Unable to synchronize schedule.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule();
    const interval = setInterval(() => {
      loadSchedule(true);
    }, 60000);
    return () => clearInterval(interval);
  }, [loadSchedule]);

  // Helper to parse startTime safely in Asia/Kolkata timezone
  const parseEventTime = (startTimeStr: string, durationMinutes: number) => {
    try {
      const normalizedIso = startTimeStr.replace(" ", "T");
      const startDate = new Date(normalizedIso);
      const endDate = new Date(startDate.getTime() + durationMinutes * 60000);

      // Format in Asia/Kolkata
      const timeFormatter = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

      const dateFormatter = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        month: "short",
        day: "numeric",
      });

      const dayKeyFormatter = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });

      const now = new Date();
      let status: "LIVE" | "UPCOMING" | "COMPLETED" = "UPCOMING";
      if (now >= startDate && now <= endDate) {
        status = "LIVE";
      } else if (now > endDate) {
        status = "COMPLETED";
      }

      return {
        startDate,
        endDate,
        dayKey: dayKeyFormatter.format(startDate),
        dayLabel: dateFormatter.format(startDate),
        startTimeFormatted: timeFormatter.format(startDate),
        endTimeFormatted: timeFormatter.format(endDate),
        status,
      };
    } catch {
      return null;
    }
  };

  // Derive all unique Days
  const availableDays = useMemo(() => {
    const dayMap = new Map<string, string>();
    items.forEach((item) => {
      const parsed = parseEventTime(item.startTime, item.duration || 30);
      if (parsed) {
        dayMap.set(parsed.dayKey, parsed.dayLabel);
      }
    });

    const list = Array.from(dayMap.entries()).map(([key, label]) => ({
      key,
      label,
    }));

    return list.sort((a, b) => a.key.localeCompare(b.key));
  }, [items]);

  // Auto-select first day when loaded if "ALL" isn't preferred
  useEffect(() => {
    if (selectedDay === "ALL" && availableDays.length > 0) {
      setSelectedDay(availableDays[0].key);
    }
  }, [availableDays, selectedDay]);

  // Filter items
  const filteredSchedule = useMemo(() => {
    return items
      .map((item) => ({
        ...item,
        parsedTime: parseEventTime(item.startTime, item.duration || 30),
      }))
      .filter((item) => {
        if (!item.parsedTime) return false;

        // Day Filter
        if (selectedDay !== "ALL" && item.parsedTime.dayKey !== selectedDay) {
          return false;
        }

        // Stage Classification Filter
        const stageNameUpper = (item.stage?.name || "").trim().toUpperCase();
        if (stageFilter === "MAIN") {
          const isMain = MAIN_STAGES.some((s) => stageNameUpper.includes(s));
          if (!isMain) return false;
        } else if (stageFilter === "OFF") {
          const isOff = OFF_STAGES.some((s) => stageNameUpper.includes(s));
          if (!isOff) return false;
        }

        // Search Filter
        const q = searchQuery.toLowerCase().trim();
        if (q) {
          const matches =
            item.name.toLowerCase().includes(q) ||
            (item.category?.name || "").toLowerCase().includes(q) ||
            (item.stage?.name || "").toLowerCase().includes(q);
          if (!matches) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (!a.parsedTime || !b.parsedTime) return 0;
        return a.parsedTime.startDate.getTime() - b.parsedTime.startDate.getTime();
      });
  }, [items, selectedDay, stageFilter, searchQuery]);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8 md:py-12 flex-1 space-y-8 font-sans">
        {/* Header Title Section */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#86f5f6]/5 to-transparent rounded-bl-full pointer-events-none" />
          <div className="space-y-2 relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-[#86f5f6]" /> Official Festival Timeline
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] via-[#B4D3D9] to-[#f5f8a9]">
              Festival Schedule
            </h1>
            <p className="text-sm text-zinc-400 max-w-2xl font-mono leading-relaxed">
              Official stage programming, event runtimes, and live venue statuses in Indian Standard Time (IST).
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative z-10">
            <button
              onClick={() => loadSchedule(false)}
              disabled={isLoading || isRefreshing}
              aria-label="Refresh schedule"
              className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin text-[#86f5f6]")} />
            </button>
          </div>
        </div>

        {/* Stale Warning Banner */}
        {isStale && (
          <div className="flex items-center gap-2 p-3 px-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>Showing last available schedule from verified official snapshot</span>
            {lastSyncTime && (
              <span className="text-amber-400/80 ml-auto hidden sm:inline">
                Last synced: {new Date(lastSyncTime).toLocaleTimeString()}
              </span>
            )}
          </div>
        )}

        {/* Filters & Navigation Toolbar */}
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Day Selector Tabs */}
            {availableDays.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => setSelectedDay("ALL")}
                  className={cn(
                    "px-4 py-2 rounded-xl text-xs font-mono uppercase tracking-wider transition-all whitespace-nowrap border flex items-center gap-2",
                    selectedDay === "ALL"
                      ? "bg-[#86f5f6]/10 border-[#86f5f6] text-[#86f5f6] font-bold shadow-[0_0_15px_rgba(134,245,246,0.15)]"
                      : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                  )}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>All Days</span>
                </button>

                {availableDays.map((day, idx) => {
                  const active = selectedDay === day.key;
                  return (
                    <button
                      key={day.key}
                      onClick={() => setSelectedDay(day.key)}
                      className={cn(
                        "px-4 py-2 rounded-xl text-xs font-mono uppercase tracking-wider transition-all whitespace-nowrap border",
                        active
                          ? "bg-[#86f5f6]/10 border-[#86f5f6] text-[#86f5f6] font-bold shadow-[0_0_15px_rgba(134,245,246,0.15)]"
                          : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                      )}
                    >
                      Day {idx + 1} ({day.label})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search Box */}
            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search event, stage..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[44px] bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl pl-10 pr-10 py-2.5 focus:outline-none focus:border-[#86f5f6]/60 focus:ring-1 focus:ring-[#86f5f6]/40 font-mono placeholder:text-zinc-600 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Stage Classification Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none pt-1 border-t border-zinc-900">
            <span className="text-[0.625rem] font-mono uppercase font-bold text-zinc-500 mr-2 shrink-0">
              Stages:
            </span>
            <button
              onClick={() => setStageFilter("ALL")}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-mono uppercase tracking-wider transition-all border",
                stageFilter === "ALL"
                  ? "bg-white/10 border-white/30 text-white font-bold"
                  : "bg-zinc-950 border-zinc-900 text-zinc-500 hover:text-zinc-300"
              )}
            >
              All Venues
            </button>
            <button
              onClick={() => setStageFilter("MAIN")}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-mono uppercase tracking-wider transition-all border flex items-center gap-1.5",
                stageFilter === "MAIN"
                  ? "bg-[#86f5f6]/10 border-[#86f5f6]/40 text-[#86f5f6] font-bold"
                  : "bg-zinc-950 border-zinc-900 text-zinc-500 hover:text-zinc-300"
              )}
            >
              <Compass className="w-3 h-3" />
              <span>Main Stages (4)</span>
            </button>
            <button
              onClick={() => setStageFilter("OFF")}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-mono uppercase tracking-wider transition-all border flex items-center gap-1.5",
                stageFilter === "OFF"
                  ? "bg-[#f5f8a9]/10 border-[#f5f8a9]/40 text-[#f5f8a9] font-bold"
                  : "bg-zinc-950 border-zinc-900 text-zinc-500 hover:text-zinc-300"
              )}
            >
              <Layers className="w-3 h-3" />
              <span>Off-Stages (Spiral 01–04)</span>
            </button>
          </div>
        </div>

        {/* Content Area */}
        {isLoading ? (
          <div className="p-16 text-center space-y-3 bg-zinc-950 border border-zinc-800 rounded-2xl">
            <RefreshCw className="w-8 h-8 text-[#86f5f6] animate-spin mx-auto" />
            <p className="text-zinc-400 font-mono text-sm">Loading festival schedule...</p>
          </div>
        ) : errorMsg && items.length === 0 ? (
          <div className="p-12 sm:p-16 text-center space-y-4 bg-zinc-950 border border-zinc-800 rounded-2xl max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-[#86f5f6] shadow-inner">
              <Calendar className="w-7 h-7 text-[#86f5f6]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-black uppercase text-white font-mono">
                Schedule Temporarily Unavailable
              </h3>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed max-w-md mx-auto">
                Official stage timings are currently undergoing final ratification. Please check back shortly.
              </p>
            </div>
            <button
              onClick={() => loadSchedule(false)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-[#86f5f6] hover:bg-zinc-800 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry Synchronization
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 sm:p-16 text-center space-y-4 bg-zinc-950 border border-zinc-800 rounded-2xl max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-[#86f5f6] shadow-inner">
              <Sparkles className="w-7 h-7 text-[#86f5f6]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-black uppercase text-white font-mono">
                No Schedule Events Published Yet
              </h3>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed max-w-md mx-auto">
                Official program timelines will be populated once stages are active.
              </p>
            </div>
          </div>
        ) : filteredSchedule.length === 0 ? (
          <div className="p-12 text-center space-y-3 bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl font-mono">
            <p className="text-zinc-400 text-sm">
              No scheduled events found matching your filter criteria.
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setStageFilter("ALL");
              }}
              className="px-4 py-2 rounded-xl bg-zinc-900 text-xs font-bold text-[#86f5f6] hover:bg-zinc-800 transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          /* Responsive Schedule Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredSchedule.map((event) => {
              const pt = event.parsedTime;
              const isLive = pt?.status === "LIVE";
              const isCompleted = pt?.status === "COMPLETED";

              return (
                <div
                  key={event.id}
                  className={cn(
                    "p-5 sm:p-6 rounded-2xl border bg-zinc-950 flex flex-col justify-between space-y-5 transition-all shadow-xl hover:-translate-y-1 group relative overflow-hidden",
                    isLive
                      ? "border-[#86f5f6] shadow-[0_0_20px_rgba(134,245,246,0.15)] bg-zinc-950/90"
                      : isCompleted
                      ? "border-zinc-900 opacity-75"
                      : "border-zinc-800 hover:border-zinc-700"
                  )}
                >
                  <div className="space-y-4">
                    {/* Header: Status & Category */}
                    <div className="flex items-center justify-between gap-2">
                      {isLive ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/40 text-[#86f5f6] text-[0.625rem] font-mono font-bold uppercase tracking-wider animate-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#86f5f6]" />
                          LIVE NOW
                        </span>
                      ) : isCompleted ? (
                        <span className="text-[0.625rem] font-mono uppercase text-zinc-500 font-bold">
                          COMPLETED
                        </span>
                      ) : (
                        <span className="text-[0.625rem] font-mono uppercase text-[#f5f8a9] font-bold">
                          UPCOMING
                        </span>
                      )}

                      {event.category?.name && (
                        <span className="text-[0.625rem] font-mono uppercase text-zinc-400 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                          {event.category.name}
                        </span>
                      )}
                    </div>

                    {/* Program Title */}
                    <h3 className="font-extrabold text-white text-base sm:text-lg group-hover:text-[#86f5f6] transition-colors leading-snug">
                      {event.name}
                    </h3>

                    {/* Stage & Location Badge */}
                    <div className="flex items-center gap-1.5 text-xs font-mono text-zinc-300">
                      <MapPin className="w-3.5 h-3.5 text-[#86f5f6] shrink-0" />
                      <span className="font-bold">{event.stage?.name || "Festival Stage"}</span>
                    </div>
                  </div>

                  {/* Footer: Date, Time (IST), Duration */}
                  <div className="pt-3 border-t border-zinc-900 flex items-center justify-between text-xs font-mono text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-zinc-500" />
                      <span>
                        {pt?.startTimeFormatted} – {pt?.endTimeFormatted} IST
                      </span>
                    </div>

                    <span className="text-[0.6875rem] text-zinc-500">
                      {event.duration} min
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
