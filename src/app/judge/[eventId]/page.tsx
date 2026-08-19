"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { fetchEvents, fetchRegistrations, updateCandidateScore, updateEventStatus } from "@/lib/supabaseData";
import { ArrowLeft, CheckCircle2, Plus, Minus, Send, Sparkles, UserCheck, ShieldCheck, Award, ClipboardCheck, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function EventScoringPage({ params }: { params: Promise<{ eventId: string }> }) {
  const resolvedParams = use(params);
  const eventId = resolvedParams.eventId;

  const [event, setEvent] = useState<CompetitionEvent | null>(null);
  const [eventCandidates, setEventCandidates] = useState<EventCandidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<EventCandidate | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Criteria scoring state (0 - 35/40 max)
  const [creativity, setCreativity] = useState(30);
  const [technique, setTechnique] = useState(32);
  const [presentation, setPresentation] = useState(25);
  const [submittedCandidates, setSubmittedCandidates] = useState<string[]>([]);
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const [evts, regs] = await Promise.all([
        fetchEvents(),
        fetchRegistrations(),
      ]);
      const foundEvt = evts.find((e) => e.id === eventId) || evts[0] || null;
      const foundCands = regs.filter((ec) => ec.event_id === eventId);
      setEvent(foundEvt);
      setEventCandidates(foundCands);
      if (foundCands.length > 0) {
        setSelectedCandidate(foundCands[0]);
      }
      setIsLoading(false);
    }
    loadData();
  }, [eventId]);

  const totalScore = creativity + technique + presentation; // Max 100

  const handleAdjust = (type: "creativity" | "technique" | "presentation", delta: number) => {
    if (type === "creativity") setCreativity((prev) => Math.min(35, Math.max(0, prev + delta)));
    if (type === "technique") setTechnique((prev) => Math.min(35, Math.max(0, prev + delta)));
    if (type === "presentation") setPresentation((prev) => Math.min(30, Math.max(0, prev + delta)));
  };

  const handleSubmitScore = async () => {
    if (!selectedCandidate || !event) return;
    if (!submittedCandidates.includes(selectedCandidate.candidate_id)) {
      setSubmittedCandidates((prev) => [...prev, selectedCandidate.candidate_id]);
    }
    await updateCandidateScore(event.id, selectedCandidate.candidate_id, 1, Math.round(totalScore / 10), totalScore);
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 3000);
  };

  const handleFinalizeEvent = async () => {
    if (!event) return;
    await updateEventStatus(event.id, "completed");
    setEvent((prev) => (prev ? { ...prev, status: "completed" } : null));
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 3000);
  };

  if (isLoading || !event || !selectedCandidate) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <IsolatedOfficialHeader
          portalTitle="Judging Console"
          roleBadge="Judge Portal"
          badgeColor="indigo"
          icon={ClipboardCheck}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
            <span className="text-xs text-slate-400 font-mono">Loading Candidate Scoring Console...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <IsolatedOfficialHeader
        portalTitle={`Judging: ${event.name}`}
        roleBadge="Judge Portal"
        badgeColor="indigo"
        icon={ClipboardCheck}
      />


      {/* Success Toast */}
      {showSuccessToast && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-500 text-slate-950 font-bold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
          <CheckCircle2 className="w-5 h-5 text-slate-950" />
          Score Submitted & Rank Recalculated!
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Navigation Back Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <Link
            href="/judge"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-amber-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Events
          </Link>

          <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 border border-amber-500/30 text-amber-400">
            Tablet Touch Mode Active
          </span>
        </div>

        {/* Event Banner */}
        <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <span className="text-xs uppercase font-bold text-indigo-400 tracking-wider">
              Category: {event.category}
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold font-serif text-white mt-1">
              {event.name}
            </h1>
            <p className="text-xs text-slate-400 mt-1">Venue: {event.venue}</p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 font-semibold bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
              Judged: {submittedCandidates.length} / {eventCandidates.length} Candidates
            </span>
            <button
              onClick={handleFinalizeEvent}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-md"
            >
              {event.status === "completed" ? "Event Completed" : "Mark Event Completed"}
            </button>
          </div>
        </div>

        {/* Main Judging Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Candidate Selection List (Left Column) */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider px-1">
              Select Candidate to Score
            </h3>

            <div className="space-y-2.5">
              {eventCandidates.map((cand) => {
                const isSelected = selectedCandidate.candidate_id === cand.candidate_id;
                const isSubmitted = submittedCandidates.includes(cand.candidate_id);

                return (
                  <button
                    key={cand.id}
                    onClick={() => {
                      setSelectedCandidate(cand);
                      setCreativity(30);
                      setTechnique(32);
                      setPresentation(25);
                    }}
                    className={cn(
                      "w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between",
                      isSelected
                        ? "bg-amber-500/10 border-amber-500 text-white shadow-md shadow-amber-500/10"
                        : "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700"
                    )}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-base text-white">{cand.candidate_name}</span>
                        {isSubmitted && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                        <span className="font-mono text-amber-300 font-bold">{cand.chest_number}</span>
                        <span>•</span>
                        <span style={{ color: cand.team_color }} className="font-semibold">
                          {cand.team_name}
                        </span>
                      </div>
                    </div>

                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
                      {isSubmitted ? "Scored" : "Pending"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Touch Score Entry Form (Right Column) */}
          <div className="lg:col-span-8 bg-slate-900/80 p-6 md:p-8 rounded-2xl border border-slate-800 backdrop-blur-md space-y-8">
            {/* Active Candidate Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-slate-800 gap-4">
              <div>
                <span className="text-xs font-bold uppercase text-amber-400 tracking-wider">
                  Currently Evaluating
                </span>
                <h2 className="text-3xl font-extrabold text-white mt-1">
                  {selectedCandidate.candidate_name}
                </h2>
                <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                  <span>Chest No: <strong className="text-slate-200 font-mono">{selectedCandidate.chest_number}</strong></span>
                  <span>•</span>
                  <span>House: <strong style={{ color: selectedCandidate.team_color }}>{selectedCandidate.team_name}</strong></span>
                </div>
              </div>

              {/* Total Score Badge */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-center min-w-[140px]">
                <span className="text-xs text-slate-400 block uppercase font-bold">Total Score</span>
                <span className="text-4xl font-black font-serif text-amber-400">{totalScore}</span>
                <span className="text-xs text-slate-500 block">/ 100 Points</span>
              </div>
            </div>

            {/* Criteria Counters with Large Tappable Buttons */}
            <div className="space-y-6">
              {/* Criterion 1: Originality & Creativity (Max 35) */}
              <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-white text-base">1. Creativity & Concept</h4>
                    <span className="text-xs text-slate-400">Originality, artistic idea & imagination</span>
                  </div>
                  <span className="text-xl font-bold font-serif text-amber-400">{creativity} / 35</span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    onClick={() => handleAdjust("creativity", -5)}
                    className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl font-bold text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Minus className="w-4 h-4" /> -5
                  </button>
                  <button
                    onClick={() => handleAdjust("creativity", -1)}
                    className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl font-bold text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Minus className="w-4 h-4" /> -1
                  </button>
                  <button
                    onClick={() => handleAdjust("creativity", 1)}
                    className="flex-1 py-3 bg-indigo-600/30 hover:bg-indigo-600/40 border border-indigo-500/50 rounded-xl font-bold text-indigo-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Plus className="w-4 h-4" /> +1
                  </button>
                  <button
                    onClick={() => handleAdjust("creativity", 5)}
                    className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-bold flex items-center justify-center gap-1 active:scale-95 transition-all text-sm shadow-md"
                  >
                    <Plus className="w-4 h-4" /> +5
                  </button>
                </div>
              </div>

              {/* Criterion 2: Technique & Execution (Max 35) */}
              <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-white text-base">2. Technical Skill & Medium Control</h4>
                    <span className="text-xs text-slate-400">Brushwork, color harmony & medium mastery</span>
                  </div>
                  <span className="text-xl font-bold font-serif text-amber-400">{technique} / 35</span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    onClick={() => handleAdjust("technique", -5)}
                    className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl font-bold text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Minus className="w-4 h-4" /> -5
                  </button>
                  <button
                    onClick={() => handleAdjust("technique", -1)}
                    className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl font-bold text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Minus className="w-4 h-4" /> -1
                  </button>
                  <button
                    onClick={() => handleAdjust("technique", 1)}
                    className="flex-1 py-3 bg-indigo-600/30 hover:bg-indigo-600/40 border border-indigo-500/50 rounded-xl font-bold text-indigo-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Plus className="w-4 h-4" /> +1
                  </button>
                  <button
                    onClick={() => handleAdjust("technique", 5)}
                    className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-bold flex items-center justify-center gap-1 active:scale-95 transition-all text-sm shadow-md"
                  >
                    <Plus className="w-4 h-4" /> +5
                  </button>
                </div>
              </div>

              {/* Criterion 3: Overall Presentation & Finish (Max 30) */}
              <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-white text-base">3. Presentation & Composition</h4>
                    <span className="text-xs text-slate-400">Neatness, frame balance & visual impact</span>
                  </div>
                  <span className="text-xl font-bold font-serif text-amber-400">{presentation} / 30</span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    onClick={() => handleAdjust("presentation", -5)}
                    className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl font-bold text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Minus className="w-4 h-4" /> -5
                  </button>
                  <button
                    onClick={() => handleAdjust("presentation", -1)}
                    className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl font-bold text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Minus className="w-4 h-4" /> -1
                  </button>
                  <button
                    onClick={() => handleAdjust("presentation", 1)}
                    className="flex-1 py-3 bg-indigo-600/30 hover:bg-indigo-600/40 border border-indigo-500/50 rounded-xl font-bold text-indigo-300 flex items-center justify-center gap-1 active:scale-95 transition-all text-sm"
                  >
                    <Plus className="w-4 h-4" /> +1
                  </button>
                  <button
                    onClick={() => handleAdjust("presentation", 5)}
                    className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-bold flex items-center justify-center gap-1 active:scale-95 transition-all text-sm shadow-md"
                  >
                    <Plus className="w-4 h-4" /> +5
                  </button>
                </div>
              </div>
            </div>

            {/* Submit Action */}
            <div className="pt-4 border-t border-slate-800">
              <button
                onClick={handleSubmitScore}
                className="w-full py-4 rounded-xl font-bold text-base bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-white shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-95"
              >
                <Send className="w-5 h-5 text-amber-200" /> Submit Score ({totalScore} Pts)
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
