"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Trophy, ArrowRight } from "lucide-react";
import LineMaskSplit from "@/components/ui/LineMaskSplit";
import { FestizeTeamScoreItem, FestizeApiResponse, FestizeTeamScoresResponse } from "@/lib/festize";
import { getFestizeTeamColor, getRankBadgeClass } from "@/lib/festize/colors";
import { cn } from "@/lib/utils";

interface StandingsPreviewSectionProps {
  prefersReducedMotion?: boolean | null;
}

export function StandingsPreviewSection({ prefersReducedMotion = false }: StandingsPreviewSectionProps) {
  const [scores, setScores] = useState<FestizeTeamScoreItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function loadScores() {
      try {
        const res = await fetch("/api/festize/team-scores");
        if (res.ok) {
          const json: FestizeApiResponse<FestizeTeamScoresResponse> = await res.json();
          if (mounted && json.success && Array.isArray(json.data?.items)) {
            setScores(json.data.items);
            setIsLoading(false);
            return;
          }
        }
        if (mounted) {
          setScores([]);
          setIsLoading(false);
        }
      } catch {
        if (mounted) {
          setScores([]);
          setIsLoading(false);
        }
      }
    }
    loadScores();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <motion.section
      id="standings"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      viewport={{ once: true, margin: "0px" }}
      className="relative z-10 py-10 sm:py-16 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 scroll-mt-24 sm:scroll-mt-28"
      aria-labelledby="standings-heading"
    >
      {/* Anchor helper for #leaderboard compatibility */}
      <span id="leaderboard" className="absolute -top-28" />

      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-6 sm:mb-10 lg:mb-14">
        <div className="text-left space-y-2 max-w-3xl">
          <span className="text-xs font-mono font-bold tracking-widest text-[var(--cognizium-gradient-start)] uppercase block">
            CHAMPIONSHIP STANDINGS
          </span>
          <LineMaskSplit
            id="standings-heading"
            as="h2"
            splitMode="lines"
            className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight font-sans"
            segments={[
              { text: "Team ", className: "text-white" },
              { text: "Leaderboard", gradient: "morph" },
            ]}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
          <p className="text-zinc-400 text-sm sm:text-base font-light max-w-2xl leading-relaxed">
            Inter-campus championship rankings and verified points across all festival zones.
          </p>
        </div>

        {/* Desktop Header CTA */}
        <div className="hidden md:block shrink-0">
          <Link
            href="/standings"
            className="group relative overflow-hidden inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-extrabold text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all hover:scale-105 shadow-md"
          >
            <span>Explore Full Standings</span>
            <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>

      {/* Main Content */}
      {!isLoading && scores.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {scores.slice(0, 3).map((team, idx) => {
            const rank = idx + 1;
            const badge = getRankBadgeClass(rank);
            const houseColor = getFestizeTeamColor(team.teamName);

            return (
              <motion.div
                key={team.teamId}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.5, delay: 0.08 * (idx + 1), ease: "easeOut" }
                }
                viewport={{ once: true, margin: "0px" }}
                className={cn(
                  "p-4 sm:p-6 lg:p-8 rounded-xl sm:rounded-2xl lg:rounded-3xl border bg-zinc-950/80 flex flex-col justify-between space-y-3 sm:space-y-6 relative overflow-hidden shadow-xl hover:-translate-y-1 transition-all",
                  rank === 1
                    ? "border-[#7CF4F1]/50 shadow-[0_0_30px_rgba(124,244,241,0.15)]"
                    : rank === 2
                    ? "border-[#F5F7A4]/40"
                    : "border-[#D99B72]/40"
                )}
              >
                <div className="space-y-2 sm:space-y-4 relative z-10">
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-xs font-mono font-black tracking-wider uppercase shadow-sm",
                        badge.bg,
                        badge.text
                      )}
                    >
                      {badge.label}
                    </span>

                    <span
                      className="w-3 h-3 rounded-full shadow-md"
                      style={{ backgroundColor: houseColor }}
                    />
                  </div>

                  <div>
                    <h3 className="text-2xl font-black text-white uppercase tracking-tight">
                      {team.teamName}
                    </h3>
                    <span className="text-xs font-mono text-zinc-500">
                      {team.resultsNumber} published results counted
                    </span>
                  </div>
                </div>

                <div className="pt-2.5 sm:pt-4 border-t border-zinc-900 flex items-baseline justify-between relative z-10 font-mono">
                  <span className="text-xs text-zinc-500 uppercase tracking-wider">Total Score</span>
                  <span className="text-2xl font-black text-[#7CF4F1]">
                    {team.score.toLocaleString()} <span className="text-xs font-normal text-zinc-400">Pts</span>
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Graceful Empty / Awaiting State */
        <div className="w-[92%] sm:w-full max-w-[580px] mx-auto p-4 sm:p-8 rounded-2xl bg-zinc-950/90 border border-white/[0.08] text-center space-y-3.5 sm:space-y-5 relative overflow-hidden shadow-2xl font-sans">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[var(--cognizium-gradient-start)] shadow-inner">
            <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cognizium-gradient-start)]" />
          </div>

          <div className="space-y-1.5 sm:space-y-2 max-w-lg mx-auto">
            <span className="text-[0.6875rem] font-mono font-bold uppercase tracking-widest text-[var(--cognizium-gradient-start)] block">
              Inter-Campus Championship • Zarrah Horizon
            </span>
            <h3 className="text-xl sm:text-3xl font-black text-white tracking-tight">
              Official Team Standings
            </h3>
            <p className="text-xs sm:text-base text-zinc-300 font-medium leading-relaxed font-sans">
              Championship points are aggregated continuously from officially published results. The full zone-by-zone leaderboards will reflect live scores once events conclude.
            </p>
          </div>

          <div className="pt-1.5 sm:pt-2">
            <Link
              href="/standings"
              className="group relative overflow-hidden inline-flex items-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-xl font-extrabold text-xs sm:text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all hover:scale-105 shadow-lg"
            >
              <span>Explore Full Standings</span>
              <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      )}

      {/* Mobile-Only CTA at bottom of section (Only rendered when items are populated to avoid duplicate in empty state) */}
      {!isLoading && scores.length > 0 && (
        <div className="md:hidden w-full pt-6 flex justify-center">
          <Link
            href="/standings"
            className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-extrabold text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all w-full sm:w-auto shadow-md"
          >
            <span>Explore Full Standings</span>
            <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      )}
    </motion.section>
  );
}
