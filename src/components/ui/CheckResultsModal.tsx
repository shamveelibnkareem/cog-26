"use client";

import { useState, useEffect } from "react";
import {
  Trophy,
  X,
  Search,
  Award,
  Sparkles,
  Layers,
  ChevronRight,
  CheckCircle2,
  Loader2,
  Building2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchEvents, fetchRegistrations, fetchTeams } from "@/lib/supabaseData";
import { CompetitionEvent, EventCandidate, Team } from "@/lib/types";

interface CheckResultsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CheckResultsModal({ isOpen, onClose }: CheckResultsModalProps) {
  const [activeTab, setActiveTab] = useState<"winners" | "standings">("winners");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadData = async () => {
      setIsLoading(true);
      try {
        const [evtData, regData, teamData] = await Promise.all([
          fetchEvents(),
          fetchRegistrations(),
          fetchTeams(),
        ]);
        if (isMounted) {
          setEvents(evtData);
          setRegistrations(regData);
          setTeams(teamData);
        }
      } catch (err) {
        console.error("Error loading public results:", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Filter published events
  const publishedEvents = events.filter(
    (e) => e.status === "PUBLISHED" || e.status === "completed"
  );

  // Group published registrations by event
  const publishedResultsByEvent = publishedEvents.map((evt) => {
    const eventRegs = registrations
      .filter((r) => r.event_id === evt.id)
      .sort((a, b) => {
        if (a.rank && b.rank) return a.rank - b.rank;
        if (a.rank) return -1;
        if (b.rank) return 1;
        return (b.marks_out_of_100 || b.raw_judge_score || 0) - (a.marks_out_of_100 || a.raw_judge_score || 0);
      });

    return {
      event: evt,
      winners: eventRegs,
    };
  });

  // Filter based on search query
  const filteredResults = publishedResultsByEvent.filter(({ event, winners }) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    const eventMatch = event.name.toLowerCase().includes(query) || event.category.toLowerCase().includes(query);
    const candidateMatch = winners.some(
      (w) =>
        w.candidate_name.toLowerCase().includes(query) ||
        (w.chest_number || "").toLowerCase().includes(query) ||
        w.team_name.toLowerCase().includes(query)
    );
    return eventMatch || candidateMatch;
  });

  // Sort teams for standings tab
  const sortedTeams = [...teams].sort((a, b) => (b.total_points || 0) - (a.total_points || 0));

  return (
    <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-fade-in">
      <div className="bg-black border border-[#86f5f6]/30 rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl relative">
        {/* Modal Header */}
        <div className="p-6 border-b border-zinc-900 flex items-center justify-between gap-4 bg-zinc-950/80 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#86f5f6]" />
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-serif">
                Official Event Results & Standings
              </h2>
            </div>
            <p className="text-xs text-zinc-400 mt-1 font-mono">
              Live published winners, candidate scores, and overall team leaderboard.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-full bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800 transition-colors"
            title="Close results modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs & Search Bar */}
        <div className="p-4 sm:p-6 border-b border-zinc-900 space-y-4 bg-black shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            {/* View Mode Tabs */}
            <div className="flex items-center gap-2 p-1 bg-zinc-950 rounded-xl border border-zinc-800">
              <button
                onClick={() => setActiveTab("winners")}
                className={cn(
                  "px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all flex items-center gap-2",
                  activeTab === "winners"
                    ? "bg-[#86f5f6] text-black font-extrabold"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                <Award className="w-4 h-4" />
                <span>Published Winners</span>
                {publishedEvents.length > 0 && (
                  <span className="ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/20">
                    {publishedEvents.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("standings")}
                className={cn(
                  "px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all flex items-center gap-2",
                  activeTab === "standings"
                    ? "bg-[#f5f8a9] text-black font-extrabold"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                <Trophy className="w-4 h-4" />
                <span>Team Standings</span>
              </button>
            </div>

            {/* Search Input */}
            {activeTab === "winners" && (
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search candidate, chest no, or event..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 font-mono"
                />
              </div>
            )}
          </div>
        </div>

        {/* Modal Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 text-[#86f5f6] animate-spin" />
              <span className="text-xs text-zinc-400 font-mono">Loading published results...</span>
            </div>
          ) : activeTab === "winners" ? (
            filteredResults.length === 0 ? (
              <div className="py-16 text-center text-zinc-500 text-sm font-mono border border-dashed border-zinc-900 rounded-2xl p-8">
                {searchQuery ? `No published results found matching "${searchQuery}".` : "No event results published yet."}
              </div>
            ) : (
              <div className="space-y-6">
                {filteredResults.map(({ event, winners }) => (
                  <div
                    key={event.id}
                    className="bg-zinc-950 border border-zinc-800/80 rounded-2xl p-5 space-y-4 font-mono"
                  >
                    <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[#86f5f6] font-bold">
                            {event.category}
                          </span>
                          <span className="text-zinc-600">•</span>
                          <span className="text-xs text-zinc-400">
                            {event.event_type || "Individual"} Event
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-white mt-0.5">{event.name}</h3>
                      </div>

                      <span className="text-xs text-[#86f5f6] font-bold uppercase">
                        Published
                      </span>
                    </div>

                    {/* Winners Cards */}
                    {winners.length === 0 ? (
                      <p className="text-xs text-zinc-500 italic">No evaluated participants recorded for this event.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {winners.slice(0, 3).map((w, idx) => {
                          const rank = w.rank || (idx + 1);
                          return (
                            <div
                              key={w.id}
                              className={cn(
                                "p-3.5 rounded-xl border flex flex-col justify-between space-y-3 bg-black",
                                rank === 1
                                  ? "border-[#86f5f6]/50 bg-[#86f5f6]/5"
                                  : rank === 2
                                  ? "border-[#f5f8a9]/50 bg-[#f5f8a9]/5"
                                  : "border-zinc-800"
                              )}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className={cn(
                                    "text-[10px] font-black uppercase px-2 py-0.5 rounded",
                                    rank === 1
                                      ? "bg-[#86f5f6] text-black"
                                      : rank === 2
                                      ? "bg-[#f5f8a9] text-black"
                                      : "bg-zinc-800 text-zinc-300"
                                  )}
                                >
                                  {rank === 1 ? "1st Place" : rank === 2 ? "2nd Place" : "3rd Place"}
                                </span>
                                <span className="text-xs font-bold text-[#86f5f6]">
                                  {w.chest_number}
                                </span>
                              </div>

                              <div>
                                <h4 className="font-bold text-white text-sm">{w.candidate_name}</h4>
                                <p className="text-xs text-zinc-400 mt-0.5">{w.team_name}</p>
                              </div>

                              <div className="pt-2 border-t border-zinc-900 flex items-center justify-between text-xs">
                                <span className="text-zinc-500">
                                  Grade: <strong className="text-white">{w.grade || "N/A"}</strong>
                                </span>
                                <span className="text-[#86f5f6] font-bold">
                                  {w.marks_out_of_100 || w.raw_judge_score || 0} / 100
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : (
            /* Overall Team Standings Tab */
            <div className="space-y-3 font-mono">
              {sortedTeams.map((team, idx) => (
                <div
                  key={team.id}
                  className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-300">
                      #{idx + 1}
                    </span>
                    <div>
                      <h4 className="font-bold text-white text-base">{team.name}</h4>
                      <span className="text-xs text-zinc-400">Team Code: {team.code}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-zinc-500 uppercase block font-bold">Total Points</span>
                    <span className="text-xl font-black text-[#86f5f6]">{team.total_points || 0} Pts</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-zinc-900 bg-zinc-950/80 text-center shrink-0">
          <p className="text-xs text-zinc-500 font-mono">
            Verified official competition marks & grades. Live results updated in real time.
          </p>
        </div>
      </div>
    </div>
  );
}
