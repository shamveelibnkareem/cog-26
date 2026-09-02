"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import {
  submitJudgeRawScores,
  updateEventMaxJudges,
  lockJudgeSlot,
  releaseJudgeSlot,
} from "@/lib/supabaseData";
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
  ChevronRight,
  Plus,
  Minus,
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

  // Dynamic max judges count for this event (synced to Supabase)
  const [maxJudges, setMaxJudges] = useState<number>(initialEvent?.max_judges || 3);

  // Locked judge slots across tablets for real-time presence isolation
  const [lockedJudges, setLockedJudges] = useState<number[]>(initialEvent?.locked_judges || []);

  // Active Judge Panel state for this tablet (1, 2, 3, etc.)
  const [activeJudgePanel, setActiveJudgePanel] = useState<number>(1);

  // Gateway Modal State: forces selection before entering scoring grid if not set
  const [showProfileGatewayModal, setShowProfileGatewayModal] = useState<boolean>(false);

  // Check saved judge profile for this event on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedPanelStr = localStorage.getItem(`cognizium_judge_panel_${eventId}`);
      if (savedPanelStr) {
        const savedPanel = parseInt(savedPanelStr, 10);
        if (!isNaN(savedPanel) && savedPanel >= 1) {
          setActiveJudgePanel(savedPanel);
          setShowProfileGatewayModal(false);
          // Lock slot in Supabase for this active session
          lockJudgeSlot(eventId, savedPanel);
        } else {
          setShowProfileGatewayModal(true);
        }
      } else {
        setShowProfileGatewayModal(true);
      }
    }
  }, [eventId]);

  // Clean up lock when unmounting or changing slot
  useEffect(() => {
    return () => {
      if (eventId && activeJudgePanel) {
        releaseJudgeSlot(eventId, activeJudgePanel);
      }
    };
  }, [eventId, activeJudgePanel]);

  // Dynamic Add Judge Slot (Max 5)
  const handleAddJudgeSlot = async () => {
    const nextCount = Math.min(5, maxJudges + 1);
    setMaxJudges(nextCount);
    if (event) {
      setEvent({ ...event, max_judges: nextCount });
    }
    await updateEventMaxJudges(eventId, nextCount);
  };

  // Dynamic Remove Judge Slot (Min 1)
  const handleRemoveJudgeSlot = async () => {
    const nextCount = Math.max(1, maxJudges - 1);
    setMaxJudges(nextCount);
    if (event) {
      setEvent({ ...event, max_judges: nextCount });
    }
    await updateEventMaxJudges(eventId, nextCount);
  };

  // Selecting a profile slot from the Gateway Modal
  const handleSelectProfile = async (panel: number) => {
    // Release previous slot if different
    if (activeJudgePanel && activeJudgePanel !== panel) {
      await releaseJudgeSlot(eventId, activeJudgePanel);
    }

    setActiveJudgePanel(panel);
    await lockJudgeSlot(eventId, panel);

    // Update local state locks
    setLockedJudges((prev) => Array.from(new Set([...prev, panel])));

    if (typeof window !== "undefined") {
      localStorage.setItem(`cognizium_judge_panel_${eventId}`, String(panel));
      localStorage.setItem("cognizium_judge_panel", String(panel));
    }
    setShowProfileGatewayModal(false);
  };

  // Local draft scores for this tablet's active judge panel ONLY: candidateKey -> score (0-100 or "")
  const [panelDraftScores, setPanelDraftScores] = useState<Record<string, number | "">>(() => {
    const initialMap: Record<string, number | ""> = {};
    initialEventCandidates.forEach((cand) => {
      const key = cand.id || cand.candidate_id;
      const panelKey = `mark_judge_1` as keyof EventCandidate;
      const existingScore = cand[panelKey];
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

  // Sync draft score map STRICTLY for current active judge panel (NO fallback to Judge 1!)
  useEffect(() => {
    setEvent(initialEvent);
    setEventCandidates(initialEventCandidates);

    if (initialEvent?.max_judges) {
      setMaxJudges(initialEvent.max_judges);
    }
    if (initialEvent?.locked_judges) {
      setLockedJudges(initialEvent.locked_judges);
    }

    const readOnlyMode =
      initialEvent?.status === "completed" ||
      initialEvent?.status === "PUBLISHED" ||
      initialEvent?.publication_status === "published";

    setIsSubmitted(readOnlyMode);

    setPanelDraftScores(() => {
      const updated: Record<string, number | ""> = {};
      initialEventCandidates.forEach((cand) => {
        const key = cand.id || cand.candidate_id;
        const panelKey = `mark_judge_${activeJudgePanel}` as keyof EventCandidate;
        const panelScore = cand[panelKey];

        // STRICT ISOLATION: ONLY use exact score for activeJudgePanel. Never leak Judge 1 marks!
        updated[key] = typeof panelScore === "number" && !isNaN(panelScore) ? panelScore : "";
      });
      return updated;
    });
  }, [initialEvent, initialEventCandidates, activeJudgePanel]);

  // Helper: Update score input for candidate on this tablet (strictly for activeJudgePanel)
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

  // Helper: Get candidate calculated row average combining DB judge marks with this panel's score
  const getRowFinalMark = (cand: EventCandidate): number | null => {
    const key = cand.id || cand.candidate_id;
    const currentTabletScore = panelDraftScores[key];

    const validMarks: number[] = [];
    for (let p = 1; p <= maxJudges; p++) {
      if (p === activeJudgePanel && typeof currentTabletScore === "number") {
        validMarks.push(currentTabletScore);
      } else {
        const pKey = `mark_judge_${p}` as keyof EventCandidate;
        const dbScore = cand[pKey];
        if (typeof dbScore === "number" && dbScore !== null && !isNaN(dbScore)) {
          validMarks.push(dbScore);
        }
      }
    }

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
      return list.sort((a, b) => {
        const avgA = getRowFinalMark(a) ?? -1;
        const avgB = getRowFinalMark(b) ?? -1;
        return avgB - avgA;
      });
    }
  }, [displayCandidates, panelDraftScores, activeJudgePanel, maxJudges, sortBy]);

  // Submit Final Scores strictly for this Judge Panel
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

  const handleExitOrReleaseSlot = async () => {
    if (eventId && activeJudgePanel) {
      await releaseJudgeSlot(eventId, activeJudgePanel);
    }
    setShowProfileGatewayModal(true);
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
            <span className="text-xs text-zinc-400 font-mono">Loading Scoring Console...</span>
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

      {/* Pre-Evaluation Gateway Modal: Select Your Judge Profile & Dynamic Slots */}
      {showProfileGatewayModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 max-w-xl w-full space-y-6 shadow-2xl relative font-sans">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-900 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#86f5f6]/20 to-[#f5f8a9]/20 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] shadow-lg shadow-[#86f5f6]/10">
                  <UserCheck className="w-6 h-6 text-[#86f5f6]" />
                </div>
                <div>
                  <h2 className="text-2xl font-extrabold text-white tracking-tight">
                    Select Your Judge Profile
                  </h2>
                  <p className="text-xs text-zinc-400 font-mono">
                    Event: <strong className="text-white">{event.name}</strong> ({event.category})
                  </p>
                </div>
              </div>

              {/* Dynamic Add / Remove Judge Slot Controls */}
              <div className="flex items-center gap-2 bg-black border border-zinc-800 p-1.5 rounded-xl font-mono text-xs">
                <span className="text-[11px] text-zinc-400 pl-1 font-bold">Slots: {maxJudges}</span>
                <button
                  onClick={handleRemoveJudgeSlot}
                  disabled={maxJudges <= 1}
                  className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  title="Remove Judge Slot"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleAddJudgeSlot}
                  disabled={maxJudges >= 5}
                  className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 flex items-center justify-center text-[#86f5f6] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  title="Add Judge Slot"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Dynamic Judge Slots */}
            <div className="space-y-3 font-mono max-h-80 overflow-y-auto pr-1">
              {Array.from({ length: maxJudges }, (_, i) => i + 1).map((panel) => {
                const panelKey = `mark_judge_${panel}` as keyof EventCandidate;
                const hasRecordedMarks = eventCandidates.some(
                  (c) => typeof c[panelKey] === "number" && c[panelKey] !== null
                );
                const isLockedOtherDevice = lockedJudges.includes(panel) && activeJudgePanel !== panel;
                const isCurrentActive = activeJudgePanel === panel && !showProfileGatewayModal;

                return (
                  <button
                    key={panel}
                    onClick={() => handleSelectProfile(panel)}
                    disabled={isLockedOtherDevice}
                    className={cn(
                      "w-full p-4 rounded-2xl border transition-all flex items-center justify-between group text-left shadow-md",
                      isLockedOtherDevice
                        ? "bg-zinc-900/40 border-zinc-800/60 opacity-60 cursor-not-allowed text-zinc-500"
                        : isCurrentActive
                        ? "border-[#86f5f6] bg-[#86f5f6]/5 text-white"
                        : "bg-black border-zinc-800 text-zinc-300 hover:border-[#86f5f6]/60 hover:bg-zinc-900/60 cursor-pointer"
                    )}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm border font-mono",
                        isLockedOtherDevice
                          ? "bg-zinc-900 text-zinc-600 border-zinc-800"
                          : hasRecordedMarks
                          ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                          : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                      )}>
                        J{panel}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-white text-base">Judge {panel} Panel</h4>
                        <p className="text-[11px] text-zinc-400">
                          {isLockedOtherDevice
                            ? "Active session on another tablet"
                            : hasRecordedMarks
                            ? "Scores active in database"
                            : "Ready for evaluation"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border font-mono",
                        isLockedOtherDevice
                          ? "bg-red-500/15 text-red-400 border-red-500/30"
                          : hasRecordedMarks
                          ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                          : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                      )}>
                        {isLockedOtherDevice
                          ? "In Use (Locked)"
                          : hasRecordedMarks
                          ? "Marks Recorded"
                          : "Available"}
                      </span>
                      {!isLockedOtherDevice && (
                        <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Final Submission Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 max-w-2xl w-full space-y-6 shadow-2xl font-sans">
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
                You are submitting marks as <strong className="text-[#86f5f6]">Judge {activeJudgePanel}</strong>. Your scores will update your column independently in the database.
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
            onClick={async () => {
              if (eventId && activeJudgePanel) {
                await releaseJudgeSlot(eventId, activeJudgePanel);
              }
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-400 hover:text-[#86f5f6] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Events
          </Link>

          <div className="flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#86f5f6]" /> Blind Judging Active • {isGroupEvent ? "Group Entries" : "Participant Codes"}
            </span>

            {/* Active Profile Slot Badge */}
            <span className="px-3 py-1.5 rounded-lg text-xs font-mono font-extrabold bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-indigo-400" /> Role: Judge {activeJudgePanel} Panel
            </span>

            {!isSubmitted && (
              <button
                onClick={handleExitOrReleaseSlot}
                className="text-xs text-zinc-400 hover:text-white font-mono underline ml-1 cursor-pointer"
                title="Change Judge Profile Slot"
              >
                Change Slot
              </button>
            )}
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

        {/* Scoring Table Section strictly for activeJudgePanel */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800/80 space-y-6 shadow-2xl">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-800/60">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2 font-mono">
                Judge {activeJudgePanel} Mark Entry
              </h2>
              <p className="text-xs text-zinc-400 font-mono mt-0.5">
                Input your marks (0 - 100). Strictly updating Judge {activeJudgePanel} column in real-time.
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

                      {/* Targeted Input Column strictly for active judge panel */}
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
              Active Role: <strong className="text-[#86f5f6]">Judge {activeJudgePanel} Tablet</strong>
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
