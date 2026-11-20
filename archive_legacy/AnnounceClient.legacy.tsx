"use client";

import { useState, useEffect, useMemo, useTransition } from "react";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import {
  Mic,
  Search,
  CheckCircle2,
  Circle,
  Trophy,
  Award,
  Maximize2,
  Minimize2,
  Lock,
  Volume2,
  RotateCcw,
  SlidersHorizontal,
  ArrowDownUp,
  Sparkles,
  Radio,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";
import { formatDisplayGrade } from "@/lib/pointCalculator";
import {
  toggleEventAnnouncedStatusAction,
  logoutAnnounceAction,
} from "@/app/actions/announceActions";
import { subscribeToAnnounceEventsUpdates } from "@/lib/supabaseData";
import Link from "next/link";

interface AnnounceClientProps {
  initialEvents: CompetitionEvent[];
  initialCandidates: EventCandidate[];
}

type TextScale = "normal" | "large" | "xl";
type FilterTab = "to_announce" | "all" | "announced";
type ReadoutOrder = "asc" | "desc"; // asc = 1st -> 3rd; desc = 3rd -> 1st (Suspense order)

export function AnnounceClient({ initialEvents, initialCandidates }: AnnounceClientProps) {
  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [candidates, setCandidates] = useState<EventCandidate[]>(initialCandidates);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("to_announce");
  const [textScale, setTextScale] = useState<TextScale>("large");
  const [readoutOrder, setReadoutOrder] = useState<ReadoutOrder>("desc"); // Default to stage suspense (3rd -> 1st)
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [optimisticToggling, setOptimisticToggling] = useState<Record<string, boolean>>({});
  const [lastAnnouncedId, setLastAnnouncedId] = useState<string | null>(null);

  // Sync props when updated from server
  useEffect(() => {
    setEvents(initialEvents);
    setCandidates(initialCandidates);
  }, [initialEvents, initialCandidates]);

  // Real-time Supabase update subscription
  useEffect(() => {
    const unsubscribe = subscribeToAnnounceEventsUpdates(() => {
      // Invalidate/refresh or poll in background
      startTransition(async () => {
        try {
          const { fetchEvents, fetchRegistrations } = await import("@/lib/supabaseData");
          const [freshEvts, freshCands] = await Promise.all([
            fetchEvents(),
            fetchRegistrations(),
          ]);
          setEvents(freshEvts);
          setCandidates(freshCands);
        } catch (err) {
          console.warn("[AnnounceClient] Real-time sync note:", err);
        }
      });
    });

    return () => unsubscribe();
  }, []);

  // Filter events strictly to PUBLISHED events
  const publishedEvents = useMemo(() => {
    return events.filter((e) => {
      const isPub =
        e.status?.toUpperCase() === "PUBLISHED" ||
        e.publication_status?.toLowerCase() === "published";
      return isPub;
    });
  }, [events]);

  // Handle Announced Checkbox toggle
  const handleToggleAnnounced = async (event: CompetitionEvent) => {
    const currentStatus = Boolean(
      optimisticToggling[event.id] !== undefined
        ? optimisticToggling[event.id]
        : event.is_announced
    );
    const nextStatus = !currentStatus;

    // Optimistic UI update
    setOptimisticToggling((prev) => ({ ...prev, [event.id]: nextStatus }));
    setEvents((prev) =>
      prev.map((e) =>
        e.id === event.id
          ? {
              ...e,
              is_announced: nextStatus,
              announced_at: nextStatus ? new Date().toISOString() : null,
            }
          : e
      )
    );

    if (nextStatus) {
      setLastAnnouncedId(event.id);
    }

    try {
      const res = await toggleEventAnnouncedStatusAction(event.id, nextStatus);
      if (!res.success) {
        // Revert on error
        setOptimisticToggling((prev) => ({ ...prev, [event.id]: currentStatus }));
        setEvents((prev) =>
          prev.map((e) =>
            e.id === event.id
              ? {
                  ...e,
                  is_announced: currentStatus,
                }
              : e
          )
        );
        console.error("Failed to update announced status:", res.error);
      }
    } catch (err) {
      // Revert on error
      setOptimisticToggling((prev) => ({ ...prev, [event.id]: currentStatus }));
      setEvents((prev) =>
        prev.map((e) =>
          e.id === event.id ? { ...e, is_announced: currentStatus } : e
        )
      );
      console.error("Error updating announcement status:", err);
    }
  };

  // Fullscreen toggle helper
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // Logout / Lock screen handler
  const handleLockScreen = async () => {
    await logoutAnnounceAction();
    document.cookie = "cog_announce_session=; path=/; max-age=0";
    window.location.reload();
  };

  // Text scale classes mapping
  const typography = useMemo(() => {
    switch (textScale) {
      case "xl":
        return {
          eventTitle: "text-3xl sm:text-4xl",
          candidateName: "text-2xl sm:text-3xl",
          teamName: "text-lg sm:text-xl",
          secretCode: "text-xl sm:text-2xl px-4 py-1.5",
          pointsText: "text-xl sm:text-2xl",
          rankBadge: "text-sm sm:text-base px-4 py-2",
          metaText: "text-sm sm:text-base",
        };
      case "large":
        return {
          eventTitle: "text-2xl sm:text-3xl",
          candidateName: "text-xl sm:text-2xl",
          teamName: "text-base sm:text-lg",
          secretCode: "text-lg sm:text-xl px-3.5 py-1",
          pointsText: "text-lg sm:text-xl",
          rankBadge: "text-xs sm:text-sm px-3.5 py-1.5",
          metaText: "text-xs sm:text-sm",
        };
      case "normal":
      default:
        return {
          eventTitle: "text-xl sm:text-2xl",
          candidateName: "text-lg sm:text-xl",
          teamName: "text-sm sm:text-base",
          secretCode: "text-base sm:text-lg px-3 py-1",
          pointsText: "text-base sm:text-lg",
          rankBadge: "text-xs px-3 py-1",
          metaText: "text-xs",
        };
    }
  }, [textScale]);

  // Tab counts
  const toAnnounceCount = publishedEvents.filter((e) => !e.is_announced).length;
  const announcedCount = publishedEvents.filter((e) => e.is_announced).length;

  // Filter and search
  const filteredEvents = useMemo(() => {
    return publishedEvents
      .filter((evt) => {
        // Tab filter
        if (activeTab === "to_announce" && evt.is_announced) return false;
        if (activeTab === "announced" && !evt.is_announced) return false;

        // Search query
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase().trim();

        const matchesName = evt.name?.toLowerCase().includes(q);
        const matchesCategory = evt.category?.toLowerCase().includes(q);
        const matchesVenue = evt.venue?.toLowerCase().includes(q);

        // Check matching candidate or secret code inside this event
        const matchingCand = candidates.some((c) => {
          if (c.event_id !== evt.id) return false;
          const cName = c.candidate_name?.toLowerCase() || "";
          const tName = c.team_name?.toLowerCase() || "";
          const code = (c.secret_code || "").toLowerCase();
          return (
            cName.includes(q) ||
            tName.includes(q) ||
            code.includes(q) ||
            `code ${code}`.includes(q)
          );
        });

        return matchesName || matchesCategory || matchesVenue || matchingCand;
      })
      .sort((a, b) => {
        // Unannounced first, then announced
        const isAnnA = a.is_announced ? 1 : 0;
        const isAnnB = b.is_announced ? 1 : 0;
        if (isAnnA !== isAnnB) return isAnnA - isAnnB;
        return a.name.localeCompare(b.name);
      });
  }, [publishedEvents, candidates, activeTab, searchQuery]);

  return (
    <div className="min-h-screen bg-black text-white selection:bg-zinc-800 selection:text-white font-sans flex flex-col">
      {/* Top Stage Announcer Navigation Bar */}
      <header className="sticky top-0 z-40 bg-black/95 backdrop-blur-md border-b border-zinc-800 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        {/* Left: Branding & Live Indicator */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-white shrink-0 shadow-sm">
            <Mic className="w-4 h-4 text-zinc-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base text-white tracking-wider uppercase font-mono">
                STAGE ANNOUNCER CONSOLE
              </span>
              <span className="flex items-center gap-1.5 text-[0.625rem] font-mono font-bold px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live Sync
              </span>
            </div>
            <p className="text-[0.6875rem] text-zinc-400 font-mono">
              Cognizium &apos;26 Official Published Results Readout Desk
            </p>
          </div>
        </div>

        {/* Right: Controls (Text scaler, Readout order, Fullscreen, Lock) */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Text Scaler */}
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-1 gap-0.5 text-xs font-mono font-bold">
            <span className="text-zinc-500 px-2 flex items-center gap-1 text-[0.6875rem]">
              <SlidersHorizontal className="w-3 h-3" />
              Size
            </span>
            <button
              onClick={() => setTextScale("normal")}
              aria-label="Normal font size"
              className={cn(
                "px-2.5 py-1 rounded-lg transition-colors",
                textScale === "normal"
                  ? "bg-white text-black font-black"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              A
            </button>
            <button
              onClick={() => setTextScale("large")}
              aria-label="Large font size"
              className={cn(
                "px-2.5 py-1 rounded-lg transition-colors",
                textScale === "large"
                  ? "bg-white text-black font-black"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              A+
            </button>
            <button
              onClick={() => setTextScale("xl")}
              aria-label="Extra large font size"
              className={cn(
                "px-2.5 py-1 rounded-lg transition-colors",
                textScale === "xl"
                  ? "bg-white text-black font-black"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              A++
            </button>
          </div>

          {/* Readout Order Switcher (Suspense vs Standard) */}
          <button
            onClick={() =>
              setReadoutOrder((prev) => (prev === "desc" ? "asc" : "desc"))
            }
            title={
              readoutOrder === "desc"
                ? "Current: 3rd → 2nd → 1st (Stage Suspense)"
                : "Current: 1st → 2nd → 3rd (Standard)"
            }
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs font-mono font-bold text-zinc-300 transition-colors"
          >
            <ArrowDownUp className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline text-zinc-400">Order:</span>
            <span className="text-white font-semibold">
              {readoutOrder === "desc" ? "3rd → 1st (Suspense)" : "1st → 3rd"}
            </span>
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            aria-label="Toggle Fullscreen"
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-white transition-colors"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          {/* Lock / Exit Button */}
          <button
            onClick={handleLockScreen}
            aria-label="Lock Stage Console"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-white text-xs font-mono font-bold transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">Lock Screen</span>
          </button>
        </div>
      </header>

      {/* Main Console Body */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 space-y-6">
        {/* Search & Filter Controls Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-zinc-950 p-3 sm:p-4 rounded-xl border border-zinc-800 shadow-sm">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1 bg-black p-1 rounded-xl border border-zinc-800 shrink-0">
            <button
              onClick={() => setActiveTab("to_announce")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors",
                activeTab === "to_announce"
                  ? "bg-white text-black shadow-sm"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <span>To Announce</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full text-[0.625rem]",
                  activeTab === "to_announce"
                    ? "bg-black text-white font-black"
                    : "bg-zinc-800 text-zinc-400"
                )}
              >
                {toAnnounceCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("all")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors",
                activeTab === "all"
                  ? "bg-white text-black shadow-sm"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <span>All Published</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full text-[0.625rem]",
                  activeTab === "all"
                    ? "bg-black text-white font-black"
                    : "bg-zinc-800 text-zinc-400"
                )}
              >
                {publishedEvents.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("announced")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors",
                activeTab === "announced"
                  ? "bg-white text-black shadow-sm"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <span>Announced</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full text-[0.625rem]",
                  activeTab === "announced"
                    ? "bg-black text-white font-black"
                    : "bg-zinc-800 text-zinc-400"
                )}
              >
                {announcedCount}
              </span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Search competition, secret code, candidate, or team..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-black border border-zinc-800 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-white placeholder:text-zinc-600 font-mono focus:outline-none focus:border-zinc-500 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-500 hover:text-white"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {filteredEvents.length === 0 && (
          <div className="p-12 text-center bg-zinc-950 border-2 border-zinc-800 rounded-3xl space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-zinc-900 border-2 border-zinc-800 flex items-center justify-center mx-auto text-zinc-600">
              <Trophy className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-white font-mono">
                {activeTab === "to_announce"
                  ? "All Published Results Have Been Announced!"
                  : "No Published Competitions Found"}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 font-mono max-w-md mx-auto">
                {searchQuery
                  ? "No results matched your search query. Try typing another candidate name, secret code, or event."
                  : activeTab === "to_announce"
                  ? "Great job! All verified competition results currently published have been marked as announced."
                  : "No published competition results found in the database yet."}
              </p>
            </div>
          </div>
        )}

        {/* Competition Cards Grid */}
        <div className="space-y-6">
          {filteredEvents.map((event) => {
            const isAnnounced = Boolean(
              optimisticToggling[event.id] !== undefined
                ? optimisticToggling[event.id]
                : event.is_announced
            );

            // Filter candidate results for this event
            const eventCandidates = candidates.filter((c) => c.event_id === event.id);
            const isGroup =
              event.event_type === "Group" || event.is_group_event === true;

            // Handle grouping if group event
            let displayCandidates = eventCandidates;
            if (isGroup) {
              const teamMap = new Map<string, { rep: EventCandidate; members: EventCandidate[] }>();
              eventCandidates.forEach((cand) => {
                const tName = cand.team_name || "Team";
                const rawCode = (cand.secret_code || (cand as any).code_letter || "").toString().replace(/^Code\s*/i, "").trim().toUpperCase();
                const key = rawCode ? `${tName}__${rawCode}` : (cand.team_name || cand.id);
                const existing = teamMap.get(key);
                if (!existing) {
                  teamMap.set(key, { rep: cand, members: [cand] });
                } else {
                  existing.members.push(cand);
                }
              });

              displayCandidates = Array.from(teamMap.values()).map(({ rep, members }) => {
                const names = members.map((m) => m.candidate_name).filter(Boolean);
                const combinedName =
                  names.length > 1
                    ? `${names[0]} & ${names.length - 1} teammate${names.length > 2 ? "s" : ""}`
                    : rep.candidate_name;

                return {
                  ...rep,
                  candidate_name: combinedName,
                };
              });
            }

            // Sort candidates by rank (1, 2, 3), fallback to points awarded
            const sortedCandidates = [...displayCandidates].sort((a, b) => {
              const rankA = a.rank && a.rank <= 3 ? a.rank : 99;
              const rankB = b.rank && b.rank <= 3 ? b.rank : 99;
              if (rankA !== rankB) return rankA - rankB;
              const ptsA = Number(a.points_awarded || a.total_calculated_points || 0);
              const ptsB = Number(b.points_awarded || b.total_calculated_points || 0);
              return ptsB - ptsA;
            });

            // Extract top winners (Rank 1, 2, 3)
            const winners = sortedCandidates.filter(
              (c) => c.rank === 1 || c.rank === 2 || c.rank === 3
            );

            // Sort winners based on announcer readout order
            const orderedWinners = [...winners].sort((a, b) => {
              const rA = a.rank || 99;
              const rB = b.rank || 99;
              if (readoutOrder === "desc") {
                // Suspense order: 3rd, then 2nd, then 1st
                return rB - rA;
              }
              // Standard order: 1st, 2nd, 3rd
              return rA - rB;
            });

            // Other evaluated participants (if any)
            const otherParticipants = sortedCandidates.filter(
              (c) => !c.rank || c.rank > 3
            );

            return (
              <section
                key={event.id}
                className={cn(
                  "rounded-2xl border transition-all p-5 sm:p-7 space-y-6 shadow-xl relative",
                  isAnnounced
                    ? "bg-black border-zinc-800/80 opacity-80"
                    : "bg-black border-zinc-800 hover:border-zinc-700"
                )}
              >
                {/* Competition Card Header */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-zinc-800">
                  {/* Event Details */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[0.6875rem] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800">
                        {event.category || "Stage Event"}
                      </span>
                      {event.venue && (
                        <span className="text-[0.6875rem] font-mono text-zinc-400 bg-zinc-900 px-2.5 py-1 rounded-md border border-zinc-800">
                          📍 {event.venue}
                        </span>
                      )}
                      <span className="text-[0.6875rem] font-mono text-zinc-400 bg-zinc-900 px-2.5 py-1 rounded-md border border-zinc-800">
                        👥 {event.event_type || (isGroup ? "Group" : "Individual")}
                      </span>
                      {isAnnounced ? (
                        <span className="text-[0.6875rem] font-mono font-bold px-2.5 py-1 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-700 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400" />
                          ANNOUNCED
                          {event.announced_at && (
                            <span className="text-zinc-500">
                              (
                              {new Date(event.announced_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              )
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-[0.6875rem] font-mono font-bold px-2.5 py-1 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800 flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 text-zinc-400 animate-pulse" />
                          PENDING ANNOUNCEMENT
                        </span>
                      )}
                    </div>

                    <h2
                      className={cn(
                        "font-black text-white tracking-tight leading-snug",
                        typography.eventTitle
                      )}
                    >
                      {event.name}
                    </h2>
                  </div>

                  {/* PROMINENT CHECKBOX / TOGGLE BUTTON */}
                  <div className="shrink-0 flex items-center gap-3">
                    <button
                      onClick={() => handleToggleAnnounced(event)}
                      role="checkbox"
                      aria-checked={isAnnounced}
                      aria-label={`Mark ${event.name} as announced`}
                      className={cn(
                        "w-full sm:w-auto px-5 py-3 rounded-xl font-mono font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 border transition-all active:scale-[0.98]",
                        isAnnounced
                          ? "bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                          : "bg-zinc-900 border-zinc-600 text-white hover:bg-white hover:text-black hover:border-white"
                      )}
                    >
                      {isAnnounced ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-zinc-300 shrink-0" />
                          <span>Announced</span>
                        </>
                      ) : (
                        <>
                          <Circle className="w-4 h-4 text-zinc-400 shrink-0" />
                          <span>Mark as Announced</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Winners List (Ordered according to readout preference) */}
                {orderedWinners.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs font-mono text-zinc-400 uppercase tracking-wider pb-1">
                      <span>
                        Official Podium Results ({orderedWinners.length} Winner
                        {orderedWinners.length > 1 ? "s" : ""})
                      </span>
                      <span className="text-zinc-400 font-mono">
                        Readout Sequence:{" "}
                        <strong className="text-white font-semibold">
                          {readoutOrder === "desc"
                            ? "3rd ➔ 2nd ➔ 1st (Stage Suspense)"
                            : "1st ➔ 2nd ➔ 3rd"}
                        </strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {orderedWinners.map((winner) => {
                        const isFirst = winner.rank === 1;
                        const isSecond = winner.rank === 2;
                        const isThird = winner.rank === 3;

                        // Secret Code Letter normalization
                        const secretCodeLetter = winner.secret_code
                          ? String(winner.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase()
                          : "-";

                        return (
                          <div
                            key={winner.id}
                            className="flex flex-col md:flex-row items-start md:items-center justify-between p-4 sm:p-5 rounded-xl border border-zinc-800 bg-zinc-950/90 hover:border-zinc-700 hover:bg-zinc-900/30 transition-all gap-4 shadow-sm"
                          >
                            {/* Left: Rank Badge + Secret Code Letter */}
                            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                              {/* Clean Monochrome Rank Badge */}
                              <div
                                className={cn(
                                  "font-bold font-mono uppercase tracking-wider rounded-lg flex items-center gap-2 shrink-0 border border-zinc-700 bg-zinc-900 text-white shadow-sm",
                                  typography.rankBadge
                                )}
                              >
                                {isFirst ? (
                                  <Trophy className="w-4 h-4 shrink-0 text-zinc-400" />
                                ) : isSecond ? (
                                  <Award className="w-4 h-4 shrink-0 text-zinc-400" />
                                ) : (
                                  <Award className="w-4 h-4 shrink-0 text-zinc-400" />
                                )}
                                <span>
                                  {isFirst
                                    ? "1ST PLACE"
                                    : isSecond
                                    ? "2ND PLACE"
                                    : "3RD PLACE"}
                                </span>
                              </div>

                              {/* CANDIDATE'S SECRET CODE LETTER */}
                              <div className="flex items-center gap-1.5 bg-black border border-zinc-800 px-3 py-1.5 rounded-lg">
                                <span className="text-[0.625rem] sm:text-xs font-mono font-bold text-zinc-500 uppercase">
                                  CODE
                                </span>
                                <span
                                  className={cn(
                                    "font-black font-mono text-white",
                                    typography.secretCode
                                  )}
                                >
                                  {secretCodeLetter}
                                </span>
                              </div>
                            </div>

                            {/* Middle: Candidate Name & Team Name */}
                            <div className="flex-1 min-w-0 space-y-1">
                              {/* Candidate Name */}
                              <h3
                                className={cn(
                                  "font-black text-white tracking-tight leading-snug break-words",
                                  typography.candidateName
                                )}
                              >
                                {formatCandidateNameWithPlace(
                                  winner.candidate_name,
                                  winner.place
                                )}
                              </h3>

                              {/* Team Name */}
                              <div className="flex items-center gap-2">
                                {winner.team_color && (
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                                    style={{ backgroundColor: winner.team_color }}
                                  />
                                )}
                                <span
                                  className={cn(
                                    "font-bold text-zinc-300 font-mono",
                                    typography.teamName
                                  )}
                                >
                                  {winner.team_name}
                                </span>
                                {winner.chest_number && (
                                  <span className="text-zinc-500 text-xs font-mono">
                                    • {winner.chest_number}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Right: Points Gained & Grade */}
                            <div className="flex items-center gap-3 shrink-0 self-end md:self-center font-mono">
                              {winner.grade && (
                                <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 font-bold text-xs sm:text-sm">
                                  Grade {formatDisplayGrade(winner.grade)}
                                </span>
                              )}
                              <div
                                className={cn(
                                  "px-3.5 py-1.5 rounded-lg bg-black border border-zinc-800 font-black font-mono text-white whitespace-nowrap shadow-inner",
                                  typography.pointsText
                                )}
                              >
                                +
                                {winner.points_awarded ||
                                  winner.total_calculated_points ||
                                  0}{" "}
                                Pts
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center text-zinc-500 font-mono text-sm bg-black/40 border border-zinc-900 rounded-2xl">
                    No winner scores or evaluations recorded for this event yet.
                  </div>
                )}

                {/* Other Evaluated Participants Collapsible (if any) */}
                {otherParticipants.length > 0 && (
                  <details className="group pt-2 border-t border-zinc-900">
                    <summary className="cursor-pointer text-xs font-mono text-zinc-500 hover:text-zinc-300 py-2 flex items-center justify-between select-none">
                      <span>
                        Other Evaluated Participants ({otherParticipants.length})
                      </span>
                      <span className="text-[0.6875rem] text-zinc-400 group-open:hidden">
                        View participants ▼
                      </span>
                      <span className="text-[0.6875rem] text-zinc-400 hidden group-open:inline">
                        Hide ▲
                      </span>
                    </summary>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3 pt-2">
                      {otherParticipants.map((cand) => (
                        <div
                          key={cand.id}
                          className="p-3 bg-black/60 border border-zinc-900 rounded-xl flex items-center justify-between gap-3 text-xs font-mono"
                        >
                          <div className="flex-1 min-w-0">
                            <span className="font-bold text-white block truncate">
                              {formatCandidateNameWithPlace(
                                cand.candidate_name,
                                cand.place
                              )}
                            </span>
                            <div className="flex items-center gap-2 mt-0.5 text-zinc-400 text-[0.6875rem]">
                              <span>Code: {cand.secret_code || "-"}</span>
                              <span>•</span>
                              <span className="truncate">{cand.team_name}</span>
                            </div>
                          </div>
                          {cand.grade && (
                            <span className="px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 font-bold text-[0.625rem]">
                              {formatDisplayGrade(cand.grade)}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </section>
            );
          })}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800 bg-black px-6 py-4 mt-12 text-center text-xs font-mono text-zinc-500 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span>Cognizium &apos;26 Stage Operations • Announcer Console</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/results" className="hover:text-white transition-colors flex items-center gap-1">
            <ExternalLink className="w-3 h-3" />
            <span>Public Scorecards</span>
          </Link>
          <Link href="/admin" className="hover:text-white transition-colors">
            Admin Console
          </Link>
        </div>
      </footer>
    </div>
  );
}
