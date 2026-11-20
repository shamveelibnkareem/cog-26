"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { CompetitionEvent, EventCandidate, Candidate } from "@/lib/types";
import {
  fetchEvents,
  fetchRegistrations,
  fetchCandidates,
  updateEventStatus,
  updateCheckinStatus,
  batchUpdateGroupCheckinStatus,
  finalizeEventAttendance,
  fetchEventAttendanceLock,
  generateCodeLetters,
  getSecretCodeLetter,
  isSupabaseConfigured,
  subscribeToRegistrations,
  subscribeToAllEventsUpdates,
} from "@/lib/supabaseData";
import { createClient } from "@/lib/supabase/client";
import { fetchEventAssignedSecretCodesAction } from "@/app/actions/adminActions";
import {
  QrCode,
  Camera,
  CheckCircle2,
  UserCheck,
  Radio,
  Search,
  ChevronDown,
  Check,
  X,
  AlertTriangle,
  Lock,
  UserX,
  Clock,
  ShieldCheck,
  Sparkles,
  Shuffle,
  HelpCircle,
  Dices,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Html5Qrcode } from "html5-qrcode";

interface ScannedSuccessData {
  candidateId: string;
  name: string;
  chestNumber: string;
  teamName: string;
  teamColor?: string;
  eventName?: string;
  venue?: string;
  timestamp?: string;
  secretCode?: string;
}

interface BlindDrawState {
  candidate: Candidate;
  registration: EventCandidate;
  cards: string[];
  selectedCardIdx: number | null;
  revealedLetter: string | null;
  isRevealing: boolean;
  isCompleted: boolean;
  isGroup?: boolean;
  teamName?: string;
  groupDisplayName?: string;
  teamMembers?: EventCandidate[];
}

export default function InvigilatorPortalPage() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [candidateList, setCandidateList] = useState<EventCandidate[]>([]);
  const [allCandidates, setAllCandidates] = useState<Candidate[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [activeTab, setActiveTab] = useState<"camera" | "manual">("camera");
  const [scannerActive, setScannerActive] = useState(false);
  const [scannedHash, setScannedHash] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  // Interactive Blind Draw State
  const [blindDrawState, setBlindDrawState] = useState<BlindDrawState | null>(null);

  // Attendance Finalization State
  const [isAttendanceFinalized, setIsAttendanceFinalized] = useState(false);
  const [attendanceFinalizedAt, setAttendanceFinalizedAt] = useState<string | null>(null);
  const [isFinalizeModalOpen, setIsFinalizeModalOpen] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);

  // Roster search filter
  const [rosterSearchQuery, setRosterSearchQuery] = useState("");

  // Prominent scan success modal state & scanner pause controls
  const [scannedSuccessData, setScannedSuccessData] = useState<ScannedSuccessData | null>(null);
  const isScanningPausedRef = useRef(false);
  const isScanProcessingRef = useRef(false);
  const lastScanTimeRef = useRef(0);
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const autoDismissTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cooldownTimerRef = useRef<NodeJS.Timeout | null>(null);
  const handleSimulateScanRef = useRef<((hash: string) => Promise<void>) | null>(null);

  const unlockScanner = useCallback((delayMs = 1200) => {
    if (cooldownTimerRef.current) {
      clearTimeout(cooldownTimerRef.current);
    }
    cooldownTimerRef.current = setTimeout(() => {
      isScanningPausedRef.current = false;
      isScanProcessingRef.current = false;
      try {
        if (html5QrCodeRef.current && html5QrCodeRef.current.getState() === 3) {
          html5QrCodeRef.current.resume();
        }
      } catch (_) {}
    }, delayMs);
  }, []);

  const dismissSuccessModal = useCallback(() => {
    if (autoDismissTimerRef.current) {
      clearTimeout(autoDismissTimerRef.current);
      autoDismissTimerRef.current = null;
    }
    setScannedSuccessData(null);

    unlockScanner(1000);
  }, [unlockScanner]);

  // Auto-dismiss after 2.5s and listen for keyboard shortcuts (Space, Enter, Escape)
  useEffect(() => {
    if (!scannedSuccessData) return;

    autoDismissTimerRef.current = setTimeout(() => {
      dismissSuccessModal();
    }, 2500);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.code === "Space") {
        e.preventDefault();
        dismissSuccessModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      if (autoDismissTimerRef.current) {
        clearTimeout(autoDismissTimerRef.current);
      }
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [scannedSuccessData, dismissSuccessModal]);

  // Clean up cooldown timer on unmount
  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      if (autoDismissTimerRef.current) clearTimeout(autoDismissTimerRef.current);
    };
  }, []);

  // Searchable ComboBox state
  const [isComboOpen, setIsComboOpen] = useState(false);
  const [comboSearchQuery, setComboSearchQuery] = useState("");
  const comboRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const [evts, regs, cands] = await Promise.all([
        fetchEvents(),
        fetchRegistrations(),
        fetchCandidates(),
      ]);
      setEvents(evts);
      setCandidateList(regs);
      setAllCandidates(cands);
      if (evts.length > 0) {
        const initEvt = evts[0];
        setSelectedEventId(initEvt.id);
        const st = (initEvt.status || "").toLowerCase();
        setIsAttendanceFinalized(st === "completed" || Boolean((initEvt as any)?.attendance_finalized));
        if ((initEvt as any)?.attendance_finalized_at) {
          setAttendanceFinalizedAt((initEvt as any).attendance_finalized_at);
        }
      }
      setIsLoading(false);
    }
    loadData();
  }, []);

  // Real-time synchronization for all events (e.g. status changes from Admin or Judge portals)
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const unsubscribeEvents = subscribeToAllEventsUpdates((updatedEvent) => {
      setEvents((prev) =>
        prev.map((evt) => {
          if (evt.id !== updatedEvent.id) return evt;
          // CRITICAL: Ensure an update to status or other column does NOT wipe out attendance_finalized
          const preservedAttendanceFinalized =
            updatedEvent.attendance_finalized !== undefined
              ? Boolean(updatedEvent.attendance_finalized)
              : Boolean((evt as any)?.attendance_finalized);
          return {
            ...evt,
            ...updatedEvent,
            attendance_finalized: preservedAttendanceFinalized,
          };
        })
      );
    });
    return () => {
      unsubscribeEvents();
    };
  }, []);

  // Close ComboBox when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (comboRef.current && !comboRef.current.contains(event.target as Node)) {
        setIsComboOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // HTML5 Camera QR Scanner Lifecycle Management
  useEffect(() => {
    let html5QrCode: Html5Qrcode | null = null;
    let isStopped = false;

    if (scannerActive && activeTab === "camera") {
      const timer = setTimeout(() => {
        const element = document.getElementById("invigilator-qr-reader");
        if (!element) return;

        try {
          html5QrCode = new Html5Qrcode("invigilator-qr-reader");
          html5QrCodeRef.current = html5QrCode;
          html5QrCode
            .start(
              { facingMode: "environment" },
              { fps: 10, qrbox: { width: 220, height: 220 } },
              (decodedText) => {
                const now = Date.now();
                // 1. Instant synchronous lock & debounce check
                if (
                  isStopped ||
                  isScanningPausedRef.current ||
                  isScanProcessingRef.current ||
                  blindDrawState ||
                  scannedSuccessData ||
                  now - lastScanTimeRef.current < 2000
                ) {
                  return;
                }

                // 2. Lock immediately before any async frame dispatch
                isScanningPausedRef.current = true;
                isScanProcessingRef.current = true;
                lastScanTimeRef.current = now;

                // 3. Pause video feed parsing in Html5Qrcode to avoid queueing further frames
                try {
                  if (html5QrCode && html5QrCode.getState() === 2) {
                    html5QrCode.pause(true);
                  }
                } catch (_) {}

                // 4. Trigger candidate identification & draw modal
                handleSimulateScanRef.current?.(decodedText);
              },
              () => {}
            )
            .catch((err) => {
              console.warn("Failed to start Html5Qrcode camera scanner:", err);
            });
        } catch (err) {
          console.warn("Html5Qrcode init exception:", err);
        }
      }, 300);

      return () => {
        isStopped = true;
        clearTimeout(timer);
        html5QrCodeRef.current = null;
        if (html5QrCode) {
          if (html5QrCode.isScanning) {
            html5QrCode.stop().then(() => html5QrCode?.clear()).catch(() => {});
          } else {
            try { html5QrCode.clear(); } catch (_) {}
          }
        }
      };
    }
  }, [scannerActive, activeTab, selectedEventId, blindDrawState, scannedSuccessData]);

  const currentEvent = events.find((e) => e.id === selectedEventId) || events[0];
  const enrolledForEvent = useMemo(() => {
    const rawList = candidateList.filter((ec) => ec.event_id === selectedEventId);
    const seenIds = new Set<string>();
    const seenCandidateIds = new Set<string>();
    const dedupedList: EventCandidate[] = [];

    for (const ec of rawList) {
      const rowId = ec.id;
      const candId = ec.candidate_id;
      if (rowId && seenIds.has(rowId)) continue;
      if (candId && seenCandidateIds.has(candId)) continue;
      if (rowId) seenIds.add(rowId);
      if (candId) seenCandidateIds.add(candId);
      dedupedList.push(ec);
    }

    // Return dedupedList directly to preserve exact database state without synthetic code override
    return dedupedList;
  }, [candidateList, selectedEventId]);

  // Immediate synchronous lock status derived from event status (COMPLETED or attendance_finalized)
  const currentEventStatus = (currentEvent?.status || "").toLowerCase();
  const isEventStatusFinalized =
    currentEventStatus === "completed" ||
    Boolean((currentEvent as any)?.attendance_finalized);

  const isRosterEffectivelyFinalized = Boolean(
    isAttendanceFinalized || isEventStatusFinalized
  );

  // Identify Group Events
  const isGroupEvent = Boolean(
    currentEvent?.event_type === "Group" ||
    currentEvent?.is_group_event === true ||
    (currentEvent as any)?.type === "GROUP" ||
    (currentEvent as any)?.type === "Group" ||
    (currentEvent?.group_size && currentEvent.group_size > 1)
  );

  // Dynamic Data Grouping (Frontend): Group candidates array by team and sub-group batch using .reduce()
  const allGroupedRoster = useMemo(() => {
    if (!isGroupEvent) return [];

    const groupSize = currentEvent?.group_size != null
      ? Math.max(1, Number(currentEvent.group_size))
      : 2;

    // Group candidates by team first
    const teamMap = new Map<string, typeof enrolledForEvent>();
    enrolledForEvent.forEach((ec) => {
      const cand = allCandidates.find((c) => c.id === ec.candidate_id);
      const team = (cand?.team_name || ec.team_name || "Independent").trim();
      if (!teamMap.has(team)) {
        teamMap.set(team, []);
      }
      teamMap.get(team)!.push(ec);
    });

    const allGroups: {
      key: string;
      teamName: string;
      subGroupIndex: number;
      teamColor?: string;
      members: {
        registration: (typeof enrolledForEvent)[0];
        candidate: (typeof allCandidates)[0] | undefined;
        name: string;
        chestNumber: string;
        isCheckedIn: boolean;
        isAbsent: boolean;
        secretCode?: string;
        checkedInAt?: string;
      }[];
    }[] = [];

    teamMap.forEach((teamCandidates, team) => {
      // 1. PRIMARY GROUPING BY SECRET CODE:
      // If candidates already have a secret_code assigned, group candidates sharing the exact same secret_code together.
      const codeMap = new Map<string, typeof teamCandidates>();
      const unassignedCands: typeof teamCandidates = [];

      teamCandidates.forEach((ec) => {
        const cleanCode = (ec.secret_code || "").replace(/^Code\s*/i, "").trim().toUpperCase();
        if (cleanCode) {
          if (!codeMap.has(cleanCode)) {
            codeMap.set(cleanCode, []);
          }
          codeMap.get(cleanCode)!.push(ec);
        } else {
          unassignedCands.push(ec);
        }
      });

      // Prepare team sub-group chunks
      const teamChunks: { code?: string; candidates: typeof teamCandidates; earliestTime: number }[] = [];

      // Add coded groups (sort coded groups by secret_code e.g. A, B, C, D...)
      const sortedCodedKeys = Array.from(codeMap.keys()).sort((a, b) => a.localeCompare(b));
      sortedCodedKeys.forEach((code) => {
        const cands = codeMap.get(code)!;
        // Sort members within this coded group by created_at or chest_number
        cands.sort((a, b) => {
          const candA = allCandidates.find((c) => c.id === a.candidate_id);
          const candB = allCandidates.find((c) => c.id === b.candidate_id);
          const tA = (a as any).created_at ? new Date((a as any).created_at).getTime() : (candA as any)?.created_at ? new Date((candA as any).created_at).getTime() : 0;
          const tB = (b as any).created_at ? new Date((b as any).created_at).getTime() : (candB as any)?.created_at ? new Date((candB as any).created_at).getTime() : 0;
          if (tA !== tB) return tA - tB;
          return (a.chest_number || a.id || "").localeCompare(b.chest_number || b.id || "");
        });

        let earliestTime = Infinity;
        cands.forEach((c) => {
          const cand = allCandidates.find((item) => item.id === c.candidate_id);
          const t = (c as any).created_at ? new Date((c as any).created_at).getTime() : (cand as any)?.created_at ? new Date((cand as any).created_at).getTime() : 0;
          if (t > 0 && t < earliestTime) earliestTime = t;
        });

        teamChunks.push({
          code,
          candidates: cands,
          earliestTime: earliestTime === Infinity ? 0 : earliestTime,
        });
      });

      // 2. FALLBACK GROUPING FOR UNASSIGNED CANDIDATES:
      // Sort unassigned candidates chronologically by created_at in ascending order (earlier registrations first)
      unassignedCands.sort((a, b) => {
        const candA = allCandidates.find((c) => c.id === a.candidate_id);
        const candB = allCandidates.find((c) => c.id === b.candidate_id);
        const tA = (a as any).created_at ? new Date((a as any).created_at).getTime() : (candA as any)?.created_at ? new Date((candA as any).created_at).getTime() : 0;
        const tB = (b as any).created_at ? new Date((b as any).created_at).getTime() : (candB as any)?.created_at ? new Date((candB as any).created_at).getTime() : 0;
        if (tA !== tB) return tA - tB;
        return (a.chest_number || a.id || "").localeCompare(b.chest_number || b.id || "");
      });

      // Chunk unassigned candidates by groupSize
      for (let i = 0; i < unassignedCands.length; i += groupSize) {
        const chunk = unassignedCands.slice(i, i + groupSize);
        let earliestTime = Infinity;
        chunk.forEach((c) => {
          const cand = allCandidates.find((item) => item.id === c.candidate_id);
          const t = (c as any).created_at ? new Date((c as any).created_at).getTime() : (cand as any)?.created_at ? new Date((cand as any).created_at).getTime() : 0;
          if (t > 0 && t < earliestTime) earliestTime = t;
        });

        teamChunks.push({
          candidates: chunk,
          earliestTime: earliestTime === Infinity ? 0 : earliestTime,
        });
      }

      // 3. Build group objects for each chunk
      teamChunks.forEach((item, idx) => {
        const subGroupIndex = idx + 1;
        const chunk = item.candidates;
        const compositeKey = item.code ? `${team}_code_${item.code}` : `${team}_group_${subGroupIndex}`;

        const firstCand = allCandidates.find((c) => c.id === chunk[0]?.candidate_id);
        const teamColor = firstCand?.team_color || chunk[0]?.team_color;

        const members = chunk.map((ec) => {
          const cand = allCandidates.find((c) => c.id === ec.candidate_id);
          const isCheckedIn = ec.checkin_status === "checked_in";
          const isAbsent =
            ec.checkin_status === "absent" ||
            ec.status === "ABSENT" ||
            (isRosterEffectivelyFinalized && !isCheckedIn);

          return {
            registration: ec,
            candidate: cand,
            name: cand?.name || ec.candidate_name || "Unknown",
            chestNumber: cand?.chest_number || ec.chest_number || "N/A",
            isCheckedIn,
            isAbsent,
            secretCode: ec.secret_code,
            checkedInAt: ec.checked_in_at,
          };
        });

        allGroups.push({
          key: compositeKey,
          teamName: team,
          subGroupIndex,
          teamColor,
          members,
        });
      });
    });

    // Count how many sub-groups each team fields in this competition
    const teamGroupCounts: Record<string, number> = {};
    allGroups.forEach((grp) => {
      teamGroupCounts[grp.teamName] = (teamGroupCounts[grp.teamName] || 0) + 1;
    });

    return allGroups.map((grp) => {
      const checkedInMember = grp.members.find((m) => m.isCheckedIn && m.secretCode);
      const isCheckedIn = grp.members.some((m) => m.isCheckedIn);
      const allAbsent = grp.members.length > 0 && grp.members.every((m) => m.isAbsent);
      const isAbsent = allAbsent || (isRosterEffectivelyFinalized && !isCheckedIn);
      const secretCode = checkedInMember?.secretCode || grp.members.find((m) => m.secretCode)?.secretCode;
      const checkedInAt = checkedInMember?.checkedInAt || grp.members.find((m) => m.checkedInAt)?.checkedInAt;

      const hasMultipleGroups = (teamGroupCounts[grp.teamName] || 0) > 1;
      const displayName = hasMultipleGroups
        ? `Team ${grp.teamName} (Group ${grp.subGroupIndex})`
        : `Team ${grp.teamName}`;

      return {
        ...grp,
        displayName,
        hasMultipleGroups,
        isCheckedIn,
        isAbsent,
        secretCode,
        checkedInAt,
      };
    });
  }, [isGroupEvent, enrolledForEvent, allCandidates, isRosterEffectivelyFinalized, currentEvent?.group_size]);

  const groupedRoster = useMemo(() => {
    if (!rosterSearchQuery.trim()) return allGroupedRoster;
    const q = rosterSearchQuery.toLowerCase().trim();
    return allGroupedRoster.filter((g) => {
      if (g.teamName.toLowerCase().includes(q)) return true;
      if (g.displayName.toLowerCase().includes(q)) return true;
      return g.members.some(
        (m: any) =>
          m.name.toLowerCase().includes(q) ||
          m.chestNumber.toLowerCase().includes(q)
      );
    });
  }, [allGroupedRoster, rosterSearchQuery]);

  const groupVerifiedCount = allGroupedRoster.filter((g) => g.isCheckedIn).length;
  const groupTotalCount = allGroupedRoster.length;
  const groupAbsentCount = allGroupedRoster.filter((g) => g.isAbsent).length;
  const groupPendingCount = allGroupedRoster.filter((g) => !g.isCheckedIn && !g.isAbsent).length;

  const filteredEventsForCombo = events.filter(
    (e) =>
      e.name.toLowerCase().includes(comboSearchQuery.toLowerCase()) ||
      e.venue.toLowerCase().includes(comboSearchQuery.toLowerCase()) ||
      e.category.toLowerCase().includes(comboSearchQuery.toLowerCase())
  );

  const handleToggleEventStatus = async () => {
    if (!currentEvent) return;
    const nextStatus = currentEvent.status === "pending" ? "live" : currentEvent.status === "live" ? "completed" : "pending";

    setEvents((prev) =>
      prev.map((e) => {
        if (e.id === selectedEventId) {
          return { ...e, status: nextStatus };
        }
        return e;
      })
    );

    // CRITICAL: The finalized state must persist regardless of status toggles.
    // Do NOT reset isAttendanceFinalized to false when changing status to pending or live.
    if (nextStatus === "completed") {
      setIsAttendanceFinalized(true);
      // Automatically transition unverified candidates to absent if completing event
      const unverified = enrolledForEvent.filter((c) => c.checkin_status !== "checked_in");
      if (unverified.length > 0) {
        const unverifiedIds = unverified.map((c) => c.candidate_id).filter(Boolean);
        const unverifiedRowIds = unverified.map((c) => c.id).filter(Boolean);
        finalizeEventAttendance(selectedEventId, [...unverifiedIds, ...unverifiedRowIds]);
        setCandidateList((prev) =>
          prev.map((item) =>
            item.event_id === selectedEventId && item.checkin_status !== "checked_in"
              ? {
                  ...item,
                  checkin_status: "absent",
                  status: "ABSENT",
                  raw_judge_score: 0,
                  marks_out_of_100: 0,
                  avg_score: 0,
                  points_awarded: 0,
                  grade: undefined,
                  grade_points: 0,
                  position_points: 0,
                  total_calculated_points: 0,
                }
              : item
          )
        );
      }
    }

    await updateEventStatus(selectedEventId, nextStatus);
    showToast(`Competition status updated to ${nextStatus.toUpperCase()}`);
  };

  // Sync attendance lock status whenever selected competition changes
  useEffect(() => {
    if (!selectedEventId) return;

    const evt = events.find((e) => e.id === selectedEventId);
    const st = (evt?.status || "").toLowerCase();
    const isStatusLocked = st === "completed" || Boolean((evt as any)?.attendance_finalized);

    // Explicitly sync lock state for the selected event (never leak from previous event)
    setIsAttendanceFinalized(isStatusLocked);
    setAttendanceFinalizedAt((evt as any)?.attendance_finalized_at || null);

    async function loadLockStatus() {
      const lock = await fetchEventAttendanceLock(selectedEventId);
      const isFinal = Boolean(lock.finalized || isStatusLocked);
      setIsAttendanceFinalized(isFinal);
      setAttendanceFinalizedAt(
        isFinal ? (lock.finalized_at || (evt as any)?.attendance_finalized_at || null) : null
      );

      // Auto-sync unverified candidates to absent if event is finalized
      if (isFinal) {
        setCandidateList((prev) =>
          prev.map((item) => {
            if (
              item.event_id === selectedEventId &&
              item.checkin_status !== "checked_in" &&
              item.checkin_status !== "absent" &&
              item.status !== "ABSENT"
            ) {
              return {
                ...item,
                checkin_status: "absent",
                status: "ABSENT",
                raw_judge_score: 0,
                marks_out_of_100: 0,
                avg_score: 0,
                points_awarded: 0,
                grade: undefined,
                grade_points: 0,
                position_points: 0,
                total_calculated_points: 0,
              };
            }
            return item;
          })
        );
      } else {
        // If event is NOT finalized, revert any stale absent state for this event back to pending
        setCandidateList((prev) =>
          prev.map((item) => {
            if (
              item.event_id === selectedEventId &&
              item.checkin_status === "absent" &&
              item.status === "ABSENT"
            ) {
              return {
                ...item,
                checkin_status: "pending",
                status: "pending",
              };
            }
            return item;
          })
        );
      }
    }
    loadLockStatus();
  }, [selectedEventId, events]);

  // Real-time synchronization for attendance finalization, registrations, & check-ins
  useEffect(() => {
    if (!isSupabaseConfigured() || !selectedEventId) return;
    const supabase = createClient();

    // 1. Attendance finalization broadcast channel
    const finalizationChannel = supabase
      .channel(`invigilator-sync-${selectedEventId}`)
      .on("broadcast", { event: "attendance_finalized" }, (payload: any) => {
        if (payload.payload?.eventId === selectedEventId && payload.payload?.finalized) {
          setIsAttendanceFinalized(true);
          const absentIds = payload.payload?.absent_candidate_ids || [];
          setCandidateList((prev) =>
            prev.map((item) => {
              if (
                item.event_id === selectedEventId &&
                (item.checkin_status !== "checked_in" ||
                  absentIds.includes(item.candidate_id) ||
                  absentIds.includes(item.id))
              ) {
                return {
                  ...item,
                  checkin_status: "absent",
                  status: "ABSENT",
                  raw_judge_score: 0,
                  marks_out_of_100: 0,
                  avg_score: 0,
                  points_awarded: 0,
                  grade: undefined,
                  grade_points: 0,
                  position_points: 0,
                  total_calculated_points: 0,
                };
              }
              return item;
            })
          );
        }
      })
      .subscribe();

    // 2. Candidate check-in broadcast channel for zero-latency cross-panel sync
    const checkinChannel = supabase
      .channel(`event-checkin-sync-${selectedEventId}`)
      .on("broadcast", { event: "candidate_checked_in" }, (payload: any) => {
        const data = payload?.payload;
        if (data && data.eventId === selectedEventId) {
          setCandidateList((prev) =>
            prev.map((c) => {
              if (
                c.event_id === selectedEventId &&
                (c.candidate_id === data.candidateId || c.id === data.registrationId)
              ) {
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
      .on("broadcast", { event: "group_checked_in" }, (payload: any) => {
        const data = payload?.payload;
        if (data && data.eventId === selectedEventId) {
          const regIds: string[] = data.registrationIds || [];
          const candIds: string[] = data.candidateIds || [];
          setCandidateList((prev) =>
            prev.map((c) => {
              if (
                c.event_id === selectedEventId &&
                (regIds.includes(c.id) || candIds.includes(c.candidate_id))
              ) {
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

    // 3. Supabase Postgres changes subscription
    const unsubscribeRegistrations = subscribeToRegistrations(
      (newCand) => {
        if (newCand.event_id !== selectedEventId) return;
        setCandidateList((prev) => {
          const exists = prev.some(
            (c) => c.id === newCand.id || (c.event_id === newCand.event_id && c.candidate_id === newCand.candidate_id)
          );
          if (exists) {
            return prev.map((c) =>
              c.id === newCand.id || (c.event_id === newCand.event_id && c.candidate_id === newCand.candidate_id)
                ? { ...c, ...newCand }
                : c
            );
          }
          return [...prev, newCand];
        });
      },
      (deletedId) => {
        setCandidateList((prev) => prev.filter((c) => c.id !== deletedId));
      },
      (updatedCand) => {
        if (updatedCand.event_id !== selectedEventId) return;
        setCandidateList((prev) =>
          prev.map((c) =>
            c.id === updatedCand.id || (c.event_id === updatedCand.event_id && c.candidate_id === updatedCand.candidate_id)
              ? { ...c, ...updatedCand }
              : c
          )
        );
      }
    );

    return () => {
      supabase.removeChannel(finalizationChannel);
      supabase.removeChannel(checkinChannel);
      unsubscribeRegistrations();
    };
  }, [selectedEventId]);

  const handleCancelBlindDraw = useCallback(() => {
    if (blindDrawState?.isRevealing) return;
    setBlindDrawState(null);
    unlockScanner(600);
  }, [blindDrawState, unlockScanner]);

  // Keyboard shortcut listener to cancel Blind Draw on Escape
  useEffect(() => {
    if (!blindDrawState || blindDrawState.isRevealing) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleCancelBlindDraw();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [blindDrawState, handleCancelBlindDraw]);

  const handleStartGroupBlindDraw = async (group: {
    key?: string;
    teamName: string;
    displayName?: string;
    teamColor?: string;
    subGroupIndex?: number;
    members: Array<{
      registration: EventCandidate;
      candidate?: Candidate;
      name: string;
      chestNumber: string;
      isCheckedIn: boolean;
      isAbsent: boolean;
      secretCode?: string;
      checkedInAt?: string;
    }>;
  }) => {
    if (isRosterEffectivelyFinalized) {
      showToast("Attendance for this competition is finalized & locked.");
      unlockScanner(800);
      return;
    }
    if (blindDrawState?.isRevealing) return;

    // 1. Strict Scanner Lock for Groups: synchronously pause video feed and debounce
    isScanningPausedRef.current = true;
    isScanProcessingRef.current = true;
    lastScanTimeRef.current = Date.now();
    try {
      if (html5QrCodeRef.current && html5QrCodeRef.current.getState() === 2) {
        html5QrCodeRef.current.pause(true);
      }
    } catch (_) {}

    const groupTitle = group.displayName || `Team ${group.teamName}`;

    // 2. Check if group is already verified or absent
    const isAlreadyCheckedIn = group.members.some((m) => m.isCheckedIn);
    if (isAlreadyCheckedIn) {
      showToast(`${groupTitle} is ALREADY verified!`);
      unlockScanner(1500);
      return;
    }
    const isAllAbsent = group.members.length > 0 && group.members.every((m) => m.isAbsent);
    if (isAllAbsent) {
      showToast(`${groupTitle} was marked ABSENT for this competition.`);
      unlockScanner(1500);
      return;
    }

    // 3. Dynamic pool of letters based on total number of competing teams/sub-groups in this group event
    const totalTeams = Math.max(allGroupedRoster.length, 1);
    const basePool = Array.from({ length: totalTeams }, (_, i) => getSecretCodeLetter(i));

    // 4. Fresh State for Group Draw:
    // Gather all candidate/registration identifiers for the CURRENT group to exclude them from claimed codes
    const currentGroupMemberIds = new Set<string>();
    group.members.forEach((m) => {
      if (m.registration?.id) currentGroupMemberIds.add(String(m.registration.id));
      if (m.registration?.candidate_id) currentGroupMemberIds.add(String(m.registration.candidate_id));
      if (m.candidate?.id) currentGroupMemberIds.add(String(m.candidate.id));
    });
    const currentGroupTeamName = (group.teamName || "").trim().toLowerCase();

    const usedLetters = new Set<string>();

    // A. Query fresh authoritative database state via Service Role Server Action (100% bypasses RLS, clock skew & stale cache)
    try {
      const saRes = await fetchEventAssignedSecretCodesAction(selectedEventId);
      if (saRes.success && saRes.assignedCodes) {
        saRes.assignedCodes.forEach((row) => {
          const isCurrentGroup =
            currentGroupMemberIds.has(String(row.id)) ||
            currentGroupMemberIds.has(String(row.candidate_id));
          if (!isCurrentGroup && row.secret_code) {
            const clean = String(row.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
            if (clean) usedLetters.add(clean);
          }
        });
      }
    } catch (saErr) {
      console.warn("[handleStartGroupBlindDraw] Server action fresh query error, using fallback:", saErr);
    }

    // B. Direct DB query fallback (in case server action encounters network issue)
    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const { data: dbRecords } = await supabase
          .from("event_candidates")
          .select("id, candidate_id, secret_code, checkin_status, team_name")
          .eq("event_id", selectedEventId)
          .not("secret_code", "is", null);

        if (dbRecords && dbRecords.length > 0) {
          dbRecords.forEach((row) => {
            const isCurrentGroup =
              currentGroupMemberIds.has(String(row.id)) ||
              currentGroupMemberIds.has(String(row.candidate_id));
            if (!isCurrentGroup && row.secret_code) {
              const clean = String(row.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
              if (clean) usedLetters.add(clean);
            }
          });
        }
      } catch (dbErr) {
        console.warn("[handleStartGroupBlindDraw] Client DB verification query warning:", dbErr);
      }
    }

    // C. From local allGroupedRoster: any other team/sub-group that has an assigned secretCode
    allGroupedRoster.forEach((g) => {
      const isCurrentGroup =
        (group.key && g.key === group.key) ||
        (g.teamName && g.teamName.trim().toLowerCase() === currentGroupTeamName && g.subGroupIndex === group.subGroupIndex);
      if (!isCurrentGroup && g.secretCode) {
        const clean = String(g.secretCode).replace(/^Code\s*/i, "").trim().toUpperCase();
        if (clean) usedLetters.add(clean);
      }
    });

    // D. From local candidateList: any candidate outside current group with a secret_code
    candidateList.forEach((c) => {
      if (c.event_id === selectedEventId && c.secret_code) {
        const isCurrentGroup =
          currentGroupMemberIds.has(String(c.id)) ||
          (c.candidate_id && currentGroupMemberIds.has(String(c.candidate_id)));
        if (!isCurrentGroup) {
          const clean = String(c.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
          if (clean) usedLetters.add(clean);
        }
      }
    });

    // 5. Calculate strictly remaining available letters pool
    let availableLetters = basePool.filter((letter) => !usedLetters.has(letter.toUpperCase()));

    // Fallback if all standard base letters are already claimed: dynamically generate next unused sequential letter
    if (availableLetters.length === 0) {
      let idx = 0;
      while (usedLetters.has(getSecretCodeLetter(idx).toUpperCase())) {
        idx++;
      }
      availableLetters = [getSecretCodeLetter(idx)];
    }

    // Strictly deduplicate available letters
    availableLetters = Array.from(new Set(availableLetters));

    // Fisher-Yates shuffle
    const shuffled = [...availableLetters];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const firstMember = group.members[0];
    const primaryCand = firstMember?.candidate || ({
      id: firstMember?.registration.candidate_id || "group-cand",
      name: group.members.map((m) => m.name).join(" & "),
      chest_number: group.members.map((m) => m.chestNumber).join(", "),
      team_name: group.teamName,
      team_color: group.teamColor,
    } as Candidate);

    // Scanner remains locked (isScanningPausedRef.current = true) until modal is dismissed or card chosen
    setBlindDrawState({
      candidate: primaryCand,
      registration: firstMember?.registration,
      cards: shuffled,
      selectedCardIdx: null,
      revealedLetter: null,
      isRevealing: false,
      isCompleted: false,
      isGroup: true,
      teamName: group.teamName,
      groupDisplayName: groupTitle,
      teamMembers: group.members.map((m) => m.registration),
    });
  };

  const handleSelectCard = (idx: number) => {
    if (!blindDrawState || blindDrawState.isRevealing || blindDrawState.isCompleted) return;

    const chosenLetter = blindDrawState.cards[idx];
    const matched = blindDrawState.candidate;
    const reg = blindDrawState.registration;
    const isGroup = blindDrawState.isGroup;
    const teamMembers = blindDrawState.teamMembers;
    const teamName = blindDrawState.teamName;
    const groupDisplayName = blindDrawState.groupDisplayName;

    setBlindDrawState((prev) =>
      prev
        ? {
            ...prev,
            selectedCardIdx: idx,
            revealedLetter: chosenLetter,
            isRevealing: true,
          }
        : null
    );

    // Suspense delay (~1100ms) for competitor reveal animation before finalizing
    setTimeout(async () => {
      const checkinTime = new Date().toISOString();

      if (isGroup && teamMembers && teamMembers.length > 0) {
        const effectiveTeamName = teamName || matched.team_name || "Team";
        const effectiveGroupDisplayName = groupDisplayName || `Team ${effectiveTeamName}`;
        const registrationIds = teamMembers.map((m) => m.id).filter(Boolean);
        const candidateIds = teamMembers.map((m) => m.candidate_id).filter(Boolean);

        // 1. Batch update in Supabase database - strictly for candidates in this specific sub-group!
        await batchUpdateGroupCheckinStatus(
          selectedEventId,
          registrationIds,
          chosenLetter,
          candidateIds
        );

        // 2. Update local candidateList state for all group members simultaneously
        setCandidateList((prev) =>
          prev.map((item) => {
            if (item.event_id !== selectedEventId) return item;
            if (registrationIds.includes(item.id) || candidateIds.includes(item.candidate_id)) {
              return {
                ...item,
                checkin_status: "checked_in",
                checked_in_at: checkinTime,
                secret_code: chosenLetter,
              };
            }
            // Clear collision on any pending candidate who had this letter prematurely
            if (item.checkin_status !== "checked_in" && item.secret_code === chosenLetter) {
              return {
                ...item,
                secret_code: undefined,
              };
            }
            return item;
          })
        );

        // 3. Close Blind Draw modal
        setBlindDrawState(null);

        // 4. Trigger prominent success popup modal for the Team
        const memberNames = teamMembers
          .map((m) => m.candidate_name)
          .filter(Boolean)
          .join(" & ");
        const chestNumbers = teamMembers
          .map((m) => m.chest_number)
          .filter(Boolean)
          .join(", ");

        setScannedSuccessData({
          candidateId: matched.id,
          name: memberNames || effectiveGroupDisplayName,
          chestNumber: chestNumbers || "N/A",
          teamName: effectiveGroupDisplayName,
          teamColor: matched.team_color,
          eventName: currentEvent?.name,
          venue: currentEvent?.venue,
          secretCode: chosenLetter,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        });

        showToast(`Verified & Checked In ${effectiveGroupDisplayName} with Code Letter "${chosenLetter}"!`);
        return;
      }

      // 1. Write immediately to Supabase database (real-time safe storage)
      await updateCheckinStatus(matched.id, selectedEventId, "checked_in", reg.id, chosenLetter);

      // 2. Update local state with exact chosenLetter
      setCandidateList((prev) =>
        prev.map((item) => {
          if (item.event_id !== selectedEventId) return item;
          const isTarget = (item.candidate_id === matched.id) || (reg.id && item.id === reg.id);
          if (isTarget) {
            return {
              ...item,
              checkin_status: "checked_in",
              checked_in_at: checkinTime,
              secret_code: chosenLetter,
            };
          }
          // Clear collision on any pending candidate who had this letter prematurely
          if (item.checkin_status !== "checked_in" && item.secret_code === chosenLetter) {
            return {
              ...item,
              secret_code: undefined,
            };
          }
          return item;
        })
      );

      // 3. Close Blind Draw modal
      setBlindDrawState(null);

      // 4. Trigger prominent success popup modal
      setScannedSuccessData({
        candidateId: matched.id,
        name: matched.name,
        chestNumber: matched.chest_number || "N/A",
        teamName: matched.team_name || "N/A",
        teamColor: matched.team_color,
        eventName: currentEvent?.name,
        venue: currentEvent?.venue,
        secretCode: chosenLetter,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      });

      showToast(`Verified & Checked In ${matched.name} with Code Letter "${chosenLetter}"!`);
    }, 1100);
  };

  const handleSimulateScan = async (hash: string) => {
    if (isRosterEffectivelyFinalized) {
      showToast("Attendance for this competition is finalized & locked.");
      unlockScanner(800);
      return;
    }
    if (blindDrawState?.isRevealing) return;

    const trimmed = hash.trim();
    if (!trimmed) {
      unlockScanner(400);
      return;
    }

    // Instantly lock scanner synchronously to eliminate any rapid-fire frame re-entry
    isScanningPausedRef.current = true;
    isScanProcessingRef.current = true;

    const lower = trimmed.toLowerCase();
    const matched = allCandidates.find(
      (c) =>
        (c.chest_number && c.chest_number.toLowerCase() === lower) ||
        (c.qr_hash && c.qr_hash.toLowerCase() === lower) ||
        c.id === trimmed
    );

    if (matched) {
      const reg = candidateList.find(
        (item) => item.candidate_id === matched.id && item.event_id === selectedEventId
      );

      if (!reg) {
        showToast(`Candidate ${matched.name} [${matched.chest_number}] is NOT enrolled in this competition!`);
        unlockScanner(1500);
        return;
      }

      if (reg.checkin_status === "checked_in") {
        showToast(`${matched.name} [${matched.chest_number}] is ALREADY verified!`);
        unlockScanner(1500);
        return;
      }

      if (reg.checkin_status === "absent" || reg.status === "ABSENT") {
        showToast(`${matched.name} was marked ABSENT for this competition.`);
        unlockScanner(1500);
        return;
      }

      // If Group Event, initiate group blind draw for this candidate's specific sub-group
      if (isGroupEvent) {
        let targetGroup = allGroupedRoster.find((g) =>
          g.members.some(
            (m) =>
              m.registration.id === reg.id ||
              m.candidate?.id === matched.id ||
              m.registration.candidate_id === matched.id
          )
        );

        // Fallback: If not found in allGroupedRoster yet, dynamically construct the target group
        if (!targetGroup && (matched.team_name || reg.team_name)) {
          const teamName = (matched.team_name || reg.team_name || "Independent").trim();
          const teamMembers = enrolledForEvent.filter(
            (c) => (c.team_name || "").trim().toLowerCase() === teamName.toLowerCase()
          );
          targetGroup = {
            key: `${teamName}_group_1`,
            teamName,
            displayName: `Team ${teamName}`,
            teamColor: matched.team_color,
            members: teamMembers.map((tm) => ({
              registration: tm,
              candidate: allCandidates.find((c) => c.id === tm.candidate_id),
              name: tm.candidate_name || "Unknown",
              chestNumber: tm.chest_number || "N/A",
              isCheckedIn: tm.checkin_status === "checked_in",
              isAbsent: tm.checkin_status === "absent" || tm.status === "ABSENT",
              secretCode: tm.secret_code,
              checkedInAt: tm.checked_in_at,
            })),
            isCheckedIn: teamMembers.some((m) => m.checkin_status === "checked_in"),
            isAbsent: teamMembers.length > 0 && teamMembers.every((m) => m.checkin_status === "absent" || m.status === "ABSENT"),
            secretCode: teamMembers.find((m) => m.secret_code)?.secret_code,
            checkedInAt: teamMembers.find((m) => m.checked_in_at)?.checked_in_at,
            hasMultipleGroups: false,
            subGroupIndex: 1,
          };
        }

        if (targetGroup) {
          const groupTitle = targetGroup.displayName || `Team ${targetGroup.teamName}`;
          if (targetGroup.isCheckedIn) {
            showToast(`${groupTitle} is ALREADY verified with Code "${targetGroup.secretCode || ""}"!`);
            unlockScanner(1500);
            return;
          }
          if (targetGroup.isAbsent) {
            showToast(`${groupTitle} was marked ABSENT for this competition.`);
            unlockScanner(1500);
            return;
          }
          setScannedHash("");
          await handleStartGroupBlindDraw(targetGroup);
          return;
        } else {
          showToast(`Unable to locate group for ${matched.name}. Please check roster.`);
          unlockScanner(1500);
          return;
        }
      }

      // Dynamic Available Letters Pool:
      // Calculate total sub-groups / competitors count N
      const isGroup = currentEvent?.event_type === "Group" || currentEvent?.is_group_event === true;
      const groupSize = currentEvent?.group_size != null ? Math.max(1, Number(currentEvent.group_size)) : (isGroup ? 2 : 1);
      let totalPoolCount = enrolledForEvent.length;
      if (isGroup && groupSize > 1) {
        const teamMap = new Map<string, typeof enrolledForEvent>();
        enrolledForEvent.forEach((c) => {
          const k = (c.team_name || "Independent").toLowerCase().trim();
          if (!teamMap.has(k)) teamMap.set(k, []);
          teamMap.get(k)!.push(c);
        });
        let subGroups = 0;
        teamMap.forEach((m) => {
          subGroups += Math.ceil(m.length / groupSize);
        });
        totalPoolCount = Math.max(subGroups, 1);
      }

      // Base sequential pool of letters (e.g. 9 candidates = A to I)
      const basePool = Array.from({ length: Math.max(totalPoolCount, 1) }, (_, i) => getSecretCodeLetter(i));

      // Filter out letters already assigned to candidates who have ALREADY CHECKED IN
      const usedLetters = new Set<string>();

      // 1. From local candidateList & enrolledForEvent
      candidateList.forEach((c) => {
        const isCurrentCand = c.id === reg.id || (c.event_id === selectedEventId && c.candidate_id === matched.id);
        if (
          c.event_id === selectedEventId &&
          !isCurrentCand &&
          c.checkin_status === "checked_in" &&
          c.secret_code
        ) {
          const clean = String(c.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
          if (clean) usedLetters.add(clean);
        }
      });
      enrolledForEvent.forEach((c) => {
        const isCurrentCand = c.id === reg.id || (c.event_id === selectedEventId && c.candidate_id === matched.id);
        if (
          c.event_id === selectedEventId &&
          !isCurrentCand &&
          c.checkin_status === "checked_in" &&
          c.secret_code
        ) {
          const clean = String(c.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
          if (clean) usedLetters.add(clean);
        }
      });

      // 2. Query fresh database state directly via Server Action & client fallback to guarantee 100% up-to-date uniqueness and eliminate race conditions
      try {
        const saRes = await fetchEventAssignedSecretCodesAction(selectedEventId);
        if (saRes.success && saRes.assignedCodes) {
          saRes.assignedCodes.forEach((row) => {
            const isCurrentCand = row.id === reg.id || row.candidate_id === matched.id;
            if (!isCurrentCand && row.secret_code) {
              const clean = String(row.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
              if (clean) usedLetters.add(clean);
            }
          });
        }
      } catch (saErr) {
        console.warn("[handleSimulateScan] Server action fresh query error, using client fallback:", saErr);
      }

      if (isSupabaseConfigured()) {
        try {
          const supabase = createClient();
          const { data: dbRecords } = await supabase
            .from("event_candidates")
            .select("id, candidate_id, secret_code, checkin_status")
            .eq("event_id", selectedEventId)
            .not("secret_code", "is", null);

          if (dbRecords && dbRecords.length > 0) {
            dbRecords.forEach((row) => {
              const isCurrentCand = row.id === reg.id || row.candidate_id === matched.id;
              if (!isCurrentCand && row.secret_code) {
                const clean = String(row.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
                if (clean) usedLetters.add(clean);
              }
            });
          }
        } catch (dbErr) {
          console.warn("[handleSimulateScan] Fresh DB verification query warning:", dbErr);
        }
      }

      let availableLetters = basePool.filter((letter) => !usedLetters.has(letter.toUpperCase()));

      // Fallback: If pool exhausted, dynamically generate next sequential letter not yet used
      if (availableLetters.length === 0) {
        let idx = 0;
        while (usedLetters.has(getSecretCodeLetter(idx).toUpperCase())) {
          idx++;
        }
        availableLetters = [getSecretCodeLetter(idx)];
      }

      // Strictly deduplicate available letters
      availableLetters = Array.from(new Set(availableLetters));

      // Unbiased Fisher-Yates shuffle behind mystery cards
      const shuffled = [...availableLetters];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }

      // Open interactive Blind Draw modal (strictly identical to manual chest number flow)
      setBlindDrawState({
        candidate: matched,
        registration: reg,
        cards: shuffled,
        selectedCardIdx: null,
        revealedLetter: null,
        isRevealing: false,
        isCompleted: false,
      });
      setScannedHash("");
    } else {
      showToast(`Invalid QR Pass or no candidate found matching "${trimmed}"!`);
      unlockScanner(1500);
    }
  };

  // Keep the latest handleSimulateScan in a ref so the camera effect can call it
  // without re-subscribing the scanner on every render.
  handleSimulateScanRef.current = handleSimulateScan;

  const verifiedCount = enrolledForEvent.filter((c) => c.checkin_status === "checked_in").length;
  const absentCount = enrolledForEvent.filter(
    (c) =>
      c.checkin_status === "absent" ||
      c.status === "ABSENT" ||
      (isRosterEffectivelyFinalized && c.checkin_status !== "checked_in")
  ).length;
  const pendingCandidates = isRosterEffectivelyFinalized
    ? []
    : enrolledForEvent.filter(
        (c) => c.checkin_status !== "checked_in" && c.checkin_status !== "absent" && c.status !== "ABSENT"
      );
  const pendingCount = pendingCandidates.length;

  const hasCandidates = enrolledForEvent.length > 0;
  const isAllMarkedAbsent =
    hasCandidates &&
    enrolledForEvent.every((c) => c.checkin_status === "absent" || c.status === "ABSENT");
  const canFinalizeAttendance =
    hasCandidates && (verifiedCount > 0 || isAllMarkedAbsent);

  const handleConfirmFinalizeAttendance = async () => {
    if (!selectedEventId || isFinalizing) return;

    if (!canFinalizeAttendance) {
      showToast("Cannot finalize attendance: At least 1 candidate must be verified, or all candidates marked absent.");
      return;
    }

    setIsFinalizing(true);
    try {
      const unverifiedCandidates = enrolledForEvent.filter((c) => c.checkin_status !== "checked_in");
      const absentCandidateIds = unverifiedCandidates.map((c) => c.candidate_id).filter(Boolean);
      const absentRowIds = unverifiedCandidates.map((c) => c.id).filter(Boolean);
      const allAbsentIdentifiers = Array.from(new Set([...absentCandidateIds, ...absentRowIds]));

      // Update local state immediately so all Pending candidates become Absent without waiting or refreshing
      setCandidateList((prev) =>
        prev.map((item) =>
          item.event_id === selectedEventId && item.checkin_status !== "checked_in"
            ? {
                ...item,
                checkin_status: "absent",
                status: "ABSENT",
                raw_judge_score: 0,
                marks_out_of_100: 0,
                avg_score: 0,
                points_awarded: 0,
                grade: undefined,
                grade_points: 0,
                position_points: 0,
                total_calculated_points: 0,
              }
            : item
        )
      );

      const success = await finalizeEventAttendance(selectedEventId, allAbsentIdentifiers);
      if (success) {
        setIsAttendanceFinalized(true);
        setAttendanceFinalizedAt(new Date().toISOString());
        setIsFinalizeModalOpen(false);
        showToast(`Attendance finalized! ${unverifiedCandidates.length} candidate(s) marked ABSENT.`);
      } else {
        showToast("Failed to finalize attendance. Please try again.");
      }
    } catch (err: any) {
      console.error("Error finalizing attendance:", err);
      showToast(err?.message || "Failed to finalize attendance due to network error.");
    } finally {
      setIsFinalizing(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const filteredRoster = useMemo(() => {
    if (!rosterSearchQuery.trim()) return enrolledForEvent;
    const q = rosterSearchQuery.toLowerCase().trim();
    return enrolledForEvent.filter((ec) => {
      const cand = allCandidates.find((c) => c.id === ec.candidate_id);
      const name = (cand?.name || ec.candidate_name || "").toLowerCase();
      const chest = (cand?.chest_number || ec.chest_number || "").toLowerCase();
      const team = (cand?.team_name || ec.team_name || "").toLowerCase();
      return name.includes(q) || chest.includes(q) || team.includes(q);
    });
  }, [enrolledForEvent, allCandidates, rosterSearchQuery]);

  if (isLoading || !currentEvent) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans">
        <IsolatedOfficialHeader
          portalTitle="Venue Invigilator & QR Pass Desk"
          roleBadge="Invigilator Portal"
          badgeColor="invigilator"
          icon={QrCode}
        />
        <div className="flex-1 flex items-center justify-center p-6">
          <LoadingSpinner size="lg" label="Loading Entry Desk..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
      <IsolatedOfficialHeader
        portalTitle="Venue Invigilator & QR Pass Desk"
        roleBadge="Invigilator Portal"
        badgeColor="invigilator"
        icon={QrCode}
      />

      {/* Toast Notification */}
      <DarkToast message={toastMessage} />

      {/* Interactive Competitor Blind Draw Modal */}
      <AnimatePresence>
        {blindDrawState && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200"
            role="dialog"
            aria-modal="true"
            aria-labelledby="blind-draw-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-2xl bg-zinc-950/95 border border-zinc-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-6 font-sans my-auto"
            >
              {/* Top Close / Cancel Button (only enabled when not in revealing state) */}
              {!blindDrawState.isRevealing && (
                <button
                  type="button"
                  onClick={handleCancelBlindDraw}
                  className="absolute top-5 right-5 p-2 text-zinc-500 hover:text-white rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-colors cursor-pointer"
                  title="Cancel Draw (Esc)"
                  aria-label="Cancel Draw"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {/* Modal Header */}
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" />{" "}
                  {blindDrawState.isGroup ? "Group Code Draw" : "Competitor Code Draw"}
                </div>
                <h2 id="blind-draw-title" className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {blindDrawState.isGroup
                    ? `Team Draw: ${blindDrawState.groupDisplayName || `Team ${blindDrawState.teamName}`}`
                    : "Competitor Draw: Select Your Code"}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-400">
                  {blindDrawState.isGroup
                    ? `Tap any mystery card to reveal the assigned code letter for ${blindDrawState.groupDisplayName || `Team ${blindDrawState.teamName}`}`
                    : "Tap any mystery card to reveal your assigned code letter"}
                </p>
              </div>

              {/* Candidate Info Card */}
              <div className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 text-xs font-mono">
                {blindDrawState.isGroup ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-zinc-500 font-bold uppercase">GROUP:</span>
                        <span className="font-black text-white text-sm">
                          {blindDrawState.groupDisplayName || `Team ${blindDrawState.teamName}`}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-[#86f5f6] font-bold text-[0.6875rem]">
                        {blindDrawState.teamMembers?.length || 0} Members
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-zinc-800/60">
                      {blindDrawState.teamMembers?.map((m, idx) => (
                        <span
                          key={m.id || idx}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 text-[0.6875rem]"
                        >
                          <span className="font-bold text-white">{m.candidate_name}</span>
                          <span className="text-[#86f5f6] font-bold">[{m.chest_number}]</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm">
                        {blindDrawState.candidate.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold text-[0.6875rem]">
                        {blindDrawState.candidate.team_name || blindDrawState.registration.team_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-500">CHEST NO:</span>
                      <span className="font-black text-[#86f5f6] text-sm">
                        {blindDrawState.candidate.chest_number || blindDrawState.registration.chest_number}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Cards Grid Container */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[0.6875rem] font-mono text-zinc-500 px-1">
                  <span>{blindDrawState.cards.length} Mystery Cards in Shuffle Pool</span>
                  <span>{blindDrawState.selectedCardIdx !== null ? "Card Selected" : "Tap Any Mystery Card"}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 max-h-[380px] overflow-y-auto p-1.5">
                  {blindDrawState.cards.map((letter, idx) => {
                    const isSelected = blindDrawState.selectedCardIdx === idx;
                    const isOtherCardSelected =
                      blindDrawState.selectedCardIdx !== null && !isSelected;

                    return (
                      <div
                        key={idx}
                        className="h-32 sm:h-36 relative"
                        style={{ perspective: "1000px" }}
                      >
                        <motion.button
                          type="button"
                          disabled={blindDrawState.isRevealing}
                          onClick={() => handleSelectCard(idx)}
                          whileHover={
                            !blindDrawState.isRevealing && !isSelected
                              ? { scale: 1.05, y: -4 }
                              : undefined
                          }
                          whileTap={
                            !blindDrawState.isRevealing && !isSelected
                              ? { scale: 0.96 }
                              : undefined
                          }
                          animate={{
                            rotateY: isSelected ? 180 : 0,
                            scale: isSelected ? 1.06 : isOtherCardSelected ? 0.92 : 1,
                            opacity: isOtherCardSelected ? 0.35 : 1,
                          }}
                          transition={{ duration: 0.6, ease: "easeOut" }}
                          className={cn(
                            "w-full h-full relative rounded-2xl cursor-pointer select-none outline-none focus:outline-none",
                            blindDrawState.isRevealing && !isSelected && "cursor-not-allowed"
                          )}
                          style={{ transformStyle: "preserve-3d" }}
                        >
                          {/* Front Face (Mystery Card - visible when unselected) */}
                          <div
                            className={cn(
                              "absolute inset-0 rounded-2xl p-3 flex flex-col justify-between items-center transition-colors shadow-lg",
                              "bg-gradient-to-b from-zinc-900 via-zinc-950 to-zinc-900",
                              "border-2 border-zinc-800 hover:border-[#86f5f6]/70 group"
                            )}
                            style={{ backfaceVisibility: "hidden" }}
                          >
                            <div className="w-full flex justify-between items-center text-[0.625rem] font-mono text-zinc-500 font-bold">
                              <span>#{idx + 1}</span>
                              <Sparkles className="w-3 h-3 text-[#86f5f6]/40 group-hover:text-[#86f5f6] transition-colors" />
                            </div>

                            <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-700/80 group-hover:border-[#86f5f6]/60 flex items-center justify-center transition-all group-hover:scale-110">
                              <span className="text-lg font-mono font-black text-zinc-400 group-hover:text-[#86f5f6] transition-colors">
                                ?
                              </span>
                            </div>

                            <span className="text-[0.5625rem] font-mono uppercase tracking-wider text-zinc-500 group-hover:text-[#86f5f6] font-bold transition-colors">
                              Draw
                            </span>
                          </div>

                          {/* Back Face (Revealed Code Letter - visible when flipped) */}
                          <div
                            className={cn(
                              "absolute inset-0 rounded-2xl p-3 flex flex-col justify-between items-center shadow-2xl",
                              "bg-gradient-to-b from-cyan-950/80 via-zinc-950 to-zinc-900",
                              "border-2 border-[#86f5f6]"
                            )}
                            style={{
                              backfaceVisibility: "hidden",
                              transform: "rotateY(180deg)",
                            }}
                          >
                            <div className="w-full flex justify-between items-center text-[0.625rem] font-mono text-[#86f5f6] font-bold">
                              <span>CODE</span>
                              <Check className="w-3 h-3 text-emerald-400" />
                            </div>

                            <div className="flex flex-col items-center justify-center">
                              <span className="text-3xl sm:text-4xl font-mono font-black text-[#86f5f6] tracking-tight">
                                {letter}
                              </span>
                              <span className="text-[0.5625rem] font-mono font-bold text-emerald-400 uppercase tracking-wider mt-0.5">
                                ASSIGNED
                              </span>
                            </div>

                            <span className="text-[0.5625rem] font-mono text-zinc-500">
                              Card #{idx + 1}
                            </span>
                          </div>
                        </motion.button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Status / Suspense Banner */}
              {blindDrawState.isRevealing ? (
                <div className="p-4 rounded-2xl bg-[#86f5f6]/10 border border-[#86f5f6]/40 flex items-center gap-3 animate-in fade-in duration-300">
                  <LoadingSpinner size="sm" />
                  <div className="text-left font-mono">
                    <p className="text-xs font-black text-[#86f5f6] uppercase tracking-wider">
                      Assigned Code Letter: {blindDrawState.revealedLetter}
                      {blindDrawState.isGroup && (
                        <span className="ml-2 text-[0.6875rem] text-zinc-300 font-normal">
                          for {blindDrawState.groupDisplayName || `Team ${blindDrawState.teamName}`}
                        </span>
                      )}
                    </p>
                    <p className="text-[0.6875rem] text-zinc-400">
                      Synchronizing with Judge scoring panel & recording gate pass...
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleCancelBlindDraw}
                    className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs font-mono font-bold transition-all cursor-pointer"
                  >
                    Cancel / Re-scan
                  </button>
                  <span className="text-[0.6875rem] text-zinc-500 font-mono">
                    Selection is final once tapped
                  </span>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Full-Screen Verified Attendance Success Modal */}
      {scannedSuccessData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="attendance-verified-title"
        >
          <div className="relative w-full max-w-md bg-zinc-900 border border-emerald-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl animate-in zoom-in-95 duration-200">
            {/* Close Button */}
            <button
              onClick={dismissSuccessModal}
              className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-white rounded-xl bg-zinc-800/60 hover:bg-zinc-800 border border-zinc-700/60 transition-colors cursor-pointer"
              title="Close (Esc)"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Animated Large Green Checkmark */}
            <div className="mx-auto w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-emerald-500/10 border-2 border-emerald-500/50 flex items-center justify-center mb-5 animate-pulse">
              <CheckCircle2 className="w-12 h-12 sm:w-14 sm:h-14 text-emerald-400" />
            </div>

            {/* Status Badge & Header */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold uppercase tracking-wider mb-2">
              <Check className="w-3.5 h-3.5" /> Gate Pass Confirmed
            </div>

            <h2 id="attendance-verified-title" className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Attendance Verified!
            </h2>

            {/* Candidate Details Card */}
            <div className="mt-5 p-5 bg-zinc-950/80 rounded-2xl border border-zinc-800/80 space-y-3">
              <div>
                <p className="text-xs text-zinc-400 uppercase font-mono tracking-wider font-semibold">Candidate Name</p>
                <h3 className="text-2xl sm:text-3xl font-black text-white mt-1 break-words">
                  {scannedSuccessData.name}
                </h3>
              </div>

              <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
                <div className="px-4 py-2 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 font-mono text-lg sm:text-xl font-black text-emerald-300">
                  <span className="text-xs font-mono text-emerald-400/70 mr-1.5">CHEST:</span>
                  {scannedSuccessData.chestNumber}
                </div>

                {scannedSuccessData.secretCode && (
                  <div className="px-4 py-2 rounded-2xl bg-[#86f5f6]/15 border border-[#86f5f6]/50 font-mono text-lg sm:text-xl font-black text-[#86f5f6]">
                    <span className="text-xs font-mono text-[#86f5f6]/70 mr-1.5">CODE LETTER:</span>
                    {scannedSuccessData.secretCode}
                  </div>
                )}

                <div className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 font-mono text-xs sm:text-sm font-bold text-zinc-200">
                  {scannedSuccessData.teamName}
                </div>
              </div>

              {scannedSuccessData.eventName && (
                <div className="pt-2.5 border-t border-zinc-800/60 text-xs text-zinc-400 flex items-center justify-between font-mono">
                  <span className="truncate max-w-[200px] text-zinc-300">{scannedSuccessData.eventName}</span>
                  {scannedSuccessData.timestamp && (
                    <span className="text-zinc-500 shrink-0">{scannedSuccessData.timestamp}</span>
                  )}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-6 space-y-2">
              <button
                onClick={dismissSuccessModal}
                className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-black font-black text-sm uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2"
                autoFocus
              >
                <Camera className="w-4 h-4" /> Scan Next Candidate
              </button>
              <p className="text-[0.6875rem] text-zinc-500 font-mono">
                Press <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-zinc-300">Space</kbd>, <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-zinc-300">Enter</kbd>, or <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-zinc-300">Esc</kbd> to continue
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Caution Modal: Absentee Finalization */}
      {isFinalizeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="caution-modal-title"
        >
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl animate-in zoom-in-95 duration-200 font-sans">
            {/* Top Caution Header */}
            <div className="text-center space-y-3">
              <div className="mx-auto w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-amber-400" />
              </div>
              <h2 id="caution-modal-title" className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Finalize Competition Attendance
              </h2>
              <p className="text-xs text-zinc-400 font-mono">
                {currentEvent?.name} • {currentEvent?.venue}
              </p>
            </div>

            {/* Warning Message Box */}
            <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 text-xs text-amber-200 font-mono space-y-2">
              <p className="font-bold text-amber-300">
                Warning: The following {pendingCount} candidate{pendingCount === 1 ? "" : "s"} have not checked in and will be marked ABSENT.
              </p>
              <p className="text-zinc-400 text-[0.6875rem] leading-relaxed">
                Do you want to finalize? Once confirmed, this event&apos;s attendance will be securely locked. Absentees cannot be graded and will receive 0 points.
              </p>
            </div>

            {/* List of Absent Candidates */}
            {pendingCount > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-zinc-400 px-1">
                  <span>Candidates to be Marked Absent ({pendingCount})</span>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 bg-zinc-900/60 rounded-xl border border-zinc-800/80">
                  {pendingCandidates.map((c, idx) => {
                    const cand = allCandidates.find((ac) => ac.id === c.candidate_id);
                    return (
                      <div
                        key={c.id || `${c.candidate_id || "cand"}-${idx}`}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/60 border border-zinc-800 text-xs font-mono"
                      >
                        <div className="truncate mr-2">
                          <span className="font-bold text-white mr-1.5">{cand?.name || c.candidate_name}</span>
                          <span className="text-zinc-500 text-[0.6875rem]">({cand?.team_name || c.team_name})</span>
                        </div>
                        <span className="font-bold text-rose-400 shrink-0 font-mono">
                          {cand?.chest_number || c.chest_number}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center text-xs font-mono text-emerald-300">
                All {enrolledForEvent.length} enrolled candidates are verified! No candidates will be marked absent.
              </div>
            )}

            {/* Modal Actions */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={isFinalizing}
                onClick={() => setIsFinalizeModalOpen(false)}
                className="w-full py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer font-mono"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={isFinalizing || !canFinalizeAttendance}
                onClick={handleConfirmFinalizeAttendance}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-98 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer font-mono flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isFinalizing ? (
                  <span>Finalizing...</span>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    Confirm & Lock
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8 font-sans">
        {/* Header */}
        <div className="bg-zinc-900/50 p-6 md:p-8 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2 font-bold px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30">
              <QrCode className="w-3.5 h-3.5 text-[#86f5f6]" /> Competition Entry & Pass Verification
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Invigilator Desk
            </h1>
            <p className="text-sm text-zinc-400 mt-1 font-normal">
              Select competition, verify candidate QR digital entry passes, and update live event status.
            </p>
          </div>

          {/* Real-time Summary Counters */}
          <div className="flex items-center gap-3 bg-zinc-900 p-3 sm:p-4 rounded-xl border border-zinc-800 shrink-0">
            <div className="text-center px-2">
              <span className="text-[0.625rem] text-zinc-400 uppercase font-bold block font-mono">Enrolled</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-white">
                {enrolledForEvent.length}
              </span>
            </div>
            <div className="w-[1px] h-8 bg-zinc-800" />
            <div className="text-center px-2">
              <span className="text-[0.625rem] text-emerald-400 uppercase font-bold block font-mono">Verified</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-emerald-400">
                {verifiedCount}
              </span>
            </div>
            {absentCount > 0 && (
              <>
                <div className="w-[1px] h-8 bg-zinc-800" />
                <div className="text-center px-2">
                  <span className="text-[0.625rem] text-rose-400 uppercase font-bold block font-mono">Absent</span>
                  <span className="text-xl sm:text-2xl font-black font-mono text-rose-400">
                    {absentCount}
                  </span>
                </div>
              </>
            )}
            <div className="w-[1px] h-8 bg-zinc-800" />
            <div className="text-center px-2">
              <span className="text-[0.625rem] text-amber-400 uppercase font-bold block font-mono">Pending</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-amber-400">
                {pendingCount}
              </span>
            </div>
          </div>
        </div>

        {/* Competition Selection & Status Bar */}
        <div className="bg-zinc-900/50 p-6 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2 w-full md:w-auto relative" ref={comboRef}>
            <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 block font-mono">
              Select competition
            </label>
            
            {/* Custom Searchable ComboBox Button */}
            <div
              onClick={() => setIsComboOpen((prev) => !prev)}
              className="bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold w-full md:w-96 flex items-center justify-between cursor-pointer hover:border-[#86f5f6]/50 transition-colors"
            >
              <span className="truncate font-sans">
                {currentEvent ? `${currentEvent.name} (${currentEvent.venue})` : "Select competition..."}
              </span>
              <ChevronDown className={cn("w-4 h-4 text-zinc-400 transition-transform", isComboOpen && "rotate-180")} />
            </div>

            {/* ComboBox Dropdown Popover */}
            {isComboOpen && (
              <div className="absolute top-full left-0 mt-2 w-full md:w-96 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl z-50 overflow-hidden font-sans">
                <div className="p-2.5 border-b border-zinc-800 flex items-center gap-2 bg-zinc-900/50">
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                  <input
                    type="text"
                    placeholder="Search competition name, venue..."
                    value={comboSearchQuery}
                    onChange={(e) => setComboSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-xs text-white focus:outline-none font-mono"
                    autoFocus
                  />
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-zinc-900 font-sans">
                  {filteredEventsForCombo.length === 0 ? (
                    <div className="p-3 text-xs text-zinc-500 text-center font-mono">No competitions found</div>
                  ) : (
                    filteredEventsForCombo.map((evt) => {
                      const isSelected = evt.id === selectedEventId;
                      return (
                        <div
                          key={evt.id}
                          onClick={() => {
                            setSelectedEventId(evt.id);
                            setIsComboOpen(false);
                            setComboSearchQuery("");
                          }}
                          className={cn(
                            "px-4 py-2.5 text-xs flex items-center justify-between cursor-pointer hover:bg-zinc-900 transition-colors",
                            isSelected && "bg-[#86f5f6]/10 text-[#86f5f6]"
                          )}
                        >
                          <div>
                            <span className="font-bold block text-white">{evt.name}</span>
                            <span className="text-[0.625rem] text-zinc-400 font-mono">{evt.category} • {evt.venue}</span>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#86f5f6]" />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
            <div className="text-left">
              <span className="text-[0.625rem] text-zinc-400 font-mono font-bold uppercase tracking-wider block">Status</span>
              <span className="text-sm font-bold text-white flex items-center gap-1.5 font-mono">
                <Radio className="w-4 h-4 text-[#86f5f6] animate-pulse" />
                {currentEvent.status.toUpperCase()}
              </span>
            </div>

            <button
              onClick={handleToggleEventStatus}
              className="px-4 py-2.5 rounded-xl font-extrabold text-xs bg-black text-[#86f5f6] border border-[#86f5f6]/60 hover:bg-[#86f5f6]/10 hover:border-[#86f5f6] hover:text-white transition-all cursor-pointer shadow-sm"
            >
              Toggle Status ({currentEvent.status === "pending" ? "Set Live" : currentEvent.status === "live" ? "Set Completed" : "Reset Pending"})
            </button>
          </div>
        </div>


        {/* Camera / Manual Check-In Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Scanner Console (Left Column) */}
          <div className="lg:col-span-5 bg-zinc-900/50 p-6 rounded-2xl border border-zinc-800 space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#86f5f6]" /> Gate Pass Verification
              </h3>

              <div className="flex gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  onClick={() => setActiveTab("camera")}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                    activeTab === "camera"
                      ? "bg-black text-[#86f5f6] border border-[#86f5f6]/50 shadow-sm"
                      : "text-zinc-400 hover:text-white border border-transparent"
                  )}
                >
                  Camera
                </button>
                <button
                  onClick={() => {
                    setActiveTab("manual");
                    setScannerActive(false);
                  }}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                    activeTab === "manual"
                      ? "bg-black text-[#86f5f6] border border-[#86f5f6]/50 shadow-sm"
                      : "text-zinc-400 hover:text-white border border-transparent"
                  )}
                >
                  Manual
                </button>
              </div>
            </div>

            {/* Camera Viewfinder with html5-qrcode Integration */}
            {activeTab === "camera" && (
              <div className="space-y-4 text-center">
                <div className="relative aspect-square max-w-xs mx-auto bg-black rounded-2xl border-2 border-dashed border-[#86f5f6]/40 flex flex-col items-center justify-center p-2 overflow-hidden">
                  {scannerActive ? (
                    <div className="w-full h-full relative overflow-hidden rounded-xl">
                      <div id="invigilator-qr-reader" className="w-full h-full" />
                    </div>
                  ) : (
                    <div className="space-y-3 p-6 text-center">
                      <Camera className="w-16 h-16 text-zinc-600 mx-auto" />
                      <p className="text-xs text-zinc-400 max-w-xs">
                        {isRosterEffectivelyFinalized
                          ? "Attendance is finalized & locked. Camera scanning is disabled."
                          : "Click below to activate device webcam and scan candidate QR pass codes."}
                      </p>
                    </div>
                  )}
                </div>

                <button
                  disabled={isRosterEffectivelyFinalized}
                  onClick={() => {
                    if (isRosterEffectivelyFinalized) return;
                    setScannerActive((prev) => !prev);
                  }}
                  className={cn(
                    "w-full py-3 rounded-xl font-extrabold text-xs transition-all shadow-sm font-mono",
                    isRosterEffectivelyFinalized
                      ? "bg-zinc-900 text-zinc-500 border border-zinc-800 cursor-not-allowed opacity-50"
                      : scannerActive
                      ? "bg-black text-rose-400 border border-rose-500/60 hover:bg-rose-500/10 hover:border-rose-500 cursor-pointer"
                      : "bg-black text-[#86f5f6] border border-[#86f5f6]/60 hover:bg-[#86f5f6]/10 hover:border-[#86f5f6] hover:text-white cursor-pointer"
                  )}
                >
                  {isRosterEffectivelyFinalized
                    ? "Scanner Locked (Attendance Finalized)"
                    : scannerActive
                    ? "Stop Camera Scanner"
                    : "Start Camera Webcam Scanner"}
                </button>
              </div>
            )}

            {/* Secure Manual Chest No Entry Form (Only shown when switched to Manual tab) */}
            {activeTab === "manual" && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider font-mono block">
                    Manual Gate Check-In
                  </label>
                  <p className="text-[0.6875rem] text-zinc-500 font-mono">
                    Enter candidate chest number or digital QR pass hash to verify attendance.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSimulateScan(scannedHash);
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    disabled={isRosterEffectivelyFinalized}
                    placeholder={isRosterEffectivelyFinalized ? "Attendance locked (read-only)" : "e.g. COG4011"}
                    value={scannedHash}
                    onChange={(e) => setScannedHash(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#86f5f6]/50 font-mono transition-colors disabled:opacity-40"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={isRosterEffectivelyFinalized || !scannedHash.trim()}
                    className="w-full py-3 bg-black text-[#86f5f6] border border-[#86f5f6]/60 hover:bg-[#86f5f6]/10 hover:border-[#86f5f6] hover:text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-40 disabled:cursor-not-allowed font-mono"
                  >
                    {isRosterEffectivelyFinalized ? "Check-in Locked (Finalized)" : "Verify Gate Pass"}
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Enrolled Candidate Attendance List (Right Column - Read-Only Live Tracker) */}
          <div className="lg:col-span-7 bg-zinc-900/50 p-6 rounded-2xl border border-zinc-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-[#86f5f6]" /> Candidate Roster
                </h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">
                  {isGroupEvent
                    ? `Live verification tracking (${groupVerifiedCount} of ${groupTotalCount} teams verified • ${verifiedCount} of ${enrolledForEvent.length} candidates)`
                    : `Live verification tracking (${verifiedCount} of ${enrolledForEvent.length} verified)`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isRosterEffectivelyFinalized ? (
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 text-xs font-mono font-extrabold uppercase tracking-wider">
                    <Lock className="w-3.5 h-3.5 text-rose-400" /> Attendance Finalized & Locked
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (!canFinalizeAttendance) {
                        showToast("Cannot finalize: At least 1 candidate must be verified, or all candidates marked absent.");
                        return;
                      }
                      setIsFinalizeModalOpen(true);
                    }}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-black font-mono transition-all flex items-center gap-1.5 active:scale-95",
                      canFinalizeAttendance
                        ? "cursor-pointer bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black shadow-md"
                        : "cursor-not-allowed bg-zinc-800 text-zinc-500 border border-zinc-700/50"
                    )}
                    title={
                      canFinalizeAttendance
                        ? "Finalize Attendance"
                        : "Verify at least 1 candidate (or mark all absent) to finalize attendance"
                    }
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Finalize Attendance
                  </button>
                )}
              </div>
            </div>

            {/* In-Roster Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder={isGroupEvent ? "Filter roster by team name, member name, or chest no..." : "Filter roster by candidate name, chest no, or team..."}
                value={rosterSearchQuery}
                onChange={(e) => setRosterSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl pl-9 pr-8 py-2 focus:outline-none focus:border-[#86f5f6]/50 font-mono placeholder:text-zinc-600 transition-colors"
              />
              {rosterSearchQuery && (
                <button
                  onClick={() => setRosterSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {isGroupEvent ? (
                groupedRoster.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-500 font-mono bg-zinc-950/40 rounded-xl border border-dashed border-zinc-800">
                    {rosterSearchQuery
                      ? `No teams match "${rosterSearchQuery}"`
                      : "No teams enrolled in this group competition."}
                  </div>
                ) : (
                  groupedRoster.map((group) => {
                    const isCheckedIn = group.isCheckedIn;
                    const isAbsent = group.isAbsent;

                    return (
                      <div
                        key={group.key || `${group.teamName}_group_${group.subGroupIndex}`}
                        className={cn(
                          "p-4 sm:p-5 rounded-2xl border transition-all space-y-3.5 shadow-sm",
                          isCheckedIn
                            ? "bg-emerald-950/15 border-emerald-500/30"
                            : isAbsent
                            ? "bg-rose-950/20 border-rose-500/30"
                            : "bg-zinc-950/80 border-zinc-800/80 hover:border-zinc-700"
                        )}
                      >
                        {/* Group Header: Team Name, Member Count, Code Letter Badge & Action Button */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800/60">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <div className="flex items-center gap-2">
                              <div
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: group.teamColor || "#86f5f6" }}
                              />
                              <h4 className="font-black text-white text-base tracking-tight">
                                {group.displayName}
                              </h4>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full text-[0.6875rem] font-mono font-bold bg-zinc-900 text-zinc-300 border border-zinc-800">
                              {group.members.length} {group.members.length === 1 ? "Member" : "Members"}
                            </span>
                            {isCheckedIn && group.secretCode && (
                              <span
                                className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-black bg-[#86f5f6]/15 text-[#86f5f6] border border-[#86f5f6]/40 shadow-sm"
                                title="Assigned Code Letter"
                              >
                                Code {group.secretCode.replace(/^Code\s*/i, "").trim()}
                              </span>
                            )}
                          </div>

                          {/* Right Side Action / Status */}
                          <div className="shrink-0 flex items-center gap-2">
                            {isCheckedIn ? (
                              <div className="flex items-center gap-2">
                                {group.checkedInAt && (
                                  <span className="text-emerald-400/80 text-[0.6875rem] font-mono hidden sm:inline">
                                    Verified at {new Date(group.checkedInAt).toLocaleTimeString([], {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Verified
                                </span>
                              </div>
                            ) : isAbsent ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/30">
                                <UserX className="w-3.5 h-3.5 text-rose-400" /> Absent
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={isRosterEffectivelyFinalized}
                                onClick={() => handleStartGroupBlindDraw(group)}
                                className="inline-flex items-center gap-2 text-xs font-mono font-black px-4 py-2 rounded-xl bg-zinc-900 hover:bg-[#86f5f6]/15 text-zinc-200 hover:text-[#86f5f6] border border-zinc-700 hover:border-[#86f5f6]/60 transition-all cursor-pointer group/btn disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-[#86f5f6]/10 active:scale-95"
                                title={`Start Gate Check-in & Blind Draw for ${group.displayName}`}
                              >
                                <Sparkles className="w-3.5 h-3.5 text-[#86f5f6] group-hover/btn:rotate-12 transition-transform" />
                                <span>Check-In / Draw</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Members List inside Team Box */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {group.members.map((m: any, mIdx: number) => (
                            <div
                              key={m.registration.id || mIdx}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 text-xs font-mono"
                            >
                              <div className="flex items-center gap-2 truncate mr-2">
                                <span className="w-5 h-5 rounded-full bg-zinc-800 text-zinc-400 text-[0.625rem] font-bold flex items-center justify-center shrink-0">
                                  {mIdx + 1}
                                </span>
                                <span className="font-bold text-zinc-200 truncate" title={m.name}>
                                  {m.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-zinc-500 text-[0.625rem]">CHEST:</span>
                                <span className="font-black text-cyan-400 text-xs bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                                  {m.chestNumber}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )
              ) : (
                filteredRoster.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-500 font-mono bg-zinc-950/40 rounded-xl border border-dashed border-zinc-800">
                    {rosterSearchQuery
                      ? `No candidates match "${rosterSearchQuery}"`
                      : "No candidates enrolled in this competition."}
                  </div>
                ) : (
                  filteredRoster.map((ec, idx) => {
                    const cand = allCandidates.find((c) => c.id === ec.candidate_id);
                    const isCheckedIn = ec.checkin_status === "checked_in";
                    const isAbsent =
                      ec.checkin_status === "absent" ||
                      ec.status === "ABSENT" ||
                      (isRosterEffectivelyFinalized && !isCheckedIn);

                    return (
                      <div
                        key={ec.id ? `${ec.id}` : `${ec.candidate_id || "cand"}-${idx}`}
                        className={cn(
                          "p-3.5 sm:p-4 rounded-xl border transition-all flex items-center justify-between gap-4",
                          isCheckedIn
                            ? "bg-emerald-950/15 border-emerald-500/30"
                            : isAbsent
                            ? "bg-rose-950/20 border-rose-500/30"
                            : "bg-zinc-950/80 border-zinc-800/80 hover:border-zinc-700"
                        )}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white text-sm truncate">
                              {cand?.name || ec.candidate_name}
                            </span>
                            {isCheckedIn && ec.secret_code && (
                              <span 
                                className="px-2 py-0.5 rounded text-[0.625rem] font-mono font-extrabold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                                title="Assigned Code Letter"
                              >
                                Code {ec.secret_code.replace(/^Code\s*/i, "").trim()}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded text-[0.625rem] font-mono font-bold bg-zinc-900 text-zinc-300 border border-zinc-800">
                              {cand?.team_name || ec.team_name}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 font-mono flex items-center gap-3 flex-wrap">
                            <span>
                              Chest No: <strong className="text-white font-mono">{cand?.chest_number || ec.chest_number}</strong>
                            </span>
                            {isCheckedIn && ec.checked_in_at && (
                              <span className="text-emerald-400/80 text-[0.6875rem]">
                                Verified at {new Date(ec.checked_in_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Strict Read-Only Status Indicator */}
                        <div className="shrink-0">
                          {isCheckedIn ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Verified
                            </span>
                          ) : isAbsent ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/30">
                              <UserX className="w-3.5 h-3.5 text-rose-400" /> Absent
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isRosterEffectivelyFinalized}
                              onClick={() => handleSimulateScan(cand?.chest_number || ec.chest_number || ec.candidate_id)}
                              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-[#86f5f6]/15 text-zinc-300 hover:text-[#86f5f6] border border-zinc-800 hover:border-[#86f5f6]/50 transition-all cursor-pointer group/btn disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Start Gate Check-in & Blind Draw"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[#86f5f6] group-hover/btn:rotate-12 transition-transform" />
                              <span>Check-In / Draw</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )
              )}
            </div>

            {/* Bottom Finalize Attendance Summary / Action */}
            {isRosterEffectivelyFinalized ? (
              <div className="pt-3 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400 font-mono">
                <div className="flex items-center gap-2 text-rose-400 font-bold">
                  <Lock className="w-3.5 h-3.5 text-rose-400" />
                  <span>Attendance Finalized & Locked (Read-Only Mode)</span>
                </div>
                <span className="text-zinc-400 font-mono">
                  {isGroupEvent
                    ? `${groupVerifiedCount} Teams Verified • ${groupAbsentCount} Absent`
                    : `${verifiedCount} Verified • ${absentCount} Absent`}
                </span>
              </div>
            ) : (isGroupEvent ? allGroupedRoster.length > 0 : enrolledForEvent.length > 0) ? (
              <div className="pt-3 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-xs text-zinc-400 font-mono">
                  {isGroupEvent
                    ? groupPendingCount === 0
                      ? "All enrolled teams are verified!"
                      : `${groupPendingCount} team${groupPendingCount === 1 ? "" : "s"} (${pendingCount} candidate${pendingCount === 1 ? "" : "s"}) awaiting verification.`
                    : pendingCount === 0
                    ? "All enrolled candidates are verified!"
                    : `${pendingCount} candidate${pendingCount === 1 ? "" : "s"} awaiting verification.`}
                </span>
                <button
                  onClick={() => {
                    if (!canFinalizeAttendance) {
                      showToast("Cannot finalize: At least 1 candidate must be verified, or all candidates marked absent.");
                      return;
                    }
                    setIsFinalizeModalOpen(true);
                  }}
                  className={cn(
                    "w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-extrabold font-mono transition-all flex items-center justify-center gap-2 active:scale-95",
                    canFinalizeAttendance
                      ? "cursor-pointer bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black shadow-md"
                      : "cursor-not-allowed bg-zinc-800 text-zinc-500 border border-zinc-700/50"
                  )}
                  title={
                    canFinalizeAttendance
                      ? "Finalize Attendance"
                      : "Verify at least 1 candidate (or mark all absent) to finalize attendance"
                  }
                >
                  <ShieldCheck className="w-4 h-4" />
                  Finalize Attendance ({isGroupEvent ? `${groupPendingCount} Teams / ${pendingCount} Absent` : `${pendingCount} Absent`})
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </main>

      {/* Action Notification Toast */}
      <DarkToast message={toastMessage} />
    </div>
  );
}
