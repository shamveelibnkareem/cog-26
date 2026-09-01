"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { Activity, Search, Printer, X, Image as ImageIcon, MapPin, Clock } from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";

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

  const categories = ["All", "Fine Arts", "Digital Media", "Sculpture & Craft", "Sketching"];

  useEffect(() => {
    setEvents(initialEvents);
    setCandidates(initialCandidates);
  }, [initialEvents, initialCandidates]);

  const publishedEvents = events;
  const publishedCandidates = candidates;

  const filteredEvents = publishedEvents.filter((evt) => {
    const matchesCategory = selectedCategory === "All" || evt.category === selectedCategory;
    const matchesSearch = evt.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handlePrintPoster = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar />

      {/* Result Poster Modal */}
      {posterEvent && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-zinc-950 border border-[#86f5f6]/40 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 relative">
            {/* Modal Controls */}
            <div className="flex justify-between items-center pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#86f5f6]" />
                <h3 className="font-bold text-white text-base">Official Competition Result Poster</h3>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrintPoster}
                  className="px-4 py-2 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all hover:scale-105"
                >
                  <Printer className="w-4 h-4 text-black" /> Download / Print Poster
                </button>
                <button
                  onClick={() => setPosterEvent(null)}
                  className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Poster Card Printable Area */}
            <div
              id="poster-print-area"
              className="p-8 rounded-2xl border border-[#86f5f6]/30 bg-black text-center space-y-6 relative overflow-hidden"
            >
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-[#86f5f6] block font-mono">
                  OFFICIAL ART FESTIVAL 2026 POSTER
                </span>
                <h1 className="text-3xl sm:text-4xl font-black text-white uppercase mt-1 tracking-tight">
                  {posterEvent.name}
                </h1>
                <span className="text-xs text-zinc-400 mt-1 block">Category: {posterEvent.category} • Venue: {posterEvent.venue}</span>
              </div>

              {/* Winners & Participants Grid */}
              {(() => {
                const eventCands = publishedCandidates.filter((ec) => ec.event_id === posterEvent.id);
                const isGroup = posterEvent.event_type === "Group" || posterEvent.is_group_event === true;

                let displayCands = eventCands;
                if (isGroup) {
                  const teamMap = new Map<string, { rep: EventCandidate; count: number }>();
                  eventCands.forEach((ec) => {
                    const tName = ec.team_name || "House";
                    const existing = teamMap.get(tName);
                    if (!existing) {
                      teamMap.set(tName, { rep: ec, count: 1 });
                    } else {
                      existing.count += 1;
                    }
                  });
                  displayCands = Array.from(teamMap.values()).map(({ rep, count }) => {
                    const firstCandName = rep.candidate_name || rep.team_name || "Participant";
                    return {
                      ...rep,
                      candidate_name: `${firstCandName} & Team`,
                    };
                  });
                }

                if (displayCands.length === 0) {
                  return <p className="text-xs text-zinc-500 italic">No evaluated participants recorded for this event.</p>;
                }

                const winners = displayCands
                  .filter((ec) => ec.rank && ec.rank <= 3)
                  .sort((a, b) => (a.rank || 0) - (b.rank || 0));

                const others = displayCands
                  .filter((ec) => !ec.rank || ec.rank > 3)
                  .sort((a, b) => (b.points_awarded || 0) - (a.points_awarded || 0));

                return (
                  <div className="space-y-4">
                    {/* Top 3 Podium */}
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
                          <span className="text-xs font-black uppercase text-[#86f5f6] font-mono">
                            {w.rank === 1 ? "1st Place" : w.rank === 2 ? "2nd Place" : "3rd Place"}
                          </span>
                          <h4 className="font-bold text-white text-sm">{formatCandidateNameWithPlace(w.candidate_name, w.place)}</h4>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded text-white font-mono" style={{ backgroundColor: w.team_color }}>
                            {w.team_name}
                          </span>
                          <div className="text-xs font-mono font-bold text-[#86f5f6] pt-1 flex items-center gap-2">
                            <span>Grade: {w.grade || "A"}</span>
                            <span>•</span>
                            <span>+{w.points_awarded || 0} Pts</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Poster Others Section */}
                    {others.length > 0 && (
                      <div className="pt-3 border-t border-zinc-900 text-left space-y-2 font-mono">
                        <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block text-center">
                          Other Participants
                        </span>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {others.map((cand) => (
                            <div key={cand.id} className="p-2 bg-zinc-950 border border-zinc-900 rounded-lg flex items-center justify-between">
                              <span className="font-bold text-white truncate">{formatCandidateNameWithPlace(cand.candidate_name, cand.place)}</span>
                              <span className="text-zinc-400 text-[10px]">Grade: {cand.grade || "A"} ({cand.points_awarded || 0} Pts)</span>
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
                <span>CERTIFIED RESULT POSTER</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Events List & Scorecards */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header Title Section */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-[#86f5f6]/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2">
              <Activity className="w-3.5 h-3.5 text-[#86f5f6]" /> Competition Results & Scorecards
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Event Scorecard Directory
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Official candidate ranks, awarded grades, house points, and downloadable winner result posters.
            </p>
          </div>
        </div>

        {/* Category Filters & Search Bar */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap",
                  selectedCategory === cat
                    ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                    : "bg-zinc-950 text-zinc-300 hover:text-white border border-zinc-800"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search event name or venue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-[#86f5f6]/50 w-full md:w-64"
            />
          </div>
        </div>

        {/* Event Scorecards List */}
        <div className="space-y-6">
          {filteredEvents.map((evt) => {
            const isEventPublished = evt.status === "PUBLISHED" || evt.publication_status === "published";
            const eventCandidatesList = publishedCandidates.filter((ec) => ec.event_id === evt.id);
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
              <div key={evt.id} className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden space-y-4 font-sans">
                {/* Event Header */}
                <div className="p-6 border-b border-zinc-900 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#86f5f6]">
                      {evt.category}
                    </span>
                    <h3 className="text-2xl font-bold text-white tracking-tight">{evt.name}</h3>
                    <div className="flex items-center gap-4 text-xs text-zinc-400 pt-1 font-mono">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#86f5f6]" /> {evt.venue}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {isEventPublished ? (
                      <>
                        {evt.publish_sequence != null && (
                          <span className="px-3 py-1 rounded-xl text-xs font-mono font-extrabold bg-[#f5f8a9]/10 text-[#f5f8a9] border border-[#f5f8a9]/30 flex items-center gap-1">
                            Result #{evt.publish_sequence}
                          </span>
                        )}
                        <button
                          onClick={() => setPosterEvent(evt)}
                          className="px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all flex items-center gap-1.5 hover:scale-105"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-black" /> View Result Poster
                        </button>
                        <span
                          className="px-3 py-1 rounded-xl text-xs font-bold uppercase tracking-wider font-mono bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                        >
                          Official Results Declared
                        </span>
                      </>
                    ) : (
                      <span className="px-3 py-1 rounded-xl text-xs font-bold uppercase tracking-wider font-mono bg-zinc-900 text-zinc-400 border border-zinc-800 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400" /> Awaiting Admin Approval
                      </span>
                    )}
                  </div>
                </div>

                {isEventPublished ? (
                  <>
                    {/* Top 3 Podium Winners */}
                    {top3.length > 0 && (
                      <div className="px-6 pt-2 pb-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                        {top3.map((win) => {
                          const isGold = win.rank === 1;
                          const isSilver = win.rank === 2;

                          return (
                            <div
                              key={win.id}
                              className={cn(
                                "p-5 rounded-2xl border flex flex-col justify-between space-y-3 bg-black",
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
                                <h4 className="font-bold text-white text-lg">{formatCandidateNameWithPlace(win.candidate_name, win.place)}</h4>
                                <div className="mt-2 flex items-center gap-2">
                                  <span
                                    className="w-3 h-3 rounded-xl"
                                    style={{ backgroundColor: win.team_color }}
                                  />
                                  <span className="text-xs font-semibold text-zinc-200 font-mono">
                                    {win.team_name}
                                  </span>
                                </div>
                              </div>

                              <div className="pt-3 border-t border-zinc-900 flex justify-between items-center text-xs font-mono">
                                <span className="text-zinc-400">Awarded Grade</span>
                                <span className="font-bold text-[#86f5f6] text-sm">
                                  Grade: {win.grade || "A"}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Others Section (4th Place Onwards / Non-podium Participants) */}
                    {others.length > 0 && (
                      <div className="px-6 pb-6 space-y-3">
                        <div className="border-t border-zinc-900 pt-4">
                          <span className="text-xs font-mono font-bold text-zinc-400 uppercase tracking-wider">
                            Other Evaluated Participants ({others.length})
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {others.map((cand) => (
                            <div
                              key={cand.id}
                              className="p-3.5 rounded-xl border border-zinc-900 bg-black flex items-center justify-between gap-3 font-mono text-xs"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-white text-sm">{formatCandidateNameWithPlace(cand.candidate_name, cand.place)}</span>
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  <span
                                    className="w-2.5 h-2.5 rounded-xl shrink-0"
                                    style={{ backgroundColor: cand.team_color }}
                                  />
                                  <span className="text-[#86f5f6] font-semibold text-[11px]">{cand.team_name}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <span className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 font-bold">
                                  Grade: {cand.grade || "A"}
                                </span>
                                <span className="font-bold text-[#f5f8a9]">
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
                  </>
                ) : (
                  <div className="p-8 sm:p-12 text-center space-y-3 bg-black/60 border border-zinc-900 rounded-xl m-6">
                    <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-amber-400 shadow-inner">
                      <Clock className="w-6 h-6 animate-pulse" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-bold text-white text-base font-mono">Results Not Published Yet</h4>
                      <p className="text-xs text-zinc-400 max-w-sm mx-auto font-mono">
                        Official scorecards for "{evt.name}" are currently under administrative review. Final scores will appear here once approved.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400 uppercase">
                      <span>Status: {evt.status?.toUpperCase() || "LIVE"}</span>
                      <span>•</span>
                      <span>Category: {evt.category}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
