"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { Activity, Search, Printer, X, Image as ImageIcon, MapPin, Clock, ChevronRight, CheckCircle2, Trophy, Award } from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";
import { formatDisplayGrade } from "@/lib/pointCalculator";

interface ResultsClientProps {
  initialEvents: CompetitionEvent[];
  initialCandidates: EventCandidate[];
}

export function ResultsClient({ initialEvents, initialCandidates }: ResultsClientProps) {
  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [candidates, setCandidates] = useState<EventCandidate[]>(initialCandidates);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [posterEvent, setPosterEvent] = useState<CompetitionEvent | null>(null);
  const [selectedDetailEvent, setSelectedDetailEvent] = useState<CompetitionEvent | null>(null);

  const categories = ["All", "Fine Arts", "Digital Media", "Sculpture & Craft", "Sketching"];

  useEffect(() => {
    setEvents(initialEvents);
    setCandidates(initialCandidates);
  }, [initialEvents, initialCandidates]);

  // Handle ESC key to close open modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (posterEvent) setPosterEvent(null);
        if (selectedDetailEvent) setSelectedDetailEvent(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [posterEvent, selectedDetailEvent]);

  // Lock body scroll when any modal is open
  useEffect(() => {
    if (posterEvent || selectedDetailEvent) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [posterEvent, selectedDetailEvent]);

  const filteredEvents = events
    .filter((evt) => {
      const matchesCategory = selectedCategory === "All" || evt.category === selectedCategory;
      const matchesSearch =
        evt.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (evt.venue && evt.venue.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (evt.category && evt.category.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    })
    .sort((a, b) => {
      const isPubA = a.status === "PUBLISHED" || a.publication_status === "published";
      const isPubB = b.status === "PUBLISHED" || b.publication_status === "published";
      if (isPubA && !isPubB) return -1;
      if (!isPubA && isPubB) return 1;
      return 0;
    });

  const publishedCandidates = candidates;

  const handlePrintPoster = () => {
    window.print();
  };

  // Compute item counts for each category
  const categoryCounts = categories.reduce<Record<string, number>>((acc, cat) => {
    acc[cat] = cat === "All" ? events.length : events.filter((e) => e.category === cat).length;
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      {/* Result Poster Modal */}
      {posterEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="poster-modal-title"
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPosterEvent(null);
          }}
        >
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 relative max-h-[90dvh] overflow-y-auto shadow-2xl">
            {/* Modal Controls */}
            <div className="flex justify-between items-center pb-4 border-b border-zinc-800/80">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#86f5f6]" />
                <h3 id="poster-modal-title" className="font-bold text-white text-base font-mono">
                  Official Competition Result Poster
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrintPoster}
                  className="min-h-[44px] px-4 py-2 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs rounded-xl flex items-center gap-2 transition-all hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]"
                >
                  <Printer className="w-4 h-4 text-black" />
                  <span>Download / Print</span>
                </button>
                <button
                  onClick={() => setPosterEvent(null)}
                  aria-label="Close poster view"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Poster Card Printable Area */}
            <div
              id="poster-print-area"
              className="p-8 sm:p-10 rounded-2xl border border-zinc-800 bg-black text-center space-y-6 relative overflow-hidden"
            >
              {/* Technical Precision Header */}
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 border-b border-zinc-900 pb-3">
                <span className="text-[#86f5f6] font-bold">COGNIZIUM 2026</span>
                <span>OFFICIAL RESULT POSTER</span>
              </div>

              <div>
                <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#86f5f6] block">
                  OFFICIAL ART FESTIVAL RESULT POSTER
                </span>
                <h1 className="text-3xl sm:text-4xl font-black text-white uppercase mt-2 tracking-tight">
                  {posterEvent.name}
                </h1>
                <div className="flex flex-wrap items-center justify-center gap-2 mt-2 text-xs text-zinc-400 font-mono">
                  <span>Category: <strong className="text-zinc-200">{posterEvent.category}</strong></span>
                  <span>•</span>
                  <span>Venue: <strong className="text-zinc-200">{posterEvent.venue || "Main Hall"}</strong></span>
                </div>
              </div>

              {/* Winners & Participants Grid */}
              {(() => {
                const eventCands = publishedCandidates.filter((ec) => ec.event_id === posterEvent.id);
                const isGroup = posterEvent.event_type === "Group" || posterEvent.is_group_event === true;

                let displayCands = eventCands;
                if (isGroup) {
                  const teamMap = new Map<string, { rep: EventCandidate; count: number }>();
                  eventCands.forEach((ec) => {
                    const tName = ec.team_name || "Team";
                    const existing = teamMap.get(tName);
                    if (!existing) {
                      teamMap.set(tName, { rep: ec, count: 1 });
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

                if (displayCands.length === 0) {
                  return <p className="text-xs text-zinc-500 italic py-6">No evaluated participants recorded for this event.</p>;
                }

                const winners = displayCands
                  .filter((ec) => ec.rank && ec.rank <= 3)
                  .sort((a, b) => (a.rank || 0) - (b.rank || 0));

                const others = displayCands
                  .filter((ec) => !ec.rank || ec.rank > 3)
                  .sort((a, b) => (b.points_awarded || 0) - (a.points_awarded || 0));

                return (
                  <div className="space-y-6">
                    {/* Top 3 Podium */}
                    {winners.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                        {winners.map((w) => (
                          <div
                            key={w.id}
                            className={cn(
                              "p-4 rounded-xl border flex flex-col justify-between items-center text-center space-y-2 bg-zinc-950",
                              w.rank === 1
                                ? "border-[#86f5f6]/60 bg-[#86f5f6]/5"
                                : w.rank === 2
                                ? "border-[#f5f8a9]/50 bg-[#f5f8a9]/5"
                                : "border-zinc-800"
                            )}
                          >
                            <span
                              className={cn(
                                "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded font-mono",
                                w.rank === 1
                                  ? "bg-[#86f5f6] text-black"
                                  : w.rank === 2
                                  ? "bg-[#f5f8a9] text-black"
                                  : "bg-zinc-800 text-zinc-300"
                              )}
                            >
                              {w.rank === 1 ? "1st Place" : w.rank === 2 ? "2nd Place" : "3rd Place"}
                            </span>
                            <h4 className="font-bold text-white text-sm">
                              {formatCandidateNameWithPlace(w.candidate_name, w.place)}
                            </h4>
                            <span
                              className="text-[10px] font-semibold px-2 py-0.5 rounded text-white font-mono"
                              style={{ backgroundColor: w.team_color }}
                            >
                              {w.team_name}
                            </span>
                            <div className="text-xs font-mono font-bold text-[#86f5f6] pt-1 flex items-center gap-2">
                              <span>Grade: {formatDisplayGrade(w.grade)}</span>
                              <span>•</span>
                              <span>+{w.points_awarded || 0} Pts</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Poster Others Section */}
                    {others.length > 0 && (
                      <div className="pt-4 border-t border-zinc-900 text-left space-y-3 font-mono">
                        <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block text-center">
                          Other Evaluated Participants ({others.length})
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {others.map((cand) => (
                            <div
                              key={cand.id}
                              className="p-2.5 bg-zinc-950 border border-zinc-900 rounded-lg flex items-center justify-between"
                            >
                              <span className="font-bold text-white truncate text-xs">
                                {formatCandidateNameWithPlace(cand.candidate_name, cand.place)}
                              </span>
                              <span className="text-zinc-400 text-[10px] shrink-0 ml-2">
                                Grade: {formatDisplayGrade(cand.grade)} ({cand.points_awarded || 0} Pts)
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="pt-4 border-t border-zinc-900 flex justify-between items-center text-[10px] text-zinc-500 uppercase font-mono">
                <span>Verified by Festival Director</span>
                <span className="text-[#86f5f6] font-bold">CERTIFIED OFFICIAL SCORECARD</span>
              </div>
            </div>
          </div>
        </div>
      )}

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
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/20">
                    {selectedDetailEvent.category}
                  </span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-[10px] font-mono text-zinc-400">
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
                {(selectedDetailEvent.status === "PUBLISHED" ||
                  selectedDetailEvent.publication_status === "published") && (
                  <button
                    onClick={() => {
                      setPosterEvent(selectedDetailEvent);
                      setSelectedDetailEvent(null);
                    }}
                    className="min-h-[44px] px-3.5 py-2 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]"
                  >
                    <ImageIcon className="w-4 h-4 text-black" />
                    <span>Poster</span>
                  </button>
                )}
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
              const sortedCandidates = [...eventCandidatesList].sort((a, b) => {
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
                  {/* Top 3 Podium Winners */}
                  {top3.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {top3.map((win) => {
                        const isGold = win.rank === 1;
                        const isSilver = win.rank === 2;

                        return (
                          <div
                            key={win.id}
                            className={cn(
                              "p-4 rounded-2xl border flex flex-col justify-between space-y-3 bg-black",
                              isGold
                                ? "border-[#86f5f6]/50 bg-[#86f5f6]/5"
                                : isSilver
                                ? "border-[#f5f8a9]/40 bg-[#f5f8a9]/5"
                                : "border-zinc-800"
                            )}
                          >
                            <div className="flex justify-between items-center">
                              <span
                                className={cn(
                                  "px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-wider font-mono",
                                  isGold
                                    ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                                    : isSilver
                                    ? "bg-[#f5f8a9]/20 text-[#f5f8a9] border border-[#f5f8a9]/30"
                                    : "bg-zinc-900 text-zinc-300 border border-zinc-800"
                                )}
                              >
                                {win.rank === 1 ? "1st Place" : win.rank === 2 ? "2nd Place" : "3rd Place"}
                              </span>

                              <span className="text-xs font-mono font-bold text-[#86f5f6]">
                                +{win.points_awarded || 0} Pts
                              </span>
                            </div>

                            <div>
                              <h4 className="font-bold text-white text-base">
                                {formatCandidateNameWithPlace(win.candidate_name, win.place)}
                              </h4>
                              <div className="mt-1 flex items-center gap-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ backgroundColor: win.team_color }}
                                />
                                <span className="text-xs font-semibold text-zinc-300 font-mono">
                                  {win.team_name}
                                </span>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-zinc-900 flex justify-between items-center text-xs font-mono">
                              <span className="text-zinc-400">Awarded Grade</span>
                              <span className="font-bold text-[#86f5f6] text-sm">Grade: {formatDisplayGrade(win.grade)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Others Section */}
                  {others.length > 0 && (
                    <div className="space-y-3">
                      <div className="border-t border-zinc-900 pt-4">
                        <span className="text-xs font-mono font-bold text-zinc-400 uppercase tracking-wider">
                          Other Evaluated Participants ({others.length})
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {others.map((cand) => (
                          <div
                            key={cand.id}
                            className="p-3 rounded-xl border border-zinc-900 bg-black flex items-center justify-between gap-3 font-mono text-xs"
                          >
                            <div>
                              <span className="font-bold text-white text-xs block">
                                {formatCandidateNameWithPlace(cand.candidate_name, cand.place)}
                              </span>
                              <span className="text-zinc-400 text-[10px]">{cand.team_name}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 font-bold text-[10px]">
                                {formatDisplayGrade(cand.grade)}
                              </span>
                              <span className="font-bold text-[#f5f8a9] text-xs">
                                +{cand.points_awarded || 0} Pts
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {eventCandidatesList.length === 0 && (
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
              Official candidate ranks, awarded grades, team points, and downloadable winner result posters.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative z-10">
            <div className="px-4 py-2.5 rounded-xl bg-black border border-zinc-800 text-right font-mono">
              <span className="text-[10px] text-zinc-500 uppercase block font-bold">Total Events</span>
              <span className="text-lg font-black text-[#86f5f6]">{events.length}</span>
            </div>
            <div className="px-4 py-2.5 rounded-xl bg-black border border-zinc-800 text-right font-mono">
              <span className="text-[10px] text-zinc-500 uppercase block font-bold">Published</span>
              <span className="text-lg font-black text-[#f5f8a9]">
                {events.filter((e) => e.status === "PUBLISHED" || e.publication_status === "published").length}
              </span>
            </div>
          </div>
        </div>

        {/* Category Filters & Search Bar */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none" role="tablist" aria-label="Event categories">
            {categories.map((cat) => {
              const count = categoryCounts[cat] ?? 0;
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all whitespace-nowrap flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]",
                    isSelected
                      ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black shadow-md shadow-[#86f5f6]/10"
                      : "bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800 hover:border-zinc-700"
                  )}
                >
                  <span>{cat}</span>
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded-full",
                      isSelected ? "bg-black/20 text-black font-extrabold" : "bg-zinc-900 text-zinc-500"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 max-w-md">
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
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white transition-colors"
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
                : `No events in "${selectedCategory}".`}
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
                        <span className="text-[10px] font-mono font-bold text-zinc-500">
                          {`[0.${decimalIndex}]`}
                        </span>
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/20">
                          {evt.category}
                        </span>
                      </div>

                      {isEventPublished ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#86f5f6] bg-[#86f5f6]/10 px-2.5 py-0.5 rounded-full border border-[#86f5f6]/30 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#86f5f6] animate-pulse" />
                          PUBLISHED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/30 shrink-0">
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
                    <span className="text-zinc-500 text-[11px] truncate max-w-[170px] flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-zinc-600 shrink-0" />
                      {evt.venue || "Festival Stage"}
                    </span>
                    <span className="text-[#86f5f6] font-bold text-[11px] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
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
