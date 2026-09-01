"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { submitJudgeRawScores } from "@/lib/supabaseData";
import {
  ArrowLeft,
  CheckCircle2,
  Send,
  ClipboardCheck,
  Loader2,
  Lock,
  ShieldCheck,
  AlertTriangle,
  X,
  UserCheck,
  ArrowUpDown,
  Smartphone,
} from "lucide-react";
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
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Tablet Judge Panel Selector (1, 2, or 3)
  const [activeJudgePanel, setActiveJudgePanel] = useState<1 | 2 | 3>(1);

  // Initialize active judge panel from localStorage if saved
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedPanel = localStorage.getItem("cognizium_judge_panel");
      if (savedPanel === "1" || savedPanel === "2" || savedPanel === "3") {
        setActiveJudgePanel(parseInt(savedPanel, 10) as 1 | 2 | 3);
      }
    }
  }, []);

  const handleSelectJudgePanel = (panel: 1 | 2 | 3) => {
    setActiveJudgePanel(panel);
    if (typeof window !== "undefined") {
      localStorage.setItem("cognizium_judge_panel", String(panel));
    }
  };

  // Local draft scores for this tablet's judge panel: candidateKey -> score (0-100 or "")
  const [panelDraftScores, setPanelDraftScores] = useState<Record<string, number | "">>(() => {
    const initialMap: Record<string, number | ""> = {};
    initialEventCandidates.forEach((cand) => {
      const key = cand.id || cand.candidate_id;
      const existingScore =
        cand.mark_judge_1 ?? cand.raw_judge_score ?? cand.marks_out_of_100 ?? cand.avg_score;
      initialMap[key] = typeof existingScore === "number" && !isNaN(existingScore) ? existingScore : "";
    });
    return initialMap;
  });

  // Sort criteria state: "code" | "marks"
  const [sortBy, setSortBy] = useState<"code" | "marks">("code");

  const isReadOnly =
    initialEvent?.status === "completed" ||
    initialEvent?.status === "PUBLISHED" ||
    initialEvent?.publication_status === "published";

  const [isSubmitted, setIsSubmitted] = useState<boolean>(isReadOnly);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [showSuccessToast, setShowSuccessToast] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const isGroupEvent = event?.event_type === "Group" || event?.is_group_event === true;

  // Group candidates if Group Event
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

    const readOnlyMode =
      initialEvent?.status === "completed" ||
      initialEvent?.status === "PUBLISHED" ||
      initialEvent?.publication_status === "published";

    setIsSubmitted(readOnlyMode);

    // Sync draft score map on props update for current active judge panel
    setPanelDraftScores((prev) => {
      const updated = { ...prev };
      initialEventCandidates.forEach((cand) => {
        const key = cand.id || cand.candidate_id;
        const panelKey = `mark_judge_${activeJudgePanel}` as keyof EventCandidate;
        const panelScore = cand[panelKey];
        const fallbackScore = cand.raw_judge_score ?? cand.marks_out_of_100 ?? cand.avg_score;
        const finalScore = typeof panelScore === "number" ? panelScore : fallbackScore;

        if (updated[key] === undefined || updated[key] === "") {
          updated[key] = typeof finalScore === "number" && !isNaN(finalScore) ? finalScore : "";
        }
      });
      return updated;
    });
  }, [initialEvent, initialEventCandidates, activeJudgePanel]);

  // Helper: Update score input for candidate on this tablet
  const handleScoreChange = (cand: EventCandidate, valueStr: string) => {
    if (isSubmitted) return;

    let numVal: number | "" = "";
    if (valueStr.trim() !== "") {
      const parsed = parseFloat(valueStr);
      if (!isNaN(parsed)) {
        numVal = Math.min(100, Math.max(0, parsed));
      }
    }

    const candKeys = isGroupEvent && (cand as any).member_ids
      ? (cand as any).member_ids
      : [cand.id, cand.candidate_id].filter(Boolean);

    setPanelDraftScores((prev) => {
      const next = { ...prev };
      candKeys.forEach((key: string) => {
        next[key] = numVal;
      });
      return next;
    });
  };

  // Helper: Get candidate calculated row average combining existing DB judge marks with this panel's draft score
  const getRowFinalMark = (cand: EventCandidate): number | null => {
    const key = cand.id || cand.candidate_id;
    const currentTabletScore = panelDraftScores[key];

    const m1 = activeJudgePanel === 1 && typeof currentTabletScore === "number" ? currentTabletScore : cand.mark_judge_1;
    const m2 = activeJudgePanel === 2 && typeof currentTabletScore === "number" ? currentTabletScore : cand.mark_judge_2;
    const m3 = activeJudgePanel === 3 && typeof currentTabletScore === "number" ? currentTabletScore : cand.mark_judge_3;

    const validMarks = [m1, m2, m3].filter((s) => typeof s === "number" && s !== null && !isNaN(s as number)) as number[];
    if (validMarks.length === 0) return null;
    const sum = validMarks.reduce((acc, curr) => acc + curr, 0);
    return Number((sum / validMarks.length).toFixed(2));
  };

  // Sort display candidates by Code Letter or Final Mark
  const sortedDisplayCandidates = useMemo(() => {
    const list = [...displayCandidates];
    if (sortBy === "code") {
      return list.sort((a, b) => {
        const codeA = (a.secret_code || "").toLowerCase();
        const codeB = (b.secret_code || "").toLowerCase();
        return codeA.localeCompare(codeB);
      });
    } else {
      // Sort by Final Mark descending
      return list.sort((a, b) => {
        const avgA = getRowFinalMark(a) ?? -1;
        const avgB = getRowFinalMark(b) ?? -1;
        return avgB - avgA;
      });
    }
  }, [displayCandidates, panelDraftScores, activeJudgePanel, sortBy]);

  // Submit Final Scores for this Judge Panel
  const handleFinalSubmission = async () => {
    if (!event) return;
    setIsSubmitting(true);

    const payload = eventCandidates.map((cand) => {
      const key = cand.id || cand.candidate_id;
      const rawScoreVal = panelDraftScores[key];
      const scoreNum = typeof rawScoreVal === "number" ? rawScoreVal : 0;
      return {
        id: cand.id,
        candidate_id: cand.candidate_id,
        chest_number: cand.chest_number,
        rawScore: scoreNum,
        judgePanel: activeJudgePanel,
      };
    });

    await submitJudgeRawScores(event.id, payload);
    setIsSubmitted(true);
    setIsSubmitting(false);
    setShowConfirmModal(false);
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 4000);
  };

  if (isLoading || !event) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col font-sans">
        <IsolatedOfficialHeader
          portalTitle="Judging Console"
          roleBadge="Judge Portal"
          badgeColor="indigo"
          icon={ClipboardCheck}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-[#86f5f6] animate-spin" />
            <span className="text-xs text-zinc-400 font-mono">Loading Distributed Scoring Console...</span>
          </div>
        </div>
      </div>
    );
  }

  // Count evaluated entries on this tablet
  const evaluatedCount = displayCandidates.filter((cand) => {
    const key = cand.id || cand.candidate_id;
    return typeof panelDraftScores[key] === "number";
  }).length;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
      <IsolatedOfficialHeader
        portalTitle={`Judging: ${event.name}`}
        roleBadge={`Judge ${activeJudgePanel} Tablet`}
        badgeColor="indigo"
        icon={ClipboardCheck}
      />

      {/* Success Toast */}
      <DarkToast message={showSuccessToast ? `Judge ${activeJudgePanel} Scores Submitted Successfully!` : null} />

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
                  <h3 className="text-xl font-bold text-white">Confirm Judge {activeJudgePanel} Submission</h3>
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
                You are submitting marks as <strong className="text-[#86f5f6]">Judge {activeJudgePanel}</strong>. Your scores will update your column independently in the database without overwriting other judges.
              </p>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1 font-mono">
                {displayCandidates.map((cand) => {
                  const key = cand.id || cand.candidate_id;
                  const score = panelDraftScores[key];
                  const codeLabel = cand.secret_code || "Code A";

                  return (
                    <div
                      key={key}
                      className="p-3 rounded-xl bg-black border border-zinc-900 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{cand.candidate_name}</span>
                        <span className="text-zinc-500">({codeLabel})</span>
                      </div>
                      <span className="font-bold px-3 py-1 rounded bg-zinc-900 border border-zinc-800 text-[#f5f8a9]">
                        {typeof score === "number" ? `${score} pts` : "Pending"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-300 text-xs font-mono">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>
                  <strong>Concurrent Judging Rule:</strong> Once submitted, your panel score locks. Other judges on their tablets can submit concurrently.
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
                className="px-6 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 flex items-center gap-2 shadow-lg"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Submit Judge {activeJudgePanel} Marks
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Navigation & Status Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-zinc-900 pb-4">
          <Link
            href="/judge"
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-400 hover:text-[#86f5f6] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Events
          </Link>

          <div className="flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#86f5f6]" /> Blind Judging Active • {isGroupEvent ? "Group Entries" : "Participant Codes"}
            </span>
          </div>
        </div>

        {/* Pre-Scoring Panel Selector Header Bar */}
        <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wide">
                Tablet Panel Selector
              </h3>
              <p className="text-xs text-zinc-400 font-mono">
                Select your assigned judge panel for this device
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono w-full md:w-auto">
            <span className="text-xs font-bold text-zinc-400 mr-2 hidden sm:inline">Select your Panel:</span>
            {([1, 2, 3] as const).map((panel) => {
              const isSelected = activeJudgePanel === panel;
              return (
                <button
                  key={panel}
                  onClick={() => handleSelectJudgePanel(panel)}
                  disabled={isSubmitted}
                  className={cn(
                    "flex-1 md:flex-none px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all border flex items-center justify-center gap-1.5 shadow-sm",
                    isSelected
                      ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black border-transparent shadow-md scale-105"
                      : "bg-black border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                  )}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Judge {panel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Event Banner */}
        <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xl">
          <div>
            <span className="text-xs uppercase font-mono font-bold text-[#86f5f6] tracking-wider">
              Category: {event.category} • Type: {isGroupEvent ? "Group Event" : "Individual Event"}
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white mt-1">
              {event.name}
            </h1>
            <p className="text-xs text-zinc-400 mt-1 font-mono">Venue: {event.venue}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-zinc-300 font-mono font-semibold bg-black px-3.5 py-2 rounded-xl border border-zinc-800">
              Evaluated on Tablet: <strong className="text-[#86f5f6]">{evaluatedCount}</strong> / {displayCandidates.length}
            </span>

            {!isSubmitted ? (
              <button
                onClick={() => setShowConfirmModal(true)}
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 flex items-center gap-2 shadow-lg"
              >
                <Send className="w-4 h-4 text-black" /> Submit Judge {activeJudgePanel} Marks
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
                <p className="text-xs text-zinc-400 font-mono">
                  Your Judge {activeJudgePanel} marks have been saved and merged into the Master Admin Tabulation View.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              Read-Only
            </span>
          </div>
        )}

        {/* Scoring Table Section for this Device */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800/80 space-y-6 shadow-2xl">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-800/60">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2 font-mono">
                Judge {activeJudgePanel} Mark Entry
              </h2>
              <p className="text-xs text-zinc-400 font-mono mt-0.5">
                Input your marks (0 - 100). Scores update your column independently in real-time.
              </p>
            </div>
          </div>

          {/* Scoring Table displaying ONLY input column for active judge panel */}
          <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-950 shadow-xl">
            <table className="w-full text-left text-sm border-collapse font-mono">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900/60 text-zinc-300 font-bold uppercase text-xs">
                  <th className="py-4 px-4 sm:px-6">Chest #</th>
                  <th className="py-4 px-4 text-center">Code Letter</th>
                  <th className="py-4 px-4 text-center bg-indigo-500/10 text-[#86f5f6] border-x border-zinc-800">
                    judge {activeJudgePanel} mark
                  </th>
                  <th className="py-4 px-4 sm:px-6 text-right">Final Mark (Avg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {sortedDisplayCandidates.map((cand) => {
                  const key = cand.id || cand.candidate_id;
                  const chestNo = cand.chest_number || (isGroupEvent ? "Group" : "COG4011");
                  const rawCode = cand.secret_code || "Code A";
                  const codeLetter = rawCode.replace(/^Code\s*/i, "");
                  const scoreVal = panelDraftScores[key] ?? "";
                  const rowFinalMark = getRowFinalMark(cand);

                  return (
                    <tr key={key} className="hover:bg-zinc-900/40 transition-colors">
                      {/* Chest # */}
                      <td className="py-4 px-4 sm:px-6 font-bold text-white">
                        {chestNo}
                      </td>

                      {/* Code Letter Pill */}
                      <td className="py-4 px-4 text-center">
                        <span className="inline-block px-4 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-white font-black text-sm shadow-inner min-w-[56px]">
                          {codeLetter}
                        </span>
                      </td>

                      {/* Targeted Input Column for active judge panel */}
                      <td className="py-3 px-4 text-center bg-indigo-500/5 border-x border-zinc-800/80">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          placeholder="0-100"
                          value={scoreVal}
                          onChange={(e) => handleScoreChange(cand, e.target.value)}
                          disabled={isSubmitted}
                          className="w-24 sm:w-28 px-3 py-2.5 rounded-xl bg-black border border-zinc-800 text-center font-mono font-bold text-base text-white focus:outline-none focus:border-[#86f5f6] focus:ring-1 focus:ring-[#86f5f6] transition-all disabled:opacity-50 disabled:bg-zinc-900 shadow-inner"
                        />
                      </td>

                      {/* Final Mark Average */}
                      <td className="py-4 px-4 sm:px-6 text-right font-black font-mono text-base text-white">
                        {rowFinalMark !== null ? (
                          <span className="text-[#f5f8a9] bg-amber-500/10 px-3.5 py-1.5 rounded-xl border border-amber-500/30 inline-block shadow-sm">
                            {rowFinalMark.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-zinc-600 font-normal">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bottom Sorting Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => setSortBy("code")}
                className={cn(
                  "px-4 py-2.5 rounded-xl font-extrabold text-xs font-mono transition-all border shadow-sm flex items-center gap-2",
                  sortBy === "code"
                    ? "bg-[#86f5f6]/10 border-[#86f5f6] text-[#86f5f6]"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                )}
              >
                <ArrowUpDown className="w-3.5 h-3.5" /> Sort by Code Letter
              </button>
              <button
                onClick={() => setSortBy("marks")}
                className={cn(
                  "px-4 py-2.5 rounded-xl font-extrabold text-xs font-mono transition-all border shadow-sm flex items-center gap-2",
                  sortBy === "marks"
                    ? "bg-[#86f5f6]/10 border-[#86f5f6] text-[#86f5f6]"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                )}
              >
                <ArrowUpDown className="w-3.5 h-3.5" /> Sort by Marks
              </button>
            </div>

            <span className="text-xs font-mono text-zinc-400">
              Active Panel: <strong className="text-[#86f5f6]">Judge {activeJudgePanel} Tablet</strong>
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
