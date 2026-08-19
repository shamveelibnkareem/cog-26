"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent } from "@/lib/types";
import { fetchEvents } from "@/lib/supabaseData";
import { ClipboardCheck, MapPin, Clock, Users, ArrowRight, ShieldCheck, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function JudgePortalPage() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const data = await fetchEvents();
      setEvents(data);
      setIsLoading(false);
    }
    loadData();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <IsolatedOfficialHeader
          portalTitle="Judges Scoring Console"
          roleBadge="Judge Portal"
          badgeColor="indigo"
          icon={ClipboardCheck}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
            <span className="text-xs text-slate-400 font-mono">Loading Assigned Events...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <IsolatedOfficialHeader
        portalTitle="Judges Scoring Console"
        roleBadge="Judge Portal"
        badgeColor="indigo"
        icon={ClipboardCheck}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-900/90 p-6 md:p-8 rounded-2xl border border-indigo-900/40 backdrop-blur-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold uppercase tracking-wider mb-3">
            <ClipboardCheck className="w-3.5 h-3.5 text-indigo-400" /> Digital Judging Console
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold font-serif bg-gradient-to-r from-white via-indigo-100 to-indigo-300 bg-clip-text text-transparent">
            Judge Event Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-2 max-w-2xl">
            Select an active or upcoming event to enter candidate scores. Optimized for touch input on tablets and mobile phones.
          </p>
        </div>

        {/* Live & Upcoming Events Grid */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-400" /> Assigned Competition Events
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((evt) => {
              const isLive = evt.status === "live";
              const isCompleted = evt.status === "completed";

              return (
                <div
                  key={evt.id}
                  className={cn(
                    "p-6 rounded-2xl border transition-all flex flex-col justify-between space-y-6",
                    isLive
                      ? "border-amber-500/50 bg-slate-900/80 shadow-lg shadow-amber-500/5"
                      : isCompleted
                      ? "border-slate-800 bg-slate-900/40 opacity-90"
                      : "border-slate-800 bg-slate-900/60"
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-800 text-indigo-300 border border-slate-700">
                        {evt.category}
                      </span>

                      <span
                        className={cn(
                          "px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1",
                          isLive
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : isCompleted
                            ? "bg-slate-800 text-slate-400 border border-slate-700"
                            : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        )}
                      >
                        {isLive && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
                        {evt.status}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-white tracking-tight">{evt.name}</h3>

                    <div className="space-y-1.5 text-xs text-slate-400 pt-2 border-t border-slate-800/60">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>{evt.venue}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-indigo-400 shrink-0" />
                        <span>{evt.enrolled_count} Enrolled Candidates</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/judge/${evt.id}`}
                    className={cn(
                      "w-full py-3 px-4 rounded-xl font-bold text-center text-sm flex items-center justify-center gap-2 transition-all",
                      isLive
                        ? "bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-white shadow-lg shadow-amber-500/20 hover:scale-[1.02]"
                        : isCompleted
                        ? "bg-slate-800 hover:bg-slate-700 text-slate-200"
                        : "bg-indigo-600 hover:bg-indigo-700 text-white"
                    )}
                  >
                    {isCompleted ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Review Scores
                      </>
                    ) : (
                      <>
                        Start Judging Event <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}

