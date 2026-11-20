"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  IndianRupee,
  Gift,
  Award,
  Search,
  Clock,
  Trophy as TrophyIcon,
  RefreshCw,
  Sparkles,
  Trash2,
  ChevronDown,
  ChevronRight,
  Printer,
  Users as UsersIcon,
  Building2,
  Flame,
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
import { calculateTeamPrizesSummary } from "@/lib/prizeLogic";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { DarkToast } from "@/components/ui/DarkToast";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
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

  const showToast = useCallback((msg: string, type: "success" | "warning" | "error" = "success") => {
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
      showToast("Error refreshing live data from database", "error");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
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
    } catch {}
    loadAllData();
  }, [loadAllData]);

  const handlePurgeClaims = async () => {
    if (
      !window.confirm(
        "Are you sure you want to FORCE PURGE all prize claims? This will clear all records and cannot be undone."
      )
    ) {
      return;
    }

    setIsPurging(true);
    try {
      const success = await truncatePrizeClaims();
      if (success) {
        setClaims([]);
        showToast("Database purged — clean slate active (0 claims).", "success");
      } else {
        showToast("Failed to truncate prize claims.", "error");
      }
    } catch (err) {
      console.error("Purge error:", err);
      showToast("Error occurred during database purge.", "error");
    } finally {
      setIsPurging(false);
    }
  };

  const teamPrizeSummaries = useMemo(() => {
    return calculateTeamPrizesSummary(registrations, events, teams);
  }, [registrations, events, teams]);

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

  const filteredTeamSummaries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return teamPrizeSummaries
      .filter((team) => {
        if (selectedTeamFilter !== "All" && team.teamName !== selectedTeamFilter) {
          return false;
        }
        if (!q) return true;

        if (
          team.teamName.toLowerCase().includes(q) ||
          team.teamCode.toLowerCase().includes(q)
        ) {
          return true;
        }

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

  const individualStandings = useMemo(() => {
    return calculateIndividualStandings(registrations, events);
  }, [registrations, events]);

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
      showToast(`Prize marked as ${newStatus}!`, "success");
    } else {
      showToast("Updated locally — database sync will retry", "warning");
    }
  };

  const totalAchieved = claims.filter((c) => c.status === "Achieved").length;
  const totalClaimed = claims.filter((c) => c.status === "Claimed").length;
  const totalPending = claims.filter((c) => c.status === "Pending").length;

  // Determine which content to render
  const showEmptyState = totalPrizePurse === 0;
  const showNoResults = !showEmptyState && filteredTeamSummaries.length === 0;

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center">
        <LoadingSpinner size="lg" label="Connecting to live prize database..." fullScreen />
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 font-sans">
      <DarkToast message={toastMessage} portal="prize" />

      {/* Header */}
      {showTitleHeader && (
        <div className={cn("bg-black/80 backdrop-blur-xl border border-white/[0.06] p-6 md:p-8 rounded-2xl shadow-card", "glass-card-prize")}>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-mono uppercase tracking-wider mb-2 font-bold">
                <Gift className="w-3.5 h-3.5 text-emerald-400" /> Prize & Ceremony Operations
              </div>
              <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9]">
                Prize & Results Operations
              </h1>
              <p className="text-sm text-zinc-400 mt-1 font-normal max-w-2xl">
                Automated cash prize disbursement roster, team distribution breakdown, and certified championship honors.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              <span className="text-xs text-zinc-400 flex items-center gap-2 bg-black px-3.5 py-2 rounded-xl border border-white/[0.08] font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Sync: {lastSyncTime || "Connected"}</span>
              </span>

              {activeTab === "claims" && (
                <Button variant="destructive" size="sm" onClick={handlePurgeClaims} disabled={isPurging} loading={isPurging} className="text-xs">
                  <Trash2 className={cn("w-3.5 h-3.5", isPurging && "animate-spin")} />
                  {isPurging ? "Purging..." : "Purge Claims"}
                </Button>
              )}

              <Button variant="outline" size="sm" onClick={() => loadAllData(true)} disabled={isRefreshing} loading={isRefreshing}>
                <RefreshCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")} />
                {isRefreshing ? "Syncing..." : "Refresh Data"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Tab Navigation */}
      <div className={cn("flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 print:hidden", "bg-black/40 backdrop-blur-sm border border-white/[0.04] rounded-2xl p-1")}>
        <div className="flex items-center gap-0.5 p-0.5 overflow-x-auto scrollbar-none" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === "prizes"}
            onClick={() => setActiveTab("prizes")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold font-mono transition-all duration-200 min-h-[40px] whitespace-nowrap",
              activeTab === "prizes" ? "bg-emerald-500 text-black shadow-glow-emerald" : "text-zinc-400 hover:text-white hover:bg-white/[0.03]"
            )}
          >
            <IndianRupee className="w-4 h-4" />
            <span>Prize Money</span>
            <span className={cn("text-[0.625rem] px-1.5 py-0.5 rounded-full font-bold", activeTab === "prizes" ? "bg-black/20 text-black font-extrabold" : "bg-zinc-900 text-zinc-400")}>
              ₹{totalPrizePurse.toLocaleString("en-IN")}
            </span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === "claims"}
            onClick={() => setActiveTab("claims")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold font-mono transition-all duration-200 min-h-[40px] whitespace-nowrap",
              activeTab === "claims" ? "bg-emerald-500 text-black shadow-glow-emerald" : "text-zinc-400 hover:text-white hover:bg-white/[0.03]"
            )}
          >
            <Gift className="w-4 h-4" />
            <span>Claims</span>
            <span className={cn("text-[0.625rem] px-1.5 py-0.5 rounded-full font-bold", activeTab === "claims" ? "bg-black/20 text-black font-extrabold" : "bg-zinc-900 text-zinc-400")}>
              {claims.length}
            </span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === "honors"}
            onClick={() => setActiveTab("honors")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold font-mono transition-all duration-200 min-h-[40px] whitespace-nowrap",
              activeTab === "honors" ? "bg-emerald-500 text-black shadow-glow-emerald" : "text-zinc-400 hover:text-white hover:bg-white/[0.03]"
            )}
          >
            <TrophyIcon className="w-4 h-4" />
            <span>Honors</span>
            <span className={cn("text-[0.625rem] px-1.5 py-0.5 rounded-full font-bold", activeTab === "honors" ? "bg-black/20 text-black font-extrabold" : "bg-zinc-900 text-zinc-400")}>
              {individualStandings.length}
            </span>
          </button>
        </div>

        <div className="relative w-full sm:w-96 mt-2 sm:mt-0">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            placeholder={activeTab === "prizes" ? "Search candidate, chest no, team..." : activeTab === "claims" ? "Search candidate, chest no..." : "Search top scorers, teams..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-950 border border-white/[0.08] text-white text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-emerald-400 focus:ring-emerald-400/20 font-mono transition-all min-h-[40px] portal-prize"
            portal="prize"
          />
        </div>
      </div>

      {/* TAB 1: Prize Money Distribution */}
      {activeTab === "prizes" && (
        <div className="space-y-6">
          {/* Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card portal="prize" padding="md" hoverable={false}>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-xs">Total Prize Purse</CardTitle>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <IndianRupee className="w-5 h-5 text-emerald-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black font-mono text-emerald-400">
                  ₹{totalPrizePurse.toLocaleString("en-IN")}
                </div>
              </CardContent>
            </Card>

            <Card portal="prize" padding="md" hoverable={false}>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-xs">Payout Teams</CardTitle>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/10 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-[#86f5f6]" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black font-mono text-[#86f5f6]">
                  {teamsWithPrizes.length}
                  <span className="text-xs font-normal text-zinc-500 ml-1">of {teamPrizeSummaries.length}</span>
                </div>
              </CardContent>
            </Card>

            <Card portal="prize" padding="md" hoverable={false}>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-xs">Cash Awardees</CardTitle>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#f5f8a9]/10 flex items-center justify-center">
                  <UsersIcon className="w-5 h-5 text-[#f5f8a9]" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black font-mono text-[#f5f8a9]">
                  {totalWinningCandidates}
                  <span className="text-xs font-normal text-zinc-500 ml-1">Candidates</span>
                </div>
              </CardContent>
            </Card>

            <Card portal="prize" padding="md" hoverable={false}>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-xs">Winning Entries</CardTitle>
                </div>
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
                  <Flame className="w-5 h-5 text-purple-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black font-mono text-purple-400">
                  {totalWinningEntries}
                  <span className="text-xs font-normal text-zinc-500 ml-1">Events</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Controls */}
          <div className={cn("flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-black/40 backdrop-blur-sm border border-white/[0.04] rounded-2xl p-4 font-mono text-xs print:hidden")}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-zinc-400 font-bold uppercase tracking-wider">Filter Team:</span>
              <select
                value={selectedTeamFilter}
                onChange={(e) => setSelectedTeamFilter(e.target.value)}
                className="bg-zinc-900 border border-white/[0.1] text-white text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-emerald-400 focus:ring-emerald-400/20"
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
                  className="text-[0.6875rem] text-emerald-400 underline hover:text-emerald-300 ml-1"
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

          {/* Empty States */}
          {showEmptyState && (
            <Card portal="prize" padding="lg" hoverable={false}>
              <CardContent className="text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#86f5f6]">
                  <IndianRupee className="w-8 h-8" />
                </div>
                <CardTitle className="text-lg">Awaiting published results</CardTitle>
                <CardDescription>
                  Prize money is calculated automatically for 1st and 2nd rank winners once competition scorecards are officially published.
                </CardDescription>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 border border-white/[0.08] text-[0.6875rem] text-zinc-400 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Payout Engine: Active (Individual up to ₹230, Group up to ₹160)</span>
                </div>
              </CardContent>
            </Card>
          )}

          {showNoResults && (
            <Card portal="prize" padding="lg" hoverable={false}>
              <CardContent className="text-center space-y-3">
                <p className="text-zinc-400 text-sm">
                  No team or candidate records found matching &quot;{searchQuery}&quot;.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedTeamFilter("All");
                  }}
                >
                  Reset Filters
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Team Prize Tables */}
          {!showEmptyState && !showNoResults && (
            <div className="space-y-4">
              {filteredTeamSummaries.map((team) => {
                const isExpanded = expandedTeams[team.teamId] ?? false;
                const hasPrizes = team.totalPrizeAmount > 0;

                return (
                  <Card key={team.teamId} portal="prize" padding="none" hoverable>
                    <div
                      onClick={() => toggleTeamExpand(team.teamId)}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.02] transition-colors select-none"
                    >
                      <div className="flex items-center gap-3.5">
                        <button
                          type="button"
                          className="w-8 h-8 rounded-lg bg-zinc-900 border border-white/[0.08] flex items-center justify-center text-zinc-400 hover:text-white shrink-0 transition-transform"
                          aria-label={isExpanded ? "Collapse team details" : "Expand team details"}
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-emerald-400" />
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
                                className="text-[0.625rem] font-mono font-bold px-2 py-0.5 rounded text-white"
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

                      <div className="flex items-center justify-between gap-6 w-full sm:w-auto font-mono">
                        <div className="text-left sm:text-right">
                          <span className="text-[0.625rem] text-zinc-400 uppercase font-bold block">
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
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                              : "bg-zinc-900 text-zinc-500 border-white/[0.08]"
                          )}
                        >
                          {hasPrizes ? "Payable" : "No Winnings"}
                        </span>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-white/[0.08] bg-black/30 p-4 sm:p-6 space-y-4">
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
                              <span>Click candidate details to verify scorecard</span>
                            </div>

                            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-zinc-950">
                              <table className="w-full text-left border-collapse font-mono text-xs">
                                <thead>
                                  <tr className="bg-zinc-900/60 border-b border-white/[0.08] text-zinc-400 font-bold uppercase tracking-wider text-[0.6875rem]">
                                    <th className="py-3 px-4 text-left">Candidate & Chest</th>
                                    <th className="py-3 px-4 text-left">Event Name</th>
                                    <th className="py-3 px-4 text-center">Type</th>
                                    <th className="py-3 px-4 text-center">Rank</th>
                                    <th className="py-3 px-4 text-center">Grade</th>
                                    <th className="py-3 px-4 text-right">Prize (₹)</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.06]">
                                  {team.candidates.map((cand) =>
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
                                                  <span className="text-zinc-400 text-[0.6875rem]">
                                                    Chest: <strong className="text-zinc-200">{cand.chestNumber}</strong>
                                                  </span>
                                                ) : (
                                                  <span className="text-zinc-500 text-[0.6875rem]">No Chest</span>
                                                )}
                                                {cand.winnings.length > 1 && (
                                                  <span className="text-[0.625rem] px-1.5 py-0.2 rounded bg-zinc-900 text-zinc-300 border border-white/[0.08]">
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
                                              "text-[0.625rem] font-bold px-2 py-0.5 rounded-full border",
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
                                              "text-[0.625rem] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1",
                                              item.rank === 1
                                                ? "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/30"
                                                : "bg-zinc-400/10 text-zinc-300 border-zinc-400/30"
                                            )}
                                          >
                                            {item.rank === 1 ? (
                                              <>
                                                <TrophyIcon className="w-3 h-3 text-[#f5f8a9]" />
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
                                  )}
                                </tbody>
                                <tfoot>
                                  <tr className="bg-zinc-900/80 border-t border-white/[0.08] font-bold">
                                    <td colSpan={5} className="py-3 px-4 text-right text-zinc-400 uppercase text-[0.6875rem]">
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
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Physical Prize Claims */}
      {activeTab === "claims" && (
        <div className="space-y-6">
          {claims.length === 0 ? (
            <Card portal="prize" padding="lg" hoverable={false}>
              <CardContent className="text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#86f5f6]">
                  <Gift className="w-8 h-8" />
                </div>
                <CardTitle className="text-lg">Results will be published soon</CardTitle>
                <CardDescription>
                  Awaiting final scores from competition event judges. Once official scorecards are approved and published, physical prize eligibility and prize claim records will appear here automatically.
                </CardDescription>
                <div className="flex items-center justify-center gap-3">
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 border border-white/[0.08] text-[0.6875rem] text-zinc-400 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Database Status: Active Syncing (0 Records)</span>
                  </span>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Logistics Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card portal="prize" padding="md" hoverable={false}>
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-xs">Pending Preparation</CardTitle>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/10 flex items-center justify-center">
                      <Clock className="w-5 h-5 text-[#86f5f6]" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-black font-mono text-[#86f5f6]">
                      {totalPending} Candidates
                    </div>
                  </CardContent>
                </Card>

                <Card portal="prize" padding="md" hoverable={false}>
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-xs">Prize Achieved</CardTitle>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#f5f8a9]/10 flex items-center justify-center">
                      <TrophyIcon className="w-5 h-5 text-[#f5f8a9]" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-black font-mono text-[#f5f8a9]">
                      {totalAchieved} Ready
                    </div>
                  </CardContent>
                </Card>

                <Card portal="prize" padding="md" hoverable={false}>
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-xs">Handed Over / Claimed</CardTitle>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-black border border-white/[0.08] flex items-center justify-center">
                      <Award className="w-5 h-5 text-white" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-black font-mono text-white">
                      {totalClaimed} Claimed
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Status Filter */}
              <div className="flex overflow-x-auto gap-2 scrollbar-none pb-1">
                {(["All", "Pending", "Achieved", "Claimed"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold font-mono whitespace-nowrap transition-all min-h-[38px]",
                      statusFilter === st
                        ? "bg-gradient-to-r from-emerald-500 to-emerald-600 text-black font-extrabold shadow-glow-emerald"
                        : "bg-zinc-950 text-zinc-300 border border-white/[0.08] hover:border-white/[0.2] hover:text-white"
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Claims List */}
              <div className={cn("bg-black/40 backdrop-blur-sm border border-white/[0.04] rounded-2xl overflow-hidden shadow-card", "glass-card-prize")}>
                <div className="p-5 border-b border-white/[0.06] flex justify-between items-center bg-zinc-900/40">
                  <h3 className="font-bold text-white text-base font-mono">Official Physical Prize Roster</h3>
                  <span className="text-xs text-zinc-400 font-mono">
                    Showing: {filteredClaims.length} of {claims.length} Records
                  </span>
                </div>

                {filteredClaims.length === 0 ? (
                  <div className="p-10 text-center space-y-3 font-mono">
                    <p className="text-zinc-400 text-sm">
                      No candidate claims found matching &quot;{searchQuery}&quot;.{" "}
                      {statusFilter !== "All" && `with status &quot;${statusFilter}&quot;`}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("All");
                      }}
                    >
                      Reset Filters
                    </Button>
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
                              <h4 className="font-bold text-white text-lg">
                                {item.candidate_name}
                              </h4>
                              <span
                                className="text-[0.625rem] font-bold px-2 py-0.5 rounded text-white font-mono"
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
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-mono font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                                <Award className="w-3.5 h-3.5" /> Tier: {item.prize_tier}
                              </span>
                            </div>
                          </div>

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
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleUpdateStatus(item.id, "Achieved")}
                                >
                                  Mark Achieved
                                </Button>
                              )}

                              {!isClaimed && (
                                <Button size="sm" onClick={() => handleUpdateStatus(item.id, "Claimed")}>
                                  Mark Claimed
                                </Button>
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

      {/* TAB 3: Individual Standings & Honors */}
      {activeTab === "honors" && (
        <div className="space-y-6">
          {individualStandings.length === 0 ? (
            <Card portal="prize" padding="lg" hoverable={false}>
              <CardContent className="text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#86f5f6]">
                  <TrophyIcon className="w-8 h-8" />
                </div>
                <CardTitle className="text-lg">Awaiting published results</CardTitle>
                <CardDescription>
                  Championship honors are calculated once individual event results are published by judges.
                </CardDescription>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Star & Pen Badges */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card portal="prize" padding="md" hoverable={false}>
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-xs uppercase tracking-wider">Star of the Fest</CardTitle>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/10 flex items-center justify-center">
                      <Flame className="w-5 h-5 text-[#86f5f6]" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {starWinners.slice(0, 3).map((winner) => (
                        <div key={winner.name} className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
                          <span className="text-sm font-medium text-zinc-200">{winner.name}</span>
                          <span className="ml-auto text-xs text-emerald-400 font-mono">{winner.total} pts</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card portal="prize" padding="md" hoverable={false}>
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-xs uppercase tracking-wider">Pen of the Fest</CardTitle>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#f5f8a9]/10 flex items-center justify-center">
                      <UsersIcon className="w-5 h-5 text-[#f5f8a9]" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {penWinners.slice(0, 3).map((winner) => (
                        <div key={winner.name} className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#f5f8a9] animate-pulse" />
                          <span className="text-sm font-medium text-zinc-200">{winner.name}</span>
                          <span className="ml-auto text-xs text-[#f5f8a9] font-mono">{winner.total} pts</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Standings Table */}
              <Card portal="prize" padding="none" hoverable={false}>
                <CardContent className="p-0">
                  <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-zinc-950">
                    <table className="w-full text-left border-collapse font-mono text-xs">
                      <thead>
                        <tr className="bg-zinc-900/60 border-b border-white/[0.08] text-zinc-400 font-bold uppercase tracking-wider text-[0.6875rem]">
                          <th className="py-3 px-4 text-left">#</th>
                          <th className="py-3 px-4 text-left">Candidate</th>
                          <th className="py-3 px-4 text-left">Team</th>
                          <th className="py-3 px-4 text-left">Zone</th>
                          <th className="py-3 px-4 text-right">Stage</th>
                          <th className="py-3 px-4 text-right">Off-Stage</th>
                          <th className="py-3 px-4 text-right">Total</th>
                          <th className="py-3 px-4 text-center">Honor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {individualStandings.slice(0, 20).map((standing, idx) => {
                          const honor = standing.badge?.text;
                          return (
                            <tr key={standing.name} className="hover:bg-white/[0.02] transition-colors">
                              <td className="py-3 px-4 text-left">
                                <span className="font-bold text-zinc-400">{idx + 1}</span>
                              </td>
                              <td className="py-3 px-4 text-left font-medium text-zinc-200">
                                {standing.name}
                              </td>
                              <td className="py-3 px-4 text-left">
                                <span className="text-xs text-zinc-300 font-mono">{standing.team}</span>
                              </td>
                              <td className="py-3 px-4 text-left">
                                <Badge variant="outline" className="text-[0.625rem]">
                                  {standing.zone}
                                </Badge>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span className="text-zinc-300">{standing.stage}</span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span className="text-zinc-300">{standing.offstage}</span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span className="font-bold text-emerald-400">{standing.total}</span>
                              </td>
                              <td className="py-3 px-4 text-center">
                                {honor ? (
                                  <Badge variant="success" className="text-[0.625rem]">
                                    {honor}
                                  </Badge>
                                ) : (
                                  <span className="text-zinc-500 text-[0.625rem]">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}
