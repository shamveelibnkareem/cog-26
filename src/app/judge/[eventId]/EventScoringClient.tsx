"use client";

import { useState, useEffect, useMemo, useCallback, useRef, memo } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import {
  submitJudgeRawScores,
  lockJudgeSlot,
  releaseJudgeSlot,
  subscribeToEventJudgeUpdates,
  subscribeToRegistrations,
  generateCodeLetters,
} from "@/lib/supabaseData";
import { createClient } from "@/lib/supabase/client";
import { setJudgeSlotStatusAction, getEventJudgeSubmissionStatusAction } from "@/app/actions/judgeActions";
import { updateEventConfigAction } from "@/app/actions/adminActions";
import {
  ArrowLeft,
  CheckCircle2,
  Send,
  ClipboardCheck,
  Lock,
  ShieldCheck,
  AlertTriangle,
  X,
  UserCheck,
  ArrowUpDown,
  ChevronRight,
  Unlock,
  Eye,
  MessageSquare,
  Minus,
  Plus,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export function normalizeSecretCode(code?: string | null): string {
  return (code || "").replace(/^Code\s*/i, "").trim().toUpperCase();
}

export function compareSecretCodes(a?: string | null, b?: string | null): number {
  const cleanA = normalizeSecretCode(a);
  const cleanB = normalizeSecretCode(b);
  if (cleanA.length !== cleanB.length) {
    return cleanA.length - cleanB.length;
  }
  return cleanA.localeCompare(cleanB);
}

interface CandidateScoringRowProps {
  cand: EventCandidate;
  scoreVal: number | "";
  isSubmitted: boolean;
  onScoreChange: (cand: EventCandidate, val: string) => void;
  isGroupEvent: boolean;
  isAbsent: boolean;
}

const CandidateScoringRow = memo(function CandidateScoringRow({
  cand,
  scoreVal,
  isSubmitted,
  onScoreChange,
  isGroupEvent,
  isAbsent,
}: CandidateScoringRowProps) {
  const chestNo = cand.chest_number || (isGroupEvent ? "Group" : "COG4011");
  const rawCode = cand.secret_code || "A";
  const codeLetter = normalizeSecretCode(rawCode) || "A";

  return (
    <tr
      className={cn(
        "transition-colors",
        isAbsent
          ? "opacity-50 grayscale bg-zinc-950/40 hover:bg-zinc-950/60"
          : "hover:bg-zinc-900/40"
      )}
    >
      {/* Chest # */}
      <td className="py-4 px-4 sm:px-6 font-bold text-white font-mono">
        <div className="flex items-center gap-2">
          <span>{chestNo}</span>
          {isAbsent && (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase tracking-wider">
              Absent
            </span>
          )}
        </div>
      </td>

      {/* Code Letter Pill */}
      <td className="py-4 px-4 text-center">
        <span
          className={cn(
            "inline-block px-4 py-1.5 rounded-xl border font-black text-sm shadow-inner min-w-[56px] font-mono",
            isAbsent
              ? "border-zinc-800 bg-zinc-900/50 text-zinc-500"
              : "border-zinc-700 bg-zinc-900 text-white"
          )}
        >
          {codeLetter}
        </span>
      </td>

      {/* Targeted Input Column strictly for active judge panel */}
      <td className="py-3 px-4 text-center bg-indigo-500/5 border-x border-zinc-800/80">
        {isAbsent ? (
          <div className="flex items-center justify-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30 select-none shadow-sm">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              ABSENT - Not Checked In
            </span>
          </div>
        ) : (
          <input
            type="number"
            min="0"
            max="100"
            step="any"
            placeholder="0-100"
            value={scoreVal}
            onChange={(e) => onScoreChange(cand, e.target.value)}
            disabled={isSubmitted || isAbsent}
            readOnly={isSubmitted || isAbsent}
            className={cn(
              "w-24 sm:w-32 px-3 py-2.5 rounded-xl border text-center font-mono font-bold text-base transition-all shadow-inner mx-auto block",
              isSubmitted || isAbsent
                ? "bg-zinc-900/90 border-zinc-800 text-zinc-400 opacity-60 cursor-not-allowed select-none"
                : "bg-black border-zinc-800 text-white focus:outline-none focus:border-[#86f5f6] focus:ring-1 focus:ring-[#86f5f6]"
            )}
          />
        )}
      </td>
    </tr>
  );
});

interface EventScoringClientProps {
  eventId: string;
  initialEvent: CompetitionEvent | null;
  initialEventCandidates: EventCandidate[];
  initialJudgePanel?: number;
  initialAttendanceFinalized?: boolean;
  initialAbsentCandidateIds?: string[];
}

export function EventScoringClient({
  eventId,
  initialEvent,
  initialEventCandidates,
  initialJudgePanel,
  initialAttendanceFinalized,
  initialAbsentCandidateIds,
}: EventScoringClientProps) {
  const [event, setEvent] = useState<CompetitionEvent | null>(initialEvent);
  const [eventCandidates, setEventCandidates] = useState<EventCandidate[]>(initialEventCandidates);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAttendanceFinalized, setIsAttendanceFinalized] = useState<boolean>(
    initialAttendanceFinalized ?? false
  );
  const [absentCandidateIds, setAbsentCandidateIds] = useState<string[]>(
    initialAbsentCandidateIds ?? []
  );

  // Strictly derived from real-time event.max_judges (clamped 1 to 3)
  const maxJudges = Math.max(1, Math.min(3, Number(event?.max_judges) || 1));

  // State for updating panels in gateway modal
  const [isUpdatingPanels, setIsUpdatingPanels] = useState<boolean>(false);

  // Quick increment/decrement handler for judge panel allocation (strictly bounded 1 to 3)
  const handleUpdateMaxJudges = async (newCount: number) => {
    if (!event || isUpdatingPanels) return;
    const clamped = Math.max(1, Math.min(3, Math.round(newCount) || 1));
    if (clamped === maxJudges) return;

    setIsUpdatingPanels(true);

    // Optimistic UI update: immediately reflects the new panel count and renders/removes slots
    setEvent((prev) => (prev ? { ...prev, max_judges: clamped } : prev));

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("events")
        .update({ max_judges: clamped })
        .eq("id", event.id);

      if (error) {
        console.warn("Direct update failed, falling back to server action:", error);
        const res = await updateEventConfigAction(event.id, { max_judges: clamped });
        if (!res.success) {
          throw new Error(res.error || "Failed to update max judges");
        }
      } else {
        updateEventConfigAction(event.id, { max_judges: clamped }).catch(console.error);
      }
    } catch (err) {
      console.error("Failed to update max judges:", err);
    } finally {
      setIsUpdatingPanels(false);
    }
  };

  // Locked judge slots across tablets for real-time presence isolation
  const [lockedJudges, setLockedJudges] = useState<number[]>(initialEvent?.locked_judges || []);

  // Active Judge Panel state for this tablet (1, 2, or 3) - eager initialization from URL/localStorage
  const [activeJudgePanel, setActiveJudgePanel] = useState<number>(() => {
    if (typeof initialJudgePanel === "number" && initialJudgePanel >= 1 && initialJudgePanel <= 3) {
      return initialJudgePanel;
    }
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const q = urlParams.get("panel");
      const saved = q || localStorage.getItem(`cognizium_judge_panel_${eventId}`);
      if (saved) {
        const p = parseInt(saved, 10);
        if (!isNaN(p) && p >= 1 && p <= 3) return p;
      }
    }
    return 1;
  });

  const pKey = String(activeJudgePanel);
  const initialPanelStatus = (
    initialEvent?.judge_status?.[pKey]?.status ||
    (initialEvent as any)?.[`j${activeJudgePanel}_status`] ||
    (initialEvent as any)?.[`judge_${activeJudgePanel}_status`]
  )?.toString().toLowerCase().trim();

  const hasInitialMarksForActivePanel = initialEventCandidates.some((c) => {
    const m = (c as any)[`mark_judge_${activeJudgePanel}`];
    return typeof m === "number" && !isNaN(m);
  });

  const initStatusLower = (initialEvent?.status || "").toLowerCase().trim();
  const initPubLower = (initialEvent?.publication_status || "").toLowerCase().trim();
  const isInitialEventTerminal =
    initStatusLower === "completed" ||
    initStatusLower === "published" ||
    initStatusLower === "submitted" ||
    initStatusLower === "pending_admin_approval" ||
    initPubLower === "submitted" ||
    initPubLower === "published";

  const initialReadOnly =
    initialPanelStatus === "submitted" ||
    initialPanelStatus === "closed" ||
    initialPanelStatus === "completed" ||
    (hasInitialMarksForActivePanel && initialPanelStatus !== "evaluating") ||
    (isInitialEventTerminal && initialPanelStatus !== "evaluating");

  const [isSubmitted, setIsSubmitted] = useState<boolean>(Boolean(initialReadOnly));

  // Helper to extract existing or draft remark for a specific judge panel
  const getInitialRemarksForPanel = useCallback((panelNum: number) => {
    const key = String(panelNum);
    const existing =
      event?.judge_status?.[key]?.remarks ||
      initialEvent?.judge_status?.[key]?.remarks ||
      (event as any)?.[`j${panelNum}_remarks`] ||
      (event as any)?.[`judge_${panelNum}_remarks`] ||
      (initialEvent as any)?.[`j${panelNum}_remarks`] ||
      (initialEvent as any)?.[`judge_${panelNum}_remarks`];
    if (existing && typeof existing === "string" && existing.trim().length > 0) {
      return existing.trim();
    }
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(`cognizium_draft_remarks_${eventId}_panel_${panelNum}`);
        if (cached && cached.trim().length > 0) return cached;
      } catch {}
    }
    return "";
  }, [event, initialEvent, eventId]);

  const [overallRemarks, setOverallRemarks] = useState<string>(() => {
    return getInitialRemarksForPanel(activeJudgePanel);
  });

  // Authoritative check if active panel has persisted candidate marks in the database
  const hasCandidateMarksForActivePanel = useMemo(() => {
    return eventCandidates.some((c) => {
      const m = (c as any)[`mark_judge_${activeJudgePanel}`];
      return typeof m === "number" && !isNaN(m);
    });
  }, [eventCandidates, activeJudgePanel]);

  // Authoritative read-only determination for current active judge
  const isCurrentJudgeSubmitted = useMemo(() => {
    // 1. If local isSubmitted is true, strictly enforce Read-Only
    if (isSubmitted) return true;

    // 2. Explicit specific judge flag check (e.g. j1_status === 'SUBMITTED' or judge_1_status)
    const specificFlag = (
      (event as any)?.[`j${activeJudgePanel}_status`] ??
      (event as any)?.[`judge_${activeJudgePanel}_status`] ??
      (initialEvent as any)?.[`j${activeJudgePanel}_status`] ??
      (initialEvent as any)?.[`judge_${activeJudgePanel}_status`]
    )?.toString().toLowerCase().trim();

    if (specificFlag === "submitted" || specificFlag === "completed" || specificFlag === "closed") {
      return true;
    }

    // 3. Panel status in judge_status dictionary
    const curPanelStatus = (event?.judge_status?.[String(activeJudgePanel)]?.status || "").toLowerCase().trim();
    const initPanelStatus = (initialEvent?.judge_status?.[String(activeJudgePanel)]?.status || "").toLowerCase().trim();
    const effectivePanelStatus = curPanelStatus || initPanelStatus;

    if (effectivePanelStatus === "submitted" || effectivePanelStatus === "closed" || effectivePanelStatus === "completed") {
      return true;
    }

    // 4. Active evaluation state: if slot is evaluating, ready, or available, it is NOT read-only
    if (effectivePanelStatus === "evaluating" || effectivePanelStatus === "ready" || effectivePanelStatus === "available") {
      return false;
    }

    // 5. Terminal event status checks (using live event state when present)
    const effectiveEvtStatus = (event?.status ?? initialEvent?.status ?? "").toLowerCase().trim();
    const effectivePubStatus = (event?.publication_status ?? initialEvent?.publication_status ?? "").toLowerCase().trim();

    if (
      effectiveEvtStatus === "completed" ||
      effectiveEvtStatus === "published" ||
      effectivePubStatus === "published"
    ) {
      return true;
    }

    // 6. Existing marks for this panel
    if (hasCandidateMarksForActivePanel && effectivePanelStatus !== "evaluating") {
      return true;
    }

    return isSubmitted;
  }, [
    isSubmitted,
    event?.status,
    event?.publication_status,
    event?.judge_status,
    initialEvent?.status,
    initialEvent?.publication_status,
    initialEvent?.judge_status,
    activeJudgePanel,
    hasCandidateMarksForActivePanel,
  ]);

  // Keep overallRemarks in sync when active judge panel changes or event data updates
  useEffect(() => {
    const remark = getInitialRemarksForPanel(activeJudgePanel);
    setOverallRemarks(remark);
  }, [activeJudgePanel, getInitialRemarksForPanel]);

  const handleRemarksChange = (val: string) => {
    if (isCurrentJudgeSubmitted || isSubmitted) return;
    setOverallRemarks(val);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(`cognizium_draft_remarks_${eventId}_panel_${activeJudgePanel}`, val);
      } catch {}
    }
  };

  // Fetch Authoritative Submission Status from database on mount
  useEffect(() => {
    let isMounted = true;

    async function verifySubmissionStatus() {
      try {
        const res = await getEventJudgeSubmissionStatusAction(eventId, activeJudgePanel);
        if (!isMounted) return;

        if (res.success) {
          setIsSubmitted(Boolean(res.isSubmitted));

          if (res.event) {
            setEvent((prev) => {
              if (!prev) return res.event;
              return {
                ...prev,
                status: res.event.status || prev.status,
                publication_status: res.event.publication_status || prev.publication_status,
                judge_status: {
                  ...(prev.judge_status || {}),
                  ...(res.event.judge_status || {}),
                },
                locked_judges: res.event.locked_judges || prev.locked_judges,
              };
            });

            const serverRemark =
              res.event.judge_status?.[String(activeJudgePanel)]?.remarks ||
              res.event[`j${activeJudgePanel}_remarks`] ||
              res.event[`judge_${activeJudgePanel}_remarks`];
            if (serverRemark && typeof serverRemark === "string") {
              setOverallRemarks(serverRemark.trim());
            }
          }

          const remoteCandidates = res.candidates;
          if (remoteCandidates && remoteCandidates.length > 0) {
            setEventCandidates((prev) => {
              const freshMap = new Map(remoteCandidates.map((c: any) => [c.id || c.candidate_id, c]));
              return prev.map((old) => {
                const key = old.id || old.candidate_id;
                const fresh = freshMap.get(key);
                if (fresh) {
                  return {
                    ...old,
                    mark_judge_1: fresh.mark_judge_1 ?? old.mark_judge_1,
                    mark_judge_2: fresh.mark_judge_2 ?? old.mark_judge_2,
                    mark_judge_3: fresh.mark_judge_3 ?? old.mark_judge_3,
                  };
                }
                return old;
              });
            });
          }
        }
      } catch (err) {
        console.warn("Failed to check authoritative submission status on mount:", err);
      }
    }

    verifySubmissionStatus();

    return () => {
      isMounted = false;
    };
  }, [eventId, activeJudgePanel]);

  // Gateway Modal State: forces selection before entering scoring grid if not set
  const [showProfileGatewayModal, setShowProfileGatewayModal] = useState<boolean>(false);

  // Guard to ensure mount slot claim only executes once per eventId
  const hasClaimedSlotOnMountRef = useRef<boolean>(false);

  // Check saved judge profile for this event on mount
  useEffect(() => {
    if (hasClaimedSlotOnMountRef.current) return;
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const queryPanel = urlParams.get("panel");
      const savedPanelStr =
        (typeof initialJudgePanel === "number" ? String(initialJudgePanel) : null) ||
        queryPanel ||
        localStorage.getItem(`cognizium_judge_panel_${eventId}`);

      if (savedPanelStr) {
        const savedPanel = parseInt(savedPanelStr, 10);
        if (!isNaN(savedPanel) && savedPanel >= 1 && savedPanel <= 3) {
          const slotStatus = (
            event?.judge_status?.[String(savedPanel)]?.status ??
            initialEvent?.judge_status?.[String(savedPanel)]?.status ??
            (initialEvent as any)?.[`j${savedPanel}_status`]
          )?.toString().toLowerCase().trim();

          const isSlotLocked = event?.locked_judges?.includes(savedPanel) ?? initialEvent?.locked_judges?.includes(savedPanel);
          const hasSavedPanelMarks = initialEventCandidates.some((c) => {
            const m = (c as any)[`mark_judge_${savedPanel}`];
            return typeof m === "number" && !isNaN(m);
          });

          // If slot is closed by admin, open gateway modal
          if (slotStatus === "closed") {
            setShowProfileGatewayModal(true);
            return;
          }

          // If opening without explicit query param or initialJudgePanel and slot is evaluating by another device
          if (!queryPanel && !initialJudgePanel && (slotStatus === "evaluating" || isSlotLocked)) {
            setShowProfileGatewayModal(true);
            return;
          }

          hasClaimedSlotOnMountRef.current = true;
          setActiveJudgePanel(savedPanel);
          setShowProfileGatewayModal(false);

          const curEvtStatus = (event?.status || initialEvent?.status || "").toLowerCase().trim();
          const curPubStatus = (event?.publication_status || initialEvent?.publication_status || "").toLowerCase().trim();
          const isEventCompleted =
            curEvtStatus === "completed" ||
            curEvtStatus === "published" ||
            curEvtStatus === "submitted" ||
            curEvtStatus === "pending_admin_approval" ||
            curPubStatus === "submitted" ||
            curPubStatus === "published" ||
            curPubStatus === "under_review";

          // CRITICAL: If event is completed, slot is already submitted, or has marks, strictly preserve Read-Only!
          // NEVER overwrite a submitted slot or completed event with 'evaluating' on re-mount or route transition!
          if (
            slotStatus === "submitted" ||
            slotStatus === "completed" ||
            (isEventCompleted && slotStatus !== "evaluating") ||
            (hasSavedPanelMarks && slotStatus !== "evaluating")
          ) {
            setIsSubmitted(true);
          } else if (slotStatus === "evaluating") {
            setIsSubmitted(false);
          } else {
            // Instant claim slot in Supabase for this active session via Server Action ONLY IF NOT SUBMITTED
            setJudgeSlotStatusAction(eventId, savedPanel, "evaluating").catch(() => {
              lockJudgeSlot(eventId, savedPanel);
            });
          }
        } else {
          setShowProfileGatewayModal(true);
        }
      } else {
        setShowProfileGatewayModal(true);
      }
    }
  }, [eventId, initialJudgePanel, isSubmitted, isCurrentJudgeSubmitted]);

  // Real-time synchronization of event configuration and judge presence
  useEffect(() => {
    if (!eventId) return;

    const unsubscribe = subscribeToEventJudgeUpdates(eventId, (updatedEvt) => {
      setEvent((prev) => {
        if (!prev) return updatedEvt;
        // Avoid state update if nothing meaningful changed to prevent re-render flashing
        const isSameStatus = prev.status === updatedEvt.status && prev.publication_status === updatedEvt.publication_status;
        const isSameMaxJudges = prev.max_judges === updatedEvt.max_judges;
        const isSameJudgeStatus = JSON.stringify(prev.judge_status) === JSON.stringify(updatedEvt.judge_status);
        const isSameLocks = JSON.stringify(prev.locked_judges) === JSON.stringify(updatedEvt.locked_judges);
        if (isSameStatus && isSameMaxJudges && isSameJudgeStatus && isSameLocks) {
          return prev;
        }
        return { ...prev, ...updatedEvt };
      });

      if (Array.isArray(updatedEvt.locked_judges)) {
        setLockedJudges((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(updatedEvt.locked_judges)) return prev;
          return updatedEvt.locked_judges;
        });
      }
      // Dynamically react to current judge's status in updatedEvt
      const currentPanelStatus = updatedEvt.judge_status?.[String(activeJudgePanel)]?.status;
      const currentEvtStatus = (updatedEvt.status || "").toLowerCase().trim();
      if (currentPanelStatus === "submitted") {
        setIsSubmitted(true);
      } else if (
        currentPanelStatus === "evaluating" ||
        currentPanelStatus === "available" ||
        currentPanelStatus === "ready" ||
        currentEvtStatus === "live" ||
        currentEvtStatus === "pending"
      ) {
        // Explicitly unlock scoring when slot or event is reset/unlocked by Admin
        setIsSubmitted(false);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [eventId, activeJudgePanel]);

  // Real-time synchronization of candidates (checkin status, attendance) and attendance finalization
  useEffect(() => {
    if (!eventId) return;

    // 1. Live subscription to event_candidates table updates (checkin_status, status changes)
    const unsubscribeCandidates = subscribeToRegistrations(
      (newCand) => {
        if (newCand.event_id !== eventId) return;
        setEventCandidates((prev) => {
          const exists = prev.some((c) => c.id === newCand.id || (c.event_id === newCand.event_id && c.candidate_id === newCand.candidate_id));
          if (exists) {
            return prev.map((c) => (c.id === newCand.id || (c.event_id === newCand.event_id && c.candidate_id === newCand.candidate_id) ? { ...c, ...newCand } : c));
          }
          return [...prev, newCand];
        });
      },
      (deletedId) => {
        setEventCandidates((prev) => prev.filter((c) => c.id !== deletedId));
      },
      (updatedCand) => {
        if (updatedCand.event_id !== eventId) return;
        setEventCandidates((prev) =>
          prev.map((c) => (c.id === updatedCand.id || (c.event_id === updatedCand.event_id && c.candidate_id === updatedCand.candidate_id) ? { ...c, ...updatedCand } : c))
        );
      }
    );

    // 2. Live subscription to broadcast channel for attendance_finalized & candidate check-in
    const supabase = createClient();
    const broadcastChannel = supabase
      .channel(`judge-attendance-sync-${eventId}`)
      .on("broadcast", { event: "attendance_finalized" }, (payload: any) => {
        if (payload?.payload?.eventId === eventId) {
          setIsAttendanceFinalized(true);
          if (Array.isArray(payload.payload.absent_candidate_ids)) {
            setAbsentCandidateIds(payload.payload.absent_candidate_ids);
          }
        }
      })
      .subscribe();

    const checkinSyncChannel = supabase
      .channel(`event-checkin-sync-${eventId}`)
      .on("broadcast", { event: "candidate_checked_in" }, (payload: any) => {
        const data = payload?.payload;
        if (data && data.eventId === eventId) {
          setEventCandidates((prev) =>
            prev.map((c) => {
              if (c.candidate_id === data.candidateId || c.id === data.registrationId) {
                return {
                  ...c,
                  checkin_status: data.status,
                  checked_in_at: data.checked_in_at,
                  secret_code: data.secret_code,
                };
              }
              return c;
            })
          );
        }
      })
      .subscribe();

    return () => {
      unsubscribeCandidates();
      supabase.removeChannel(broadcastChannel);
      supabase.removeChannel(checkinSyncChannel);
    };
  }, [eventId]);

  // Clean up lock when unmounting or leaving if not yet submitted
  useEffect(() => {
    return () => {
      if (eventId && activeJudgePanel && !isSubmitted) {
        releaseJudgeSlot(eventId, activeJudgePanel);
      }
    };
  }, [eventId, activeJudgePanel, isSubmitted]);



  // Selecting a profile slot from the Gateway Modal
  const handleSelectProfile = async (panel: number) => {
    const slotKey = String(panel);
    const statusEntry = event?.judge_status?.[slotKey] ?? initialEvent?.judge_status?.[slotKey];
    const isLocked = lockedJudges.includes(panel);
    const hasPanelMarks = initialEventCandidates.some((c) => {
      const m = (c as any)[`mark_judge_${panel}`];
      return typeof m === "number" && !isNaN(m) && m > 0;
    });

    if (statusEntry?.status === "closed") {
      alert(`Judge ${panel} has been closed by the administration.`);
      return;
    }

    const isEventCompleted =
      event?.status === "completed" ||
      event?.status === "PUBLISHED" ||
      event?.status === "SUBMITTED" ||
      event?.publication_status === "published" ||
      initialEvent?.status === "completed" ||
      initialEvent?.status === "PUBLISHED" ||
      initialEvent?.status === "SUBMITTED" ||
      initialEvent?.publication_status === "published";

    // REVIEW NAVIGATION: If event is completed, slot is already submitted, or has marks, open directly in Read-Only review mode!
    if (isEventCompleted || statusEntry?.status === "submitted" || (hasPanelMarks && statusEntry?.status !== "evaluating")) {
      setActiveJudgePanel(panel);
      setIsSubmitted(true);
      if (typeof window !== "undefined") {
        localStorage.setItem(`cognizium_judge_panel_${eventId}`, String(panel));
        localStorage.setItem("cognizium_judge_panel", String(panel));
      }
      setShowProfileGatewayModal(false);
      return;
    }

    if (statusEntry?.status === "evaluating" || isLocked) {
      alert(`Judge ${panel} is already claimed by another device. Please select an available slot.`);
      return;
    }

    // Release previous slot if different
    if (activeJudgePanel && activeJudgePanel !== panel && !isSubmitted) {
      await releaseJudgeSlot(eventId, activeJudgePanel);
    }

    setIsSubmitted(false);
    setActiveJudgePanel(panel);
    setLockedJudges((prev) => Array.from(new Set([...prev, panel])));

    // INSTANT CLAIM: Immediately call Server Action with Service Role Key to lock globally
    try {
      await setJudgeSlotStatusAction(eventId, panel, "evaluating");
    } catch {
      await lockJudgeSlot(eventId, panel);
    }

    if (typeof window !== "undefined") {
      localStorage.setItem(`cognizium_judge_panel_${eventId}`, String(panel));
      localStorage.setItem("cognizium_judge_panel", String(panel));
    }
    setShowProfileGatewayModal(false);
  };

  // Set of candidate keys that have unsubmitted in-flight edits on this tablet
  const locallyEditedKeysRef = useRef<Set<string>>(new Set());

  // Track the active judge panel for which local in-flight edits are valid
  const activePanelRef = useRef<number>(activeJudgePanel);

  // Local draft scores strictly for this tablet's active judge panel: candidateKey -> score (0-100 or "")
  const [panelDraftScores, setPanelDraftScores] = useState<Record<string, number | "">>(() => {
    let localDrafts: Record<string, number | ""> = {};
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(`cognizium_draft_${eventId}_panel_${activeJudgePanel}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed === "object") localDrafts = parsed;
        }
      } catch {}
    }
    const initialMap: Record<string, number | ""> = {};
    const panelKey = `mark_judge_${activeJudgePanel}` as keyof EventCandidate;
    initialEventCandidates.forEach((cand) => {
      const key = cand.id || cand.candidate_id;
      if (localDrafts[key] !== undefined && localDrafts[key] !== "") {
        initialMap[key] = localDrafts[key];
        return;
      }
      const existingScore = cand[panelKey];
      initialMap[key] = typeof existingScore === "number" && !isNaN(existingScore) ? existingScore : "";
    });
    return initialMap;
  });

  const panelDraftScoresRef = useRef<Record<string, number | "">>(panelDraftScores);
  useEffect(() => {
    panelDraftScoresRef.current = panelDraftScores;
  }, [panelDraftScores]);

  // Sort criteria state: "code" | "marks"
  const [sortBy, setSortBy] = useState<"code" | "marks">("code");
  // Frozen snapshot of scores for sorting so typing never shuffles rows under user's fingers
  const [sortSnapshotScores, setSortSnapshotScores] = useState<Record<string, number | "">>(panelDraftScores);

  const handleSetSortBy = useCallback((type: "code" | "marks") => {
    setSortBy(type);
    if (type === "marks") {
      setSortSnapshotScores({ ...panelDraftScoresRef.current });
    }
  }, []);

  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [showSuccessToast, setShowSuccessToast] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const isGroupEvent = event?.event_type === "Group" || event?.is_group_event === true;

  // Strict absentee check helper
  const checkIsAbsent = useCallback(
    (cand: EventCandidate) => {
      // 1. Explicit status flag on candidate
      if (cand.status === "ABSENT" || cand.status === "absent") return true;
      if (cand.checkin_status === "absent") return true;

      // 2. Candidate ID matches finalized absent list
      const candId = cand.candidate_id || cand.id;
      if (absentCandidateIds.includes(cand.id) || (candId && absentCandidateIds.includes(candId))) {
        return true;
      }

      // 3. For group events, check if all members are absent
      if (isGroupEvent && (cand as any).member_ids?.length > 0) {
        const memberIds: string[] = (cand as any).member_ids;
        const allMembersAbsent = memberIds.every((mId) => {
          const mCand = eventCandidates.find((c) => c.id === mId || c.candidate_id === mId);
          if (!mCand) return false;
          return (
            mCand.status === "ABSENT" ||
            mCand.status === "absent" ||
            mCand.checkin_status === "absent" ||
            absentCandidateIds.includes(mCand.id) ||
            absentCandidateIds.includes(mCand.candidate_id) ||
            (isAttendanceFinalized && mCand.checkin_status !== "checked_in")
          );
        });
        if (allMembersAbsent) return true;
      }

      // 4. If attendance is finalized at invigilator desk, unverified candidates are absent
      if (isAttendanceFinalized && cand.checkin_status !== "checked_in") {
        return true;
      }

      return false;
    },
    [absentCandidateIds, isAttendanceFinalized, isGroupEvent, eventCandidates]
  );

  // Assign distinct Code Letters per sub-group chunk for Group Events and Individual Events
  const candidatesWithCodeLetters = useMemo(() => {
    return generateCodeLetters(eventCandidates, event);
  }, [eventCandidates, event]);

  // Group candidates into distinct sub-groups if Group Event
  const displayCandidates = useMemo(() => {
    if (!isGroupEvent) return candidatesWithCodeLetters;

    const groupMap = new Map<string, EventCandidate & { member_count: number; member_ids: string[] }>();

    candidatesWithCodeLetters.forEach((cand) => {
      // Key by distinct sub-group Code Letter (e.g. "Code A", "Code B", "Code C") or team_name
      const groupKey = (cand.secret_code ? normalizeSecretCode(cand.secret_code) : cand.team_name) || "Group";
      const existing = groupMap.get(groupKey);
      if (!existing) {
        groupMap.set(groupKey, {
          ...cand,
          chest_number: cand.chest_number || "Group",
          member_count: 1,
          member_ids: [cand.id, cand.candidate_id].filter(Boolean),
        });
      } else {
        existing.member_count += 1;
        if (cand.id) existing.member_ids.push(cand.id);
        if (cand.candidate_id) existing.member_ids.push(cand.candidate_id);
      }
    });

    return Array.from(groupMap.values());
  }, [candidatesWithCodeLetters, isGroupEvent]);

  // Load draft score map when activeJudgePanel changes WITHOUT wiping active edits of the same panel
  useEffect(() => {
    const isPanelSwitch = activePanelRef.current !== activeJudgePanel;
    if (isPanelSwitch) {
      // Panel switched (e.g. J1 -> J2): completely clear in-flight edits from prior judge
      locallyEditedKeysRef.current.clear();
      activePanelRef.current = activeJudgePanel;
    }

    let localDrafts: Record<string, number | ""> = {};
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(`cognizium_draft_${eventId}_panel_${activeJudgePanel}`);
        if (saved) localDrafts = JSON.parse(saved);
      } catch {}
    }

    setPanelDraftScores((current) => {
      const merged: Record<string, number | ""> = {};
      const panelKey = `mark_judge_${activeJudgePanel}` as keyof EventCandidate;

      initialEventCandidates.forEach((cand) => {
        const key = cand.id || cand.candidate_id;
        // Priority 1: User's active in-memory edit (strictly on the SAME panel, never carried over across panels)
        if (!isPanelSwitch && locallyEditedKeysRef.current.has(key) && current[key] !== undefined) {
          merged[key] = current[key];
          return;
        }
        // Priority 2: Cached local draft in localStorage for this panel
        if (localDrafts[key] !== undefined && localDrafts[key] !== "") {
          merged[key] = localDrafts[key];
          return;
        }
        // Priority 3: Remote persisted score strictly for this active judge panel (never fallback to other panels' current scores)
        const remoteScore = cand[panelKey];
        merged[key] = typeof remoteScore === "number" && !isNaN(remoteScore) ? remoteScore : "";
      });

      return merged;
    });

    if (isPanelSwitch) {
      setSortSnapshotScores((prev) => {
        const next: Record<string, number | ""> = {};
        const panelKey = `mark_judge_${activeJudgePanel}` as keyof EventCandidate;
        initialEventCandidates.forEach((cand) => {
          const key = cand.id || cand.candidate_id;
          const remoteScore = cand[panelKey];
          next[key] = typeof remoteScore === "number" && !isNaN(remoteScore) ? remoteScore : (localDrafts[key] ?? "");
        });
        return next;
      });
    }
  }, [activeJudgePanel, eventId, initialEventCandidates]);

  // Synchronize candidate list state from background updates
  useEffect(() => {
    setEventCandidates(initialEventCandidates);
  }, [initialEventCandidates]);

  // Helper: Update score input for candidate on this tablet (strictly for activeJudgePanel)
  const handleScoreChange = useCallback(
    (cand: EventCandidate, valueStr: string) => {
      if (isCurrentJudgeSubmitted) return;
      if (checkIsAbsent(cand)) return;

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

      candKeys.forEach((key: string) => {
        locallyEditedKeysRef.current.add(key);
      });

      setPanelDraftScores((prev) => {
        const next = { ...prev };
        candKeys.forEach((key: string) => {
          next[key] = numVal;
        });

        // Persist local draft state to localStorage for fail-safe protection
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(
              `cognizium_draft_${eventId}_panel_${activeJudgePanel}`,
              JSON.stringify(next)
            );
          } catch {}
        }

        return next;
      });
    },
    [isCurrentJudgeSubmitted, checkIsAbsent, isGroupEvent, eventId, activeJudgePanel]
  );

  // Sort display candidates by Code Letter or Entered Marks (using stable snapshot)
  const sortedDisplayCandidates = useMemo(() => {
    const list = [...displayCandidates];
    if (sortBy === "code") {
      return list.sort((a, b) => compareSecretCodes(a.secret_code, b.secret_code));
    } else {
      // Sort by snapshot scores so typing does not re-order rows while typing
      return list.sort((a, b) => {
        const keyA = a.id || a.candidate_id;
        const keyB = b.id || b.candidate_id;
        const scoreA = typeof sortSnapshotScores[keyA] === "number" ? (sortSnapshotScores[keyA] as number) : -1;
        const scoreB = typeof sortSnapshotScores[keyB] === "number" ? (sortSnapshotScores[keyB] as number) : -1;
        return scoreB - scoreA;
      });
    }
  }, [displayCandidates, sortSnapshotScores, sortBy]);

  // Submit Final Scores strictly for this Judge Panel
  const handleFinalSubmission = async () => {
    if (!event || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const payload = candidatesWithCodeLetters.map((cand) => {
        const isAbsent = checkIsAbsent(cand);
        const key = cand.id || cand.candidate_id;
        const rawScoreVal = panelDraftScores[key];
        const scoreNum = isAbsent ? 0 : (typeof rawScoreVal === "number" ? rawScoreVal : 0);
        const panelNum = Math.max(1, Math.min(3, Number(activeJudgePanel) || 1));
        return {
          id: cand.id,
          candidate_id: cand.candidate_id,
          chest_number: cand.chest_number,
          rawScore: scoreNum,
          judgePanel: panelNum,
          isAbsent,
        };
      });

      const panelNum = Math.max(1, Math.min(3, Number(activeJudgePanel) || 1));
      const remarksToSubmit = overallRemarks.trim();
      await submitJudgeRawScores(event.id, payload, remarksToSubmit);

      // Clean up local draft cache upon successful submission
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem(`cognizium_draft_${event.id}_panel_${panelNum}`);
          localStorage.removeItem(`cognizium_draft_remarks_${event.id}_panel_${panelNum}`);
        } catch {}
      }
      locallyEditedKeysRef.current.clear();

      setIsSubmitted(true);
      setEvent((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          [`j${panelNum}_status`]: "SUBMITTED",
          [`judge_${panelNum}_status`]: "SUBMITTED",
          [`j${panelNum}_remarks`]: remarksToSubmit || null,
          [`judge_${panelNum}_remarks`]: remarksToSubmit || null,
          judge_status: {
            ...(prev.judge_status || {}),
            [String(panelNum)]: {
              ...(prev.judge_status?.[String(panelNum)] || {}),
              status: "submitted",
              remarks: remarksToSubmit || undefined,
              updated_at: new Date().toISOString(),
            },
          },
        };
      });
      setShowConfirmModal(false);
      showToast(`Scores for Judge ${panelNum} submitted successfully!`);
    } catch (err: any) {
      console.error("[handleFinalSubmission] Score submission failed:", err);
      showToast(`Submission failed: ${err?.message || "Please check your network and try again."}`);
    } finally {
      setIsSubmitting(false);
    }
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
        <div className="flex-1 flex items-center justify-center p-6">
          <LoadingSpinner size="lg" label="Loading Scoring Console..." />
        </div>
      </div>
    );
  }

  // Count evaluated entries on this tablet (strictly for active, non-absent candidates)
  const nonAbsentDisplayCandidates = displayCandidates.filter((cand) => !checkIsAbsent(cand));
  const evaluatedCount = nonAbsentDisplayCandidates.filter((cand) => {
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
            <div className="flex items-start justify-between border-b border-zinc-900 pb-5">
              <div className="flex items-center gap-3.5">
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

              {/* Judge Panels Allocation Stepper Controls */}
              <div className="flex items-center gap-2 bg-black/60 border border-zinc-800/80 px-3 py-1.5 rounded-2xl font-mono text-xs shadow-sm">
                <span className="text-zinc-400 font-bold flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#86f5f6]" />
                  <span className="hidden sm:inline">Assigned Panels:</span>
                  <span className="font-extrabold text-[#86f5f6] bg-zinc-900 px-2 py-0.5 rounded-lg border border-zinc-800">
                    {isUpdatingPanels ? <LoadingSpinner size="xs" color="#86f5f6" /> : `${maxJudges} Active`}
                  </span>
                </span>

                <div className="flex items-center gap-1 border-l border-zinc-800 pl-2">
                  <button
                    type="button"
                    disabled={maxJudges <= 1 || isUpdatingPanels}
                    onClick={() => handleUpdateMaxJudges(maxJudges - 1)}
                    className={cn(
                      "w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs transition-all",
                      maxJudges <= 1 || isUpdatingPanels
                        ? "text-zinc-600 bg-zinc-950/40 border border-zinc-900 cursor-not-allowed opacity-40 select-none"
                        : "text-zinc-300 hover:text-white hover:bg-zinc-800 active:scale-95 border border-zinc-700/60 bg-zinc-900 cursor-pointer"
                    )}
                    title={maxJudges <= 1 ? "Minimum 1 Judge Panel required" : "Remove Judge Panel (-1)"}
                    aria-label="Remove Judge"
                  >
                    <Minus className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    disabled={maxJudges >= 3 || isUpdatingPanels}
                    onClick={() => handleUpdateMaxJudges(maxJudges + 1)}
                    className={cn(
                      "w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs transition-all",
                      maxJudges >= 3 || isUpdatingPanels
                        ? "text-zinc-600 bg-zinc-950/40 border border-zinc-900 cursor-not-allowed opacity-40 select-none"
                        : "text-zinc-300 hover:text-white hover:bg-zinc-800 active:scale-95 border border-zinc-700/60 bg-zinc-900 cursor-pointer"
                    )}
                    title={maxJudges >= 3 ? "Maximum 3 Judge Panels allowed" : "Add Judge Panel (+1)"}
                    aria-label="Add Judge"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Dynamic Judge Slots (J1, J2, J3) */}
            <div className="space-y-3 font-mono max-h-80 overflow-y-auto pr-1">
              {Array.from({ length: maxJudges }, (_, i) => i + 1).map((panel) => {
                const statusEntry = event.judge_status?.[String(panel)];
                const isLockedInArr = lockedJudges.includes(panel);
                const isThisDevice = activeJudgePanel === panel && !showProfileGatewayModal;
                const isClosed = statusEntry?.status === "closed";
                const isEvaluating = (statusEntry?.status === "evaluating" || isLockedInArr) && !isThisDevice && !isClosed;
                const isSubmittedSlot = statusEntry?.status === "submitted";
                const isBlocked = isEvaluating || isClosed;

                return (
                  <button
                    key={panel}
                    onClick={() => handleSelectProfile(panel)}
                    disabled={isBlocked}
                    className={cn(
                      "w-full p-4 rounded-2xl border transition-all flex items-center justify-between group text-left shadow-md",
                      isClosed
                        ? "bg-rose-500/5 border-rose-500/30 opacity-70 cursor-not-allowed text-zinc-500"
                        : isBlocked
                        ? "bg-zinc-900/40 border-zinc-800/60 opacity-60 cursor-not-allowed text-zinc-500"
                        : isSubmittedSlot
                        ? "bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-500 hover:bg-emerald-900/30 text-zinc-300 cursor-pointer"
                        : isThisDevice
                        ? "border-[#86f5f6] bg-[#86f5f6]/5 text-white"
                        : "bg-black border-zinc-800 text-zinc-300 hover:border-[#86f5f6]/60 hover:bg-zinc-900/60 cursor-pointer"
                    )}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm border font-mono",
                        isClosed
                          ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                          : isEvaluating
                          ? "bg-red-500/10 text-red-400 border-red-500/30"
                          : isSubmittedSlot
                          ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                          : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                      )}>
                        J{panel}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-white text-base">
                          {isClosed ? (
                            <span className="text-rose-400">J{panel} (Closed / Disabled)</span>
                          ) : isEvaluating ? (
                            <span className="text-red-400">J{panel} (Currently in Use)</span>
                          ) : isSubmittedSlot ? (
                            <span className="text-emerald-400">J{panel} (Submitted)</span>
                          ) : (
                            <span>Select Judge {panel} (J{panel})</span>
                          )}
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          {isClosed
                            ? "Panel is closed by administration"
                            : isEvaluating
                            ? "Active session on another tablet"
                            : isSubmittedSlot
                            ? "Scores submitted & locked • Tap to review entered marks"
                            : "Slot ready for evaluation"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border font-mono flex items-center gap-1.5 transition-all shadow-sm",
                        isClosed
                          ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                          : isEvaluating
                          ? "bg-red-500/20 text-red-400 border-red-500/50"
                          : isSubmittedSlot
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 group-hover:bg-emerald-500 group-hover:text-black"
                          : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/40 group-hover:bg-[#86f5f6] group-hover:text-black"
                      )}>
                        {isClosed ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-rose-400" /> Closed
                          </>
                        ) : isEvaluating ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-red-400" /> In Use
                          </>
                        ) : isSubmittedSlot ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-emerald-400 group-hover:text-black" /> Review <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                          </>
                        ) : (
                          <>
                            Select J{panel} <ChevronRight className="w-3.5 h-3.5 ml-1" />
                          </>
                        )}
                      </span>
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
                You are submitting raw marks as <strong className="text-[#86f5f6]">Judge {activeJudgePanel}</strong>. Your scores will update your column independently in the database without overwriting or viewing other judges.
              </p>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1 font-mono">
                {displayCandidates.map((cand) => {
                  const isAbsent = checkIsAbsent(cand);
                  const key = cand.id || cand.candidate_id;
                  const score = panelDraftScores[key];
                  const rawChest = cand.chest_number || (cand as any).chest_no;
                  const chestNo = rawChest && String(rawChest).trim().length > 0 ? String(rawChest).trim() : "[No Chest No]";
                  const rawCode = cand.secret_code || "A";
                  const codeLetter = normalizeSecretCode(rawCode) || "A";

                  return (
                    <div
                      key={key}
                      className={cn(
                        "p-3 rounded-xl bg-black border flex items-center justify-between text-xs",
                        isAbsent ? "border-rose-900/30 opacity-60" : "border-zinc-900"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white font-mono">
                          {chestNo} (Code {codeLetter})
                        </span>
                        {isAbsent && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-rose-500/20 text-rose-400 border border-rose-500/30">
                            ABSENT
                          </span>
                        )}
                      </div>
                      {isAbsent ? (
                        <span className="font-bold px-2.5 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[11px] font-mono">
                          ABSENT - Excluded
                        </span>
                      ) : (
                        <span className="font-bold px-3 py-1 rounded bg-zinc-900 border border-zinc-800 text-[#f5f8a9]">
                          {typeof score === "number" ? `${score} pts` : "Pending"}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {overallRemarks.trim().length > 0 && (
                <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800 space-y-1">
                  <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block flex items-center gap-1.5">
                    <MessageSquare className="w-3 h-3" /> Overall Remarks Preview
                  </span>
                  <p className="text-xs text-zinc-300 italic font-sans">
                    &ldquo;{overallRemarks.trim()}&rdquo;
                  </p>
                </div>
              )}

              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-300 text-xs font-mono">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>
                  <strong>Independent Submission:</strong> Once submitted, your panel score locks. The final result will be the mathematical average of all active judges&apos; scores.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition-all font-mono cursor-pointer"
              >
                Go Back & Edit
              </button>
              <button
                onClick={handleFinalSubmission}
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 flex items-center gap-2 shadow-lg cursor-pointer"
              >
                {isSubmitting ? <LoadingSpinner size="sm" color="black" /> : <Send className="w-4 h-4" />}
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
              if (eventId && activeJudgePanel && !isSubmitted) {
                await releaseJudgeSlot(eventId, activeJudgePanel);
              }
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-400 hover:text-[#86f5f6] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Events
          </Link>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Active Profile Slot Badge */}
            <span className="px-3 py-1.5 rounded-lg text-xs font-mono font-extrabold bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-indigo-400" /> Active: Judge {activeJudgePanel} (J{activeJudgePanel})
            </span>

            {/* Live Judge Presence Badges */}
            <div className="flex items-center gap-1.5 font-mono text-xs">
              {Array.from({ length: maxJudges }, (_, i) => i + 1).map((p) => {
                const st = event.judge_status?.[String(p)]?.status;
                const isLck = lockedJudges.includes(p);
                const isYou = p === activeJudgePanel;
                const isPanelSubmitted = st === "submitted" || (isYou && (isSubmitted || isCurrentJudgeSubmitted));
                return (
                  <span
                    key={p}
                    className={cn(
                      "px-2 py-1 rounded-lg text-[10px] font-extrabold uppercase font-mono border",
                      isPanelSubmitted
                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                        : st === "evaluating" || isLck
                        ? isYou
                          ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
                          : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                        : "bg-zinc-900 text-zinc-500 border-zinc-800"
                    )}
                  >
                    J{p}: {isPanelSubmitted ? "Submitted" : isYou ? "Evaluating (You)" : st === "evaluating" || isLck ? "Evaluating" : "Ready"}
                  </span>
                );
              })}
            </div>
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
              Evaluated on Your Tablet: <strong className="text-[#86f5f6]">{evaluatedCount}</strong> / {nonAbsentDisplayCandidates.length}
              {displayCandidates.length - nonAbsentDisplayCandidates.length > 0 && (
                <span className="text-zinc-500 font-normal"> ({displayCandidates.length - nonAbsentDisplayCandidates.length} Absent)</span>
              )}
            </span>

            {!(isCurrentJudgeSubmitted || isSubmitted) ? (
              <button
                onClick={() => setShowConfirmModal(true)}
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <Send className="w-4 h-4 text-black" /> Submit Judge {activeJudgePanel} Marks
              </button>
            ) : (
              <button
                disabled
                className="px-5 py-2.5 rounded-xl text-xs font-mono font-bold bg-zinc-900 text-emerald-400 border border-emerald-500/30 flex items-center gap-2 cursor-not-allowed opacity-80 shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Marks Submitted
              </button>
            )}
          </div>
        </div>

        {/* Read-Only Status Banner */}
        {(isCurrentJudgeSubmitted || isSubmitted) && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-2xl flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>
                    {event?.status === "completed" || event?.status === "PUBLISHED" || initialEvent?.status === "completed"
                      ? `Review Mode • Event Completed • Judge ${activeJudgePanel} Scores`
                      : `Review Mode • Judge ${activeJudgePanel} Scores Submitted`}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold border border-emerald-500/30">
                    Locked
                  </span>
                </h4>
                <p className="text-xs text-zinc-400 font-mono">
                  {event?.status === "completed" || event?.status === "PUBLISHED" || initialEvent?.status === "completed"
                    ? "This event has completed. All scores and criteria breakdowns are displayed in official Read-Only mode."
                    : "Your marks have been securely recorded and locked. Editing is strictly disabled unless an administrator unlocks this competition from the Admin Console."}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 shadow-sm">
              <Eye className="w-3.5 h-3.5 text-emerald-400" /> Read-Only
            </span>
          </div>
        )}

        {/* Scoring Table Section strictly for activeJudgePanel (ISOLATED) */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800/80 space-y-6 shadow-2xl">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-800/60">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2 font-mono">
                Judge {activeJudgePanel} Mark Entry (Isolated)
              </h2>
              <p className="text-xs text-zinc-400 font-mono mt-0.5">
                Enter your evaluation marks (0 - 100). Fully isolated: other judges cannot view or edit your raw marks.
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
                    Judge {activeJudgePanel} Mark (0 - 100)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {sortedDisplayCandidates.map((cand) => {
                  const key = cand.id || cand.candidate_id;
                  const scoreVal = panelDraftScores[key] ?? "";

                  return (
                    <CandidateScoringRow
                      key={key}
                      cand={cand}
                      scoreVal={scoreVal}
                      isSubmitted={isCurrentJudgeSubmitted || isSubmitted}
                      onScoreChange={handleScoreChange}
                      isGroupEvent={isGroupEvent}
                      isAbsent={checkIsAbsent(cand)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bottom Sorting Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => handleSetSortBy("code")}
                className={cn(
                  "px-4 py-2.5 rounded-xl font-extrabold text-xs font-mono transition-all border shadow-sm flex items-center gap-2 cursor-pointer",
                  sortBy === "code"
                    ? "bg-[#86f5f6]/10 border-[#86f5f6] text-[#86f5f6]"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                )}
              >
                <ArrowUpDown className="w-3.5 h-3.5" /> Sort by Code Letter
              </button>
              <button
                onClick={() => handleSetSortBy("marks")}
                className={cn(
                  "px-4 py-2.5 rounded-xl font-extrabold text-xs font-mono transition-all border shadow-sm flex items-center gap-2 cursor-pointer",
                  sortBy === "marks"
                    ? "bg-[#86f5f6]/10 border-[#86f5f6] text-[#86f5f6]"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                )}
              >
                <ArrowUpDown className="w-3.5 h-3.5" /> Sort by Marks
              </button>
            </div>

            <span className="text-xs font-mono text-zinc-400">
              Active Session: <strong className="text-[#86f5f6]">Judge {activeJudgePanel} (J{activeJudgePanel})</strong>
            </span>
          </div>

          {/* Overall Remarks / Feedback Section */}
          <div className="pt-5 border-t border-zinc-800/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="judge-overall-remarks" className="text-xs font-bold font-mono text-zinc-300 flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-[#86f5f6]" />
                Overall Remarks (Optional)
              </label>
              {(isCurrentJudgeSubmitted || isSubmitted) && (
                <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                  Locked (Submitted)
                </span>
              )}
            </div>
            <textarea
              id="judge-overall-remarks"
              value={overallRemarks}
              onChange={(e) => handleRemarksChange(e.target.value)}
              disabled={isCurrentJudgeSubmitted || isSubmitted}
              rows={3}
              placeholder={
                isCurrentJudgeSubmitted || isSubmitted
                  ? "No remarks provided."
                  : "Enter qualitative feedback, notes on candidate performances, or general observations for this event..."
              }
              className={cn(
                "w-full px-4 py-3 rounded-xl text-xs font-sans border transition-all resize-y",
                "bg-zinc-900 border-zinc-800 text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-[#86f5f6]/60 focus:ring-1 focus:ring-[#86f5f6]/40",
                (isCurrentJudgeSubmitted || isSubmitted) && "cursor-not-allowed bg-zinc-950/80 border-zinc-800/80 text-zinc-400 select-text"
              )}
            />
          </div>
        </div>
      </main>

      {/* Dark Toast notification */}
      <div className="print:hidden">
        <DarkToast message={toastMessage} />
      </div>
    </div>
  );
}
