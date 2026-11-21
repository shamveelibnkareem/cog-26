"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import {
  User,
  Search,
  X,
  Clock,
  Award,
  Sparkles,
  MapPin,
  Trophy,
  AlertCircle,
  Calendar,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { FestizeParticipant, FestizeParticipantProgram } from "@/lib/festize";
import { getFestizeTeamColor, getRankBadgeClass } from "@/lib/festize/colors";
import { cn } from "@/lib/utils";

export function StudentPortalClient() {
  const searchParams = useSearchParams();
  const initialChest = searchParams.get("chest") || "";

  const [chestInput, setChestInput] = useState<string>(initialChest);
  const [activeChest, setActiveChest] = useState<string>(initialChest);
  const [participant, setParticipant] = useState<FestizeParticipant | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  // Active countdown timer for rate limit cooldown
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const interval = setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setErrorMessage((curr) => (curr?.includes("Too many requests") ? null : curr));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownSeconds]);

  const lookupParticipant = useCallback(async (chestToQuery: string) => {
    const cleanChest = chestToQuery.trim().toUpperCase();
    if (!cleanChest) return;

    setIsLoading(true);
    setNotFound(false);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/festize/participants/${encodeURIComponent(cleanChest)}`);
      const json = await res.json();

      if (res.ok && json.success && json.data) {
        setParticipant(json.data);
      } else if (res.status === 429 || json.rateLimited) {
        // FIND-02: Rate limit response handling
        const retryHeader = res.headers.get("Retry-After");
        const cooldown = retryHeader ? parseInt(retryHeader, 10) : (json.retryAfter || 60);
        setCooldownSeconds(cooldown > 0 ? cooldown : 60);
        setErrorMessage(json.error || "Too many requests. Please try again shortly.");
      } else if (res.status === 404 || json.notFound) {
        setParticipant(null);
        setNotFound(true);
      } else {
        setErrorMessage(json.error || "Student profile service is temporarily unavailable.");
      }
    } catch {
      setErrorMessage("Network error while connecting to student portal.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialChest) {
      lookupParticipant(initialChest);
    }
  }, [initialChest, lookupParticipant]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chestInput.trim().toUpperCase();
    if (clean) {
      setActiveChest(clean);
      lookupParticipant(clean);
    }
  };

  const handleClear = () => {
    setChestInput("");
    setActiveChest("");
    setParticipant(null);
    setNotFound(false);
    setErrorMessage(null);
  };

  const formatIST = (startTimeStr: string) => {
    try {
      const d = new Date(startTimeStr.replace(" ", "T"));
      return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(d);
    } catch {
      return startTimeStr;
    }
  };

  const houseColor = participant?.team?.name
    ? getFestizeTeamColor(participant.team.name)
    : "#86f5f6";

  // Separate programs into upcoming/scheduled and evaluated/published
  const scheduledPrograms: FestizeParticipantProgram[] = [];
  const publishedResults: FestizeParticipantProgram[] = [];

  if (participant?.programs) {
    participant.programs.forEach((prog) => {
      if (prog.result && (prog.result.place || prog.result.finalMark !== undefined || prog.result.grade)) {
        publishedResults.push(prog);
      } else {
        scheduledPrograms.push(prog);
      }
    });
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8 md:py-12 flex-1 space-y-8 font-sans">
        {/* Header Title Section */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#86f5f6]/5 to-transparent rounded-bl-full pointer-events-none" />
          <div className="space-y-2 relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
              <User className="w-3.5 h-3.5 text-[#86f5f6]" /> Student Portal
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] via-[#B4D3D9] to-[#f5f8a9]">
              Candidate Profile & Scorecards
            </h1>
            <p className="text-sm text-zinc-400 max-w-2xl font-mono leading-relaxed">
              Lookup student performance, registered events, stage schedules, and ratified marks by official Festize chest number.
            </p>
          </div>
        </div>

        {/* Chest Number Search Input Form */}
        <div className="max-w-xl mx-auto w-full">
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <Search className="w-5 h-5 text-zinc-500 absolute left-4 pointer-events-none" />
            <input
              type="text"
              placeholder="Enter official Festize chest number (e.g. H123)..."
              value={chestInput}
              onChange={(e) => setChestInput(e.target.value.toUpperCase())}
              disabled={isLoading}
              className="w-full min-h-[52px] bg-zinc-950 border border-zinc-800 text-white text-sm sm:text-base rounded-2xl pl-12 pr-28 py-3 focus:outline-none focus:border-[#86f5f6] focus:ring-1 focus:ring-[#86f5f6] font-mono tracking-wider uppercase placeholder:text-zinc-600 placeholder:normal-case placeholder:tracking-normal transition-all"
            />
            {chestInput && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear chest number"
                className="absolute right-24 p-1.5 text-zinc-500 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              disabled={isLoading || cooldownSeconds > 0 || !chestInput.trim()}
              className="absolute right-2 px-4 py-2 rounded-xl bg-[#86f5f6] text-black font-mono font-bold text-xs hover:bg-[#86f5f6]/90 transition-all disabled:opacity-50"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : cooldownSeconds > 0 ? (
                `Wait ${cooldownSeconds}s`
              ) : (
                "Lookup"
              )}
            </button>
          </form>
          <span className="text-[0.6875rem] font-mono text-zinc-500 mt-2 block text-center">
            Chest number queries are authenticated exclusively through the official Festize festival registry.
          </span>
        </div>

        {/* Rate Limit Cooldown State (FIND-02 Remediation) */}
        {cooldownSeconds > 0 && (
          <div className="p-6 sm:p-8 text-center space-y-3 bg-zinc-950 border border-amber-500/30 rounded-2xl max-w-md mx-auto shadow-2xl animate-fadeIn">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-400 shadow-inner">
              <Clock className="w-6 h-6 text-amber-400" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black uppercase text-amber-300 font-mono">
                Rate Limit Cooldown Active
              </h3>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed">
                Too many lookups from your network. Please wait <span className="text-amber-300 font-bold">{cooldownSeconds}s</span> before looking up another student.
              </p>
            </div>
            <div className="pt-2">
              <span className="inline-block px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[0.6875rem] font-mono text-zinc-400">
                Cooldown remaining: {cooldownSeconds}s
              </span>
            </div>
          </div>
        )}

        {/* Not Found State */}
        {notFound && cooldownSeconds === 0 && (
          <div className="p-8 sm:p-12 text-center space-y-4 bg-zinc-950 border border-zinc-800 rounded-2xl max-w-md mx-auto shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-amber-400 shadow-inner">
              <AlertCircle className="w-6 h-6 text-amber-400" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black uppercase text-white font-mono">
                No Student Found
              </h3>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed">
                No student found with that chest number. Please verify and try again.
              </p>
            </div>
            <span className="text-[0.625rem] text-zinc-600 font-mono block">
              Searched chest number: {activeChest}
            </span>
          </div>
        )}

        {/* Server Error State */}
        {errorMessage && cooldownSeconds === 0 && (
          <div className="p-8 sm:p-12 text-center space-y-4 bg-zinc-950 border border-zinc-800 rounded-2xl max-w-md mx-auto shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-rose-400 shadow-inner">
              <AlertCircle className="w-6 h-6 text-rose-400" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black uppercase text-white font-mono">
                Service Notice
              </h3>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed">
                {errorMessage}
              </p>
            </div>
          </div>
        )}

        {/* Verified Student Profile Display */}
        {participant && (
          <div className="space-y-8 animate-fadeIn">
            {/* Student ID Hero Card */}
            <div className="p-6 sm:p-8 rounded-3xl border border-zinc-800 bg-zinc-950 relative overflow-hidden shadow-2xl">
              <div
                className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-white/5 to-transparent rounded-bl-full pointer-events-none"
                style={{
                  background: `radial-gradient(circle at top right, ${houseColor}20, transparent 70%)`,
                }}
              />

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-lg bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono font-bold uppercase tracking-wider">
                      Chest #{participant.chestNumber}
                    </span>
                    {participant.category?.name && (
                      <span className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-mono uppercase">
                        {participant.category.name}
                      </span>
                    )}
                  </div>

                  <h2 className="text-2xl sm:text-4xl font-black text-white uppercase tracking-tight">
                    {participant.name}
                  </h2>

                  {participant.team?.name && (
                    <div className="flex items-center gap-2 pt-1 font-mono text-sm">
                      <span
                        className="w-3 h-3 rounded-full shadow-sm"
                        style={{ backgroundColor: houseColor }}
                      />
                      <span className="font-bold text-white uppercase">
                        Team {participant.team.name}
                      </span>
                    </div>
                  )}
                </div>

                <div className="px-5 py-3 rounded-2xl bg-black border border-zinc-800 text-left sm:text-right font-mono shrink-0">
                  <span className="text-[0.625rem] text-zinc-500 uppercase block font-bold">
                    Individual Points
                  </span>
                  <span className="text-2xl sm:text-3xl font-black text-[#86f5f6]">
                    {participant.stats?.individualPoints ?? 0}{" "}
                    <span className="text-xs font-normal text-zinc-400">Pts</span>
                  </span>
                </div>
              </div>

              {/* 4-Metric Statistics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 mt-6 border-t border-zinc-900 relative z-10 font-mono">
                <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-900">
                  <span className="text-[0.625rem] text-zinc-500 uppercase block">Assigned Events</span>
                  <span className="text-lg font-bold text-white">
                    {participant.stats?.assignedPrograms ?? participant.programs?.length ?? 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-900">
                  <span className="text-[0.625rem] text-zinc-500 uppercase block">Published Results</span>
                  <span className="text-lg font-bold text-[#86f5f6]">
                    {participant.stats?.publishedResults ?? publishedResults.length}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-900">
                  <span className="text-[0.625rem] text-zinc-500 uppercase block">1st Places</span>
                  <span className="text-lg font-bold text-[#7CF4F1]">
                    {participant.stats?.firstPlaces ?? 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-900">
                  <span className="text-[0.625rem] text-zinc-500 uppercase block">Podium Finishes</span>
                  <span className="text-lg font-bold text-[#D99B72]">
                    {participant.stats?.podiumPlaces ?? 0}
                  </span>
                </div>
              </div>
            </div>

            {/* Published Results Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#86f5f6]" />
                <h3 className="text-xl font-bold uppercase tracking-tight text-white font-mono">
                  Official Published Results ({publishedResults.length})
                </h3>
              </div>

              {publishedResults.length === 0 ? (
                <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-900 text-zinc-500 font-mono text-xs">
                  No evaluated results published for this candidate yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {publishedResults.map((prog) => {
                    const badge = prog.result?.place ? getRankBadgeClass(prog.result.place) : null;

                    return (
                      <div
                        key={prog.id}
                        className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950 space-y-4 flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            {prog.result?.resultNumber && (
                              <span className="text-[0.625rem] font-mono font-bold text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/20">
                                Result #{prog.result.resultNumber}
                              </span>
                            )}
                            {prog.category?.name && (
                              <span className="text-[0.625rem] font-mono text-zinc-500 uppercase">
                                {prog.category.name}
                              </span>
                            )}
                          </div>

                          <h4 className="font-extrabold text-white text-base leading-snug">
                            {prog.name}
                          </h4>
                        </div>

                        {/* Result Scorecard Metrics */}
                        <div className="pt-3 border-t border-zinc-900 flex items-center justify-between font-mono text-xs">
                          {badge && (
                            <span
                              className={cn(
                                "px-2.5 py-1 rounded-md text-[0.625rem] font-black uppercase tracking-wider",
                                badge.bg,
                                badge.text
                              )}
                            >
                              {badge.label}
                            </span>
                          )}

                          <div className="flex items-center gap-3">
                            {prog.result?.grade && (
                              <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 font-bold text-xs">
                                Grade: {prog.result.grade}
                              </span>
                            )}
                            {prog.result?.finalMark !== undefined && (
                              <span className="text-zinc-400 font-semibold text-xs">
                                Mark: <strong className="text-white">{prog.result.finalMark}</strong>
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

            {/* Scheduled Competitions Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#f5f8a9]" />
                <h3 className="text-xl font-bold uppercase tracking-tight text-white font-mono">
                  Upcoming & Scheduled Events ({scheduledPrograms.length})
                </h3>
              </div>

              {scheduledPrograms.length === 0 ? (
                <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-900 text-zinc-500 font-mono text-xs">
                  All enrolled competitions have completed evaluations.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {scheduledPrograms.map((prog) => {
                    const hasSchedule = Boolean(prog.schedule?.startTime);

                    return (
                      <div
                        key={prog.id}
                        className="p-5 rounded-2xl border border-zinc-800 bg-zinc-950 space-y-4 flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[0.625rem] font-mono font-bold text-zinc-400 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800 uppercase">
                              {prog.isGroupProgram ? "Group Event" : "Individual Event"}
                            </span>
                            {prog.category?.name && (
                              <span className="text-[0.625rem] font-mono text-zinc-500 uppercase">
                                {prog.category.name}
                              </span>
                            )}
                          </div>

                          <h4 className="font-extrabold text-white text-base leading-snug">
                            {prog.name}
                          </h4>
                        </div>

                        <div className="pt-3 border-t border-zinc-900 flex items-center justify-between font-mono text-xs text-zinc-400">
                          {hasSchedule && prog.schedule ? (
                            <>
                              <div className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-[#86f5f6]" />
                                <span className="font-semibold text-zinc-200">
                                  {prog.schedule.stage?.name || "Stage"}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-zinc-500">
                                <Clock className="w-3 h-3" />
                                <span>{formatIST(prog.schedule.startTime)}</span>
                              </div>
                            </>
                          ) : (
                            <span className="text-zinc-500 italic">
                              Stage schedule allocation pending
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
