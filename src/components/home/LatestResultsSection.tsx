"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Trophy, ArrowRight, Clock } from "lucide-react";
import LineMaskSplit from "@/components/ui/LineMaskSplit";
import { FestizeResultItem, FestizeApiResponse, FestizeResultsResponse } from "@/lib/festize";
import { getFestizeTeamColor, getRankBadgeClass } from "@/lib/festize/colors";
import { cn } from "@/lib/utils";

interface LatestResultsSectionProps {
  prefersReducedMotion?: boolean | null;
}

export function LatestResultsSection({ prefersReducedMotion = false }: LatestResultsSectionProps) {
  const [results, setResults] = useState<FestizeResultItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function loadResults() {
      try {
        const res = await fetch("/api/festize/results");
        if (res.ok) {
          const json: FestizeApiResponse<FestizeResultsResponse> = await res.json();
          if (mounted && json.success && Array.isArray(json.data?.items)) {
            // Sort newest official result first
            const sorted = [...json.data.items].sort((a, b) => b.resultNumber - a.resultNumber);
            setResults(sorted.slice(0, 3));
            setIsLoading(false);
            return;
          }
        }
        if (mounted) {
          setResults([]);
          setIsLoading(false);
        }
      } catch {
        if (mounted) {
          setResults([]);
          setIsLoading(false);
        }
      }
    }
    loadResults();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <motion.section
      id="results"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      viewport={{ once: true, margin: "0px" }}
      className="relative z-10 py-10 sm:py-16 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 scroll-mt-24 sm:scroll-mt-28"
      aria-labelledby="latest-results-heading"
    >
      {/* Anchor helper for #latest-results compatibility */}
      <span id="latest-results" className="absolute -top-28" />

      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-6 sm:mb-10 lg:mb-14">
        <div className="text-left space-y-2 max-w-3xl">
          <span className="text-xs font-mono font-bold tracking-widest text-[var(--cognizium-gradient-start)] uppercase block">
            FESTIVAL UPDATES
          </span>
          <LineMaskSplit
            id="latest-results-heading"
            as="h2"
            splitMode="lines"
            className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight font-sans"
            segments={[
              { text: "Latest ", className: "text-white" },
              { text: "Results", gradient: "morph" },
            ]}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
          <p className="text-zinc-400 text-sm sm:text-base font-light max-w-2xl leading-relaxed">
            Official competition outcomes, category scorecards, and verified honors across all zones.
          </p>
        </div>

        {/* Desktop Header CTA */}
        <div className="hidden md:block shrink-0">
          <Link
            href="/results"
            className="group relative overflow-hidden inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-extrabold text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all hover:scale-105 shadow-md"
          >
            <span>Explore All Results</span>
            <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>

      {/* Main Content: Results Grid OR Branded Official Empty State */}
      {!isLoading && results.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {results.slice(0, 3).map((item, idx) => (
            <motion.div
              key={item.programId || idx}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.5, delay: 0.08 * (idx + 1), ease: "easeOut" }
              }
              viewport={{ once: true, margin: "0px" }}
              className="p-4 sm:p-6 lg:p-8 rounded-xl sm:rounded-2xl lg:rounded-3xl bg-zinc-950/80 border border-white/[0.08] hover:border-[var(--cognizium-gradient-start)]/40 transition-all duration-300 space-y-3 sm:space-y-6 group flex flex-col justify-between relative overflow-hidden shadow-xl hover:-translate-y-1"
            >
              {/* Subtle Ambient Radial Glow */}
              <div
                className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl from-[var(--cognizium-gradient-start)]/10 to-transparent rounded-bl-full pointer-events-none"
                aria-hidden="true"
              />

              <div className="space-y-3 sm:space-y-4 relative z-10">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[0.6875rem] font-mono font-bold px-2.5 py-1 rounded-lg bg-[var(--cognizium-gradient-start)]/10 text-[var(--cognizium-gradient-start)] border border-[var(--cognizium-gradient-start)]/25">
                    Result #{item.resultNumber}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 uppercase">
                    {item.categoryName}
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-white group-hover:text-[var(--cognizium-gradient-start)] transition-colors uppercase tracking-tight line-clamp-2">
                  {item.programName}
                </h3>

                {/* Verified Winners / Positions */}
                {item.winners && item.winners.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                    {item.winners.slice(0, 3).map((w, wIdx) => {
                      const badge = getRankBadgeClass(w.place);
                      const houseColor = getFestizeTeamColor(w.teamName);

                      return (
                        <div
                          key={wIdx}
                          className="flex items-center justify-between text-xs font-mono py-1 border-b border-white/[0.04] last:border-none"
                        >
                          <span className="flex items-center gap-2 text-zinc-300">
                            <span
                              className={cn(
                                "w-5 h-5 rounded-md flex items-center justify-center font-bold text-[0.625rem]",
                                badge.bg,
                                badge.text
                              )}
                            >
                              {w.place}
                            </span>
                            <span className="truncate max-w-[140px] sm:max-w-[180px] font-medium text-white">
                              {w.memberName}
                            </span>
                          </span>
                          <span className="flex items-center gap-1.5 text-zinc-400">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: houseColor }}
                            />
                            <span className="text-[0.6875rem] font-semibold">{w.teamName}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Card Footer Link */}
              <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-400 relative z-10">
                <span className="text-zinc-500 uppercase tracking-wider">Official Result</span>
                <Link
                  href="/results"
                  className="flex items-center gap-1.5 font-bold uppercase tracking-widest text-[var(--cognizium-gradient-start)] group-hover:underline underline-offset-4"
                >
                  Scorecard
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        /* Graceful Official Empty State matching Cognizium Design Language */
        <div className="w-[92%] sm:w-full max-w-[580px] mx-auto p-4 sm:p-8 rounded-2xl bg-zinc-950/90 border border-white/[0.08] text-center space-y-3.5 sm:space-y-5 relative overflow-hidden shadow-2xl font-sans">
          <div
            className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl from-[var(--cognizium-gradient-start)]/10 to-transparent rounded-bl-full pointer-events-none"
            aria-hidden="true"
          />

          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[var(--cognizium-gradient-start)] shadow-inner">
            <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cognizium-gradient-start)]" />
          </div>

          <div className="space-y-1.5 sm:space-y-2 max-w-lg mx-auto">
            <span className="text-[0.6875rem] font-mono font-bold uppercase tracking-widest text-[var(--cognizium-gradient-start)] block">
              Official Competition Updates • Zarrah Horizon
            </span>
            <h3 className="text-xl sm:text-3xl font-black text-white tracking-tight">
              Official Results Awaiting Publication
            </h3>
            <p className="text-xs sm:text-base text-zinc-300 font-medium leading-relaxed font-sans">
              Competition scorecards and ratified stage honors are currently undergoing official adjudication and tabulation. Verified event results will appear here in real time as they are published.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-zinc-900/80 border border-white/10 text-[0.6875rem] sm:text-xs font-mono text-zinc-400">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--cognizium-gradient-start)] animate-pulse" />
            <span>Live Event Adjudication Active</span>
          </div>

          <div className="pt-1.5 sm:pt-2">
            <Link
              href="/results"
              className="group relative overflow-hidden inline-flex items-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-xl font-extrabold text-xs sm:text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all hover:scale-105 shadow-lg"
            >
              <span>Explore All Results</span>
              <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      )}

      {/* Mobile-Only CTA at bottom of section (Only rendered when items are populated to prevent duplicate button in empty state) */}
      {!isLoading && results.length > 0 && (
        <div className="md:hidden w-full pt-6 flex justify-center">
          <Link
            href="/results"
            className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-extrabold text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all w-full sm:w-auto shadow-md"
          >
            <span>Explore All Results</span>
            <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      )}
    </motion.section>
  );
}
