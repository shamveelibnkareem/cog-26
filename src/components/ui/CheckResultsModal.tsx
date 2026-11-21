"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Trophy,
  X,
  Search,
  Award,
  Sparkles,
  Layers,
  ChevronRight,
  CheckCircle2,
  Building2,
} from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { fetchPublishedEvents, fetchPublishedRegistrations, fetchTeams } from "@/lib/supabaseData";
import { CompetitionEvent, EventCandidate, Team } from "@/lib/types";
import { formatDisplayGrade } from "@/lib/pointCalculator";
import { getRankBadgeClass } from "@/lib/rankStyles";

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

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadData = async () => {
      setIsLoading(true);
      try {
        const [evtData, regData, teamData] = await Promise.all([
          fetchPublishedEvents(),
          fetchPublishedRegistrations(),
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

  // Filter strictly published events
  const publishedEvents = events.filter(
    (e) => e.status === "PUBLISHED" || e.publication_status === "published"
  );

  // Group published registrations by event
  const publishedResultsByEvent = publishedEvents.map((evt) => {
    const isGroup = evt.event_type === "Group" || evt.is_group_event === true;
    let eventRegs = registrations.filter((r) => r.event_id === evt.id);

    if (isGroup) {
      const teamMap = new Map<string, { rep: EventCandidate; count: number }>();
      eventRegs.forEach((r) => {
        const tName = r.team_name || "Team";
        const rawCode = (r.secret_code || (r as any).code_letter || "").toString().replace(/^Code\s*/i, "").trim().toUpperCase();
        const groupKey = rawCode ? `${tName}__${rawCode}` : tName;
        const existing = teamMap.get(groupKey);
        if (!existing) {
          teamMap.set(groupKey, { rep: r, count: 1 });
        } else {
          existing.count += 1;
        }
      });
      eventRegs = Array.from(teamMap.values()).map(({ rep }) => {
        const firstCandName = rep.candidate_name || rep.team_name || "Participant";
        return {
          ...rep,
          candidate_name: `${firstCandName} & Team`,
        };
      });
    }

    eventRegs.sort((a, b) => {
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="check-results-title"
      className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 sm:p-6 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-black border border-zinc-800 rounded-3xl max-w-4xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl relative">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-zinc-900 flex items-center justify-between gap-4 bg-zinc-950/80 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#7CF4F1]" />
              <h2 id="check-results-title" className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-serif">
                Official Event Results & Leaderboard
              </h2>
            </div>
            <p className="text-xs text-zinc-400 mt-1 font-mono">
              Live published winners, candidate scores, and overall team leaderboard.
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close results modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CF4F1]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs & Search Bar */}
        <div className="p-4 sm:p-6 border-b border-zinc-900 space-y-4 bg-black shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            {/* View Mode Tabs */}
            <div className="flex items-center gap-2 p-1 bg-zinc-950 rounded-xl border border-zinc-800" role="tablist">
              <button
                role="tab"
                aria-selected={activeTab === "winners"}
                onClick={() => setActiveTab("winners")}
                className={cn(
                  "min-h-[44px] px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CF4F1]",
                  activeTab === "winners"
                    ? "bg-[#7CF4F1] text-black font-extrabold shadow-sm"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                <Award className="w-4 h-4" />
                <span>Published Winners</span>
                {publishedEvents.length > 0 && (
                  <span className="ml-1 text-[0.625rem] font-mono px-1.5 py-0.5 rounded bg-black/20">
                    {publishedEvents.length}
                  </span>
                )}
              </button>

              <button
                role="tab"
                aria-selected={activeTab === "standings"}
                onClick={() => setActiveTab("standings")}
                className={cn(
                  "min-h-[44px] px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F7A4]",
                  activeTab === "standings"
                    ? "bg-[#F5F7A4] text-[#25270A] font-extrabold shadow-sm"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                <Trophy className="w-4 h-4" />
                <span>Team Leaderboard</span>
              </button>
            </div>

            {/* Search Input */}
            {activeTab === "winners" && (
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search candidate, chest no, event..."
                  className="w-full min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-10 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#7CF4F1]/50 font-mono transition-colors"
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
            )}
          </div>
        </div>

        {/* Modal Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center">
              <LoadingSpinner size="lg" label="Loading published results..." />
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
                          <span className="text-xs text-[#7CF4F1] font-bold">
                            {event.category}
                          </span>
                          <span className="text-zinc-600">•</span>
                          <span className="text-xs text-zinc-400">
                            {event.event_type || "Individual"} Event
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-white mt-0.5">{event.name}</h3>
                      </div>

                      <div className="flex items-center gap-2">
                        {event.publish_sequence != null && (
                          <span className="px-2.5 py-0.5 rounded-xl text-[0.6875rem] font-mono font-extrabold bg-[#F5F7A4]/10 text-[#F5F7A4] border border-[#F5F7A4]/30">
                            Result #{event.publish_sequence}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#7CF4F1] font-bold uppercase">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#7CF4F1] animate-pulse" />
                          Published
                        </span>
                      </div>
                    </div>

                    {/* Candidates & Winners Cards */}
                    {winners.length === 0 ? (
                      <p className="text-xs text-zinc-500 italic py-4">No evaluated participants recorded for this event.</p>
                    ) : (() => {
                      const sortedWinners = [...winners].sort((a, b) => {
                        const rankA = a.rank && a.rank <= 3 ? a.rank : 99;
                        const rankB = b.rank && b.rank <= 3 ? b.rank : 99;
                        if (rankA !== rankB) return rankA - rankB;
                        const ptsA = Number(a.points_awarded || a.total_calculated_points || a.grade_points || 0);
                        const ptsB = Number(b.points_awarded || b.total_calculated_points || b.grade_points || 0);
                        return ptsB - ptsA;
                      });

                      const top3 = sortedWinners.filter((w) => w.rank === 1 || w.rank === 2 || w.rank === 3);
                      const others = sortedWinners.filter((w) => !w.rank || w.rank > 3);

                      return (
                        <div className="space-y-4">
                          {top3.length > 0 && (
                            <div className="flex flex-col gap-2 sm:gap-2.5">
                              {top3.map((w) => {
                                const rank = w.rank;
                                const rankBadge = getRankBadgeClass(rank);
                                return (
                                  <div
                                    key={w.id}
                                    className={cn(
                                      "flex flex-row items-center justify-between p-2 sm:p-3.5 rounded-xl border bg-zinc-950/80 transition-colors gap-2 sm:gap-4",
                                      rank === 1
                                        ? "border-[#7CF4F1]/30 bg-[#7CF4F1]/[0.03]"
                                        : rank === 2
                                        ? "border-[#F5F7A4]/30 bg-[#F5F7A4]/[0.02]"
                                        : "border-[#D99B72]/30 bg-[#D99B72]/[0.02]"
                                    )}
                                  >
                                    {/* Left: Rank Badge */}
                                    <div className="shrink-0">
                                      <span
                                        className={cn(
                                          "inline-flex items-center justify-center px-2 py-1 sm:px-2.5 sm:py-1 rounded-lg text-[0.625rem] sm:text-[0.6875rem] font-bold sm:font-black uppercase tracking-wider font-mono min-w-0 sm:min-w-[84px] text-center shadow-sm",
                                          rankBadge.bg,
                                          rankBadge.text
                                        )}
                                      >
                                        {rankBadge.label}
                                      </span>
                                    </div>

                                    {/* Middle: Candidate Name & Team */}
                                    <div className="flex-1 min-w-0">
                                      <h4 className="font-bold text-white text-xs sm:text-sm leading-tight truncate">
                                        {formatCandidateNameWithPlace(w.candidate_name || (w as any).name, w.place) || w.team_name || "Participant"}
                                      </h4>
                                      <p className="text-[0.625rem] sm:text-[0.6875rem] text-zinc-400 font-mono truncate mt-0.5">
                                        {w.team_name}
                                      </p>
                                    </div>

                                    {/* Right: Grade & Points */}
                                    <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 font-mono text-xs text-right">
                                      {w.grade && (
                                        <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 font-bold text-[0.625rem] sm:text-[0.6875rem]">
                                          Grade: {formatDisplayGrade(w.grade)}
                                        </span>
                                      )}
                                      <span
                                        className={cn(
                                          "font-bold text-[0.6875rem] sm:text-sm whitespace-nowrap",
                                          rank === 1 ? "text-[#7CF4F1]" : rank === 2 ? "text-[#F5F7A4]" : "text-[#D99B72]"
                                        )}
                                      >
                                        +{w.points_awarded || 0} Pts
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {others.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-zinc-900">
                              <span className="text-[0.625rem] sm:text-[0.6875rem] font-mono font-bold text-zinc-400 uppercase tracking-wider block">
                                Other Participants ({others.length})
                              </span>
                              <div className="flex flex-col gap-1.5 text-xs font-mono">
                                {others.map((cand) => (
                                  <div
                                    key={cand.id}
                                    className="p-2 sm:p-2.5 bg-black border border-zinc-900 rounded-lg flex items-center justify-between gap-2 sm:gap-3 hover:border-zinc-800 transition-colors"
                                  >
                                    <div className="flex-1 min-w-0">
                                      <span className="font-bold text-white text-[0.6875rem] sm:text-xs block truncate">
                                        {formatCandidateNameWithPlace(cand.candidate_name || (cand as any).name, cand.place) || cand.team_name || "Participant"}
                                      </span>
                                      <span className="text-zinc-500 text-[0.5625rem] sm:text-[0.625rem] truncate block">{cand.team_name}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                      {cand.grade && (
                                        <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 text-[0.5625rem] sm:text-[0.625rem]">
                                          Grade: {formatDisplayGrade(cand.grade)}
                                        </span>
                                      )}
                                      <span className="text-zinc-300 font-bold text-[0.625rem] sm:text-xs whitespace-nowrap">
                                        +{cand.points_awarded || 0} Pts
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                ))}
              </div>
            )
          ) : (
            /* Overall Team Standings Tab */
            (() => {
              const hasScores = sortedTeams.length > 0 && sortedTeams.some((t) => (t.total_points || 0) > 0);

              if (sortedTeams.length === 0) {
                return (
                  <div className="py-16 text-center text-zinc-500 text-sm font-mono border border-dashed border-zinc-900 rounded-2xl p-8">
                    No team records found.
                  </div>
                );
              }

              if (!hasScores) {
                return (
                  <div className="py-12 text-center space-y-4 font-mono border border-dashed border-zinc-900 rounded-2xl p-6">
                    <Trophy className="w-10 h-10 text-zinc-600 mx-auto" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-white text-sm">Results will be published soon</h4>
                      <p className="text-xs text-zinc-500 max-w-sm mx-auto font-sans">
                        Awaiting final scores. Team leaderboard will update in real-time as competition results are officially published.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      {sortedTeams.map((t) => (
                        <span key={t.id} className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-400">
                          {t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              }

              return (
                <div className="space-y-3 font-mono">
                  {sortedTeams.map((team, idx) => {
                    const rank = idx + 1;
                    const rankBadge = getRankBadgeClass(rank);
                    return (
                      <div
                        key={team.id}
                        className={cn(
                          "p-4 bg-zinc-950 border rounded-xl flex items-center justify-between gap-4 transition-colors",
                          rank === 1
                            ? "border-[#7CF4F1]/30 bg-[#7CF4F1]/[0.02]"
                            : rank === 2
                            ? "border-[#F5F7A4]/30 bg-[#F5F7A4]/[0.02]"
                            : rank === 3
                            ? "border-[#D99B72]/30 bg-[#D99B72]/[0.02]"
                            : "border-zinc-800"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold font-mono shadow-sm",
                              rank <= 3
                                ? cn(rankBadge.bg, rankBadge.text)
                                : "bg-zinc-900 border border-zinc-800 text-zinc-300"
                            )}
                          >
                            #{rank}
                          </span>
                          <div>
                            <h4 className="font-bold text-white text-base">{team.name}</h4>
                            <span className="text-xs text-zinc-400">Team Code: {team.code}</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-[0.625rem] text-zinc-500 uppercase block font-bold">Total Points</span>
                          <span
                            className={cn(
                              "text-xl font-black",
                              rank === 1
                                ? "text-[#7CF4F1]"
                                : rank === 2
                                ? "text-[#F5F7A4]"
                                : rank === 3
                                ? "text-[#D99B72]"
                                : "text-[#7CF4F1]"
                            )}
                          >
                            {team.total_points || 0} Pts
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-zinc-900 bg-zinc-950 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 font-mono">
          <p className="text-xs text-zinc-500 text-center sm:text-left">
            Verified official competition grades & team leaderboard.
          </p>
          <Link
            href="/results"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#7CF4F1] to-[#F5F7A4] text-black transition-all hover:scale-105 flex items-center justify-center gap-1.5 shadow-lg active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CF4F1]"
          >
            <span>View Full Results Page</span>
            <ChevronRight className="w-4 h-4 text-black" />
          </Link>
        </div>
      </div>
    </div>
  );
}
