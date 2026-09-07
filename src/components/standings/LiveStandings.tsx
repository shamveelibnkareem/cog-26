"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Team,
  ZoneTab,
  CompetitionEvent,
  EventCandidate,
  getFilteredTeamsByTab,
  getTeamScoreForTab,
} from "@/lib/types";
import { fetchTeams, fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { calculateTeamTotalsFromCandidates } from "@/lib/pointCalculator";
import {
  Trophy,
  RefreshCw,
  CheckCircle,
  Building2,
  Sparkles,
  MapPin,
  Award,
  ChevronDown,
  Clock,
  Shield,
} from "lucide-react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { cn } from "@/lib/utils";

interface TabConfig {
  id: ZoneTab;
  label: string;
  shortLabel: string;
  icon: typeof Trophy;
}

const TAB_CONFIGS: TabConfig[] = [
  {
    id: "OVERALL",
    label: "Overall Championship Standings",
    shortLabel: "Overall",
    icon: Trophy,
  },
  {
    id: "HI_ZONE_CAMPUS",
    label: "Hi Zone Campus Standings",
    shortLabel: "Hi Zone Campus",
    icon: Building2,
  },
  {
    id: "HI_ZONE_INTER",
    label: "Hi Zone Inter Campus Standings",
    shortLabel: "Hi Zone Inter Campus",
    icon: Sparkles,
  },
  {
    id: "D_ZONE",
    label: "D Zone Standings",
    shortLabel: "D Zone",
    icon: MapPin,
  },
  {
    id: "P_ZONE",
    label: "P Zone Standings",
    shortLabel: "P Zone",
    icon: Award,
  },
];

interface LiveStandingsProps {
  initialTeams?: Team[];
  showTitleHeader?: boolean;
  activeTabDefault?: ZoneTab;
}

export function LiveStandings({
  initialTeams,
  showTitleHeader = true,
  activeTabDefault = "OVERALL",
}: LiveStandingsProps) {
  const [teams, setTeams] = useState<Team[]>(initialTeams || []);
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [activeTab, setActiveTab] = useState<ZoneTab>(activeTabDefault);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState<boolean>(!initialTeams);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async (isSilent = false) => {
    if (!isSilent) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const [fetchedTeams, fetchedEvents, fetchedRegs] = await Promise.all([
        fetchTeams(),
        fetchEvents(),
        fetchRegistrations(),
      ]);

      setTeams(fetchedTeams);
      setEvents(fetchedEvents);
      setRegistrations(fetchedRegs);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (e) {
      console.error("Failed to load live standings from Supabase:", e);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Compute live team scores using verified published results
  const liveTeamTotalsMap = useMemo(() => {
    const publishedCandidates = registrations.filter(
      (r) =>
        (r.status === "PUBLISHED" || r.publication_status === "published") &&
        (Number(r.points_awarded) || 0) > 0
    );
    const publishedEvents = events.filter(
      (e) => e.status === "PUBLISHED" || e.publication_status === "published"
    );
    return calculateTeamTotalsFromCandidates(publishedCandidates, publishedEvents);
  }, [registrations, events]);

  // Merge live calculated scores with team definitions
  const effectiveTeams = useMemo(() => {
    return teams.map((team) => {
      const calculated = liveTeamTotalsMap.get(team.name);
      if (!calculated) return team;

      const hasCalculatedData = calculated.total > 0;
      if (!hasCalculatedData) return team;

      return {
        ...team,
        total_points: calculated.total,
        published_score: calculated.total,
        zone_points: {
          HI_ZONE_CAMPUS: calculated.hizone,
          HI_ZONE_INTER: team.zone_points?.HI_ZONE_INTER || 0,
          P_ZONE: calculated.pzone,
          D_ZONE: calculated.dzone,
        },
      };
    });
  }, [teams, liveTeamTotalsMap]);

  // Dynamic team lists per zone category
  const overallTeamsList = useMemo(() => getFilteredTeamsByTab(effectiveTeams, "OVERALL"), [effectiveTeams]);
  const campusTeamsList = useMemo(() => getFilteredTeamsByTab(effectiveTeams, "HI_ZONE_CAMPUS"), [effectiveTeams]);
  const interTeamsList = useMemo(() => getFilteredTeamsByTab(effectiveTeams, "HI_ZONE_INTER"), [effectiveTeams]);
  const dZoneTeamsList = useMemo(() => getFilteredTeamsByTab(effectiveTeams, "D_ZONE"), [effectiveTeams]);
  const pZoneTeamsList = useMemo(() => getFilteredTeamsByTab(effectiveTeams, "P_ZONE"), [effectiveTeams]);

  // Current tab teams sorted by score descending
  const categoryTeams = useMemo(() => getFilteredTeamsByTab(effectiveTeams, activeTab), [effectiveTeams, activeTab]);
  const sortedTeams = useMemo(() => {
    return [...categoryTeams].sort(
      (a, b) => getTeamScoreForTab(b, activeTab) - getTeamScoreForTab(a, activeTab)
    );
  }, [categoryTeams, activeTab]);

  const currentTabConfig = TAB_CONFIGS.find((t) => t.id === activeTab) || TAB_CONFIGS[0];
  const maxScore = sortedTeams.length > 0 ? getTeamScoreForTab(sortedTeams[0], activeTab) : 0;
  const hasPublishedScores = maxScore > 0;

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center">
        <LoadingSpinner size="lg" label="Connecting to live standings..." />
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 font-sans">
      {/* Header Title Section */}
      {showTitleHeader && (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-5 bg-zinc-950/90 p-6 sm:p-8 rounded-2xl border border-white/[0.08] shadow-sm">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-zinc-900 border border-white/[0.08] text-[11px] font-mono text-[#86f5f6]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#86f5f6] animate-pulse" />
              <span>LIVE COMPETITION ARENA</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9]">
              Championship Standings
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 font-light max-w-xl">
              Official real-time aggregated scores for Overall Championship and Category Zones across Cognizium 2026.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end shrink-0">
            <span className="text-xs text-zinc-300 flex items-center gap-2 bg-black px-3.5 py-2 rounded-xl border border-white/[0.08] font-mono">
              <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
              <span>Sync: {lastUpdated || "Connected"}</span>
            </span>

            <button
              onClick={() => loadData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-90 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 min-h-[44px]"
            >
              <RefreshCw className={cn("w-3.5 h-3.5 text-black", isRefreshing && "animate-spin")} />
              <span>{isRefreshing ? "Syncing..." : "Refresh Standings"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Statistics Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="p-4 rounded-xl bg-zinc-950/80 border border-white/[0.08] flex flex-col justify-between">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
            Overall Championship
          </span>
          <div className="flex items-baseline justify-between mt-3">
            <span className="text-2xl sm:text-3xl font-black text-[#86f5f6] font-mono">
              {overallTeamsList.length} Teams
            </span>
            <span className="text-[10px] font-mono text-zinc-400 bg-black px-2 py-0.5 rounded border border-white/[0.08] truncate max-w-[130px]">
              {overallTeamsList.length > 0 ? `${overallTeamsList.length} Enrolled` : "Awaiting Teams"}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-950/80 border border-white/[0.08] flex flex-col justify-between">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
            Hi Zone Campus
          </span>
          <div className="flex items-baseline justify-between mt-3">
            <span className="text-2xl sm:text-3xl font-black text-[#f5f8a9] font-mono">
              {campusTeamsList.length} Teams
            </span>
            <span className="text-[10px] font-mono text-zinc-400 bg-black px-2 py-0.5 rounded border border-white/[0.08]">
              Campus
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-950/80 border border-white/[0.08] flex flex-col justify-between">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
            Hi Zone Inter Campus
          </span>
          <div className="flex items-baseline justify-between mt-3">
            <span className="text-2xl sm:text-3xl font-black text-[#86f5f6] font-mono">
              {interTeamsList.length} Teams
            </span>
            <span className="text-[10px] font-mono text-zinc-400 bg-black px-2 py-0.5 rounded border border-white/[0.08]">
              Inter Campus
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-950/80 border border-white/[0.08] flex flex-col justify-between">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
            D Zone & P Zone
          </span>
          <div className="flex items-baseline justify-between mt-3">
            <span className="text-2xl sm:text-3xl font-black text-[#f5f8a9] font-mono">
              {dZoneTeamsList.length + pZoneTeamsList.length} Teams
            </span>
            <span className="text-[10px] font-mono text-zinc-400 bg-black px-2 py-0.5 rounded border border-white/[0.08]">
              Regional Zones
            </span>
          </div>
        </div>
      </div>

      {/* Category Navigation Controls */}
      <div className="space-y-3">
        {/* Desktop & Tablet Segmented Tab Bar */}
        <div className="hidden sm:flex items-center gap-1.5 p-1.5 bg-zinc-950 border border-white/[0.08] rounded-xl overflow-x-auto">
          {TAB_CONFIGS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap min-h-[40px]",
                  isActive
                    ? "bg-white/[0.1] text-white border border-white/[0.15] shadow-sm"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.03]"
                )}
              >
                <Icon className={cn("w-3.5 h-3.5", isActive ? "text-[#86f5f6]" : "text-zinc-500")} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mobile Category Dropdown Selector */}
        <div className="sm:hidden relative w-full" ref={dropdownRef}>
          <button
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            className={cn(
              "w-full inline-flex items-center justify-between gap-3 px-4 py-3 rounded-xl border transition-all text-xs font-bold min-h-[44px]",
              isDropdownOpen
                ? "bg-zinc-950 border-[#86f5f6] text-[#86f5f6]"
                : "bg-zinc-950 border-white/[0.12] text-zinc-100"
            )}
          >
            <div className="flex items-center gap-2.5 truncate">
              <span className="w-5 h-5 rounded bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] shrink-0">
                <currentTabConfig.icon className="w-3 h-3" />
              </span>
              <span className="text-white font-extrabold truncate">{currentTabConfig.label}</span>
            </div>
            <ChevronDown
              className={cn(
                "w-4 h-4 text-[#86f5f6] transition-transform duration-200 shrink-0",
                isDropdownOpen && "rotate-180"
              )}
            />
          </button>

          {isDropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-zinc-950 border border-white/[0.15] rounded-xl backdrop-blur-xl z-40 p-2 space-y-1 shadow-2xl">
              {TAB_CONFIGS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setIsDropdownOpen(false);
                    }}
                    className={cn(
                      "w-full p-3 rounded-lg border text-left transition-all flex items-center justify-between text-xs font-bold min-h-[44px]",
                      isActive
                        ? "border-[#86f5f6]/40 bg-[#86f5f6]/10 text-[#86f5f6]"
                        : "border-transparent text-zinc-300 hover:text-white hover:bg-white/[0.04]"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-zinc-400" />
                      <span>{tab.label}</span>
                    </div>
                    {isActive && <CheckCircle className="w-4 h-4 text-[#86f5f6] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Podium Top Highlights (Only rendered if scores are published) */}
      {hasPublishedScores && sortedTeams.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
          {sortedTeams.slice(0, 3).map((team, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;
            const score = getTeamScoreForTab(team, activeTab);
            const teamColor = team.color_hex || "#86f5f6";
            const teamCode = team.code || team.houseCode || "TM";

            const borderClass = isFirst
              ? "border-[#86f5f6]/50 bg-gradient-to-b from-[#86f5f6]/10 to-zinc-950/90 shadow-lg shadow-[#86f5f6]/5"
              : isSecond
              ? "border-[#f5f8a9]/40 bg-gradient-to-b from-[#f5f8a9]/10 to-zinc-950/90 shadow-md"
              : "border-white/[0.1] bg-zinc-950/90";

            return (
              <div
                key={team.id}
                className={cn(
                  "relative p-6 sm:p-7 rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden",
                  borderClass
                )}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-mono font-bold border"
                      style={{
                        backgroundColor: `${teamColor}15`,
                        borderColor: `${teamColor}40`,
                        color: teamColor,
                      }}
                    >
                      {teamCode.substring(0, 3).toUpperCase()}
                    </span>

                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider",
                        isFirst
                          ? "bg-[#86f5f6]/20 text-[#86f5f6] border border-[#86f5f6]/40"
                          : isSecond
                          ? "bg-[#f5f8a9]/20 text-[#f5f8a9] border border-[#f5f8a9]/40"
                          : "bg-zinc-800 text-zinc-300 border border-zinc-700"
                      )}
                    >
                      {idx === 0 ? "1st Place" : idx === 1 ? "2nd Place" : "3rd Place"}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
                      {team.name}
                    </h3>
                    <span className="text-xs font-mono text-zinc-400 block mt-1">
                      Code: {teamCode}
                    </span>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-baseline justify-between">
                  <span className="text-xs font-mono uppercase text-zinc-400">Total Points</span>
                  <span
                    className="text-3xl sm:text-4xl font-black font-mono tracking-tight"
                    style={{ color: isFirst ? "#86f5f6" : isSecond ? "#f5f8a9" : "#ffffff" }}
                  >
                    {score} <span className="text-xs font-sans text-zinc-400 font-normal">pts</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clean Standings Container */}
      <div className="bg-zinc-950/90 rounded-2xl border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06] shadow-sm">
        <div className="px-5 py-3.5 bg-zinc-900/50 flex items-center justify-between text-[11px] font-mono uppercase text-zinc-400 tracking-wider">
          <span>Rank & Team</span>
          <span>{hasPublishedScores ? "Championship Points" : "Status"}</span>
        </div>

        {/* Empty State when no results published yet */}
        {!hasPublishedScores ? (
          <div className="p-12 sm:p-16 text-center space-y-4 font-mono">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#86f5f6] shadow-inner">
              <Clock className="w-7 h-7 animate-pulse" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h4 className="font-bold text-white text-base">Results will be published soon</h4>
              <p className="text-xs text-zinc-400 leading-relaxed font-sans">
                Awaiting final scores for {currentTabConfig.label}. Official team standings will update in real-time as event evaluations conclude and results are certified by festival administrators.
              </p>
            </div>

            {/* Competing teams roster chips */}
            {sortedTeams.length > 0 && (
              <div className="pt-4 max-w-lg mx-auto">
                <span className="text-[10px] uppercase font-bold text-zinc-500 block mb-2 font-mono">
                  Enrolled Contenders ({sortedTeams.length})
                </span>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {sortedTeams.map((team) => (
                    <span
                      key={team.id}
                      className="px-2.5 py-1 rounded-lg bg-black border border-white/[0.08] text-xs font-mono text-zinc-300 flex items-center gap-1.5"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: team.color_hex || "#86f5f6" }}
                      />
                      <span>{team.name}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : sortedTeams.length === 0 ? (
          <div className="p-12 text-center text-zinc-400 flex flex-col items-center justify-center gap-3 font-mono">
            <Trophy className="w-10 h-10 text-zinc-600 mb-1" />
            <p className="text-sm font-semibold text-zinc-200">No teams found for {currentTabConfig.label}</p>
            <p className="text-xs text-zinc-500">Select a different zone category above.</p>
          </div>
        ) : (
          sortedTeams.map((team, rankIdx) => {
            const tabScore = getTeamScoreForTab(team, activeTab);
            const percentage = Math.round((tabScore / (maxScore || 1)) * 100);
            const teamColor = team.color_hex || "#86f5f6";
            const teamCode = team.code || team.houseCode || "TM";
            const isTop3 = rankIdx < 3;

            return (
              <div key={team.id || rankIdx} className="p-4 sm:p-5 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center justify-between gap-4">
                  {/* Team Rank & Name */}
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <span
                      className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0",
                        rankIdx === 0
                          ? "bg-[#86f5f6]/15 text-[#86f5f6] border border-[#86f5f6]/40"
                          : rankIdx === 1
                          ? "bg-[#f5f8a9]/15 text-[#f5f8a9] border border-[#f5f8a9]/40"
                          : rankIdx === 2
                          ? "bg-white/10 text-white border border-white/20"
                          : "bg-zinc-900 text-zinc-400 border border-white/[0.06]"
                      )}
                    >
                      #{rankIdx + 1}
                    </span>

                    <span
                      className="w-7 h-7 rounded-md border flex items-center justify-center text-xs font-mono font-bold shrink-0"
                      style={{
                        backgroundColor: `${teamColor}15`,
                        borderColor: `${teamColor}40`,
                        color: teamColor,
                      }}
                    >
                      {teamCode.substring(0, 2).toUpperCase()}
                    </span>

                    <div className="min-w-0">
                      <h4 className="font-bold text-white text-sm sm:text-base leading-tight truncate">
                        {team.name}
                      </h4>
                      <span className="text-[11px] text-zinc-400 font-mono">Code: {teamCode}</span>
                    </div>
                  </div>

                  {/* Progress Bar & Points */}
                  <div className="flex items-center gap-4 sm:gap-6 justify-end shrink-0">
                    <div className="w-24 sm:w-44 hidden md:block">
                      <div className="h-2 bg-black rounded-full overflow-hidden border border-white/[0.08]">
                        <div
                          className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-right min-w-[70px]">
                      <span
                        className={cn(
                          "text-xl sm:text-2xl font-black font-mono block leading-none",
                          isTop3 ? "text-[#86f5f6]" : "text-white"
                        )}
                      >
                        {tabScore}
                      </span>
                      <span className="text-[10px] text-zinc-500 uppercase font-mono tracking-wider">
                        Points
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
