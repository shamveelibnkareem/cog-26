"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Image from "next/image";
import { Navbar } from "@/components/layout/Navbar";
import {
  Activity,
  Search,
  X,
  Clock,
  Sparkles,
  Image as ImageIcon,
  Download,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { FestizeResultItem, FestizeCategoryItem, FestizeApiResponse, FestizeResultsResponse, FestizeCategoriesResponse } from "@/lib/festize";
import { getFestizeTeamColor, getRankBadgeClass } from "@/lib/festize/colors";
import { cn } from "@/lib/utils";

export function ResultsClient() {
  const [results, setResults] = useState<FestizeResultItem[]>([]);
  const [categories, setCategories] = useState<FestizeCategoryItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Poster Modal State
  const [posterProgram, setPosterProgram] = useState<FestizeResultItem | null>(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      // 1. Fetch categories for filters
      const catRes = await fetch("/api/festize/categories");
      if (catRes.ok) {
        const catJson: FestizeApiResponse<FestizeCategoriesResponse> = await catRes.json();
        if (catJson.success && catJson.data?.items) {
          setCategories(catJson.data.items);
        }
      }

      // 2. Fetch results
      const res = await fetch("/api/festize/results");
      const json: FestizeApiResponse<FestizeResultsResponse> = await res.json();

      if (json.success && json.data) {
        setResults(json.data.items || []);
        setIsStale(json.isStale);
        setLastSyncTime(json.lastSyncTime || null);
        setErrorMsg(null);
      } else {
        setErrorMsg(json.error || "Results are temporarily unavailable.");
        if (!json.isStale) {
          setResults([]);
        }
      }
    } catch {
      setErrorMsg("Unable to synchronize results. Please check your connection.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // Refresh interval: 35 seconds (consistent with specification 30-45s)
    const interval = setInterval(() => {
      loadData(true);
    }, 35000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && posterProgram) {
        setPosterProgram(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [posterProgram]);

  // Lock body scroll when modal open
  useEffect(() => {
    if (posterProgram) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [posterProgram]);

  // Category list including "ALL"
  const categoryFilters = useMemo(() => {
    return ["ALL", ...categories.map((c) => c.name)];
  }, [categories]);

  // Filter and sort: newest official results first (resultNumber descending)
  const filteredResults = useMemo(() => {
    return [...results]
      .filter((item) => {
        const matchesCategory =
          selectedCategory === "ALL" ||
          item.categoryName.toLowerCase() === selectedCategory.toLowerCase();

        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          item.programName.toLowerCase().includes(q) ||
          item.categoryName.toLowerCase().includes(q) ||
          `result ${item.resultNumber}`.includes(q) ||
          item.winners?.some(
            (w) =>
              w.memberName.toLowerCase().includes(q) ||
              w.teamName.toLowerCase().includes(q)
          );

        return matchesCategory && matchesSearch;
      })
      .sort((a, b) => b.resultNumber - a.resultNumber);
  }, [results, selectedCategory, searchQuery]);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      {/* Poster Lightbox Modal */}
      {posterProgram && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="poster-modal-title"
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPosterProgram(null);
          }}
        >
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 relative max-h-[90dvh] overflow-y-auto shadow-2xl">
            {/* Modal Header */}
            <div className="flex justify-between items-start pb-4 border-b border-zinc-900 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[0.625rem] font-mono font-bold uppercase tracking-wider text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/20">
                    Result #{posterProgram.resultNumber}
                  </span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-[0.625rem] font-mono text-zinc-400">
                    {posterProgram.categoryName}
                  </span>
                </div>
                <h3 id="poster-modal-title" className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
                  {posterProgram.programName}
                </h3>
              </div>

              <button
                onClick={() => setPosterProgram(null)}
                aria-label="Close poster view"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Poster Image Frame */}
            <div className="relative w-full rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900 flex items-center justify-center min-h-[300px]">
              <Image
                src={`/api/festize/posters/${posterProgram.programId}`}
                alt={`Official Result Poster for ${posterProgram.programName}`}
                width={1080}
                height={1350}
                unoptimized
                className="w-full h-auto object-contain max-h-[60vh] rounded-xl"
              />
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-mono text-zinc-500">
                Cognizium 2026 Official Result Poster
              </span>
              <a
                href={`/api/festize/posters/${posterProgram.programId}`}
                download={`Result-${posterProgram.resultNumber}-${posterProgram.programName}.png`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#86f5f6] text-black text-xs font-mono font-bold hover:bg-[#86f5f6]/90 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-black" />
                Download Poster
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Main Container */}
      <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8 md:py-12 flex-1 space-y-8 font-sans">
        {/* Header Title Section */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#86f5f6]/5 to-transparent rounded-bl-full pointer-events-none" />
          <div className="space-y-2 relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
              <Activity className="w-3.5 h-3.5 text-[#86f5f6]" /> Official Published Results
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] via-[#B4D3D9] to-[#f5f8a9]">
              Competition Results
            </h1>
            <p className="text-sm text-zinc-400 max-w-2xl font-mono leading-relaxed">
              Live verified honors and winners across all festival categories and zones.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 relative z-10">
            <div className="px-4 py-2.5 rounded-xl bg-black border border-zinc-800 text-right font-mono">
              <span className="text-[0.625rem] text-zinc-500 uppercase block font-bold">Published</span>
              <span className="text-lg font-black text-[#86f5f6]">{results.length}</span>
            </div>

            <button
              onClick={() => loadData(false)}
              disabled={isLoading || isRefreshing}
              aria-label="Refresh results"
              className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin text-[#86f5f6]")} />
            </button>
          </div>
        </div>

        {/* Stale Data Notice (if applicable) */}
        {isStale && (
          <div className="flex items-center gap-2 p-3 px-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>Showing last available results from verified official snapshot</span>
            {lastSyncTime && (
              <span className="text-amber-400/80 ml-auto hidden sm:inline">
                Last synced: {new Date(lastSyncTime).toLocaleTimeString()}
              </span>
            )}
          </div>
        )}

        {/* Search & Category Filter Bar */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative w-full max-w-md">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search event, winner, or team..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[44px] bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl pl-10 pr-10 py-2.5 focus:outline-none focus:border-[#86f5f6]/60 focus:ring-1 focus:ring-[#86f5f6]/40 font-mono placeholder:text-zinc-600 transition-colors"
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
          </div>

          {/* Category Filter Pills */}
          {categoryFilters.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
              {categoryFilters.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-xl text-xs font-mono uppercase tracking-wider transition-all whitespace-nowrap border",
                      active
                        ? "bg-[#86f5f6]/10 border-[#86f5f6] text-[#86f5f6] font-bold shadow-[0_0_15px_rgba(134,245,246,0.15)]"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                    )}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Content States */}
        {isLoading ? (
          <div className="p-16 text-center space-y-3 bg-zinc-950 border border-zinc-800 rounded-2xl">
            <RefreshCw className="w-8 h-8 text-[#86f5f6] animate-spin mx-auto" />
            <p className="text-zinc-400 font-mono text-sm">Loading official results...</p>
          </div>
        ) : errorMsg && results.length === 0 ? (
          /* Error / Unavailable State */
          <div className="p-12 sm:p-16 text-center space-y-4 bg-zinc-950 border border-zinc-800 rounded-2xl max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-[#B4D3D9] shadow-inner">
              <Clock className="w-7 h-7 text-[#B4D3D9]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-black uppercase text-white font-mono">
                Results Temporarily Unavailable
              </h3>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed max-w-md mx-auto">
                Official competition results are currently synchronizing. Please check back shortly or refresh.
              </p>
            </div>
            <button
              onClick={() => loadData(false)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-[#86f5f6] hover:bg-zinc-800 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry Synchronization
            </button>
          </div>
        ) : results.length === 0 ? (
          /* Scenario A: Zero results published yet */
          <div className="p-12 sm:p-16 text-center space-y-4 bg-zinc-950 border border-zinc-800 rounded-2xl max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-[#86f5f6] shadow-inner">
              <Sparkles className="w-7 h-7 text-[#86f5f6]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-black uppercase text-white font-mono">
                No Results Published Yet
              </h3>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed max-w-md mx-auto">
                Official results will appear here once published by festival coordinators.
              </p>
            </div>
          </div>
        ) : filteredResults.length === 0 ? (
          /* Search Empty State */
          <div className="p-12 text-center space-y-3 bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl font-mono">
            <p className="text-zinc-400 text-sm">
              No results found matching &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("ALL");
              }}
              className="px-4 py-2 rounded-xl bg-zinc-900 text-xs font-bold text-[#86f5f6] hover:bg-zinc-800 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          /* Results Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredResults.map((item) => {
              const sortedWinners = [...(item.winners || [])].sort((a, b) => a.place - b.place);

              return (
                <div
                  key={item.programId}
                  className="p-5 sm:p-6 rounded-2xl border border-zinc-800 bg-zinc-950 flex flex-col justify-between space-y-5 shadow-xl hover:border-[#86f5f6]/40 transition-all group"
                >
                  <div className="space-y-4">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[0.625rem] font-mono font-bold uppercase tracking-wider text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/20">
                          Result #{item.resultNumber}
                        </span>
                        <span className="text-[0.625rem] font-mono text-zinc-500 uppercase">
                          {item.categoryName}
                        </span>
                      </div>

                      <button
                        onClick={() => setPosterProgram(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[0.625rem] font-mono text-zinc-400 hover:text-[#86f5f6] hover:border-[#86f5f6]/40 transition-colors"
                        title="View official poster"
                      >
                        <ImageIcon className="w-3 h-3 text-[#86f5f6]" />
                        <span>Poster</span>
                      </button>
                    </div>

                    {/* Program Title */}
                    <h3 className="font-extrabold text-white text-base sm:text-lg group-hover:text-[#86f5f6] transition-colors leading-snug">
                      {item.programName}
                    </h3>

                    {/* Winners Vertical List */}
                    <div className="space-y-2 pt-2 border-t border-zinc-900">
                      {sortedWinners.length === 0 ? (
                        <p className="text-xs text-zinc-500 font-mono py-2">
                          Winner records finalizing...
                        </p>
                      ) : (
                        sortedWinners.map((winner, idx) => {
                          const badge = getRankBadgeClass(winner.place);
                          const houseColor = getFestizeTeamColor(winner.teamName);

                          return (
                            <div
                              key={`${winner.place}-${winner.memberName}-${idx}`}
                              className={cn(
                                "flex items-center justify-between p-2.5 rounded-xl border gap-3 transition-colors",
                                winner.place === 1
                                  ? "border-[#7CF4F1]/30 bg-[#7CF4F1]/[0.02]"
                                  : winner.place === 2
                                  ? "border-[#F5F7A4]/30 bg-[#F5F7A4]/[0.02]"
                                  : winner.place === 3
                                  ? "border-[#D99B72]/30 bg-[#D99B72]/[0.02]"
                                  : "border-zinc-900 bg-zinc-900/40"
                              )}
                            >
                              {/* Left: Place Badge */}
                              <span
                                className={cn(
                                  "px-2 py-1 rounded-md text-[0.625rem] font-mono font-black shrink-0 tracking-wider shadow-sm",
                                  badge.bg,
                                  badge.text
                                )}
                              >
                                {badge.label}
                              </span>

                              {/* Middle: Winner Name */}
                              <div className="flex-1 min-w-0">
                                <span className="font-bold text-white text-xs block truncate">
                                  {winner.memberName}
                                </span>
                              </div>

                              {/* Right: Team Tag with Color Dot */}
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0 shadow-sm"
                                  style={{ backgroundColor: houseColor }}
                                />
                                <span className="text-[0.6875rem] font-mono font-semibold text-zinc-400">
                                  {winner.teamName}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-zinc-900 flex items-center justify-between text-[0.6875rem] font-mono text-zinc-500">
                    <span>Verified Official</span>
                    <button
                      onClick={() => setPosterProgram(item)}
                      className="text-[#86f5f6] font-bold hover:underline"
                    >
                      View Poster →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
