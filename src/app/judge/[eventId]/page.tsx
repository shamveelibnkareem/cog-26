"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { fetchEvents, fetchRegistrations, updateCandidateScore, updateEventStatus } from "@/lib/supabaseData";
import { ArrowLeft, CheckCircle2, Plus, RotateCcw, Send, ClipboardCheck, Loader2, Lock, Unlock } from "lucide-react";
import { cn } from "@/lib/utils";

type GradeKey = 'A+' | 'A' | 'B' | 'C' | 'NO_GRADE';

interface GradeDefinition {
  key: GradeKey;
  label: string;
  baseScore: number;
  maxScore: number;
  description: string;
  color: string;
  badgeBg: string;
  borderColor: string;
  activeBg: string;
}

const GRADE_DEFINITIONS: GradeDefinition[] = [
  {
    key: 'A+',
    label: 'A+ Grade',
    baseScore: 90,
    maxScore: 100,
    description: 'Outstanding performance (90 - 100 pts)',
    color: 'text-amber-400',
    badgeBg: 'bg-amber-500/10',
    borderColor: 'border-amber-500',
    activeBg: 'bg-amber-500/15 border-amber-500 text-amber-200 ring-2 ring-amber-500/30',
  },
  {
    key: 'A',
    label: 'A Grade',
    baseScore: 70,
    maxScore: 89,
    description: 'Excellent performance (70 - 89 pts)',
    color: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500',
    activeBg: 'bg-emerald-500/15 border-emerald-500 text-emerald-200 ring-2 ring-emerald-500/30',
  },
  {
    key: 'B',
    label: 'B Grade',
    baseScore: 50,
    maxScore: 69,
    description: 'Good performance (50 - 69 pts)',
    color: 'text-indigo-400',
    badgeBg: 'bg-indigo-500/10',
    borderColor: 'border-indigo-500',
    activeBg: 'bg-indigo-500/15 border-indigo-500 text-indigo-200 ring-2 ring-indigo-500/30',
  },
  {
    key: 'C',
    label: 'C Grade',
    baseScore: 30,
    maxScore: 49,
    description: 'Satisfactory performance (30 - 49 pts)',
    color: 'text-purple-400',
    badgeBg: 'bg-purple-500/10',
    borderColor: 'border-purple-500',
    activeBg: 'bg-purple-500/15 border-purple-500 text-purple-200 ring-2 ring-purple-500/30',
  },
  {
    key: 'NO_GRADE',
    label: 'No Grade',
    baseScore: 0,
    maxScore: 29,
    description: 'Basic / Unassigned (0 - 29 pts)',
    color: 'text-slate-400',
    badgeBg: 'bg-slate-800/40',
    borderColor: 'border-slate-700',
    activeBg: 'bg-slate-800/60 border-slate-600 text-slate-200 ring-2 ring-slate-600/30',
  },
];

function getGradeForScore(score: number): GradeKey {
  if (score >= 90) return 'A+';
  if (score >= 70) return 'A';
  if (score >= 50) return 'B';
  if (score >= 30) return 'C';
  return 'NO_GRADE';
}

export default function EventScoringPage({ params }: { params: Promise<{ eventId: string }> }) {
  const resolvedParams = use(params);
  const eventId = resolvedParams.eventId;

  const [event, setEvent] = useState<CompetitionEvent | null>(null);
  const [eventCandidates, setEventCandidates] = useState<EventCandidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<EventCandidate | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Grade-based scoring state
  const [selectedGrade, setSelectedGrade] = useState<GradeKey | null>(null);
  const [totalScore, setTotalScore] = useState<number>(0);
  const [scoreHistory, setScoreHistory] = useState<number[]>([]);

  // Persistent map of submitted scores: candidate_id -> { gradeKey, totalScore }
  const [savedScores, setSavedScores] = useState<Record<string, { gradeKey: GradeKey; totalScore: number }>>({});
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

      // Populate already scored candidates from database
      const initialSaved: Record<string, { gradeKey: GradeKey; totalScore: number }> = {};
      const initialSubmitted: string[] = [];

      foundCands.forEach((cand) => {
        const score = typeof cand.avg_score === "number" && cand.avg_score > 0 ? cand.avg_score : 0;
        if (score > 0) {
          const gKey = getGradeForScore(score);
          initialSaved[cand.candidate_id] = { gradeKey: gKey, totalScore: score };
          initialSubmitted.push(cand.candidate_id);
        }
      });

      setSavedScores(initialSaved);
      setSubmittedCandidates(initialSubmitted);

      if (foundCands.length > 0) {
        const firstCand = foundCands[0];
        setSelectedCandidate(firstCand);
        if (initialSaved[firstCand.candidate_id]) {
          setSelectedGrade(initialSaved[firstCand.candidate_id].gradeKey);
          setTotalScore(initialSaved[firstCand.candidate_id].totalScore);
        } else {
          resetScoringForm();
        }
      }
      setIsLoading(false);
    }
    loadData();
  }, [eventId]);

  const resetScoringForm = () => {
    setSelectedGrade(null);
    setTotalScore(0);
    setScoreHistory([]);
  };

  const handleSelectCandidate = (cand: EventCandidate) => {
    setSelectedCandidate(cand);
    const saved = savedScores[cand.candidate_id];
    if (saved && submittedCandidates.includes(cand.candidate_id)) {
      setSelectedGrade(saved.gradeKey);
      setTotalScore(saved.totalScore);
      setScoreHistory([]);
    } else {
      resetScoringForm();
    }
  };

  const handleSelectGrade = (gradeKey: GradeKey) => {
    const gradeDef = GRADE_DEFINITIONS.find((g) => g.key === gradeKey);
    if (!gradeDef) return;
    setSelectedGrade(gradeKey);
    setTotalScore(gradeDef.baseScore);
    setScoreHistory([]);
  };

  const handleAddScore = (amount: number) => {
    if (!selectedGrade) return;
    const gradeDef = GRADE_DEFINITIONS.find((g) => g.key === selectedGrade);
    if (!gradeDef) return;

    if (totalScore >= gradeDef.maxScore) return;

    const nextScore = Math.min(gradeDef.maxScore, totalScore + amount);
    setScoreHistory((prev) => [...prev, totalScore]);
    setTotalScore(nextScore);
  };

  const handleUndoScore = () => {
    if (scoreHistory.length === 0) return;
    const previousScore = scoreHistory[scoreHistory.length - 1];
    setScoreHistory((prev) => prev.slice(0, -1));
    setTotalScore(previousScore);
  };

  const handleSubmitScore = async () => {
    if (!selectedCandidate || !event || selectedGrade === null) return;
    const currentCandId = selectedCandidate.candidate_id;

    // Save score into persistent map
    setSavedScores((prev) => ({
      ...prev,
      [currentCandId]: { gradeKey: selectedGrade, totalScore },
    }));

    if (!submittedCandidates.includes(currentCandId)) {
      setSubmittedCandidates((prev) => [...prev, currentCandId]);
    }
    await updateCandidateScore(event.id, currentCandId, 1, Math.round(totalScore / 10), totalScore);

    // Auto-advance to next pending candidate if available
    const nextPending = eventCandidates.find(
      (c) => c.candidate_id !== currentCandId && !submittedCandidates.includes(c.candidate_id)
    );
    if (nextPending) {
      handleSelectCandidate(nextPending);
    }

    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 3000);
  };

  const handleResetEvaluation = () => {
    if (!selectedCandidate) return;
    const currentCandId = selectedCandidate.candidate_id;
    setSubmittedCandidates((prev) => prev.filter((id) => id !== currentCandId));
    setSavedScores((prev) => {
      const updated = { ...prev };
      delete updated[currentCandId];
      return updated;
    });
    resetScoringForm();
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

  const isCurrentCandidateSubmitted = submittedCandidates.includes(selectedCandidate.candidate_id);
  const currentGradeDef = GRADE_DEFINITIONS.find((g) => g.key === selectedGrade);
  const isMaxReached = currentGradeDef ? totalScore >= currentGradeDef.maxScore : false;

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
                const candSaved = savedScores[cand.candidate_id];

                return (
                  <button
                    key={cand.id}
                    onClick={() => handleSelectCandidate(cand)}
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

                    <div className="text-right">
                      <span className={cn(
                        "text-xs font-bold px-2.5 py-1 rounded-lg border block",
                        isSubmitted ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-300" : "bg-slate-950 border-slate-800 text-slate-400"
                      )}>
                        {isSubmitted ? `Scored (${candSaved?.totalScore ?? 0} pts)` : "Pending"}
                      </span>
                    </div>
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
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase text-amber-400 tracking-wider">
                    Currently Evaluating
                  </span>
                  {isCurrentCandidateSubmitted && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      <Lock className="w-3 h-3" /> Submitted & Locked
                    </span>
                  )}
                </div>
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
                <span className={cn("text-4xl font-black font-serif", currentGradeDef ? currentGradeDef.color : "text-slate-500")}>
                  {totalScore}
                </span>
                <span className="text-xs text-slate-500 block">
                  {currentGradeDef ? `Grade: ${currentGradeDef.label}` : "/ 100 Points"}
                </span>
              </div>
            </div>

            {/* Locked Submitted State vs Active Grading Console */}
            {isCurrentCandidateSubmitted ? (
              <div className="bg-slate-950/90 p-8 rounded-2xl border border-emerald-500/30 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-xl">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div>
                  <h3 className="text-2xl font-bold text-white">Score Submitted & Saved</h3>
                  <p className="text-xs text-slate-400 mt-1.5 max-w-md">
                    Candidate has been awarded <strong className="text-amber-400 font-semibold">{totalScore} Points</strong> ({currentGradeDef?.label || 'Graded'}). Further modifications are locked by default to prevent accidental edits.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    onClick={handleResetEvaluation}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-300 transition-all hover:scale-105 active:scale-95 shadow-lg"
                  >
                    <RotateCcw className="w-4 h-4 text-amber-400" /> Reset / Re-evaluate Candidate
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Grade Selection Grid */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider">
                    Select Evaluation Grade
                  </h3>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {GRADE_DEFINITIONS.map((grade) => {
                      const isSelected = selectedGrade === grade.key;

                      return (
                        <button
                          key={grade.key}
                          onClick={() => handleSelectGrade(grade.key)}
                          className={cn(
                            "p-4 rounded-xl border text-left transition-all flex flex-col justify-between group",
                            isSelected
                              ? grade.activeBg
                              : "bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60 text-slate-300"
                          )}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className={cn("text-xl font-black font-serif", grade.color)}>
                                {grade.key === 'NO_GRADE' ? 'N/G' : grade.key}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                                Base: {grade.baseScore}
                              </span>
                            </div>
                            <h4 className="text-xs font-bold text-white mt-2">{grade.label}</h4>
                          </div>

                          <div className="mt-3 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-400">
                            <span>Limit:</span>
                            <span className="font-mono font-semibold text-slate-200">{grade.maxScore} pts</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Score Fine-Tuning & Adjustment Controls (+1, +5, Undo) */}
                {selectedGrade && currentGradeDef && (
                  <div className="bg-slate-950/70 p-5 rounded-2xl border border-slate-800 space-y-4 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-white text-sm flex items-center gap-2">
                          <span>Fine-Tune Score</span>
                          <span className={cn("text-xs px-2 py-0.5 rounded font-mono font-bold", currentGradeDef.badgeBg, currentGradeDef.color)}>
                            {currentGradeDef.label} (Base: {currentGradeDef.baseScore} | Max: {currentGradeDef.maxScore})
                          </span>
                        </h4>
                        <span className="text-xs text-slate-400 mt-0.5 block">
                          {isMaxReached ? "Maximum limit reached for this grade" : "Add points up to maximum limit for selected grade"}
                        </span>
                      </div>

                      <span className="text-xs text-slate-400 font-mono">
                        History: {scoreHistory.length} step(s)
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-1">
                      {/* 1 Point Button */}
                      <button
                        onClick={() => handleAddScore(1)}
                        disabled={isMaxReached}
                        className={cn(
                          "py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition-all border shadow-md active:scale-95",
                          isMaxReached
                            ? "bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed opacity-50"
                            : "bg-indigo-600/30 hover:bg-indigo-600/40 border-indigo-500/50 text-indigo-200 hover:text-white"
                        )}
                      >
                        <Plus className="w-4 h-4" /> 1 Point
                      </button>

                      {/* 5 Points Button */}
                      <button
                        onClick={() => handleAddScore(5)}
                        disabled={isMaxReached}
                        className={cn(
                          "py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition-all border shadow-md active:scale-95",
                          isMaxReached
                            ? "bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed opacity-50"
                            : "bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-400"
                        )}
                      >
                        <Plus className="w-4 h-4" /> 5 Points
                      </button>

                      {/* Undo Button */}
                      <button
                        onClick={handleUndoScore}
                        disabled={scoreHistory.length === 0}
                        className={cn(
                          "py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition-all border shadow-md active:scale-95",
                          scoreHistory.length === 0
                            ? "bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed opacity-50"
                            : "bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200 hover:text-white"
                        )}
                      >
                        <RotateCcw className="w-4 h-4" /> Undo
                      </button>
                    </div>
                  </div>
                )}

                {/* Submit Action */}
                <div className="pt-4 border-t border-slate-800">
                  <button
                    onClick={handleSubmitScore}
                    disabled={selectedGrade === null}
                    className={cn(
                      "w-full py-4 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-all shadow-xl",
                      selectedGrade === null
                        ? "bg-slate-800 border border-slate-700 text-slate-500 cursor-not-allowed"
                        : "bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-white shadow-amber-500/20 hover:scale-[1.01] active:scale-95"
                    )}
                  >
                    <Send className="w-5 h-5 text-amber-200" />
                    {selectedGrade === null ? "Select a Grade to Submit" : `Submit Score (${totalScore} Pts)`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

