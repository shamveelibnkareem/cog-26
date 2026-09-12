"use client";

import { useState, useEffect, useRef, useMemo } from "react";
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
  finalizeEventAttendance,
  fetchEventAttendanceLock,
  generateCodeLetters,
  isSupabaseConfigured,
} from "@/lib/supabaseData";
import { createClient } from "@/lib/supabase/client";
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
  const autoDismissTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cooldownTimerRef = useRef<NodeJS.Timeout | null>(null);

  const dismissSuccessModal = () => {
    if (autoDismissTimerRef.current) {
      clearTimeout(autoDismissTimerRef.current);
      autoDismissTimerRef.current = null;
    }
    setScannedSuccessData(null);

    // Keep scanning paused for a 500ms cooldown so the scanner doesn't immediately re-scan the same physical badge/QR
    if (cooldownTimerRef.current) {
      clearTimeout(cooldownTimerRef.current);
    }
    cooldownTimerRef.current = setTimeout(() => {
      isScanningPausedRef.current = false;
    }, 500);
  };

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
  }, [scannedSuccessData]);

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
        if (st === "live" || st === "ongoing" || st === "completed" || Boolean((initEvt as any)?.attendance_finalized)) {
          setIsAttendanceFinalized(true);
        }
      }
      setIsLoading(false);
    }
    loadData();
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
          html5QrCode
            .start(
              { facingMode: "environment" },
              { fps: 10, qrbox: { width: 220, height: 220 } },
              (decodedText) => {
                if (!isStopped && !isScanningPausedRef.current) {
                  handleSimulateScan(decodedText);
                }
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
        if (html5QrCode) {
          if (html5QrCode.isScanning) {
            html5QrCode.stop().then(() => html5QrCode?.clear()).catch(() => {});
          } else {
            try { html5QrCode.clear(); } catch (_) {}
          }
        }
      };
    }
  }, [scannerActive, activeTab, selectedEventId]);

  const currentEvent = events.find((e) => e.id === selectedEventId) || events[0];
  const enrolledForEvent = useMemo(() => {
    const rawList = candidateList.filter((ec) => ec.event_id === selectedEventId);
    return generateCodeLetters(rawList, currentEvent);
  }, [candidateList, selectedEventId, currentEvent]);

  // Immediate synchronous lock status derived from event status (ONGOING, LIVE, COMPLETED)
  const currentEventStatus = (currentEvent?.status || "").toLowerCase();
  const isEventStatusFinalized =
    currentEventStatus === "live" ||
    currentEventStatus === "ongoing" ||
    currentEventStatus === "completed" ||
    Boolean((currentEvent as any)?.attendance_finalized);

  const isRosterEffectivelyFinalized = Boolean(
    isAttendanceFinalized || isEventStatusFinalized
  );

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

    if (nextStatus === "pending") {
      setIsAttendanceFinalized(false);
    } else {
      setIsAttendanceFinalized(true);
      // Automatically transition unverified candidates to absent if setting event to live or completed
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

  // Sync attendance lock status whenever selected competition or events change
  useEffect(() => {
    if (!selectedEventId) return;

    const evt = events.find((e) => e.id === selectedEventId);
    const st = (evt?.status || "").toLowerCase();
    const isStatusLocked = st === "live" || st === "ongoing" || st === "completed" || Boolean((evt as any)?.attendance_finalized);

    const eventRegs = candidateList.filter((c) => c.event_id === selectedEventId);
    const hasAbsentInRegs = eventRegs.some((c) => c.checkin_status === "absent" || c.status === "ABSENT");

    if (isStatusLocked || hasAbsentInRegs) {
      setIsAttendanceFinalized(true);
    }

    async function loadLockStatus() {
      const lock = await fetchEventAttendanceLock(selectedEventId);
      const isFinal = lock.finalized || isStatusLocked || hasAbsentInRegs;
      setIsAttendanceFinalized(isFinal);
      setAttendanceFinalizedAt(lock.finalized_at || (isStatusLocked ? (evt as any)?.attendance_finalized_at || null : null));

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
      }
    }
    loadLockStatus();
  }, [selectedEventId, events, candidateList]);

  // Real-time synchronization for attendance finalization broadcast
  useEffect(() => {
    if (!isSupabaseConfigured() || !selectedEventId) return;
    const supabase = createClient();
    const channel = supabase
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

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedEventId]);

  const handleSimulateScan = async (hash: string) => {
    if (isRosterEffectivelyFinalized) {
      showToast("Attendance for this competition is finalized & locked.");
      return;
    }
    if (isScanningPausedRef.current) return;
    const trimmed = hash.trim();
    if (!trimmed) return;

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
        return;
      }

      if (reg.checkin_status === "checked_in") {
        showToast(`${matched.name} [${matched.chest_number}] is ALREADY verified!`);
        return;
      }

      if (reg.checkin_status === "absent" || reg.status === "ABSENT") {
        showToast(`${matched.name} was marked ABSENT for this competition.`);
        return;
      }

      // Pause scanner immediately to prevent duplicate frame scans
      isScanningPausedRef.current = true;
      const checkinTime = new Date().toISOString();

      setCandidateList((prev) =>
        prev.map((item) =>
          item.candidate_id === matched.id && item.event_id === selectedEventId
            ? {
                ...item,
                checkin_status: "checked_in",
                checked_in_at: checkinTime,
              }
            : item
        )
      );

      // Write immediately to Supabase database (real-time safe storage)
      await updateCheckinStatus(matched.id, selectedEventId, "checked_in", reg.id);
      setScannedHash("");
      showToast(`Verified & Checked In ${matched.name} [Chest No: ${matched.chest_number}]!`);

      // Trigger prominent success popup modal
      setScannedSuccessData({
        candidateId: matched.id,
        name: matched.name,
        chestNumber: matched.chest_number || "N/A",
        teamName: matched.team_name || "N/A",
        teamColor: matched.team_color,
        eventName: currentEvent?.name,
        venue: currentEvent?.venue,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      });
    } else {
      showToast(`Invalid QR Pass or no candidate found matching "${trimmed}"!`);
    }
  };

  const handleConfirmFinalizeAttendance = async () => {
    if (!selectedEventId || isFinalizing) return;
    setIsFinalizing(true);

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
    setIsFinalizing(false);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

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
          badgeColor="emerald"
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
        badgeColor="emerald"
        icon={QrCode}
      />

      {/* Toast Notification */}
      <DarkToast message={toastMessage} />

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
              <p className="text-[11px] text-zinc-500 font-mono">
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
              <p className="text-zinc-400 text-[11px] leading-relaxed">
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
                  {pendingCandidates.map((c) => {
                    const cand = allCandidates.find((ac) => ac.id === c.candidate_id);
                    return (
                      <div
                        key={c.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/60 border border-zinc-800 text-xs font-mono"
                      >
                        <div className="truncate mr-2">
                          <span className="font-bold text-white mr-1.5">{cand?.name || c.candidate_name}</span>
                          <span className="text-zinc-500 text-[11px]">({cand?.team_name || c.team_name})</span>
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
                disabled={isFinalizing}
                onClick={handleConfirmFinalizeAttendance}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-98 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer font-mono flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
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
              <span className="text-[10px] text-zinc-400 uppercase font-bold block font-mono">Enrolled</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-white">
                {enrolledForEvent.length}
              </span>
            </div>
            <div className="w-[1px] h-8 bg-zinc-800" />
            <div className="text-center px-2">
              <span className="text-[10px] text-emerald-400 uppercase font-bold block font-mono">Verified</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-emerald-400">
                {verifiedCount}
              </span>
            </div>
            {absentCount > 0 && (
              <>
                <div className="w-[1px] h-8 bg-zinc-800" />
                <div className="text-center px-2">
                  <span className="text-[10px] text-rose-400 uppercase font-bold block font-mono">Absent</span>
                  <span className="text-xl sm:text-2xl font-black font-mono text-rose-400">
                    {absentCount}
                  </span>
                </div>
              </>
            )}
            <div className="w-[1px] h-8 bg-zinc-800" />
            <div className="text-center px-2">
              <span className="text-[10px] text-amber-400 uppercase font-bold block font-mono">Pending</span>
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
                            <span className="text-[10px] text-zinc-400 font-mono">{evt.category} • {evt.venue}</span>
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
              <span className="text-[10px] text-zinc-400 font-mono font-bold uppercase tracking-wider block">Status</span>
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
                  <p className="text-[11px] text-zinc-500 font-mono">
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
                  Live verification tracking ({verifiedCount} of {enrolledForEvent.length} verified)
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isRosterEffectivelyFinalized ? (
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 text-xs font-mono font-extrabold uppercase tracking-wider">
                    <Lock className="w-3.5 h-3.5 text-rose-400" /> Attendance Finalized & Locked
                  </div>
                ) : (
                  <button
                    onClick={() => setIsFinalizeModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl text-xs font-black font-mono transition-all cursor-pointer bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black shadow-md flex items-center gap-1.5 active:scale-95"
                  >
                    <ShieldCheck className="w-4 h-4 text-black" />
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
                placeholder="Filter roster by candidate name, chest no, or team..."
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
              {filteredRoster.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500 font-mono bg-zinc-950/40 rounded-xl border border-dashed border-zinc-800">
                  {rosterSearchQuery
                    ? `No candidates match "${rosterSearchQuery}"`
                    : "No candidates enrolled in this competition."}
                </div>
              ) : (
                filteredRoster.map((ec) => {
                  const cand = allCandidates.find((c) => c.id === ec.candidate_id);
                  const isCheckedIn = ec.checkin_status === "checked_in";
                  const isAbsent =
                    ec.checkin_status === "absent" ||
                    ec.status === "ABSENT" ||
                    (isRosterEffectivelyFinalized && !isCheckedIn);

                  return (
                    <div
                      key={ec.id}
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
                          {ec.secret_code && (
                            <span 
                              className="px-2 py-0.5 rounded text-[10px] font-mono font-extrabold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                              title="Code Letter"
                            >
                              Code {ec.secret_code.replace(/^Code\s*/i, "").trim()}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-zinc-900 text-zinc-300 border border-zinc-800">
                            {cand?.team_name || ec.team_name}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-400 font-mono flex items-center gap-3 flex-wrap">
                          <span>
                            Chest No: <strong className="text-white font-mono">{cand?.chest_number || ec.chest_number}</strong>
                          </span>
                          {isCheckedIn && ec.checked_in_at && (
                            <span className="text-emerald-400/80 text-[11px]">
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
                          <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium px-3 py-1.5 rounded-lg bg-zinc-900 text-zinc-400 border border-zinc-800">
                            <Clock className="w-3.5 h-3.5 text-zinc-500" /> Pending
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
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
                  {verifiedCount} Verified • {absentCount} Absent
                </span>
              </div>
            ) : enrolledForEvent.length > 0 ? (
              <div className="pt-3 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-xs text-zinc-400 font-mono">
                  {pendingCount === 0
                    ? "All enrolled candidates are verified!"
                    : `${pendingCount} candidate${pendingCount === 1 ? "" : "s"} awaiting verification.`}
                </span>
                <button
                  onClick={() => setIsFinalizeModalOpen(true)}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-extrabold font-mono transition-all cursor-pointer bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black shadow-md flex items-center justify-center gap-2 active:scale-95"
                >
                  <ShieldCheck className="w-4 h-4 text-black" />
                  Finalize Attendance ({pendingCount} Absent)
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
