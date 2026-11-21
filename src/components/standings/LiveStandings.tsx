"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Trophy,
  RefreshCw,
  AlertCircle,
  Building2,
  Sparkles,
  MapPin,
  Award,
  Layers,
} from "lucide-react";
import {
  FestizeTeamScoreItem,
  FestizeCategoryItem,
  FestizeApiResponse,
  FestizeTeamScoresResponse,
  FestizeCategoriesResponse,
} from "@/lib/festize";
import { getFestizeTeamColor, getRankBadgeClass } from "@/lib/festize/colors";
import { cn } from "@/lib/utils";

interface LiveStandingsProps {
  showTitleHeader?: boolean;
}

export function LiveStandings({ showTitleHeader = true }: LiveStandingsProps) {
  const [categories, setCategories] = useState<FestizeCategoryItem[]>([]);
  const [activeTabId, setActiveTabId] = useState<string>("OVERALL");
  const [teamScores, setTeamScores] = useState<FestizeTeamScoreItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load Categories on mount
  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await fetch("/api/festize/categories");
        if (res.ok) {
          const json: FestizeApiResponse<FestizeCategoriesResponse> = await res.json();
          if (json.success && json.data?.items) {
            setCategories(json.data.items);
          }
        }
      } catch {
        // Fallback handled in team scores call
      }
    }
    loadCategories();
  }, []);

  // Load Team Scores for Active Tab
  const loadScores = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const url =
        activeTabId === "OVERALL"
          ? "/api/festize/team-scores"
          : `/api/festize/team-scores?categoryId=${encodeURIComponent(activeTabId)}`;

      const res = await fetch(url);
      const json: FestizeApiResponse<FestizeTeamScoresResponse> = await res.json();

      if (json.success && json.data?.items) {
        setTeamScores(json.data.items);
        setIsStale(json.isStale);
        setLastSyncTime(json.lastSyncTime || null);
        setErrorMsg(null);
      } else {
        setErrorMsg(json.error || "Team standings are temporarily unavailable.");
        if (!json.isStale) {
          setTeamScores([]);
        }
      }
    } catch {
      setErrorMsg("Unable to synchronize team scores.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeTabId]);

  useEffect(() => {
    loadScores();
    const interval = setInterval(() => {
      loadScores(true);
    }, 35000);
    return () => clearInterval(interval);
  }, [loadScores]);

  // Compute Rank with Tie Support
  const rankedTeams = useMemo(() => {
    let currentRank = 1;
    return teamScores.map((team, idx) => {
      if (idx > 0 && team.score < teamScores[idx - 1].score) {
        currentRank = idx + 1;
      }
      return {
        ...team,
        rank: currentRank,
      };
    });
  }, [teamScores]);

  const top3 = rankedTeams.slice(0, 3);
  const remainingTeams = rankedTeams.slice(3);

  return (
    <div className="w-full space-y-8 font-sans">
      {/* Header (optional if embedded) */}
      {showTitleHeader && (
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#f5f8a9]/5 to-transparent rounded-bl-full pointer-events-none" />
          <div className="space-y-2 relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#F5F7A4]/10 border border-[#F5F7A4]/30 text-[#F5F7A4] text-xs font-mono uppercase tracking-wider">
              <Trophy className="w-3.5 h-3.5 text-[#F5F7A4]" /> Official Championship Leaderboard
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#7CF4F1] via-[#F5F7A4] to-[#D99B72]">
              Team Standings
            </h1>
            <p className="text-sm text-zinc-400 max-w-2xl font-mono leading-relaxed">
              Official scores and zone rankings computed directly from published festival results.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative z-10">
            <button
              onClick={() => loadScores(false)}
              disabled={isLoading || isRefreshing}
              aria-label="Refresh standings"
              className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin text-[#86f5f6]")} />
            </button>
          </div>
        </div>
      )}

      {/* Stale Warning Banner */}
      {isStale && (
        <div className="flex items-center gap-2 p-3 px-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>Showing last available team standings from verified official snapshot</span>
          {lastSyncTime && (
            <span className="text-amber-400/80 ml-auto hidden sm:inline">
              Last synced: {new Date(lastSyncTime).toLocaleTimeString()}
            </span>
          )}
        </div>
      )}

      {/* Dynamic Zone / Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setActiveTabId("OVERALL")}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-mono uppercase tracking-wider transition-all whitespace-nowrap border flex items-center gap-2",
            activeTabId === "OVERALL"
              ? "bg-[#f5f8a9]/10 border-[#f5f8a9] text-[#f5f8a9] font-bold shadow-[0_0_15px_rgba(245,248,169,0.15)]"
              : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
          )}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Overall Championship</span>
        </button>

        {categories.map((cat) => {
          const active = activeTabId === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveTabId(cat.id)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-mono uppercase tracking-wider transition-all whitespace-nowrap border flex items-center gap-2",
                active
                  ? "bg-[#86f5f6]/10 border-[#86f5f6] text-[#86f5f6] font-bold shadow-[0_0_15px_rgba(134,245,246,0.15)]"
                  : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
              )}
            >
              <Award className="w-3.5 h-3.5" />
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="p-16 text-center space-y-3 bg-zinc-950 border border-zinc-800 rounded-2xl">
          <RefreshCw className="w-8 h-8 text-[#f5f8a9] animate-spin mx-auto" />
          <p className="text-zinc-400 font-mono text-sm">Loading official standings...</p>
        </div>
      ) : errorMsg && teamScores.length === 0 ? (
        <div className="p-12 sm:p-16 text-center space-y-4 bg-zinc-950 border border-zinc-800 rounded-2xl max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-[#f5f8a9] shadow-inner">
            <Trophy className="w-7 h-7 text-[#f5f8a9]" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-black uppercase text-white font-mono">
              Standings Temporarily Unavailable
            </h3>
            <p className="text-xs text-zinc-400 font-mono leading-relaxed max-w-md mx-auto">
              Official score tabulation is currently in progress. Please check back shortly.
            </p>
          </div>
          <button
            onClick={() => loadScores(false)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-[#f5f8a9] hover:bg-zinc-800 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry Synchronization
          </button>
        </div>
      ) : teamScores.length === 0 ? (
        <div className="p-12 sm:p-16 text-center space-y-4 bg-zinc-950 border border-zinc-800 rounded-2xl max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-[#f5f8a9] shadow-inner">
            <Sparkles className="w-7 h-7 text-[#f5f8a9]" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-black uppercase text-white font-mono">
              No Standings Published Yet
            </h3>
            <p className="text-xs text-zinc-400 font-mono leading-relaxed max-w-md mx-auto">
              Scores for this category will appear once competition results are officially published.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Top 3 Podium Visual Showcase */}
          {top3.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 pt-2">
              {top3.map((team) => {
                const badge = getRankBadgeClass(team.rank);
                const houseColor = getFestizeTeamColor(team.teamName);
                const isFirst = team.rank === 1;

                return (
                  <div
                    key={team.teamId}
                    className={cn(
                      "p-6 sm:p-8 rounded-2xl sm:rounded-3xl border bg-zinc-950 flex flex-col justify-between space-y-6 relative overflow-hidden transition-all shadow-xl hover:-translate-y-1",
                      isFirst
                        ? "border-[#7CF4F1]/50 shadow-[0_0_30px_rgba(124,244,241,0.15)] md:order-2 md:-mt-3"
                        : team.rank === 2
                        ? "border-[#F5F7A4]/40 md:order-1"
                        : "border-[#D99B72]/40 md:order-3"
                    )}
                  >
                    {/* Ambient Glow */}
                    <div
                      className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl from-white/5 to-transparent rounded-bl-full pointer-events-none"
                      style={{
                        background: `radial-gradient(circle at top right, ${houseColor}15, transparent 70%)`,
                      }}
                    />

                    <div className="space-y-4 relative z-10">
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "px-3 py-1 rounded-lg text-xs font-mono font-black tracking-wider uppercase shadow-sm",
                            badge.bg,
                            badge.text
                          )}
                        >
                          {badge.label}
                        </span>

                        <span
                          className="w-3.5 h-3.5 rounded-full shadow-md"
                          style={{ backgroundColor: houseColor }}
                          title={`House color for ${team.teamName}`}
                        />
                      </div>

                      <div>
                        <h3 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight">
                          {team.teamName}
                        </h3>
                        <span className="text-xs font-mono text-zinc-500">
                          {team.resultsNumber} published results counted
                        </span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-zinc-900 flex items-baseline justify-between relative z-10 font-mono">
                      <span className="text-xs text-zinc-500 uppercase tracking-wider">Total Score</span>
                      <span className="text-2xl sm:text-3xl font-black text-[#7CF4F1]">
                        {team.score.toLocaleString()} <span className="text-xs font-normal text-zinc-400">Pts</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Complete Team Standings List */}
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden shadow-xl">
            <div className="p-4 sm:p-5 border-b border-zinc-900 flex items-center justify-between text-xs font-mono text-zinc-400 uppercase tracking-wider">
              <span>All Competing Teams ({rankedTeams.length})</span>
              <span>Points Breakdown</span>
            </div>

            <div className="divide-y divide-zinc-900">
              {rankedTeams.map((team) => {
                const houseColor = getFestizeTeamColor(team.teamName);
                const badge = getRankBadgeClass(team.rank);

                return (
                  <div
                    key={team.teamId}
                    className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-zinc-900/30 transition-colors font-mono text-xs"
                  >
                    {/* Rank & Team Name */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={cn(
                          "w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 shadow-sm",
                          team.rank <= 3 ? badge.bg : "bg-zinc-900 text-zinc-400 border border-zinc-800",
                          team.rank <= 3 ? badge.text : ""
                        )}
                      >
                        {team.rank}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                            style={{ backgroundColor: houseColor }}
                          />
                          <span className="font-bold text-white text-sm sm:text-base uppercase tracking-tight truncate">
                            {team.teamName}
                          </span>
                        </div>
                        <span className="text-[0.625rem] text-zinc-500 block truncate">
                          Results evaluated: {team.resultsNumber}
                        </span>
                      </div>
                    </div>

                    {/* Score */}
                    <div className="text-right shrink-0">
                      <span className="text-base sm:text-lg font-black text-[#7CF4F1]">
                        {team.score.toLocaleString()}
                      </span>
                      <span className="text-[0.625rem] text-zinc-400 ml-1">Pts</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
