"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { INITIAL_TEAMS, Team } from "@/lib/mockData";
import { Trophy, Medal, Sparkles, RefreshCw, Flame, Award, TrendingUp, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export default function StandingsPage() {
  const [teams, setTeams] = useState<Team[]>(INITIAL_TEAMS);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  useEffect(() => {
    setLastUpdated(new Date().toLocaleTimeString());
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      // Simulate real-time point update
      setTeams((prev) =>
        [...prev].map((team) => ({
          ...team,
          total_points: team.total_points + Math.floor(Math.random() * 3),
        })).sort((a, b) => b.total_points - a.total_points)
      );
      setIsRefreshing(false);
      setLastUpdated(new Date().toLocaleTimeString());
    }, 600);
  };

  const topTeam = teams[0];
  const maxPoints = topTeam ? topTeam.total_points : 200;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header Title Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-r from-slate-900/90 via-slate-900/50 to-indigo-950/40 p-6 rounded-2xl border border-slate-800 backdrop-blur-md">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-wider mb-2">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> Live Championship Standings
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold font-serif bg-gradient-to-r from-white via-amber-100 to-amber-300 bg-clip-text text-transparent">
              House Championship Points
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Real-time aggregated points from all completed and ongoing art festival events.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <span className="text-xs text-slate-400 flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              Live Sync: {lastUpdated || "Connected"}
            </span>

            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-all hover:scale-105 disabled:opacity-50"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")} />
              Refresh Standings
            </button>
          </div>
        </div>

        {/* Podium Top 3 Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          {teams.slice(0, 3).map((team, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;
            const isThird = idx === 2;

            return (
              <div
                key={team.id}
                className={cn(
                  "relative p-6 rounded-2xl border transition-all duration-300 flex flex-col justify-between overflow-hidden",
                  isFirst
                    ? "border-amber-500/60 bg-gradient-to-b from-amber-500/10 via-slate-900/90 to-slate-950 shadow-2xl shadow-amber-500/10 md:-translate-y-2"
                    : isSecond
                    ? "border-slate-400/40 bg-gradient-to-b from-slate-400/10 via-slate-900/80 to-slate-950"
                    : "border-amber-700/40 bg-gradient-to-b from-amber-700/10 via-slate-900/80 to-slate-950"
                )}
              >
                {/* Background Banner */}
                <div
                  className="absolute top-0 right-0 w-32 h-32 opacity-10 rounded-full blur-2xl pointer-events-none"
                  style={{ backgroundColor: team.color_hex }}
                />

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xl font-bold border shadow-inner"
                      style={{ backgroundColor: `${team.color_hex}20`, borderColor: team.color_hex }}
                    >
                      {team.logo_symbol}
                    </span>

                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border",
                        isFirst
                          ? "bg-amber-400 text-slate-950 border-amber-300"
                          : isSecond
                          ? "bg-slate-300 text-slate-950 border-slate-200"
                          : "bg-amber-700 text-amber-100 border-amber-600"
                      )}
                    >
                      {idx === 0 ? "1st Place 🏆" : idx === 1 ? "2nd Place 🥈" : "3rd Place 🥉"}
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold text-white tracking-tight">{team.name}</h3>
                  <span className="text-xs font-semibold text-slate-400 tracking-widest uppercase">
                    House Code: {team.code}
                  </span>
                </div>

                {/* Score Counter */}
                <div className="mt-6 pt-4 border-t border-slate-800/80">
                  <div className="flex items-baseline justify-between mb-2">
                    <span className="text-xs font-medium text-slate-400">Total Championship Points</span>
                    <span className="text-3xl font-black font-serif text-white tracking-tight" style={{ color: team.color_hex }}>
                      {team.total_points} <span className="text-sm font-sans text-slate-400 font-normal">pts</span>
                    </span>
                  </div>

                  {/* Medal Counts */}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs mt-3 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                    <div>
                      <span className="text-amber-400 font-bold block">{team.gold_count}</span>
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Gold</span>
                    </div>
                    <div>
                      <span className="text-slate-300 font-bold block">{team.silver_count}</span>
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Silver</span>
                    </div>
                    <div>
                      <span className="text-amber-600 font-bold block">{team.bronze_count}</span>
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Bronze</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Detailed Leaderboard Table & Progress Gauges */}
        <div className="bg-slate-900/60 rounded-2xl border border-slate-800 overflow-hidden backdrop-blur-md">
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-400" /> Overall House Standings Breakdown
            </h2>
            <span className="text-xs text-slate-400">Points auto-calculated from judged events</span>
          </div>

          <div className="divide-y divide-slate-800/60">
            {teams.map((team, rankIdx) => {
              const percentage = Math.round((team.total_points / maxPoints) * 100);

              return (
                <div key={team.id} className="p-4 sm:p-6 hover:bg-slate-850/50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* Team Rank & Badge */}
                    <div className="flex items-center space-x-4 min-w-[240px]">
                      <span className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center text-sm font-black text-slate-300">
                        #{rankIdx + 1}
                      </span>
                      <span className="text-2xl">{team.logo_symbol}</span>
                      <div>
                        <h4 className="font-bold text-white text-base">{team.name}</h4>
                        <span className="text-xs text-slate-400">Code: {team.code}</span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="flex-1 max-w-md w-full">
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-slate-400">Championship Share</span>
                        <span className="text-slate-200">{percentage}%</span>
                      </div>
                      <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${percentage}%`,
                            backgroundColor: team.color_hex,
                          }}
                        />
                      </div>
                    </div>

                    {/* Score Total */}
                    <div className="text-right min-w-[120px]">
                      <span className="text-2xl font-black font-serif text-white block">
                        {team.total_points}
                      </span>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider">
                        Total Points
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
