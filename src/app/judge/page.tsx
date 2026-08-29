"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent } from "@/lib/types";
import { fetchEvents } from "@/lib/supabaseData";
import { ClipboardCheck, MapPin, Clock, Users, ArrowRight, CheckCircle2, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function JudgePortalPage() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const data = await fetchEvents();
      setEvents(data);
      setIsLoading(false);
    }
    loadData();
  }, []);

  const statusPriority: Record<string, number> = {
    live: 1,
    LIVE: 1,
    pending: 2,
    PENDING: 2,
    completed: 3,
    COMPLETED: 3,
    PUBLISHED: 4,
    published: 4,
  };

  const filteredEvents = events
    .filter((evt) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        evt.name.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q) ||
        (evt.venue && evt.venue.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const prioA = statusPriority[a.status] ?? 99;
      const prioB = statusPriority[b.status] ?? 99;
      if (prioA !== prioB) {
        return prioA - prioB;
      }
      return a.name.localeCompare(b.name);
    });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col">
        <IsolatedOfficialHeader
          portalTitle="Judges Scoring Console"
          roleBadge="Judge Portal"
          badgeColor="indigo"
          icon={ClipboardCheck}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-[#86f5f6] animate-spin" />
            <span className="text-xs text-zinc-400 font-mono">Loading Assigned Events...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans">
      <IsolatedOfficialHeader
        portalTitle="Judges Scoring Console"
        roleBadge="Judge Portal"
        badgeColor="indigo"
        icon={ClipboardCheck}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-[#86f5f6]/20">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-3">
            <ClipboardCheck className="w-3.5 h-3.5 text-[#86f5f6]" /> Digital Judging Console
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
            Judge Event Dashboard
          </h1>
          <p className="text-sm text-zinc-400 mt-2 max-w-2xl">
            Select an active or upcoming event to enter candidate scores. Optimized for touch input on tablets and mobile phones.
          </p>
        </div>

        {/* Live & Upcoming Events Grid with Search */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#86f5f6]" /> Assigned Competition Events
              <span className="text-xs font-mono text-zinc-400 font-normal ml-2">
                ({filteredEvents.length} {filteredEvents.length === 1 ? "event" : "events"})
              </span>
            </h2>

            {/* Search Input Bar */}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search event name, category, or venue..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-9 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-colors font-mono"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-12 text-center space-y-3">
              <Search className="w-8 h-8 text-zinc-600 mx-auto" />
              <h3 className="text-base font-bold text-white">No Events Found</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto font-mono">
                No competition events match your query &quot;{searchQuery}&quot;.
              </p>
              <button
                onClick={() => setSearchQuery("")}
                className="mt-2 px-4 py-2 text-xs font-mono font-bold bg-zinc-900 hover:bg-zinc-800 text-[#86f5f6] border border-zinc-700 rounded-xl transition-all"
              >
                Clear Search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredEvents.map((evt) => {
                const isLive = evt.status === "live";
                const isCompleted = evt.status === "completed" || evt.status === "PUBLISHED" || evt.publication_status === "published";
                const isPending = evt.status === "pending" || (!isLive && !isCompleted);

                return (
                  <div
                    key={evt.id}
                    className={cn(
                      "p-6 rounded-2xl border transition-all flex flex-col justify-between space-y-6 bg-zinc-950",
                      isLive
                        ? "border-[#86f5f6]/50 shadow-lg shadow-[#86f5f6]/5"
                        : isCompleted
                        ? "border-zinc-800 opacity-90"
                        : "border-zinc-900 opacity-75"
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-black text-[#86f5f6] border border-[#86f5f6]/30">
                          {evt.category}
                        </span>

                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-1",
                            isLive
                              ? "bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                              : isCompleted
                              ? "bg-zinc-900 text-zinc-400 border border-zinc-800"
                              : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                          )}
                        >
                          {isLive && <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />}
                          {isPending ? "Pending" : evt.status}
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-white tracking-tight">{evt.name}</h3>

                      <div className="space-y-1.5 text-xs text-zinc-400 pt-2 border-t border-zinc-900 font-mono">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-[#86f5f6] shrink-0" />
                          <span>{evt.venue}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#f5f8a9] shrink-0" />
                          <span>{evt.enrolled_count} Enrolled Candidates</span>
                        </div>
                      </div>
                    </div>

                    {isLive ? (
                      <Link
                        href={`/judge/${evt.id}`}
                        className="w-full py-3 px-4 rounded-xl font-extrabold text-center text-sm flex items-center justify-center gap-2 transition-all bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.02] shadow-md"
                      >
                        Start Judging Event <ArrowRight className="w-4 h-4 text-black" />
                      </Link>
                    ) : isCompleted ? (
                      <Link
                        href={`/judge/${evt.id}`}
                        className="w-full py-3 px-4 rounded-xl font-extrabold text-center text-sm flex items-center justify-center gap-2 transition-all bg-black text-zinc-300 border border-zinc-800 hover:bg-zinc-900 font-mono text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#86f5f6]" /> Review Scores (Read-Only)
                      </Link>
                    ) : (
                      <button
                        disabled
                        className="w-full py-3 px-4 rounded-xl font-bold text-center text-xs flex items-center justify-center gap-2 bg-zinc-900 text-zinc-500 border border-zinc-800/80 cursor-not-allowed opacity-60 font-mono"
                      >
                        <Clock className="w-4 h-4 text-zinc-500" /> Waiting for Invigilator (Pending)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
