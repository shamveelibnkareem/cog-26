"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { submitJudgeRawScores, updateEventStatus } from "@/lib/supabaseData";
import { ArrowLeft, CheckCircle2, Plus, RotateCcw, Send, ClipboardCheck, Loader2, Lock, ShieldCheck, AlertTriangle, X, Edit3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface EventScoringClientProps {
  eventId: string;
  initialEvent: CompetitionEvent | null;
  initialEventCandidates: EventCandidate[];
}

export function EventScoringClient({
  eventId,
  initialEvent,
  initialEventCandidates,
}: EventScoringClientProps) {
  const [event, setEvent] = useState<CompetitionEvent | null>(initialEvent);
  const [eventCandidates, setEventCandidates] = useState<EventCandidate[]>(initialEventCandidates);
  const [selectedCandidate, setSelectedCandidate] = useState<EventCandidate | null>(
    initialEventCandidates.length > 0 ? initialEventCandidates[0] : null
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Raw score & draft state: candidate_id -> raw score (0-100)
  const [draftScores, setDraftScores] = useState<Record<string, number>>(() => {
    const initialDrafts: Record<string, number> = {};
    initialEventCandidates.forEach((cand) => {
      const rawScore = cand.raw_judge_score ?? cand.marks_out_of_100 ?? cand.avg_score ?? 0;
      if (cand.id) initialDrafts[cand.id] = rawScore;
      if (cand.candidate_id) initialDrafts[cand.candidate_id] = rawScore;
    });
    return initialDrafts;
  });
  const [scoreHistoryMap, setScoreHistoryMap] = useState<Record<string, number[]>>({});

  const isReadOnly =
    initialEvent?.status === "completed" ||
    initialEvent?.status === "PUBLISHED" ||
    initialEvent?.publication_status === "published";

  const [isSubmitted, setIsSubmitted] = useState<boolean>(isReadOnly);

  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [showSuccessToast, setShowSuccessToast] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const isGroupEvent = event?.event_type === "Group" || event?.is_group_event === true;

  const displayCandidates = useMemo(() => {
    if (!isGroupEvent) return eventCandidates;

    const teamMap = new Map<string, EventCandidate & { member_count: number; member_ids: string[] }>();

    eventCandidates.forEach((cand) => {
      const tName = cand.team_name || "House";
      const existing = teamMap.get(tName);
      if (!existing) {
        teamMap.set(tName, {
          ...cand,
          member_count: 1,
          member_ids: [cand.id, cand.candidate_id].filter(Boolean),
        });
      } else {
        existing.member_count += 1;
        if (cand.id) existing.member_ids.push(cand.id);
        if (cand.candidate_id) existing.member_ids.push(cand.candidate_id);
      }
    });

    return Array.from(teamMap.values());
  }, [eventCandidates, isGroupEvent]);

  useEffect(() => {
    setEvent(initialEvent);
    setEventCandidates(initialEventCandidates);
    if (displayCandidates.length > 0 && !selectedCandidate) {
      setSelectedCandidate(displayCandidates[0]);
    }

    const readOnlyMode =
      initialEvent?.status === "completed" ||
      initialEvent?.status === "PUBLISHED" ||
      initialEvent?.publication_status === "published";

    setIsSubmitted(readOnlyMode);

    const updatedDrafts: Record<string, number> = {};
    initialEventCandidates.forEach((cand) => {
      const rawScore = cand.raw_judge_score ?? cand.marks_out_of_100 ?? cand.avg_score ?? 0;
      if (cand.id) updatedDrafts[cand.id] = rawScore;
      if (cand.candidate_id) updatedDrafts[cand.candidate_id] = rawScore;
    });
    setDraftScores(updatedDrafts);
  }, [initialEvent, initialEventCandidates, displayCandidates]);

  const currentCandId = selectedCandidate?.id || selectedCandidate?.candidate_id || "";
  const currentScore = draftScores[selectedCandidate?.id || ""] ?? draftScores[selectedCandidate?.candidate_id || ""] ?? selectedCandidate?.raw_judge_score ?? selectedCandidate?.marks_out_of_100 ?? selectedCandidate?.avg_score ?? 0;
  const currentHistory = scoreHistoryMap[currentCandId] || [];

  const handleSetScore = (val: number) => {
    if (isSubmitted || !selectedCandidate) return;
    const nextScore = Math.min(100, Math.max(0, val));
    
    let idsToUpdate = [selectedCandidate.id, selectedCandidate.candidate_id].filter(Boolean);
    if (isGroupEvent) {
      const currentTeam = selectedCandidate.team_name;
      const teamMembers = eventCandidates.filter((c) => c.team_name === currentTeam);
      idsToUpdate = teamMembers.flatMap((c) => [c.id, c.candidate_id]).filter(Boolean);
    }

    const key = selectedCandidate.id || selectedCandidate.candidate_id;
    setScoreHistoryMap((prev) => ({
      ...prev,
      [key]: [...(prev[key] || []), currentScore],
    }));

    setDraftScores((prev) => {
      const next = { ...prev };
      idsToUpdate.forEach((id) => {
        next[id] = nextScore;
      });
      return next;
    });
  };

  const handleAddScore = (amount: number) => {
    if (isSubmitted || !selectedCandidate) return;
    const nextScore = Math.min(100, Math.max(0, currentScore + amount));
    handleSetScore(nextScore);
  };

  const handleUndoScore = () => {
    if (isSubmitted || !selectedCandidate || currentHistory.length === 0) return;
    const previousScore = currentHistory[currentHistory.length - 1];
    handleSetScore(previousScore);
    const key = selectedCandidate.id || selectedCandidate.candidate_id;
    setScoreHistoryMap((prev) => ({
      ...prev,
      [key]: (prev[key] || []).slice(0, -1),
    }));
  };

  const handleFinalSubmission = async () => {
    if (!event) return;
    setIsSubmitting(true);

    const payload = eventCandidates.map((cand) => {
      const score = draftScores[cand.id] ?? draftScores[cand.candidate_id] ?? cand.raw_judge_score ?? cand.marks_out_of_100 ?? 0;
      return {
        id: cand.id,
        candidate_id: cand.candidate_id,
        chest_number: cand.chest_number,
        rawScore: score,
      };
    });

    await submitJudgeRawScores(event.id, payload);
    // Event status remains "live". Scores are saved in DB for Admin review & approval.
    setIsSubmitted(true);
    setIsSubmitting(false);
    setShowConfirmModal(false);
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 4000);
  };

  if (isLoading || !event || !selectedCandidate) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col">
        <IsolatedOfficialHeader
          portalTitle="Judging Console"
          roleBadge="Judge Portal"
          badgeColor="indigo"
          icon={ClipboardCheck}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-[#86f5f6] animate-spin" />
            <span className="text-xs text-zinc-400 font-mono">Loading Candidate Scoring Console...</span>
          </div>
        </div>
      </div>
    );
  }

  const evaluatedCount = Object.values(draftScores).filter((s) => s > 0).length;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <IsolatedOfficialHeader
        portalTitle={`Judging: ${event.name}`}
        roleBadge="Judge Portal"
        badgeColor="indigo"
        icon={ClipboardCheck}
      />

      {/* Success Toast */}
      <DarkToast message={showSuccessToast ? "Event Scores Submitted for Verification & Publishing!" : null} />

      {/* Final Submission Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 max-w-2xl w-full space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Confirm Event Score Submission</h3>
                  <p className="text-xs text-zinc-400 font-mono">{event.name} ({event.category})</p>
                </div>
              </div>
              <button
                onClick={() => setShowConfirmModal(false)}
                className="text-zinc-500 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-zinc-300">
                Please review candidate raw scores below before final submission. Scores will be forwarded to the <strong className="text-[#86f5f6]">Admin Verification Portal</strong> for official publication.
              </p>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {displayCandidates.map((cand, idx) => {
                  const score = draftScores[cand.candidate_id] ?? draftScores[cand.id] ?? 0;
                  const codeLabel = cand.secret_code || `Code ${String.fromCharCode(65 + (idx % 26))}`;
                  return (
                    <div
                      key={cand.id}
                      className="p-3 rounded-xl bg-black border border-zinc-900 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#86f5f6]">
                          Participant {codeLabel} {isGroupEvent ? `(Group - ${(cand as any).member_count || 1} Members)` : ""}
                        </span>
                      </div>
                      <span className="font-mono font-bold px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-[#f5f8a9]">
                        {score} / 100 pts
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-300 text-xs">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>
                  <strong>Strict Audit Rule:</strong> Once confirmed, the scoring console switches to read-only mode. Further adjustments require Admin approval.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition-all font-mono"
              >
                Go Back & Edit
              </button>
              <button
                onClick={handleFinalSubmission}
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 flex items-center gap-2"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Confirm & Submit All Event Scores
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Navigation Back Header */}
        <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
          <Link
            href="/judge"
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-400 hover:text-[#86f5f6] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Events
          </Link>

          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#86f5f6]" /> Blind Judging Active • {isGroupEvent ? "Group Entries (1 Score per Team)" : "Participant Codes Only"}
          </span>
        </div>

        {/* Event Banner */}
        <div className="bg-zinc-950 p-6 rounded-2xl border border-[#86f5f6]/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <span className="text-xs uppercase font-mono font-bold text-[#86f5f6] tracking-wider">
              Category: {event.category} • Type: {isGroupEvent ? "Group Event" : "Individual Event"}
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white mt-1">
              {event.name}
            </h1>
            <p className="text-xs text-zinc-400 mt-1 font-mono">Venue: {event.venue}</p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-zinc-300 font-mono font-semibold bg-black px-3 py-1.5 rounded-lg border border-zinc-800">
              Evaluated: {displayCandidates.filter(c => (draftScores[c.id] ?? draftScores[c.candidate_id] ?? 0) > 0).length} / {displayCandidates.length} {isGroupEvent ? "Group Entries" : "Candidates"}
            </span>

            {!isSubmitted ? (
              <button
                onClick={() => setShowConfirmModal(true)}
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 flex items-center gap-2 shadow-lg"
              >
                <Send className="w-4 h-4 text-black" /> Submit Event Results for Verification
              </button>
            ) : (
              <span className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Submitted & Locked
              </span>
            )}
          </div>
        </div>

        {/* Read-Only Status Banner */}
        {isSubmitted && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Lock className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-white">Scores Submitted for Admin Verification</h4>
                <p className="text-xs text-zinc-400">
                  Raw candidate scores have been logged and forwarded to the Admin Verification Portal.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              Read-Only
            </span>
          </div>
        )}

        {/* Main Judging Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Candidate Selection List (Left Column) */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider px-1 font-mono flex items-center justify-between">
              <span>{isGroupEvent ? "Select Group Entry" : "Select Candidate"}</span>
              <span className="text-xs text-zinc-500 font-normal">Tap to Edit Draft</span>
            </h3>

            <div className="space-y-2.5">
              {displayCandidates.map((cand, idx) => {
                const isSelected = selectedCandidate.candidate_id === cand.candidate_id || selectedCandidate.id === cand.id;
                const score = draftScores[cand.candidate_id] ?? draftScores[cand.id] ?? cand.raw_judge_score ?? cand.marks_out_of_100 ?? cand.avg_score ?? 0;
                const hasScore = score > 0;
                const codeLabel = cand.secret_code || `Code ${String.fromCharCode(65 + (idx % 26))}`;

                return (
                  <button
                    key={cand.id}
                    onClick={() => setSelectedCandidate(cand)}
                    className={cn(
                      "w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between bg-zinc-950",
                      isSelected
                        ? "border-[#86f5f6] text-white shadow-md shadow-[#86f5f6]/10"
                        : "border-zinc-800 text-zinc-300 hover:border-zinc-700"
                    )}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-base text-white">Participant {codeLabel}</span>
                        {hasScore && (
                          <CheckCircle2 className="w-4 h-4 text-[#86f5f6] shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-zinc-500 mt-1 font-mono">
                        <span>{isGroupEvent ? `Group Entry (${(cand as any).member_count || 1} Members)` : "Blind Participant"}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={cn(
                        "text-xs font-mono font-bold px-2.5 py-1 rounded-lg border block",
                        hasScore ? "bg-[#86f5f6]/10 border-[#86f5f6]/30 text-[#86f5f6]" : "bg-black border-zinc-800 text-zinc-400"
                      )}>
                        {hasScore ? `${score} pts` : "Pending"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Touch Raw Score Console (Right Column) */}
          <div className="lg:col-span-8 bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 space-y-8">
            {/* Active Candidate Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-zinc-900 gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold uppercase text-[#86f5f6] tracking-wider">
                    Blind Candidate Evaluation
                  </span>
                  {isSubmitted && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      <Lock className="w-3 h-3" /> Submitted
                    </span>
                  )}
                </div>
                <h2 className="text-3xl font-extrabold text-white mt-1">
                  Participant {selectedCandidate.secret_code || "Code A"}
                </h2>
                <div className="flex items-center gap-3 text-xs text-zinc-400 mt-1 font-mono">
                  <span>Secret Identity Code: <strong className="text-[#86f5f6]">{selectedCandidate.secret_code || "Code A"}</strong></span>
                </div>
              </div>

              {/* Raw Score Counter Display */}
              <div className="bg-black p-4 rounded-2xl border border-zinc-800 text-center min-w-[160px]">
                <span className="text-xs text-zinc-400 block uppercase font-bold">Raw Score</span>
                <span className="text-4xl font-black font-mono text-[#f5f8a9]">
                  {currentScore}
                </span>
                <span className="text-xs text-zinc-500 block font-mono">
                  / 100 Points Max
                </span>
              </div>
            </div>

            {/* Score Entry Console */}
            <div className="space-y-6">
              {/* Direct Numeric Input / Range Slider */}
              <div className="bg-black p-6 rounded-2xl border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-zinc-300 uppercase tracking-wider font-mono">
                    Enter Raw Score (0 - 100)
                  </label>
                  <span className="text-xs font-mono text-zinc-400">
                    Direct Score Input
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={currentScore}
                    onChange={(e) => handleSetScore(Number(e.target.value))}
                    disabled={isSubmitted}
                    className="flex-1 accent-[#86f5f6] h-3 bg-zinc-900 rounded-lg cursor-pointer disabled:opacity-50"
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={currentScore}
                    onChange={(e) => handleSetScore(Number(e.target.value))}
                    disabled={isSubmitted}
                    className="w-20 p-3 rounded-xl bg-zinc-900 border border-zinc-700 text-center font-mono font-bold text-xl text-[#86f5f6] focus:outline-none focus:border-[#86f5f6] disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Quick Add Touch Adjustment Buttons (+1, +5, +10, Set 0, Undo) */}
              <div className="bg-black p-6 rounded-2xl border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-white text-sm flex items-center gap-2">
                    <Edit3 className="w-4 h-4 text-[#86f5f6]" />
                    <span>Quick Touch Adjustments</span>
                  </h4>
                  <span className="text-xs text-zinc-400 font-mono">
                    History: {currentHistory.length} step(s)
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
                  {/* +1 Point */}
                  <button
                    onClick={() => handleAddScore(1)}
                    disabled={isSubmitted || currentScore >= 100}
                    className={cn(
                      "py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1 transition-all border font-mono",
                      isSubmitted || currentScore >= 100
                        ? "bg-zinc-900 border-zinc-800 text-zinc-600 cursor-not-allowed opacity-50"
                        : "bg-[#86f5f6]/10 hover:bg-[#86f5f6]/20 border-[#86f5f6]/30 text-[#86f5f6]"
                    )}
                  >
                    <Plus className="w-4 h-4" /> 1 Pt
                  </button>

                  {/* +5 Points */}
                  <button
                    onClick={() => handleAddScore(5)}
                    disabled={isSubmitted || currentScore >= 100}
                    className={cn(
                      "py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1 transition-all border font-mono",
                      isSubmitted || currentScore >= 100
                        ? "bg-zinc-900 border-zinc-800 text-zinc-600 cursor-not-allowed opacity-50"
                        : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black border-transparent"
                    )}
                  >
                    <Plus className="w-4 h-4 text-black" /> 5 Pts
                  </button>

                  {/* +10 Points */}
                  <button
                    onClick={() => handleAddScore(10)}
                    disabled={isSubmitted || currentScore >= 100}
                    className={cn(
                      "py-3.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-1 transition-all border font-mono",
                      isSubmitted || currentScore >= 100
                        ? "bg-zinc-900 border-zinc-800 text-zinc-600 cursor-not-allowed opacity-50"
                        : "bg-indigo-600/30 hover:bg-indigo-600/40 border-indigo-500/50 text-indigo-200"
                    )}
                  >
                    <Plus className="w-4 h-4" /> 10 Pts
                  </button>

                  {/* Reset to 0 */}
                  <button
                    onClick={() => handleSetScore(0)}
                    disabled={isSubmitted || currentScore === 0}
                    className={cn(
                      "py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1 transition-all border font-mono",
                      isSubmitted || currentScore === 0
                        ? "bg-zinc-900 border-zinc-800 text-zinc-600 cursor-not-allowed opacity-50"
                        : "bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-300"
                    )}
                  >
                    Set 0
                  </button>

                  {/* Undo Button */}
                  <button
                    onClick={handleUndoScore}
                    disabled={isSubmitted || currentHistory.length === 0}
                    className={cn(
                      "py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1 transition-all border font-mono",
                      isSubmitted || currentHistory.length === 0
                        ? "bg-zinc-900 border-zinc-800 text-zinc-600 cursor-not-allowed opacity-50"
                        : "bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200"
                    )}
                  >
                    <RotateCcw className="w-4 h-4" /> Undo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
