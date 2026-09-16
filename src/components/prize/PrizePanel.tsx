"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Gift,
  Award,
  CheckCircle2,
  Search,
  Clock,
  Trophy,
  RefreshCw,
  Sparkles,
  Trash2,
  ChevronDown,
  ChevronRight,
  IndianRupee,
  Printer,
  Users,
  Building2,
} from "lucide-react";
import {
  PrizeClaim,
  EventCandidate,
  CompetitionEvent,
  Team,
} from "@/lib/types";
import {
  fetchPrizeClaims,
  truncatePrizeClaims,
  updatePrizeStatus,
  fetchRegistrations,
  fetchEvents,
  fetchTeams,
} from "@/lib/supabaseData";
import { calculateIndividualStandings } from "@/lib/pointCalculator";
import {
  calculateTeamPrizesSummary,
} from "@/lib/prizeLogic";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { DarkToast } from "@/components/ui/DarkToast";
import { cn } from "@/lib/utils";

interface PrizePanelProps {
  initialClaims?: PrizeClaim[];
  showTitleHeader?: boolean;
}

export function PrizePanel({
  initialClaims,
  showTitleHeader = true,
}: PrizePanelProps) {
  const [claims, setClaims] = useState<PrizeClaim[]>(initialClaims || []);
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(!initialClaims);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"prizes" | "claims" | "honors">("prizes");
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending" | "Achieved" | "Claimed">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>("All");
  const [expandedTeams, setExpandedTeams] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState("");
  const [lastSyncTime, setLastSyncTime] = useState<string>("");
  const [isPurging, setIsPurging] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  }, []);

  const loadAllData = useCallback(async (isSilent = false) => {
    if (!isSilent) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const [fetchedClaims, fetchedRegs, fetchedEvts, fetchedTeams] = await Promise.all([
        fetchPrizeClaims(),
        fetchRegistrations(),
        fetchEvents(),
        fetchTeams(),
      ]);

      setClaims(fetchedClaims);
      setRegistrations(fetchedRegs);
      setEvents(fetchedEvts);
      setTeams(fetchedTeams);
      setLastSyncTime(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Error loading prize data:", err);
      showToast("Error refreshing live data from database");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    // Force Clean: Purge any lingering client-side cache keys from storage
    try {
      if (typeof window !== "undefined") {
        const cacheKeys = [
          "cognizium_prizes_cache",
          "cognizium_prize_claims",
          "cognizium_prize_claims_cache",
          "prize_claims",
          "prize_claims_cache",
        ];
        cacheKeys.forEach((k) => {
          localStorage.removeItem(k);
          sessionStorage.removeItem(k);
        });
      }
    } catch {
      // Safe fallback for restricted storage environments
    }
    loadAllData();
  }, [loadAllData]);

  const handlePurgeClaims = async () => {
    if (
      !window.confirm(
        "Are you sure you want to FORCE PURGE all prize claims in Supabase? This will clear all records and return a 100% clean slate."
      )
    ) {
      return;
    }

    setIsPurging(true);
    try {
      const success = await truncatePrizeClaims();
      if (success) {
        setClaims([]);
        try {
          if (typeof window !== "undefined") {
            localStorage.removeItem("cognizium_prize_claims");
            sessionStorage.removeItem("cognizium_prize_claims");
          }
        } catch {}
        showToast("Database Purged: 100% clean slate active (0 claims).");
      } else {
        showToast("Failed to truncate prize claims. Please run migration 12 SQL.");
      }
    } catch (err) {
      console.error("Purge error:", err);
      showToast("Error occurred during database purge.");
    } finally {
      setIsPurging(false);
    }
  };

  // Automated Team Prize Distribution Summaries
  const teamPrizeSummaries = useMemo(() => {
    return calculateTeamPrizesSummary(registrations, events, teams);
  }, [registrations, events, teams]);

  // Overall Prize Metrics
  const totalPrizePurse = useMemo(() => {
    return teamPrizeSummaries.reduce((sum, t) => sum + t.totalPrizeAmount, 0);
  }, [teamPrizeSummaries]);

  const teamsWithPrizes = useMemo(() => {
    return teamPrizeSummaries.filter((t) => t.totalPrizeAmount > 0);
  }, [teamPrizeSummaries]);

  const totalWinningCandidates = useMemo(() => {
    return teamsWithPrizes.reduce((sum, t) => sum + t.winningCandidateCount, 0);
  }, [teamsWithPrizes]);

  const totalWinningEntries = useMemo(() => {
    return teamsWithPrizes.reduce((sum, t) => sum + t.winningEventsCount, 0);
  }, [teamsWithPrizes]);

  // Expand / Collapse team rows
  const toggleTeamExpand = (teamId: string) => {
    setExpandedTeams((prev) => ({
      ...prev,
      [teamId]: !prev[teamId],
    }));
  };

  const handleExpandAll = () => {
    const next: Record<string, boolean> = {};
    teamPrizeSummaries.forEach((t) => {
      next[t.teamId] = true;
    });
    setExpandedTeams(next);
  };

  const handleCollapseAll = () => {
    setExpandedTeams({});
  };

  // Filtered Team Summaries for Prize Distribution Tab
  const filteredTeamSummaries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return teamPrizeSummaries
      .filter((team) => {
        // Dropdown team filter
        if (selectedTeamFilter !== "All" && team.teamName !== selectedTeamFilter) {
          return false;
        }

        // If no text search query, show all teams that match dropdown
        if (!q) return true;

        // Matches team name or code
        if (
          team.teamName.toLowerCase().includes(q) ||
          team.teamCode.toLowerCase().includes(q)
        ) {
          return true;
        }

        // Matches candidate name, chest number, or winning event name
        return team.candidates.some(
          (c) =>
            c.candidateName.toLowerCase().includes(q) ||
            c.chestNumber.toLowerCase().includes(q) ||
            c.winnings.some(
              (w) =>
                w.eventName.toLowerCase().includes(q) ||
                w.eventType.toLowerCase().includes(q) ||
                w.grade.toLowerCase().includes(q)
            )
        );
      })
      .map((team) => {
        // If searching, also filter candidates inside the team to matching ones
        if (!q) return team;
        if (
          team.teamName.toLowerCase().includes(q) ||
          team.teamCode.toLowerCase().includes(q)
        ) {
          return team;
        }

        const matchingCandidates = team.candidates.filter(
          (c) =>
            c.candidateName.toLowerCase().includes(q) ||
            c.chestNumber.toLowerCase().includes(q) ||
            c.winnings.some(
              (w) =>
                w.eventName.toLowerCase().includes(q) ||
                w.eventType.toLowerCase().includes(q) ||
                w.grade.toLowerCase().includes(q)
            )
        );

        return {
          ...team,
          candidates: matchingCandidates,
        };
      });
  }, [teamPrizeSummaries, searchQuery, selectedTeamFilter]);

  // Derived Individual Standings using robust calculateIndividualStandings
  const individualStandings = useMemo(() => {
    return calculateIndividualStandings(registrations, events);
  }, [registrations, events]);

  // Major Fest Championship Titles
  const starWinners = useMemo(() => {
    return individualStandings.filter(
      (s) => s.badge?.text.includes("Star of the Fest") || s.badge?.text.includes("Star & Pen")
    );
  }, [individualStandings]);

  const penWinners = useMemo(() => {
    return individualStandings.filter(
      (s) => s.badge?.text.includes("Pen of the Fest") || s.badge?.text.includes("Star & Pen")
    );
  }, [individualStandings]);

  // Filtered physical prize claims
  const filteredClaims = useMemo(() => {
    return claims.filter((item) => {
      const matchesFilter = statusFilter === "All" || item.status === statusFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.candidate_name.toLowerCase().includes(q) ||
        (item.chest_number && item.chest_number.toLowerCase().includes(q)) ||
        item.team_name.toLowerCase().includes(q) ||
        item.prize_tier.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [claims, statusFilter, searchQuery]);

  // Filtered individual honors
  const filteredHonors = useMemo(() => {
    if (!searchQuery.trim()) return individualStandings;
    const q = searchQuery.toLowerCase().trim();
    return individualStandings.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.team.toLowerCase().includes(q) ||
        s.zone.toLowerCase().includes(q) ||
        (s.badge?.text && s.badge.text.toLowerCase().includes(q))
    );
  }, [individualStandings, searchQuery]);

  const handleUpdateStatus = async (claimId: string, newStatus: "Achieved" | "Claimed") => {
    setClaims((prev) =>
      prev.map((item) =>
        item.id === claimId
          ? { ...item, status: newStatus, updated_at: new Date().toISOString() }
          : item
      )
    );
    const success = await updatePrizeStatus(claimId, newStatus);
    if (success) {
      showToast(`Prize marked as ${newStatus}!`);
    } else {
      showToast(`Updated locally (database sync will retry)`);
    }
  };

  const totalAchieved = claims.filter((c) => c.status === "Achieved").length;
  const totalClaimed = claims.filter((c) => c.status === "Claimed").length;
  const totalPending = claims.filter((c) => c.status === "Pending").length;

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center">
        <LoadingSpinner size="lg" label="Connecting to live prize database..." />
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 font-sans">
      <DarkToast message={toastMessage} />

      {/* Header & Live Status */}
      {showTitleHeader && (
        <div className="bg-zinc-950/80 p-6 md:p-8 rounded-2xl border border-white/[0.08] flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-sm print:hidden">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2 font-bold">
              <Gift className="w-3.5 h-3.5 text-[#86f5f6]" /> Prize & Ceremony Operations
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9]">
              Prize & Results Operations Panel
            </h1>
            <p className="text-sm text-zinc-400 mt-1 font-normal max-w-2xl">
              Automated cash prize disbursement roster, team distribution breakdown, and certified championship honors.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <span className="text-xs text-zinc-400 flex items-center gap-2 bg-black px-3.5 py-2 rounded-xl border border-white/[0.08] font-mono">
              <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
              <span>Sync: {lastSyncTime || "Connected"}</span>
            </span>

            {activeTab === "claims" && (
              <button
                onClick={handlePurgeClaims}
                disabled={isPurging}
                title="Force Purge all prize claims in Supabase to start with a 100% clean slate"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-rose-950/40 text-zinc-400 hover:text-rose-300 border border-white/[0.08] hover:border-rose-500/40 transition-all cursor-pointer min-h-[44px]"
              >
                <Trash2 className={cn("w-3.5 h-3.5", isPurging && "animate-spin")} />
                <span>{isPurging ? "Purging..." : "Purge Claims"}</span>
              </button>
            )}

            <button
              onClick={() => loadAllData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-90 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 min-h-[44px]"
            >
              <RefreshCw className={cn("w-3.5 h-3.5 text-black", isRefreshing && "animate-spin")} />
              <span>{isRefreshing ? "Syncing..." : "Refresh Data"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Mode Navigation Tabs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-1.5 p-1.5 bg-zinc-950 rounded-xl border border-white/[0.08] overflow-x-auto scrollbar-none" role="tablist">
          {/* TAB 1: Prize Money Distribution */}
          <button
            role="tab"
            aria-selected={activeTab === "prizes"}
            onClick={() => setActiveTab("prizes")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold font-mono transition-all min-h-[40px] whitespace-nowrap",
              activeTab === "prizes"
                ? "bg-[#86f5f6] text-black shadow-md shadow-[#86f5f6]/10"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <IndianRupee className="w-4 h-4" />
            <span>Prize Money Distribution</span>
            <span
              className={cn(
                "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                activeTab === "prizes" ? "bg-black/20 text-black font-extrabold" : "bg-zinc-900 text-zinc-400"
              )}
            >
              ₹{totalPrizePurse.toLocaleString("en-IN")}
            </span>
          </button>

          {/* TAB 2: Physical Prize Claims */}
          <button
            role="tab"
            aria-selected={activeTab === "claims"}
            onClick={() => setActiveTab("claims")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold font-mono transition-all min-h-[40px] whitespace-nowrap",
              activeTab === "claims"
                ? "bg-[#86f5f6] text-black shadow-md shadow-[#86f5f6]/10"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <Gift className="w-4 h-4" />
            <span>Physical Prize Claims</span>
            <span
              className={cn(
                "text-[10px] px-1.5 py-0.5 rounded-full",
                activeTab === "claims" ? "bg-black/20 text-black font-extrabold" : "bg-zinc-900 text-zinc-400"
              )}
            >
              {claims.length}
            </span>
          </button>

          {/* TAB 3: Individual Honors */}
          <button
            role="tab"
            aria-selected={activeTab === "honors"}
            onClick={() => setActiveTab("honors")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold font-mono transition-all min-h-[40px] whitespace-nowrap",
              activeTab === "honors"
                ? "bg-[#f5f8a9] text-black shadow-md shadow-[#f5f8a9]/10"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <Trophy className="w-4 h-4" />
            <span>Individual Top Scorers</span>
            <span
              className={cn(
                "text-[10px] px-1.5 py-0.5 rounded-full",
                activeTab === "honors" ? "bg-black/20 text-black font-extrabold" : "bg-zinc-900 text-zinc-400"
              )}
            >
              {individualStandings.length}
            </span>
          </button>
        </div>

        {/* Global Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder={
              activeTab === "prizes"
                ? "Search candidate, chest no, team..."
                : activeTab === "claims"
                ? "Search candidate, chest no..."
                : "Search top scorers, teams..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-950 border border-white/[0.08] text-white text-xs rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-[#86f5f6]/50 font-mono transition-colors min-h-[40px]"
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: AUTOMATED PRIZE MONEY DISTRIBUTION (₹) */}
      {/* ========================================================================= */}
      {activeTab === "prizes" && (
        <div className="space-y-6">
          {/* Top Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4">
            <div className="bg-zinc-950/80 p-5 rounded-2xl border border-white/[0.08] flex items-center space-x-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <IndianRupee className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-zinc-400 uppercase font-bold block font-mono">Total Prize Purse</span>
                <span className="text-2xl font-black font-mono text-emerald-400">
                  ₹{totalPrizePurse.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="bg-zinc-950/80 p-5 rounded-2xl border border-white/[0.08] flex items-center space-x-4">
              <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-zinc-400 uppercase font-bold block font-mono">Payout Teams</span>
                <span className="text-2xl font-black font-mono text-[#86f5f6]">
                  {teamsWithPrizes.length} <span className="text-xs font-normal text-zinc-500">of {teamPrizeSummaries.length}</span>
                </span>
              </div>
            </div>

            <div className="bg-zinc-950/80 p-5 rounded-2xl border border-white/[0.08] flex items-center space-x-4">
              <div className="w-12 h-12 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9] shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-zinc-400 uppercase font-bold block font-mono">Cash Awardees</span>
                <span className="text-2xl font-black font-mono text-[#f5f8a9]">
                  {totalWinningCandidates} <span className="text-xs font-normal text-zinc-500">Candidates</span>
                </span>
              </div>
            </div>

            <div className="bg-zinc-950/80 p-5 rounded-2xl border border-white/[0.08] flex items-center space-x-4">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-zinc-400 uppercase font-bold block font-mono">Winning Entries</span>
                <span className="text-2xl font-black font-mono text-purple-400">
                  {totalWinningEntries} <span className="text-xs font-normal text-zinc-500">Events</span>
                </span>
              </div>
            </div>
          </div>

          {/* Controls Bar: Team Filter, Expand/Collapse, Print */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-950/80 p-4 rounded-xl border border-white/[0.08] font-mono text-xs print:hidden">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-zinc-400 font-bold uppercase tracking-wider">Filter Team:</span>
              <select
                value={selectedTeamFilter}
                onChange={(e) => setSelectedTeamFilter(e.target.value)}
                aria-label="Filter Team"
                className="bg-zinc-900 border border-white/[0.1] text-white text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-[#86f5f6]"
              >
                <option value="All">All Teams ({teamPrizeSummaries.length})</option>
                {teamPrizeSummaries.map((t) => (
                  <option key={t.teamId} value={t.teamName}>
                    {t.teamName} ({t.candidates.length} winners - ₹{t.totalPrizeAmount})
                  </option>
                ))}
              </select>

              {selectedTeamFilter !== "All" && (
                <button
                  onClick={() => setSelectedTeamFilter("All")}
                  className="text-[11px] text-[#86f5f6] underline hover:text-white ml-1"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={handleExpandAll}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] transition-colors font-bold"
              >
                Expand All
              </button>
              <button
                onClick={handleCollapseAll}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] transition-colors font-bold"
              >
                Collapse All
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[#86f5f6] border border-[#86f5f6]/30 transition-colors font-bold"
                title="Print Finance Disbursement Sheet"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Sheet</span>
              </button>
            </div>
          </div>

          {/* Tabular Distribution Content */}
          {totalPrizePurse === 0 ? (
            /* Pristine Clean Empty State when no results published yet */
            <div className="bg-zinc-950/80 rounded-2xl border border-white/[0.08] p-12 sm:p-16 text-center space-y-4 font-mono shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#86f5f6] shadow-inner">
                <IndianRupee className="w-8 h-8" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h4 className="font-bold text-white text-lg">Awaiting published results for prize money distribution</h4>
                <p className="text-xs text-zinc-400 leading-relaxed font-sans">
                  Prize money is calculated automatically for 1st and 2nd rank winners once competition scorecards are officially published. Review individual event status in the Results desk.
                </p>
              </div>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 border border-white/[0.08] text-[11px] text-zinc-400 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Payout Engine: Active (Individual up to ₹230, Group up to ₹160)</span>
                </span>
              </div>
            </div>
          ) : filteredTeamSummaries.length === 0 ? (
            /* Filter Search Empty State */
            <div className="bg-zinc-950/80 rounded-2xl border border-white/[0.08] p-10 text-center space-y-3 font-mono">
              <p className="text-zinc-400 text-sm">
                No team or candidate records found matching &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedTeamFilter("All");
                }}
                className="px-4 py-2 rounded-xl bg-zinc-900 text-xs font-bold text-[#86f5f6] hover:bg-zinc-800 transition-colors"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            /* Tabular Layout Grouped By Team */
            <div className="space-y-4">
              {filteredTeamSummaries.map((team) => {
                const isExpanded = expandedTeams[team.teamId] ?? false;
                const hasPrizes = team.totalPrizeAmount > 0;

                return (
                  <div
                    key={team.teamId}
                    className={cn(
                      "bg-zinc-950/90 rounded-2xl border transition-all overflow-hidden shadow-sm",
                      hasPrizes
                        ? "border-white/[0.08] hover:border-white/[0.15]"
                        : "border-white/[0.04] opacity-75"
                    )}
                  >
                    {/* Team Summary Row Header */}
                    <div
                      onClick={() => toggleTeamExpand(team.teamId)}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.02] transition-colors select-none"
                    >
                      <div className="flex items-center gap-3.5">
                        <button
                          type="button"
                          className="w-8 h-8 rounded-lg bg-zinc-900 border border-white/[0.08] flex items-center justify-center text-zinc-400 hover:text-white shrink-0"
                          aria-label={isExpanded ? "Collapse team details" : "Expand team details"}
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-[#86f5f6]" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>

                        <div className="flex items-center gap-3">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm"
                            style={{ backgroundColor: team.teamColor }}
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-white text-base md:text-lg">
                                {team.teamName}
                              </h3>
                              <span
                                className="text-[10px] font-mono font-bold px-2 py-0.5 rounded text-white"
                                style={{ backgroundColor: team.teamColor }}
                              >
                                {team.teamCode}
                              </span>
                            </div>
                            <span className="text-xs text-zinc-400 font-mono flex items-center gap-3 mt-0.5">
                              <span>
                                <strong className="text-zinc-200">{team.winningCandidateCount}</strong>{" "}
                                Awardees
                              </span>
                              <span>•</span>
                              <span>
                                <strong className="text-zinc-200">{team.winningEventsCount}</strong>{" "}
                                Winning Entries
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Team Total Prize Payable */}
                      <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto font-mono">
                        <div className="text-left sm:text-right">
                          <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                            Team Total Payable
                          </span>
                          <span
                            className={cn(
                              "text-xl sm:text-2xl font-black",
                              hasPrizes ? "text-emerald-400" : "text-zinc-500"
                            )}
                          >
                            ₹{team.totalPrizeAmount.toLocaleString("en-IN")}
                          </span>
                        </div>

                        <span
                          className={cn(
                            "text-xs px-3 py-1 rounded-xl border font-bold uppercase tracking-wider shrink-0",
                            hasPrizes
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : "bg-zinc-900 text-zinc-500 border-white/[0.08]"
                          )}
                        >
                          {hasPrizes ? "Payable" : "No Winnings"}
                        </span>
                      </div>
                    </div>

                    {/* Expandable Candidate Level Drill-Down */}
                    {isExpanded && (
                      <div className="border-t border-white/[0.08] bg-black/40 p-4 sm:p-6 space-y-4">
                        {team.candidates.length === 0 ? (
                          <p className="text-xs text-zinc-500 font-mono italic text-center py-4">
                            No published prize winners found for {team.teamName}.
                          </p>
                        ) : (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between text-xs font-mono text-zinc-400 pb-2 border-b border-white/[0.04]">
                              <span className="font-bold uppercase tracking-wider text-zinc-300">
                                Itemized Candidate Cash Awards ({team.candidates.length} Winners)
                              </span>
                              <span>Click candidate details to verify competition scorecard</span>
                            </div>

                            {/* Candidate Table */}
                            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-zinc-950">
                              <table className="w-full text-left border-collapse font-mono text-xs">
                                <thead>
                                  <tr className="bg-zinc-900/60 border-b border-white/[0.08] text-zinc-400 font-bold uppercase tracking-wider text-[11px]">
                                    <th className="py-3 px-4 text-left">Candidate & Chest</th>
                                    <th className="py-3 px-4 text-left">Event Name</th>
                                    <th className="py-3 px-4 text-center">Type</th>
                                    <th className="py-3 px-4 text-center">Rank</th>
                                    <th className="py-3 px-4 text-center">Grade</th>
                                    <th className="py-3 px-right text-right">Prize (₹)</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.06]">
                                  {team.candidates.map((cand) => (
                                    cand.winnings.map((item, winIdx) => (
                                      <tr
                                        key={`${cand.candidateId}-${item.eventId}-${winIdx}`}
                                        className="hover:bg-white/[0.02] transition-colors"
                                      >
                                        <td className="py-3 px-4 text-left">
                                          {winIdx === 0 ? (
                                            <div>
                                              <span className="font-bold text-white text-sm block">
                                                {cand.candidateName}
                                              </span>
                                              <div className="flex items-center gap-2 mt-0.5">
                                                {cand.chestNumber ? (
                                                  <span className="text-zinc-400 text-[11px]">
                                                    Chest: <strong className="text-zinc-200">{cand.chestNumber}</strong>
                                                  </span>
                                                ) : (
                                                  <span className="text-zinc-500 text-[11px]">No Chest</span>
                                                )}
                                                {cand.winnings.length > 1 && (
                                                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-900 text-zinc-300 border border-white/[0.08]">
                                                    Subtotal: ₹{cand.totalPrize}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          ) : (
                                            <span className="text-zinc-600 pl-4">↳ (same candidate)</span>
                                          )}
                                        </td>

                                        <td className="py-3 px-4 text-left font-sans font-medium text-zinc-200">
                                          {item.eventName}
                                        </td>

                                        <td className="py-3 px-4 text-center">
                                          <span
                                            className={cn(
                                              "text-[10px] font-bold px-2 py-0.5 rounded-full border",
                                              item.eventType === "Group"
                                                ? "bg-purple-500/10 text-purple-300 border-purple-500/30"
                                                : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                                            )}
                                          >
                                            {item.eventType}
                                          </span>
                                        </td>

                                        <td className="py-3 px-4 text-center">
                                          <span
                                            className={cn(
                                              "text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1",
                                              item.rank === 1
                                                ? "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/30"
                                                : "bg-zinc-400/10 text-zinc-300 border-zinc-400/30"
                                            )}
                                          >
                                            {item.rank === 1 ? (
                                              <>
                                                <Trophy className="w-3 h-3 text-[#f5f8a9]" />
                                                <span>1st Rank</span>
                                              </>
                                            ) : (
                                              <>
                                                <Award className="w-3 h-3 text-zinc-300" />
                                                <span>2nd Rank</span>
                                              </>
                                            )}
                                          </span>
                                        </td>

                                        <td className="py-3 px-4 text-center">
                                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-white/[0.08]">
                                            {item.grade}
                                          </span>
                                        </td>

                                        <td className="py-3 px-4 text-right">
                                          <span className="text-sm font-black text-emerald-400 font-mono">
                                            ₹{item.prizeAmount}
                                          </span>
                                        </td>
                                      </tr>
                                    ))
                                  ))}
                                </tbody>
                                <tfoot>
                                  <tr className="bg-zinc-900/80 border-t border-white/[0.08] font-bold">
                                    <td colSpan={5} className="py-3 px-4 text-right text-zinc-400 uppercase text-[11px]">
                                      {team.teamName} Total Disbursement:
                                    </td>
                                    <td className="py-3 px-4 text-right text-base text-emerald-400 font-black font-mono">
                                      ₹{team.totalPrizeAmount.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PHYSICAL PRIZE CLAIMS */}
      {/* ========================================================================= */}
      {activeTab === "claims" && (
        <div className="space-y-6">
          {claims.length === 0 ? (
            /* Pristine Clean Empty State when no results published yet */
            <div className="bg-zinc-950/80 rounded-2xl border border-white/[0.08] p-12 sm:p-16 text-center space-y-4 font-mono shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#86f5f6] shadow-inner">
                <Gift className="w-8 h-8" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h4 className="font-bold text-white text-lg">Results will be published soon</h4>
                <p className="text-xs text-zinc-400 leading-relaxed font-sans">
                  Awaiting final scores from competition event judges. Once official scorecards are approved and published, physical prize eligibility and medal claim records will appear here automatically.
                </p>
              </div>
              <div className="pt-2 flex items-center justify-center gap-3">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 border border-white/[0.08] text-[11px] text-zinc-400 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Database Status: Active Syncing (0 Records)</span>
                </span>
              </div>
            </div>
          ) : (
            <>
              {/* Logistics Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-zinc-950/80 p-5 rounded-2xl border border-white/[0.08] flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs text-zinc-400 uppercase font-bold block font-mono">Pending Preparation</span>
                    <span className="text-2xl font-black font-mono text-[#86f5f6]">{totalPending} Candidates</span>
                  </div>
                </div>

                <div className="bg-zinc-950/80 p-5 rounded-2xl border border-white/[0.08] flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9] shrink-0">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs text-zinc-400 uppercase font-bold block font-mono">Prize Achieved</span>
                    <span className="text-2xl font-black font-mono text-[#f5f8a9]">{totalAchieved} Ready</span>
                  </div>
                </div>

                <div className="bg-zinc-950/80 p-5 rounded-2xl border border-white/[0.08] flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-xl bg-black border border-white/[0.08] flex items-center justify-center text-white shrink-0">
                    <CheckCircle2 className="w-6 h-6 text-[#86f5f6]" />
                  </div>
                  <div>
                    <span className="text-xs text-zinc-400 uppercase font-bold block font-mono">Handed Over / Claimed</span>
                    <span className="text-2xl font-black font-mono text-white">{totalClaimed} Claimed</span>
                  </div>
                </div>
              </div>

              {/* Status Filter Sub-Bar */}
              <div className="flex overflow-x-auto gap-2 scrollbar-none pb-1">
                {(["All", "Pending", "Achieved", "Claimed"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold font-mono whitespace-nowrap transition-all min-h-[38px]",
                      statusFilter === st
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold"
                        : "bg-zinc-950 text-zinc-300 border border-white/[0.08] hover:border-white/[0.2] hover:text-white"
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Candidate Prize List Container */}
              <div className="bg-zinc-950/80 rounded-2xl border border-white/[0.08] overflow-hidden shadow-sm">
                <div className="p-5 border-b border-white/[0.08] flex justify-between items-center bg-zinc-900/40">
                  <h3 className="font-bold text-white text-base font-mono">Official Physical Prize Roster</h3>
                  <span className="text-xs text-zinc-400 font-mono">
                    Showing: {filteredClaims.length} of {claims.length} Records
                  </span>
                </div>

                {filteredClaims.length === 0 ? (
                  /* Search Filter Empty State */
                  <div className="p-10 text-center space-y-3 font-mono">
                    <p className="text-zinc-400 text-sm">
                      No candidate claims found matching &ldquo;{searchQuery}&rdquo;
                      {statusFilter !== "All" && ` with status "${statusFilter}"`}.
                    </p>
                    <button
                      onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("All");
                      }}
                      className="px-4 py-2 rounded-xl bg-zinc-900 text-xs font-bold text-[#86f5f6] hover:bg-zinc-800 transition-colors"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {filteredClaims.map((item) => {
                      const isClaimed = item.status === "Claimed";
                      const isAchieved = item.status === "Achieved";

                      return (
                        <div
                          key={item.id}
                          className="p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-white/[0.02] transition-colors"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-3">
                              <h4 className="font-bold text-white text-lg">{item.candidate_name}</h4>
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded text-white font-mono"
                                style={{ backgroundColor: item.team_color }}
                              >
                                {item.team_name}
                              </span>
                            </div>

                            <div className="text-xs text-zinc-400 flex items-center gap-3 font-mono">
                              {item.chest_number && (
                                <>
                                  <span>Chest No: <strong className="text-white">{item.chest_number}</strong></span>
                                  <span>•</span>
                                </>
                              )}
                              <span>Total Pts: <strong className="text-[#86f5f6] font-bold">{item.total_points} Pts</strong></span>
                            </div>

                            <div className="pt-1">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-mono font-bold bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6]">
                                <Award className="w-3.5 h-3.5" /> Tier: {item.prize_tier}
                              </span>
                            </div>
                          </div>

                          {/* Actions & Status Badge */}
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full md:w-auto justify-end font-mono">
                            <span
                              className={cn(
                                "px-3 py-1 rounded-xl text-xs font-bold uppercase tracking-wider",
                                isClaimed
                                  ? "bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                                  : isAchieved
                                  ? "bg-[#f5f8a9]/10 text-[#f5f8a9] border border-[#f5f8a9]/30"
                                  : "bg-zinc-900 text-zinc-400 border border-white/[0.08]"
                              )}
                            >
                              Status: {item.status}
                            </span>

                            <div className="flex items-center gap-2">
                              {!isAchieved && !isClaimed && (
                                <button
                                  onClick={() => handleUpdateStatus(item.id, "Achieved")}
                                  className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] transition-all cursor-pointer"
                                >
                                  Mark Achieved
                                </button>
                              )}

                              {!isClaimed && (
                                <button
                                  onClick={() => handleUpdateStatus(item.id, "Claimed")}
                                  className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-[1.02] cursor-pointer shadow-sm"
                                >
                                  Mark Claimed
                                </button>
                              )}

                              {isClaimed && (
                                <span className="text-xs text-zinc-400 italic">
                                  Claimed at {new Date(item.updated_at || Date.now()).toLocaleTimeString()}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: INDIVIDUAL STANDINGS & MAJOR HONORS */}
      {/* ========================================================================= */}
      {activeTab === "honors" && (
        <div className="space-y-6">
          {individualStandings.length === 0 ? (
            /* Pristine Clean Empty State when no results published */
            <div className="bg-zinc-950/80 rounded-2xl border border-white/[0.08] p-12 sm:p-16 text-center space-y-4 font-mono shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#f5f8a9] shadow-inner">
                <Trophy className="w-8 h-8" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h4 className="font-bold text-white text-lg">Awaiting final scores</h4>
                <p className="text-xs text-zinc-400 leading-relaxed font-sans">
                  Individual candidate leaderboard and major fest honors (&ldquo;Star of the Fest&rdquo;, &ldquo;Pen of the Fest&rdquo;) will be computed dynamically as individual event scorecards are published.
                </p>
              </div>
              <div className="pt-2 flex items-center justify-center gap-3">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 border border-white/[0.08] text-[11px] text-zinc-400 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Championship Engine: Ready for Certification</span>
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-zinc-950/80 border border-white/[0.08] flex items-center justify-between font-mono text-xs text-zinc-400">
                <span>
                  Per festival regulations, individual championship profiles strictly aggregate published individual events.
                </span>
                <span className="text-[#86f5f6] font-bold">Group events award points exclusively to teams.</span>
              </div>

              {/* Major Fest Championship Titles Spotlight Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono">
                {/* Star of the Fest Spotlight */}
                <div className="bg-zinc-950/90 rounded-2xl border border-[#86f5f6]/30 p-5 space-y-3 relative overflow-hidden shadow-sm">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#86f5f6]/5 rounded-full blur-2xl pointer-events-none" />
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" /> Star of the Fest
                    </span>
                    <span className="text-[11px] text-zinc-400">Stage Championship</span>
                  </div>
                  {starWinners.length === 0 ? (
                    <p className="text-xs text-zinc-500 italic">Awaiting published Stage event results</p>
                  ) : (
                    <div className="space-y-2">
                      {starWinners.map((winner, i) => (
                        <div key={i} className="flex items-center justify-between bg-black/60 p-3 rounded-xl border border-white/[0.06]">
                          <div>
                            <span className="text-base font-black text-white block">{winner.name}</span>
                            <span className="text-xs text-zinc-400 flex items-center gap-2 mt-0.5">
                              <strong className="text-zinc-200">{winner.team}</strong>
                              <span>•</span>
                              <span>{winner.zone}</span>
                              {winner.chest_number && (
                                <>
                                  <span>•</span>
                                  <span className="text-zinc-300">Chest: {winner.chest_number}</span>
                                </>
                              )}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-xl font-black text-[#86f5f6] block">{winner.stage}</span>
                            <span className="text-[10px] text-zinc-400 uppercase font-bold">Stage Pts</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-zinc-400 font-sans">
                    Awarded strictly to the candidate with highest total points earned in Stage competitions.
                  </p>
                </div>

                {/* Pen of the Fest Spotlight */}
                <div className="bg-zinc-950/90 rounded-2xl border border-[#f5f8a9]/30 p-5 space-y-3 relative overflow-hidden shadow-sm">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#f5f8a9]/5 rounded-full blur-2xl pointer-events-none" />
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#f5f8a9]/10 text-[#f5f8a9] border border-[#f5f8a9]/30 uppercase tracking-wider">
                      <Award className="w-3.5 h-3.5 text-[#f5f8a9]" /> Pen of the Fest
                    </span>
                    <span className="text-[11px] text-zinc-400">Off-Stage Championship</span>
                  </div>
                  {penWinners.length === 0 ? (
                    <p className="text-xs text-zinc-500 italic">Awaiting published Off-Stage event results</p>
                  ) : (
                    <div className="space-y-2">
                      {penWinners.map((winner, i) => (
                        <div key={i} className="flex items-center justify-between bg-black/60 p-3 rounded-xl border border-white/[0.06]">
                          <div>
                            <span className="text-base font-black text-white block">{winner.name}</span>
                            <span className="text-xs text-zinc-400 flex items-center gap-2 mt-0.5">
                              <strong className="text-zinc-200">{winner.team}</strong>
                              <span>•</span>
                              <span>{winner.zone}</span>
                              {winner.chest_number && (
                                <>
                                  <span>•</span>
                                  <span className="text-zinc-300">Chest: {winner.chest_number}</span>
                                </>
                              )}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-xl font-black text-[#f5f8a9] block">{winner.offstage}</span>
                            <span className="text-[10px] text-zinc-400 uppercase font-bold">Off-Stage Pts</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-zinc-400 font-sans">
                    Awarded strictly to the candidate with highest total points earned in Off-Stage competitions.
                  </p>
                </div>
              </div>

              <div className="bg-zinc-950/80 rounded-2xl border border-white/[0.08] overflow-hidden shadow-sm">
                <div className="p-5 border-b border-white/[0.08] flex justify-between items-center bg-zinc-900/40">
                  <h3 className="font-bold text-white text-base font-mono flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#f5f8a9]" /> Certified Individual Top Scorers
                  </h3>
                  <span className="text-xs text-zinc-400 font-mono">
                    {filteredHonors.length} Performers
                  </span>
                </div>

                {filteredHonors.length === 0 ? (
                  <div className="p-10 text-center text-zinc-500 font-mono text-xs">
                    No top performers found matching &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse font-mono text-sm">
                      <thead>
                        <tr className="bg-zinc-900/60 border-b border-white/[0.08] text-zinc-400 font-semibold text-xs uppercase tracking-wider">
                          <th className="py-3 px-4 text-left">Rank & Candidate</th>
                          <th className="py-3 px-4 text-left">Team</th>
                          <th className="py-3 px-4 text-left">Zone</th>
                          <th className="py-3 px-4 text-right">Off-Stage</th>
                          <th className="py-3 px-4 text-right">Stage</th>
                          <th className="py-3 px-4 text-right">Total Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {filteredHonors.map((s, idx) => (
                          <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3 px-4 text-left">
                              <div className="flex items-center gap-3">
                                <span className="w-7 h-7 rounded-lg bg-zinc-900 border border-white/[0.08] flex items-center justify-center text-xs font-bold text-zinc-400">
                                  #{idx + 1}
                                </span>
                                <div>
                                  <span className="font-bold text-white block text-sm">{s.name}</span>
                                  {s.badge && (
                                    <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 font-mono inline-block mt-0.5", s.badge.colorStyle)}>
                                      {s.badge.text}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-left text-zinc-300 font-semibold">{s.team}</td>
                            <td className="py-3 px-4 text-left text-zinc-400">{s.zone}</td>
                            <td className="py-3 px-4 text-right text-zinc-300 font-bold">{s.offstage}</td>
                            <td className="py-3 px-4 text-right text-zinc-300 font-bold">{s.stage}</td>
                            <td className="py-3 px-4 text-right text-[#86f5f6] font-black text-base">{s.total}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
