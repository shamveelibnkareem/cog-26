"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { Activity, Search, X, MapPin, Clock } from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";
import { formatDisplayGrade } from "@/lib/pointCalculator";

interface ResultsClientProps {
  initialEvents: CompetitionEvent[];
  initialCandidates: EventCandidate[];
}

export function ResultsClient({ initialEvents, initialCandidates }: ResultsClientProps) {
  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [candidates, setCandidates] = useState<EventCandidate[]>(initialCandidates);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedDetailEvent, setSelectedDetailEvent] = useState<CompetitionEvent | null>(null);

  useEffect(() => {
    setEvents(initialEvents);
    setCandidates(initialCandidates);
  }, [initialEvents, initialCandidates]);

  // Handle ESC key to close open modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selectedDetailEvent) setSelectedDetailEvent(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedDetailEvent]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (selectedDetailEvent) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [selectedDetailEvent]);

  const filteredEvents = events
    .filter((evt) => {
      const matchesSearch =
        evt.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (evt.venue && evt.venue.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (evt.category && evt.category.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesSearch;
    })
    .sort((a, b) => {
      const isPubA = a.status === "PUBLISHED" || a.publication_status === "published";
      const isPubB = b.status === "PUBLISHED" || b.publication_status === "published";
      if (isPubA && !isPubB) return -1;
      if (!isPubA && isPubB) return 1;
      return 0;
    });

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      {/* Event Details Modal */}
      {selectedDetailEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedDetailEvent(null);
          }}
        >
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-3xl w-full p-6 sm:p-8 space-y-6 relative max-h-[90dvh] overflow-y-auto shadow-2xl">
            {/* Modal Header */}
            <div className="flex justify-between items-start pb-4 border-b border-zinc-900 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[0.625rem] font-mono font-bold uppercase tracking-wider text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/20">
                    {selectedDetailEvent.category}
                  </span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-[0.625rem] font-mono text-zinc-400">
                    {selectedDetailEvent.venue || "Festival Stage"}
                  </span>
                </div>
                <h3 id="detail-modal-title" className="text-2xl font-extrabold text-white tracking-tight mt-1">
                  {selectedDetailEvent.name}
                </h3>
                <span className="text-xs text-zinc-400 font-mono block">
                  Event Type: {selectedDetailEvent.event_type || "Individual"} • Enrolled:{" "}
                  {selectedDetailEvent.enrolled_count || 1}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setSelectedDetailEvent(null)}
                  aria-label="Close event scorecard"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            {(() => {
              const isPub =
                selectedDetailEvent.status === "PUBLISHED" ||
                selectedDetailEvent.publication_status === "published";
              if (!isPub) {
                return (
                  <div className="p-8 sm:p-12 text-center space-y-4 bg-black/60 border border-zinc-900 rounded-2xl">
                    <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-amber-400 shadow-inner">
                      <Clock className="w-7 h-7 animate-pulse" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-bold text-white text-lg font-mono">Results Not Published Yet</h4>
                      <p className="text-xs text-zinc-400 max-w-md mx-auto font-mono leading-relaxed">
                        Official scorecards for &ldquo;{selectedDetailEvent.name}&rdquo; are currently under
                        administrative evaluation. Final verified scores will appear here once approved.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-400 uppercase">
                      <span>Status: {selectedDetailEvent.status?.toUpperCase() || "LIVE"}</span>
                      <span>•</span>
                      <span>Category: {selectedDetailEvent.category}</span>
                    </div>
                  </div>
                );
              }

              // Published Event Winners
              const eventCandidatesList = candidates.filter((ec) => ec.event_id === selectedDetailEvent.id);
              const isGroup = selectedDetailEvent.event_type === "Group" || selectedDetailEvent.is_group_event === true;

              let displayCands = eventCandidatesList;
              if (isGroup) {
                const teamMap = new Map<string, { rep: EventCandidate; count: number }>();
                eventCandidatesList.forEach((ec) => {
                  const tName = ec.team_name || "Team";
                  const rawCode = (ec.secret_code || (ec as any).code_letter || "").toString().replace(/^Code\s*/i, "").trim().toUpperCase();
                  const groupKey = rawCode ? `${tName}__${rawCode}` : tName;
                  const existing = teamMap.get(groupKey);
                  if (!existing) {
                    teamMap.set(groupKey, { rep: ec, count: 1 });
                  } else {
                    existing.count += 1;
                  }
                });
                displayCands = Array.from(teamMap.values()).map(({ rep }) => {
                  const firstCandName = rep.candidate_name || rep.team_name || "Participant";
                  return {
                    ...rep,
                    candidate_name: `${firstCandName} & Team`,
                  };
                });
              }

              const sortedCandidates = [...displayCands].sort((a, b) => {
                const rankA = a.rank && a.rank <= 3 ? a.rank : 99;
                const rankB = b.rank && b.rank <= 3 ? b.rank : 99;
                if (rankA !== rankB) return rankA - rankB;
                const ptsA = Number(a.points_awarded || a.total_calculated_points || a.grade_points || 0);
                const ptsB = Number(b.points_awarded || b.total_calculated_points || b.grade_points || 0);
                return ptsB - ptsA;
              });

              const top3 = sortedCandidates.filter((c) => c.rank === 1 || c.rank === 2 || c.rank === 3);
              const others = sortedCandidates.filter((c) => !c.rank || c.rank > 3);

              return (
                <div className="space-y-6 font-sans">
                  {/* Top 3 Winners Vertical List */}
                  {top3.length > 0 && (
                    <div className="flex flex-col gap-2.5 sm:gap-3">
                      {top3.map((win) => {
                        const isFirst = win.rank === 1;
                        const isSecond = win.rank === 2;
                        const isThird = win.rank === 3;

                        return (
                          <div
                            key={win.id}
                            className={cn(
                              "flex flex-row items-center justify-between p-2.5 sm:p-4 border rounded-xl bg-zinc-950/80 transition-colors gap-2 sm:gap-4",
                              isFirst
                                ? "border-[#86f5f6]/30 bg-[#86f5f6]/[0.03] hover:border-[#86f5f6]/50"
                                : isSecond
                                ? "border-[#f5f8a9]/30 bg-[#f5f8a9]/[0.02] hover:border-[#f5f8a9]/50"
                                : "border-zinc-800/80 bg-zinc-900/20 hover:border-zinc-700"
                            )}
                          >
                            {/* Left: Rank Badge */}
                            <div className="shrink-0">
                              <span
                                className={cn(
                                  "inline-flex items-center justify-center px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg text-[0.625rem] sm:text-xs font-bold sm:font-black uppercase tracking-wider font-mono min-w-0 sm:min-w-[90px] text-center shadow-sm",
                                  isFirst
                                    ? "bg-[#86f5f6] text-black"
                                    : isSecond
                                    ? "bg-[#f5f8a9] text-black"
                                    : "bg-zinc-800 text-zinc-300 border border-zinc-700/80"
                                )}
                              >
                                {isFirst ? "1ST PLACE" : isSecond ? "2ND PLACE" : "3RD PLACE"}
                              </span>
                            </div>

                            {/* Middle: Candidate Name & Team */}
                            <div className="flex-1 min-w-0">
                              <h4 className="font-bold text-white text-xs sm:text-sm md:text-base leading-tight truncate">
                                {formatCandidateNameWithPlace(win.candidate_name || (win as any).name, win.place) || win.team_name || "Participant"}
                              </h4>
                              <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5">
                                {win.team_color && (
                                  <span
                                    className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 shadow-sm"
                                    style={{ backgroundColor: win.team_color }}
                                  />
                                )}
                                <span className="text-[0.625rem] sm:text-xs font-semibold text-zinc-400 font-mono truncate">
                                  {win.team_name}
                                </span>
                              </div>
                            </div>

                            {/* Right: Grade & Points */}
                            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 font-mono text-right">
                              {win.grade && (
                                <span className="px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 font-bold text-[0.625rem] sm:text-xs">
                                  Grade: {formatDisplayGrade(win.grade)}
                                </span>
                              )}
                              <span className="font-bold text-[#86f5f6] text-[0.6875rem] sm:text-sm whitespace-nowrap">
                                +{win.points_awarded || 0} Pts
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Others Section */}
                  {others.length > 0 && (
                    <div className="space-y-2.5 sm:space-y-3 pt-2">
                      <div className="border-t border-zinc-900 pt-3 sm:pt-4">
                        <span className="text-[0.6875rem] sm:text-xs font-mono font-bold text-zinc-400 uppercase tracking-wider">
                          Other Evaluated Participants ({others.length})
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5 sm:gap-2">
                        {others.map((cand) => (
                          <div
                            key={cand.id}
                            className="p-2 sm:p-3 rounded-xl border border-zinc-900 bg-zinc-950/60 flex items-center justify-between gap-2 sm:gap-3 font-mono text-xs hover:border-zinc-800 transition-colors"
                          >
                            <div className="flex-1 min-w-0">
                              <span className="font-bold text-white text-[0.6875rem] sm:text-xs block truncate">
                                {formatCandidateNameWithPlace(cand.candidate_name || (cand as any).name, cand.place) || cand.team_name || "Participant"}
                              </span>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                {cand.team_color && (
                                  <span
                                    className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: cand.team_color }}
                                  />
                                )}
                                <span className="text-zinc-500 text-[0.5625rem] sm:text-[0.625rem] truncate">{cand.team_name}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                              {cand.grade && (
                                <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 font-bold text-[0.5625rem] sm:text-[0.625rem]">
                                  Grade: {formatDisplayGrade(cand.grade)}
                                </span>
                              )}
                              <span className="font-bold text-[#f5f8a9] text-[0.625rem] sm:text-xs whitespace-nowrap">
                                +{cand.points_awarded || 0} Pts
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {displayCands.length === 0 && (
                    <div className="p-8 text-center text-zinc-500 text-sm font-mono">
                      No participant scores recorded for this event.
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Main Events List & Scorecards */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12 flex-1 w-full space-y-8">
        {/* Header Title Section */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#86f5f6]/5 to-transparent rounded-bl-full pointer-events-none" />
          <div className="space-y-2 relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
              <Activity className="w-3.5 h-3.5 text-[#86f5f6]" /> Competition Results & Scorecards
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Event Scorecard Directory
            </h1>
            <p className="text-sm text-zinc-400 max-w-2xl font-mono leading-relaxed">
              Official candidate ranks, awarded grades, and verified team points.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative z-10">
            <div className="px-4 py-2.5 rounded-xl bg-black border border-zinc-800 text-right font-mono">
              <span className="text-[0.625rem] text-zinc-500 uppercase block font-bold">Total Events</span>
              <span className="text-lg font-black text-[#86f5f6]">{events.length}</span>
            </div>
            <div className="px-4 py-2.5 rounded-xl bg-black border border-zinc-800 text-right font-mono">
              <span className="text-[0.625rem] text-zinc-500 uppercase block font-bold">Published</span>
              <span className="text-lg font-black text-[#f5f8a9]">
                {events.filter((e) => e.status === "PUBLISHED" || e.publication_status === "published").length}
              </span>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="relative w-full max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search event name, venue, category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl pl-10 pr-10 py-2.5 focus:outline-none focus:border-[#86f5f6]/60 focus:ring-1 focus:ring-[#86f5f6]/40 font-mono placeholder:text-zinc-600 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Responsive Grid Directory of Compact Clickable Cards */}
        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center space-y-3 bg-zinc-950 border border-dashed border-zinc-900 rounded-2xl font-mono">
            <p className="text-zinc-400 text-sm">
              {searchQuery
                ? `No competition events found matching "${searchQuery}".`
                : "No competition events found."}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-zinc-900 text-xs font-bold text-[#86f5f6] hover:bg-zinc-800 transition-colors"
              >
                Clear Search Filter
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredEvents.map((evt, idx) => {
              const isEventPublished = evt.status === "PUBLISHED" || evt.publication_status === "published";
              const decimalIndex = (idx + 1).toString().padStart(2, "0");

              return (
                <div
                  key={evt.id}
                  onClick={() => setSelectedDetailEvent(evt)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedDetailEvent(evt);
                    }
                  }}
                  className={cn(
                    "group p-5 rounded-2xl border bg-zinc-950 transition-all cursor-pointer flex flex-col justify-between space-y-4 hover:scale-[1.015] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]",
                    isEventPublished
                      ? "border-zinc-800 hover:border-[#86f5f6]/50 hover:shadow-lg hover:shadow-[#86f5f6]/5"
                      : "border-zinc-900 hover:border-amber-500/40"
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[0.625rem] font-mono font-bold text-zinc-500">
                          {`[0.${decimalIndex}]`}
                        </span>
                        <span className="text-[0.625rem] font-mono font-bold uppercase tracking-wider text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/20">
                          {evt.category}
                        </span>
                      </div>

                      {isEventPublished ? (
                        <span className="inline-flex items-center gap-1.5 text-[0.625rem] font-mono font-bold uppercase tracking-wider text-[#86f5f6] bg-[#86f5f6]/10 px-2.5 py-0.5 rounded-full border border-[#86f5f6]/30 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#86f5f6] animate-pulse" />
                          PUBLISHED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[0.625rem] font-mono font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/30 shrink-0">
                          <Clock className="w-3 h-3 text-amber-400" />
                          PENDING
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-white text-base group-hover:text-[#86f5f6] transition-colors leading-snug">
                      {evt.name}
                    </h4>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-zinc-900 text-xs font-mono">
                    <span className="text-zinc-500 text-[0.6875rem] truncate max-w-[170px] flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-zinc-600 shrink-0" />
                      {evt.venue || "Festival Stage"}
                    </span>
                    <span className="text-[#86f5f6] font-bold text-[0.6875rem] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      {isEventPublished ? "View Ranks →" : "Status Details →"}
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
