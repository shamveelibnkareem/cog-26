"use client";

import { useState, useEffect, useRef } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Team, ZoneTab, getFilteredTeamsByTab, getTeamScoreForTab } from "@/lib/types";
import { fetchTeams } from "@/lib/supabaseData";
import { Trophy, RefreshCw, CheckCircle, Building2, Sparkles, MapPin, Award, ChevronDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface TabConfig {
  id: ZoneTab;
  label: string;
  shortLabel: string;
  icon: typeof Trophy;
}

const TAB_CONFIGS: TabConfig[] = [
  {
    id: 'OVERALL',
    label: 'Overall Championship Standings',
    shortLabel: 'Overall',
    icon: Trophy,
  },
  {
    id: 'HI_ZONE_CAMPUS',
    label: 'Hi Zone Campus Standings',
    shortLabel: 'Hi Zone Campus',
    icon: Building2,
  },
  {
    id: 'HI_ZONE_INTER',
    label: 'Hi Zone Inter Campus Standings',
    shortLabel: 'Hi Zone Inter Campus',
    icon: Sparkles,
  },
  {
    id: 'D_ZONE',
    label: 'D Zone Standings',
    shortLabel: 'D Zone',
    icon: MapPin,
  },
  {
    id: 'P_ZONE',
    label: 'P Zone Standings',
    shortLabel: 'P Zone',
    icon: Award,
  },
];

export default function StandingsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<ZoneTab>('OVERALL');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const data = await fetchTeams();
      setTeams(data);
      setIsLoading(false);
      setLastUpdated(new Date().toLocaleTimeString());
    }
    loadData();
  }, []);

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

  const handleRefresh = async () => {
    setIsRefreshing(true);
    const data = await fetchTeams();
    setTeams(data);
    setIsRefreshing(false);
    setLastUpdated(new Date().toLocaleTimeString());
  };

  // Dynamic team lists per zone category for statistics cards
  const overallTeamsList = getFilteredTeamsByTab(teams, 'OVERALL');
  const campusTeamsList = getFilteredTeamsByTab(teams, 'HI_ZONE_CAMPUS');
  const interTeamsList = getFilteredTeamsByTab(teams, 'HI_ZONE_INTER');
  const dZoneTeamsList = getFilteredTeamsByTab(teams, 'D_ZONE');
  const pZoneTeamsList = getFilteredTeamsByTab(teams, 'P_ZONE');

  // Strictly filter teams based on tab requirement
  const categoryTeams = getFilteredTeamsByTab(teams, activeTab);

  // Sort teams according to current tab score
  const sortedTeams = [...categoryTeams].sort((a, b) => getTeamScoreForTab(b, activeTab) - getTeamScoreForTab(a, activeTab));
  const currentTabConfig = TAB_CONFIGS.find((t) => t.id === activeTab) || TAB_CONFIGS[0];
  const maxScore = sortedTeams.length > 0 ? getTeamScoreForTab(sortedTeams[0], activeTab) : 100;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-[#86f5f6] animate-spin" />
            <span className="text-xs text-zinc-400 font-mono">Loading Standings...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-6">
        {/* Header Title Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-zinc-950 p-6 rounded-2xl border border-[#86f5f6]/20">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Championship Standings
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Live aggregated points for Overall Championship and Category Zones
            </p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <span className="text-xs text-zinc-300 flex items-center gap-1.5 bg-black px-3 py-1.5 rounded-lg border border-zinc-800 font-mono">
              <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
              Sync: {lastUpdated || "Connected"}
            </span>

            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 text-xs font-extrabold px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-90 transition-all hover:scale-105 disabled:opacity-50"
            >
              <RefreshCw className={cn("w-3.5 h-3.5 text-black", isRefreshing && "animate-spin")} />
              Refresh Standings
            </button>
          </div>
        </div>

        {/* Statistics Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-zinc-950 border border-[#86f5f6]/20 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Overall Championship</span>
            <div className="flex items-baseline justify-between mt-2">
              <span className="text-2xl font-black text-[#86f5f6] font-mono">{overallTeamsList.length} Teams</span>
              <span className="text-[10px] font-semibold text-zinc-300 bg-black px-2 py-0.5 rounded border border-zinc-800 truncate max-w-[140px]">
                {overallTeamsList.map((t) => t.name).join(", ") || "Bagdad, Khurasan, Qurthuba"}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-[#f5f8a9]/20 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Hi Zone Campus</span>
            <div className="flex items-baseline justify-between mt-2">
              <span className="text-2xl font-black text-[#f5f8a9] font-mono">{campusTeamsList.length} Teams</span>
              <span className="text-[10px] font-semibold text-zinc-300 bg-black px-2 py-0.5 rounded border border-zinc-800">Campus Category</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-[#86f5f6]/20 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Hi Zone Inter Campus</span>
            <div className="flex items-baseline justify-between mt-2">
              <span className="text-2xl font-black text-[#86f5f6] font-mono">{interTeamsList.length} Teams</span>
              <span className="text-[10px] font-semibold text-zinc-300 bg-black px-2 py-0.5 rounded border border-zinc-800">Inter Campus</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-[#f5f8a9]/20 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">D Zone & P Zone</span>
            <div className="flex items-baseline justify-between mt-2">
              <span className="text-2xl font-black text-[#f5f8a9] font-mono">{dZoneTeamsList.length} & {pZoneTeamsList.length} Teams</span>
              <span className="text-[10px] font-semibold text-zinc-300 bg-black px-2 py-0.5 rounded border border-zinc-800">Regional Zones</span>
            </div>
          </div>
        </div>

        {/* Sub-Header Bar: Category Label & Top-Right Custom Dropdown */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
              <currentTabConfig.icon className="w-4 h-4" />
            </span>
            <h2 className="text-xl font-bold text-white">{currentTabConfig.label}</h2>
          </div>

          {/* Top-Right Custom Dropdown */}
          <div className="relative w-full sm:w-auto" ref={dropdownRef}>
            <button
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className={cn(
                "w-full sm:w-auto inline-flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border transition-all text-xs font-bold",
                isDropdownOpen
                  ? "bg-zinc-950 border-[#86f5f6] text-[#86f5f6]"
                  : "bg-zinc-950 border-zinc-800 hover:border-[#86f5f6]/40 text-zinc-100 hover:text-white"
              )}
            >
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
                  <currentTabConfig.icon className="w-3 h-3" />
                </span>
                <span className="text-white font-extrabold">{currentTabConfig.shortLabel}</span>
              </div>
              <ChevronDown className={cn("w-4 h-4 text-[#86f5f6] transition-transform duration-200", isDropdownOpen && "rotate-180")} />
            </button>

            {/* Custom Dropdown Popup Menu */}
            {isDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-full sm:w-64 bg-zinc-950 border border-[#86f5f6]/30 rounded-2xl backdrop-blur-xl z-40 p-2 space-y-1">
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
                        "w-full p-2.5 rounded-xl border text-left transition-all flex items-center justify-between group text-xs font-bold",
                        isActive
                          ? "border-[#86f5f6]/50 bg-gradient-to-r from-[#86f5f6]/20 to-[#f5f8a9]/20 text-[#86f5f6]"
                          : "border-transparent hover:border-zinc-800 hover:bg-zinc-900 text-zinc-300 hover:text-white"
                      )}
                    >
                      <div className="flex items-center space-x-2.5">
                        <span
                          className={cn(
                            "w-6 h-6 rounded flex items-center justify-center border shrink-0",
                            isActive
                              ? "bg-[#86f5f6]/20 border-[#86f5f6]/50 text-[#86f5f6]"
                              : "bg-black border-zinc-800 text-zinc-400"
                          )}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span>{tab.shortLabel}</span>
                      </div>

                      {isActive && (
                        <CheckCircle className="w-4 h-4 text-[#86f5f6] shrink-0 ml-2" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Podium Top Highlights */}
        {sortedTeams.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {sortedTeams.slice(0, 3).map((team, idx) => {
              const isFirst = idx === 0;
              const isSecond = idx === 1;
              const score = getTeamScoreForTab(team, activeTab);
              const teamColor = team.color_hex || "#86f5f6";
              const teamCode = team.code || team.houseCode || "TM";

              return (
                <div
                  key={team.id}
                  className={cn(
                    "relative p-6 rounded-2xl border transition-all duration-300 flex flex-col justify-between overflow-hidden bg-zinc-950",
                    isFirst
                      ? "border-[#86f5f6]/60 md:-translate-y-1"
                      : isSecond
                      ? "border-[#f5f8a9]/40"
                      : "border-zinc-800"
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black border"
                        style={{ backgroundColor: `${teamColor}20`, borderColor: teamColor, color: teamColor }}
                      >
                        {teamCode.substring(0, 3)}
                      </span>

                      <span
                        className={cn(
                          "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider",
                          isFirst
                            ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                            : isSecond
                            ? "bg-[#f5f8a9]/20 text-[#f5f8a9] border border-[#f5f8a9]/40"
                            : "bg-zinc-800 text-zinc-300 border border-zinc-700"
                        )}
                      >
                        {idx === 0 ? "1st Place" : idx === 1 ? "2nd Place" : "3rd Place"}
                      </span>
                    </div>

                    <h3 className="text-2xl font-bold text-white tracking-tight">{team.name}</h3>
                    <span className="text-xs font-semibold text-zinc-400 tracking-widest uppercase">
                      Code: {teamCode}
                    </span>
                  </div>

                  <div className="mt-6 pt-4 border-t border-zinc-900">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-medium text-zinc-400">Total Score</span>
                      <span className="text-3xl font-black font-mono tracking-tight" style={{ color: teamColor }}>
                        {score} <span className="text-sm font-sans text-zinc-400 font-normal">pts</span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Clean Standings Table */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden divide-y divide-zinc-900">
          {sortedTeams.length === 0 ? (
            <div className="p-12 text-center text-zinc-400 flex flex-col items-center justify-center gap-3">
              <Trophy className="w-10 h-10 text-zinc-600 mb-1" />
              <p className="text-sm font-semibold text-zinc-300">No teams found for {currentTabConfig.label}</p>
              <p className="text-xs text-zinc-500 font-mono">Try selecting a different standings zone from the dropdown menu.</p>
            </div>
          ) : (
            sortedTeams.map((team, rankIdx) => {
              const tabScore = getTeamScoreForTab(team, activeTab);
              const percentage = Math.round((tabScore / (maxScore || 1)) * 100);
              const teamColor = team.color_hex || "#86f5f6";
              const teamCode = team.code || team.houseCode || "TM";

              return (
                <div key={team.id || rankIdx} className="p-4 sm:p-5 hover:bg-black transition-colors">
                  <div className="flex flex-row items-center justify-between gap-4">
                    {/* Team Rank & Name */}
                    <div className="flex items-center space-x-4 min-w-[200px]">
                      <span className="w-8 h-8 rounded-lg bg-black border border-zinc-800 flex items-center justify-center text-sm font-black text-zinc-300 shrink-0 font-mono">
                        #{rankIdx + 1}
                      </span>
                      <span
                        className="w-7 h-7 rounded-md border flex items-center justify-center text-xs font-black shrink-0"
                        style={{ backgroundColor: `${teamColor}20`, borderColor: teamColor, color: teamColor }}
                      >
                        {teamCode.substring(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <h4 className="font-bold text-white text-base leading-tight">{team.name}</h4>
                        <span className="text-xs text-zinc-400 font-mono">Code: {teamCode}</span>
                      </div>
                    </div>

                    {/* Progress Bar & Final Total Points */}
                    <div className="flex items-center gap-6 justify-end">
                      <div className="w-32 sm:w-48 hidden sm:block">
                        <div className="h-2.5 bg-black rounded-full overflow-hidden border border-zinc-800">
                          <div
                            className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]"
                            style={{
                              width: `${percentage}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="text-right min-w-[80px]">
                        <span className="text-2xl font-black font-mono text-[#86f5f6] block leading-none">
                          {tabScore}
                        </span>
                        <span className="text-[10px] text-zinc-400 uppercase font-semibold tracking-wider">
                          Total Points
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}
