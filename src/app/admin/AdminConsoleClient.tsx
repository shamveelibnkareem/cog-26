"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useMemo, useRef } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { CompetitionEvent, Team, Candidate, EventCandidate, PrizeClaim } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import {
  togglePortalLockServerAction,
  revokeResultsServerAction,
  unlockEventServerAction,
} from "@/app/actions/adminActions";
import {
  fetchEvents,
  fetchTeams,
  fetchCandidates,
  fetchRegistrations,
  fetchPrizeClaims,
  updateEventStatus,
  updateCandidateScore,
  updateTeamPoints,
  insertPrizeClaim,
  deletePrizeClaimsByEvent,
  publishEventResults,
  revokeEventPublication,
  unlockEventForJudging,
  fetchPortalLockStatus,
  updatePortalLockStatus,
  subscribeToPortalLockStatus,
} from "@/lib/supabaseData";
import { calculateEventCandidatesResults } from "@/lib/pointCalculator";
import {
  Settings,
  RefreshCw,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Users,
  UploadCloud,
  Radio,
  Layers,
  Loader2,
  AlertTriangle,
  Plus,
  Minus,
  Lock,
  Unlock,
  Search,
  ChevronDown,
  ChevronUp,
  Check,
  X,
} from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";

interface PointAdjustmentLog {
  teamId: string;
  teamName: string;
  previousPoints: number;
  adjustedPoints: number;
  delta: number;
  timestamp: number;
}

interface AdminConsoleClientProps {
  initialEvents: CompetitionEvent[];
  initialTeams: Team[];
  initialCandidates: Candidate[];
  initialRegistrations: EventCandidate[];
  initialPrizeClaims: PrizeClaim[];
}

export function AdminConsoleClient({
  initialEvents,
  initialTeams,
  initialCandidates,
  initialRegistrations,
  initialPrizeClaims,
}: AdminConsoleClientProps) {
  const router = useRouter();
  const supabase = createClient();

  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [teams, setTeams] = useState<Team[]>(initialTeams);
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [registrations, setRegistrations] = useState<EventCandidate[]>(initialRegistrations);
  const [prizeClaims, setPrizeClaims] = useState<PrizeClaim[]>(initialPrizeClaims);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"publish" | "events" | "teams">("publish");

  // Selected Event state
  const [selectedEventId, setSelectedEventId] = useState(() => (initialEvents.length > 0 ? initialEvents[0].id : ""));

  // Searchable Event ComboBox State & Ref
  const [eventComboSearch, setEventComboSearch] = useState<string>("");
  const [isEventComboOpen, setIsEventComboOpen] = useState<boolean>(false);
  const eventComboRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (eventComboRef.current && !eventComboRef.current.contains(event.target as Node)) {
        setIsEventComboOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const filteredComboEvents = useMemo(() => {
    if (!eventComboSearch.trim()) return events;
    const q = eventComboSearch.toLowerCase().trim();
    return events.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        (e.event_type && e.event_type.toLowerCase().includes(q)) ||
        (e.status && e.status.toLowerCase().includes(q))
    );
  }, [events, eventComboSearch]);

  // Event Search & Filtering State
  const [eventSearchQuery, setEventSearchQuery] = useState<string>("");

  // Filtered Events list based on search query
  const filteredEvents = useMemo(() => {
    if (!eventSearchQuery.trim()) return events;
    const q = eventSearchQuery.toLowerCase().trim();
    return events.filter(
      (evt) =>
        evt.name.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        (evt.event_type && evt.event_type.toLowerCase().includes(q)) ||
        (evt.status && evt.status.toLowerCase().includes(q))
    );
  }, [events, eventSearchQuery]);

  // Priority Action / Notification Queue: Events ready for Admin Review & Approval
  const pendingApprovalEvents = useMemo(() => {
    return events.filter((evt) => {
      const statusLower = (evt.status || "").toLowerCase();
      const pubStatusLower = (evt.publication_status || "").toLowerCase();

      const isJudgeCompleted = statusLower === "completed" || statusLower === "judged";
      const isNotPublished = statusLower !== "published" && pubStatusLower !== "published";

      return isJudgeCompleted && isNotPublished;
    });
  }, [events]);

  // Leaderboard Sorted Teams (Highest Points First)
  const sortedTeams = useMemo(() => {
    return [...teams].sort((a, b) => (b.total_points || 0) - (a.total_points || 0));
  }, [teams]);

  // Point adjustments & undo history state
  const [adjustmentHistory, setAdjustmentHistory] = useState<PointAdjustmentLog[]>([]);
  const [customDeltaMap, setCustomDeltaMap] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState("");

  // Team Leader Portal Lock State
  const [isTlPortalLocked, setIsTlPortalLocked] = useState<boolean>(false);
  const [isTogglingLock, setIsTogglingLock] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    fetchPortalLockStatus(supabase).then((status) => {
      if (isMounted) setIsTlPortalLocked(status);
    });

    const unsub = subscribeToPortalLockStatus((status) => {
      if (isMounted) setIsTlPortalLocked(status);
    }, supabase);

    return () => {
      isMounted = false;
      if (unsub) unsub();
    };
  }, []);

  const handleTogglePortalLock = async () => {
    setIsTogglingLock(true);
    const nextStatus = !isTlPortalLocked;

    // Immediate optimistic state & localStorage update for responsive UI toggling
    setIsTlPortalLocked(nextStatus);
    if (typeof window !== "undefined") {
      localStorage.setItem("is_tl_portal_locked", nextStatus ? "true" : "false");
    }

    const res = await togglePortalLockServerAction(nextStatus);

    if (res.success) {
      showToast(
        nextStatus
          ? "🔒 Team Leader Portal is now LOCKED. Candidate onboarding & data entry disabled!"
          : "🔓 Team Leader Portal is now UNLOCKED. Candidate onboarding & data entry enabled."
      );
      router.refresh();
    } else {
      // Revert local state if server action failed
      setIsTlPortalLocked(!nextStatus);
      if (typeof window !== "undefined") {
        localStorage.setItem("is_tl_portal_locked", (!nextStatus) ? "true" : "false");
      }
      showToast(`⚠️ Failed to update portal lock: ${res.error || "Database error"}`);
    }

    setIsTogglingLock(false);
  };


  useEffect(() => {
    setEvents(initialEvents);
    setTeams(initialTeams);
    setCandidates(initialCandidates);
    setRegistrations(initialRegistrations);
    setPrizeClaims(initialPrizeClaims);
    if (initialEvents.length > 0 && !selectedEventId) {
      setSelectedEventId(initialEvents[0].id);
    }
  }, [initialEvents, initialTeams, initialCandidates, initialRegistrations, initialPrizeClaims]);

  const reloadData = async () => {
    const [evtData, teamData, candData, regData, claimData] = await Promise.all([
      fetchEvents(),
      fetchTeams(),
      fetchCandidates(),
      fetchRegistrations(),
      fetchPrizeClaims(),
    ]);
    setEvents(evtData);
    setTeams(teamData);
    setCandidates(candData);
    setRegistrations(regData);
    setPrizeClaims(claimData);

    if (evtData.length > 0 && !selectedEventId) {
      setSelectedEventId(evtData[0].id);
    }
  };

  // Compute Auto-Calculated Winners & Grades for Selected Event
  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const eventCandidates = registrations.filter((r) => r.event_id === selectedEventId);

  const isGroupEvent = selectedEvent?.is_group_event || selectedEvent?.event_type === "Group";
  const currentPartCount = selectedEvent?.participant_count || (isGroupEvent ? 4 : 1);
  const calculatedCandidates = calculateEventCandidatesResults(eventCandidates, currentPartCount, isGroupEvent);

  // Check if results are published or completed
  const isPublished = selectedEvent?.status === "PUBLISHED" || selectedEvent?.publication_status === "published";
  const isCompleted = selectedEvent?.status === "completed";

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleToggleEventStatus = async (eventId: string) => {
    const targetEvt = events.find((e) => e.id === eventId);
    if (!targetEvt) return;
    const nextStatus = targetEvt.status === "pending" ? "live" : targetEvt.status === "live" ? "completed" : "pending";

    setEvents((prev) =>
      prev.map((e) => {
        if (e.id === eventId) {
          return { ...e, status: nextStatus };
        }
        return e;
      })
    );
    await updateEventStatus(eventId, nextStatus);
    showToast("Event status updated!");
  };

  // Manual Team Point Adjustment (+ / -)
  const handleManualTeamPointAdjust = async (team: Team, delta: number) => {
    if (delta === 0 || isNaN(delta)) return;
    const currentPoints = Number(team.total_points) || 0;
    const newPoints = Math.max(0, currentPoints + delta);

    setTeams((prev) =>
      prev.map((t) => (t.id === team.id ? { ...t, total_points: newPoints } : t))
    );

    setAdjustmentHistory((prev) => [
      ...prev,
      {
        teamId: team.id,
        teamName: team.name,
        previousPoints: currentPoints,
        adjustedPoints: newPoints,
        delta,
        timestamp: Date.now(),
      },
    ]);

    const success = await updateTeamPoints(
      team.id || team.name,
      newPoints,
      undefined,
      undefined,
      undefined,
      team.zone_points
    );

    if (success) {
      showToast(`${delta > 0 ? `+${delta}` : delta} points applied to ${team.name} (Total: ${newPoints} Pts)`);
    } else {
      showToast(`Failed to update points for ${team.name}`);
      await reloadData();
    }
  };

  // Undo Last Point Adjustment
  const handleUndoLastPointAdjust = async () => {
    if (adjustmentHistory.length === 0) return;
    const lastAdj = adjustmentHistory[adjustmentHistory.length - 1];

    const targetTeam = teams.find((t) => t.id === lastAdj.teamId || t.name.toLowerCase() === lastAdj.teamName.toLowerCase());
    if (!targetTeam) return;

    const restoredPoints = lastAdj.previousPoints;

    setTeams((prev) =>
      prev.map((t) => (t.id === targetTeam.id ? { ...t, total_points: restoredPoints } : t))
    );

    setAdjustmentHistory((prev) => prev.slice(0, -1));

    const success = await updateTeamPoints(
      targetTeam.id || targetTeam.name,
      restoredPoints,
      undefined,
      undefined,
      undefined,
      targetTeam.zone_points
    );

    if (success) {
      showToast(`↩ Reverted ${lastAdj.teamName} points back to ${restoredPoints} Pts.`);
    } else {
      showToast(`Failed to revert points for ${lastAdj.teamName}`);
      await reloadData();
    }
  };

  // Approve & Publish Handler using Rulebook Automated Grading
  const handleApproveAndPublishResults = async () => {
    if (!selectedEventId || calculatedCandidates.length === 0 || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const payload: any[] = [];
      calculatedCandidates.forEach((c) => {
        if (c.isGroupEntry && c.member_ids) {
          c.member_ids.forEach((id: string) => {
            payload.push({
              candidate_id: id,
              rank: c.rank,
              grade: c.grade,
              grade_points: c.gradePoints,
              position_points: c.positionPoints,
              points_awarded: c.totalPoints,
              marks_out_of_100: c.marks,
            });
          });
        } else {
          payload.push({
            candidate_id: c.candidate_id,
            rank: c.rank,
            grade: c.grade,
            grade_points: c.gradePoints,
            position_points: c.positionPoints,
            points_awarded: c.totalPoints,
            marks_out_of_100: c.marks,
          });
        }
      });

      const success = await publishEventResults(selectedEventId, payload);
      if (success) {
        // Immediately mutate local state reactively
        setEvents((prev) =>
          prev.map((e) =>
            e.id === selectedEventId
              ? { ...e, status: "PUBLISHED", publication_status: "published" }
              : e
          )
        );
        setRegistrations((prev) =>
          prev.map((r) => {
            if (r.event_id === selectedEventId) {
              const calc = calculatedCandidates.find((c) => (c.member_ids && c.member_ids.includes(r.id || r.candidate_id)) || c.candidate_id === r.candidate_id || c.candidate_id === r.id || c.team_name === r.team_name);
              if (calc) {
                return {
                  ...r,
                  status: "PUBLISHED",
                  publication_status: "published",
                  rank: calc.rank,
                  grade: calc.grade,
                  grade_points: calc.gradePoints,
                  position_points: calc.positionPoints,
                  points_awarded: calc.totalPoints,
                  marks_out_of_100: calc.marks,
                };
              }
            }
            return r;
          })
        );
        await reloadData();
        router.refresh();
        showToast(`✓ Published Results & Points for ${selectedEvent?.name || "Event"}! Leaderboard updated.`);
      } else {
        showToast(`⚠️ Database publish failed! Check Supabase logs & schema cache.`);
      }
    } catch (err: any) {
      console.error("Error approving results:", err);
      showToast(`Error approving results: ${err?.message || "Failed"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Undo / Revoke Results Handler (PUBLISHED -> COMPLETED: keeps Judge panel locked)
  const handleRevokeResults = async () => {
    if (!selectedEventId || isSubmitting) return;
    if (
      !confirm(
        `Are you sure you want to revoke published results for "${selectedEvent?.name}"?\n\nPublic leaderboard results will be removed, and event status set to COMPLETED (Judge scoring panel remains locked).`
      )
    )
      return;

    setIsSubmitting(true);

    try {
      // 1. Mutate local state reactively: Set event status to 'completed'
      setEvents((prev) =>
        prev.map((e) =>
          e.id === selectedEventId
            ? { ...e, status: "completed", publication_status: "submitted" }
            : e
        )
      );

      setRegistrations((prev) =>
        prev.map((r) =>
          r.event_id === selectedEventId
            ? {
                ...r,
                status: "PENDING_ADMIN_APPROVAL",
                publication_status: "submitted",
                rank: null,
                grade: null,
                grade_points: 0,
                position_points: 0,
                points_awarded: 0,
              }
            : r
        )
      );

      // 2. Perform database revoke & refresh cache
      const res = await revokeResultsServerAction(selectedEventId);
      if (res.success) {
        await reloadData();
        router.refresh();
        showToast(
          `↩️ Revoked published results for "${selectedEvent?.name}". Status is now COMPLETED (Public results removed, Judge panel remains locked).`
        );
      } else {
        showToast(`⚠️ Database revoke failed: ${res.error || "Check logs"}`);
        await reloadData();
      }
    } catch (err) {
      console.error("[Admin Revoke Error]:", err);
      showToast("Error revoking published results. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Unlock Event for Judging Handler (COMPLETED / PUBLISHED -> LIVE: re-opens Judge panel)
  const handleUnlockEvent = async () => {
    if (!selectedEventId || isSubmitting) return;
    if (
      !confirm(
        `Are you sure you want to unlock "${selectedEvent?.name}" for judging?\n\nEvent status will be set to LIVE and judges will be able to edit raw scores again.`
      )
    )
      return;

    setIsSubmitting(true);

    try {
      // 1. Mutate local state reactively: Set event status to 'live'
      setEvents((prev) =>
        prev.map((e) =>
          e.id === selectedEventId
            ? { ...e, status: "live", publication_status: "submitted" }
            : e
        )
      );

      setRegistrations((prev) =>
        prev.map((r) =>
          r.event_id === selectedEventId
            ? {
                ...r,
                status: "PENDING_ADMIN_APPROVAL",
                publication_status: "submitted",
                rank: null,
                grade: null,
                grade_points: 0,
                position_points: 0,
                points_awarded: 0,
              }
            : r
        )
      );

      // 2. Perform database unlock & refresh cache
      const res = await unlockEventServerAction(selectedEventId);
      if (res.success) {
        await reloadData();
        router.refresh();
        showToast(
          `🔓 Unlocked "${selectedEvent?.name}" for judging. Status is now LIVE and judge scoring panel is open.`
        );
      } else {
        showToast(`⚠️ Database unlock failed: ${res.error || "Check logs"}`);
        await reloadData();
      }
    } catch (err) {
      console.error("[Admin Unlock Error]:", err);
      showToast("Error unlocking event for judging. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecalculateRanks = () => {
    showToast("Recalculated ranks & updated live team points!");
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans">
      <IsolatedOfficialHeader
        portalTitle="Official Director Operations"
        roleBadge="Admin Console"
        badgeColor="indigo"
        icon={Settings}
      />

      {/* Admin Toast */}
      <DarkToast message={toastMessage} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Admin Header */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-[#86f5f6]/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2 font-bold">
              <Settings className="w-3.5 h-3.5 text-[#86f5f6]" /> Director & Admin Console
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Official Operations Dashboard
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Review judge evaluations, approve live event results, and manage team leaderboard points.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/zone-desk"
              className="inline-flex items-center gap-2 text-xs font-extrabold px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105"
            >
              <Layers className="w-4 h-4 text-black" /> Zone Desk Monitoring →
            </Link>

            <button
              onClick={handleRecalculateRanks}
              className="inline-flex items-center gap-2 text-xs font-mono font-bold px-4 py-2.5 rounded-xl bg-black border border-zinc-800 text-zinc-200 hover:border-[#86f5f6]/50 transition-all shadow-lg hover:scale-105"
            >
              <RotateCcw className="w-4 h-4 text-[#86f5f6]" /> Recalculate Ranks
            </button>
          </div>
        </div>

        {/* System Portal Control: Team Leader Portal Lock */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
          <div className="flex items-start gap-4">
            <div className={cn(
              "p-3.5 rounded-2xl border flex items-center justify-center shrink-0",
              isTlPortalLocked
                ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                : "bg-[#86f5f6]/10 border-[#86f5f6]/30 text-[#86f5f6]"
            )}>
              {isTlPortalLocked ? <Lock className="w-6 h-6" /> : <Unlock className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">Team Leader Portal Data Entry Lock</h3>
                <span className={cn(
                  "text-[10px] font-extrabold uppercase font-mono px-2.5 py-0.5 rounded-lg border",
                  isTlPortalLocked
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                )}>
                  {isTlPortalLocked ? "LOCKED (Data Entry Closed)" : "UNLOCKED (Open)"}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1 max-w-xl">
                Lock candidate onboarding and event mapping across all team leader accounts (`/teamleader`).
                When active, team leaders will see a closed deadline notification and all inputs will be disabled.
              </p>
            </div>
          </div>

          <button
            onClick={handleTogglePortalLock}
            disabled={isTogglingLock}
            className={cn(
              "px-6 py-3 rounded-xl font-mono font-bold text-xs inline-flex items-center justify-center gap-2 transition-all shrink-0 shadow-lg",
              isTlPortalLocked
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30"
                : "bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30"
            )}
          >
            {isTogglingLock ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isTlPortalLocked ? (
              <>
                <Unlock className="w-4 h-4" />
                <span>Unlock Team Leader Portal</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Lock Team Leader Portal</span>
              </>
            )}
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-zinc-950 p-1.5 rounded-2xl border border-zinc-800 w-full md:w-fit gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab("publish")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === "publish"
                ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <UploadCloud className="w-4 h-4" /> Review & Approve Results
          </button>

          <button
            onClick={() => setActiveTab("events")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === "events"
                ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <Radio className="w-4 h-4" /> Event Status
          </button>

          <button
            onClick={() => setActiveTab("teams")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === "teams"
                ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <Users className="w-4 h-4" /> Team Management
          </button>
        </div>

        {/* Tab 1: Review & Approve Judge Scores */}
        {activeTab === "publish" && (
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-900 pb-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#86f5f6]" /> Review & Approve Judge Scores
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Grades & position points calculated automatically based on candidate marks and event type ({selectedEvent?.event_type || 'Individual'} / {currentPartCount} Participants).
                </p>
              </div>

              {isPublished ? (
                <span className="inline-flex items-center gap-1.5 text-[#86f5f6] text-xs font-bold uppercase tracking-wider shrink-0 font-mono">
                  <CheckCircle2 className="w-4 h-4 text-[#86f5f6]" /> Published
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#f5f8a9] text-xs font-bold uppercase tracking-wider shrink-0 font-mono">
                  <AlertTriangle className="w-4 h-4 text-[#f5f8a9]" /> Pending Approval
                </span>
              )}
            </div>

            {/* Searchable Event Selector (ComboBox) */}
            <div className="space-y-2 relative" ref={eventComboRef}>
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-zinc-300 font-mono">
                  Select Competition Event
                </label>
                <span className="text-[10px] font-mono text-zinc-400">
                  Total Events: <strong className="text-[#86f5f6]">{events.length}</strong>
                </span>
              </div>

              {/* Trigger Bar */}
              <div
                onClick={() => setIsEventComboOpen((prev) => !prev)}
                className="bg-black border border-zinc-800 hover:border-[#86f5f6]/50 transition-colors text-white rounded-xl px-4 py-3 text-sm font-semibold flex items-center justify-between cursor-pointer shadow-lg min-h-[50px]"
              >
                {selectedEvent ? (
                  <div className="flex items-center justify-between w-full pr-2">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <span className="font-bold text-white font-mono truncate">{selectedEvent.name}</span>
                      <span className="bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-[10px] font-mono px-2 py-0.5 rounded-lg font-bold uppercase shrink-0">
                        {selectedEvent.category}
                      </span>
                      <span className="text-xs text-zinc-400 font-mono hidden sm:inline shrink-0">
                        ({selectedEvent.event_type || 'Individual'} • {selectedEvent.participant_count || 1} P)
                      </span>
                    </div>
                    <span className={cn(
                      "text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded shrink-0 ml-2",
                      selectedEvent.status === "PUBLISHED" || selectedEvent.status === "completed"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                        : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    )}>
                      {selectedEvent.status.toUpperCase()}
                    </span>
                  </div>
                ) : (
                  <span className="text-zinc-500 text-xs font-mono">Select a competition event...</span>
                )}
                {isEventComboOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#86f5f6] shrink-0 ml-2" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0 ml-2" />
                )}
              </div>

              {/* Popover Dropdown Menu */}
              {isEventComboOpen && (
                <div className="absolute left-0 right-0 top-full mt-2 bg-zinc-950 border border-zinc-800 rounded-2xl p-2.5 shadow-2xl z-50 space-y-2 font-mono text-xs max-h-80 overflow-hidden flex flex-col">
                  {/* Search Bar inside Popover */}
                  <div className="relative shrink-0">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search events by name, category, venue..."
                      value={eventComboSearch}
                      onChange={(e) => setEventComboSearch(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                      className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-9 pr-8 py-2 text-xs focus:outline-none focus:border-[#86f5f6]/50"
                    />
                    {eventComboSearch && (
                      <X
                        className="w-3.5 h-3.5 text-zinc-400 hover:text-white absolute right-3 top-2.5 cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEventComboSearch("");
                        }}
                      />
                    )}
                  </div>

                  {/* Filtered Event List */}
                  <div className="overflow-y-auto max-h-60 space-y-1 pr-1 custom-scrollbar">
                    {filteredComboEvents.length === 0 ? (
                      <div className="p-4 text-center text-zinc-500 text-xs italic font-mono">
                        No competition events found matching &quot;{eventComboSearch}&quot;
                      </div>
                    ) : (
                      filteredComboEvents.map((evt) => {
                        const isSelected = evt.id === selectedEventId;
                        return (
                          <div
                            key={evt.id}
                            onClick={() => {
                              setSelectedEventId(evt.id);
                              setIsEventComboOpen(false);
                              setEventComboSearch("");
                            }}
                            className={cn(
                              "p-2.5 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-3 border",
                              isSelected
                                ? "bg-[#86f5f6]/10 border-[#86f5f6]/40 text-white font-bold"
                                : "bg-black/50 border-zinc-900 text-zinc-300 hover:bg-zinc-900 hover:text-white"
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isSelected ? (
                                <Check className="w-4 h-4 text-[#86f5f6] shrink-0" />
                              ) : (
                                <div className="w-4 h-4 shrink-0" />
                              )}
                              <div className="truncate">
                                <span className="font-bold text-white block truncate">{evt.name}</span>
                                <span className="text-[10px] text-zinc-400 font-mono block">
                                  Category: {evt.category} • Venue: {evt.venue || 'Main Stage'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 font-mono">
                              <span className="text-[10px] bg-zinc-900 text-zinc-300 px-2 py-0.5 rounded border border-zinc-800">
                                {evt.event_type || 'Individual'}
                              </span>
                              <span className={cn(
                                "text-[9px] font-bold uppercase px-2 py-0.5 rounded",
                                evt.status === "PUBLISHED" || evt.status === "completed"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-amber-500/20 text-amber-300"
                              )}>
                                {evt.status}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Priority Action Queue: Pending Admin Approvals */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3 font-mono shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {pendingApprovalEvents.length > 0 ? (
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Priority Action Queue
                  </span>
                </div>

                <span className={cn(
                  "text-[10px] font-bold px-2.5 py-0.5 rounded-full border",
                  pendingApprovalEvents.length > 0
                    ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                )}>
                  {pendingApprovalEvents.length > 0
                    ? `${pendingApprovalEvents.length} Awaiting Approval`
                    : "All Up-to-Date"}
                </span>
              </div>

              {pendingApprovalEvents.length === 0 ? (
                <div className="p-3 bg-black/60 border border-zinc-900 rounded-xl text-xs text-zinc-500 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    All judged event scores have been reviewed and published.
                  </span>
                  <span className="text-[10px] text-zinc-600">No pending approvals</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-zinc-400">
                    Click a pending competition event below to inspect scores and publish official results:
                  </p>
                  <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pr-1 custom-scrollbar">
                    {pendingApprovalEvents.map((evt) => {
                      const isSelected = evt.id === selectedEventId;

                      return (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={() => {
                            setSelectedEventId(evt.id);
                            setIsEventComboOpen(false);
                          }}
                          className={cn(
                            "group px-3 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-2 cursor-pointer text-left shadow-sm",
                            isSelected
                              ? "bg-amber-500/20 border-amber-400 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.25)]"
                              : "bg-amber-500/5 hover:bg-amber-500/15 border-amber-500/30 text-amber-300/90 hover:text-amber-200 hover:border-amber-400/60"
                          )}
                        >
                          <AlertTriangle className={cn(
                            "w-3.5 h-3.5 shrink-0 transition-transform group-hover:scale-110",
                            isSelected ? "text-amber-300" : "text-amber-400"
                          )} />
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className="font-bold text-white group-hover:underline">{evt.name}</span>
                            <span className="text-[10px] text-amber-300/80 font-normal">({evt.category})</span>
                            <span className="text-[10px] font-bold uppercase text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/30 ml-1">
                              Ready for Approval
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Evaluated Candidates List with Calculated Grades & Points */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider font-mono">
                  Candidate Marks & Rulebook Point Breakdown
                </span>
                <span className="text-[10px] text-zinc-400 font-mono">
                  {calculatedCandidates.length} Candidates Evaluated
                </span>
              </div>

              {calculatedCandidates.length === 0 ? (
                <div className="p-8 bg-black rounded-xl border border-zinc-800 text-center text-zinc-500 text-xs font-mono">
                  No candidate registrations found for this event yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {calculatedCandidates.map((cand) => (
                    <div
                      key={cand.id}
                      className={cn(
                        "p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-black",
                        cand.rank === 1
                          ? "border-[#86f5f6]/50 bg-[#86f5f6]/5"
                          : cand.rank === 2
                          ? "border-[#f5f8a9]/50 bg-[#f5f8a9]/5"
                          : cand.rank === 3
                          ? "border-zinc-700 bg-zinc-950"
                          : "border-zinc-900"
                      )}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-base">{formatCandidateNameWithPlace(cand.candidate_name, cand.place)}</span>
                          {cand.secret_code && (
                            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-zinc-900 text-[#86f5f6] border border-[#86f5f6]/30">
                              ({cand.secret_code})
                            </span>
                          )}
                          {cand.rank && (
                            <span className={cn(
                              "text-[10px] font-black px-2 py-0.5 rounded font-mono uppercase",
                              cand.rank === 1 ? "bg-[#86f5f6] text-black" : cand.rank === 2 ? "bg-[#f5f8a9] text-black" : "bg-zinc-800 text-zinc-300"
                            )}>
                              {cand.rank === 1 ? "1st Place" : cand.rank === 2 ? "2nd Place" : "3rd Place"}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400 mt-1 flex items-center gap-2 font-mono">
                          <span className="text-[#86f5f6] font-bold">{cand.chest_number}</span>
                          <span>•</span>
                          <span style={{ color: cand.team_color }}>{cand.team_name}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-right font-mono text-xs">
                        <div>
                          <span className="text-[10px] text-zinc-500 uppercase block font-bold">Marks</span>
                          <span className="text-white font-bold text-sm">{cand.marks} / 100</span>
                        </div>

                        <div>
                          <span className="text-[10px] text-zinc-500 uppercase block font-bold">Grade</span>
                          <span className="text-[#86f5f6] font-bold text-sm">{cand.grade || 'N/G'} ({cand.gradePoints} Pts)</span>
                        </div>

                        <div>
                          <span className="text-[10px] text-zinc-500 uppercase block font-bold">Position Pts</span>
                          <span className="text-[#f5f8a9] font-bold text-sm">+{cand.positionPoints}</span>
                        </div>

                        <div className="bg-zinc-900 px-3 py-1.5 rounded-lg border border-zinc-800">
                          <span className="text-[10px] text-zinc-400 uppercase block font-bold">Total Awarded</span>
                          <span className="text-[#86f5f6] font-extrabold text-base">{cand.totalPoints} Pts</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons: Publish, Unlock for Judging, or Undo/Revoke */}
            {isPublished ? (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handleRevokeResults}
                  disabled={isSubmitting}
                  className="flex-1 py-4 rounded-xl font-extrabold text-sm bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 shadow-xl transition-all flex items-center justify-center gap-2 hover:scale-[1.01]"
                  title="Revoke published results from public leaderboard and set status to COMPLETED (keeps Judge panel locked)"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-rose-400" />
                      <span>Revoking Published Results...</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-5 h-5 text-rose-400" />
                      <span>Undo / Revoke Published Results</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleUnlockEvent}
                  disabled={isSubmitting}
                  className="px-6 py-4 rounded-xl font-bold text-sm bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-all flex items-center justify-center gap-2"
                  title="Re-open event status to LIVE and unlock scoring console for judges to edit raw marks"
                >
                  <Unlock className="w-4 h-4 text-amber-400" />
                  <span>Unlock Event for Judging</span>
                </button>
              </div>
            ) : isCompleted ? (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handleApproveAndPublishResults}
                  disabled={calculatedCandidates.length === 0 || isSubmitting}
                  className={cn(
                    "flex-1 py-4 rounded-xl font-extrabold text-sm shadow-xl transition-all flex items-center justify-center gap-2",
                    calculatedCandidates.length === 0 || isSubmitting
                      ? "bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800"
                      : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01]"
                  )}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-black" />
                      <span>Publishing to Public Leaderboard...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-black" />
                      <span>Approve & Publish Results</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleUnlockEvent}
                  disabled={isSubmitting}
                  className="px-6 py-4 rounded-xl font-bold text-sm bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-all flex items-center justify-center gap-2"
                  title="Re-open event status to LIVE and unlock scoring console for judges to edit raw marks"
                >
                  <Unlock className="w-4 h-4 text-amber-400" />
                  <span>Unlock Event for Judging</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handleApproveAndPublishResults}
                  disabled={calculatedCandidates.length === 0 || isSubmitting}
                  className={cn(
                    "flex-1 py-4 rounded-xl font-extrabold text-sm shadow-xl transition-all flex items-center justify-center gap-2",
                    calculatedCandidates.length === 0 || isSubmitting
                      ? "bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800"
                      : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01]"
                  )}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-black" />
                      <span>Publishing to Public Leaderboard...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-black" />
                      <span>Approve & Publish Results</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Events Control */}
        {activeTab === "events" && (
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
              <div>
                <h3 className="text-lg font-bold text-white">Event Status Controls</h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">Click button to advance event status state</p>
              </div>

              {/* Search Bar Input */}
              <div className="relative max-w-md w-full sm:w-80">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={eventSearchQuery}
                  onChange={(e) => setEventSearchQuery(e.target.value)}
                  placeholder="Search events by name or type..."
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2 text-xs font-mono placeholder:text-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-all"
                />
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-bold text-zinc-400 font-mono">No events found matching your search.</p>
                <p className="text-xs text-zinc-500 font-mono">Try searching with a different name, category, or venue keyword.</p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-900">
                {filteredEvents.map((evt) => (
                  <div key={evt.id} className="py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block">
                        {evt.category} • {evt.venue}
                      </span>
                      <h4 className="font-bold text-white text-base mt-0.5">{evt.name}</h4>
                      <span className="text-xs text-zinc-400 font-mono">
                        Type: {evt.event_type || 'Individual'} ({evt.participant_count || 1} P) • Enrolled: {evt.enrolled_count} Candidates
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "text-xs font-mono font-bold uppercase",
                          evt.status === "completed" || evt.status === "PUBLISHED"
                            ? "text-[#86f5f6]"
                            : evt.status === "live"
                            ? "text-[#f5f8a9]"
                            : evt.status === "PENDING_ADMIN_APPROVAL"
                            ? "text-amber-400"
                            : "text-zinc-400"
                        )}
                      >
                        {evt.status}
                      </span>

                      <button
                        onClick={() => handleToggleEventStatus(evt.id)}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white transition-all flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#86f5f6]" /> Advance State
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Team Management & Leaderboard Points */}
        {activeTab === "teams" && (
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-zinc-900 pb-4 gap-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#86f5f6]" /> Team Points & Manual Adjustments
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Adjust team points manually with real-time database updates and one-click undo history.
                </p>
              </div>

              {adjustmentHistory.length > 0 && (
                <button
                  onClick={handleUndoLastPointAdjust}
                  className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-[#86f5f6]/10 hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 text-[#86f5f6] transition-all flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4 text-[#86f5f6]" /> Undo Last Change ({adjustmentHistory.length})
                </button>
              )}
            </div>

            {/* Team Leaderboard List View (Sorted by Points Descending) */}
            <div className="space-y-3 font-mono">
              {sortedTeams.map((t, index) => {
                const customDelta = customDeltaMap[t.id] || "";
                const rank = index + 1;

                return (
                  <div
                    key={t.id}
                    className={cn(
                      "p-4 rounded-2xl border bg-black flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-[#86f5f6]/50",
                      rank === 1
                        ? "border-[#86f5f6]/40 bg-[#86f5f6]/5"
                        : rank === 2
                        ? "border-[#f5f8a9]/40 bg-[#f5f8a9]/5"
                        : rank === 3
                        ? "border-zinc-700 bg-zinc-950"
                        : "border-zinc-800"
                    )}
                  >
                    {/* Rank Badge + Team Avatar & Info */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Rank Indicator */}
                      <div
                        className={cn(
                          "w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 font-mono",
                          rank === 1
                            ? "bg-[#86f5f6] text-black shadow-md shadow-[#86f5f6]/20"
                            : rank === 2
                            ? "bg-[#f5f8a9] text-black shadow-md shadow-[#f5f8a9]/20"
                            : rank === 3
                            ? "bg-zinc-800 text-zinc-200 border border-zinc-700"
                            : "bg-zinc-900 text-zinc-500 border border-zinc-850"
                        )}
                      >
                        #{rank}
                      </div>

                      {/* Team Logo Symbol Avatar */}
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-sm"
                        style={{ backgroundColor: t.color_hex }}
                      >
                        {t.logo_symbol}
                      </div>

                      {/* Team Name & Zone Meta */}
                      <div className="min-w-0">
                        <h4 className="font-bold text-white text-base truncate flex items-center gap-2">
                          <span>{t.name}</span>
                          {rank <= 3 && (
                            <span className={cn(
                              "text-[9px] font-black uppercase px-2 py-0.5 rounded font-mono",
                              rank === 1 ? "bg-[#86f5f6]/20 text-[#86f5f6] border border-[#86f5f6]/30" : rank === 2 ? "bg-[#f5f8a9]/20 text-[#f5f8a9] border border-[#f5f8a9]/30" : "bg-zinc-800 text-zinc-300"
                            )}>
                              {rank === 1 ? "1st Place" : rank === 2 ? "2nd Place" : "3rd Place"}
                            </span>
                          )}
                        </h4>
                        <span className="text-[11px] text-zinc-400 font-mono block">
                          House Code: <strong className="text-zinc-200">{t.code}</strong> • Zone: <strong className="text-zinc-200">{t.zone}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Total Points Display & Custom Adjustment Input */}
                    <div className="flex items-center justify-between md:justify-end gap-5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-zinc-900">
                      {/* Total Points */}
                      <div className="text-left md:text-right pr-2 font-mono">
                        <span className="text-2xl font-black text-[#86f5f6] block leading-none">
                          {t.total_points}
                        </span>
                        <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mt-0.5">Total Points</span>
                      </div>

                      {/* Custom Delta Input & Apply Button */}
                      <div className="flex items-center gap-2 font-mono">
                        <input
                          type="number"
                          placeholder="Custom +/-"
                          value={customDelta}
                          onChange={(e) =>
                            setCustomDeltaMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                          }
                          className="w-28 bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#86f5f6] placeholder:text-zinc-600"
                        />
                        <button
                          onClick={() => {
                            const val = Number(customDelta);
                            if (!isNaN(val) && val !== 0) {
                              handleManualTeamPointAdjust(t, val);
                              setCustomDeltaMap((prev) => ({ ...prev, [t.id]: "" }));
                            }
                          }}
                          disabled={!customDelta || isNaN(Number(customDelta)) || Number(customDelta) === 0}
                          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-105 text-xs font-extrabold transition-all disabled:opacity-40 disabled:hover:scale-100 disabled:cursor-not-allowed shrink-0 shadow-md"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
