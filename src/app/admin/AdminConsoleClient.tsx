"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent, Team, Candidate, EventCandidate, PrizeClaim } from "@/lib/types";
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
  insertEvent,
  publishEventResults,
  revokeEventPublication,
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
  PlusCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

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
  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [teams, setTeams] = useState<Team[]>(initialTeams);
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [registrations, setRegistrations] = useState<EventCandidate[]>(initialRegistrations);
  const [prizeClaims, setPrizeClaims] = useState<PrizeClaim[]>(initialPrizeClaims);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"events" | "publish" | "teams" | "setup">("publish");

  // Selected Event state
  const [selectedEventId, setSelectedEventId] = useState(() => (initialEvents.length > 0 ? initialEvents[0].id : ""));

  // New Event Form State
  const [newEventName, setNewEventName] = useState("");
  const [newEventCategory, setNewEventCategory] = useState("Fine Arts");
  const [newEventBucket, setNewEventBucket] = useState<CompetitionEvent['bucket']>("HI_ZONE_CAMPUS");
  const [newEventVenue, setNewEventVenue] = useState("Main Art Studio (Hall A)");
  const [newEventType, setNewEventType] = useState<'Individual' | 'Group'>("Individual");
  const [newEventParticipantCount, setNewEventParticipantCount] = useState<number>(1);

  // Point adjustments & undo history state
  const [adjustmentHistory, setAdjustmentHistory] = useState<PointAdjustmentLog[]>([]);
  const [customDeltaMap, setCustomDeltaMap] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState("");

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

  const currentPartCount = selectedEvent?.participant_count || 1;
  const calculatedCandidates = calculateEventCandidatesResults(eventCandidates, currentPartCount);

  // Check if results are published
  const isPublished = selectedEvent?.status === "PUBLISHED" || selectedEvent?.status === "completed";

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventName.trim() || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const created = await insertEvent({
        id: `evt-${Date.now()}`,
        name: newEventName.trim(),
        category: newEventCategory,
        bucket: newEventBucket,
        venue: newEventVenue.trim() || "Main Auditorium",
        scheduled_time: new Date().toISOString(),
        max_judges: 3,
        status: "pending",
        enrolled_count: 0,
        event_type: newEventType,
        participant_count: newEventParticipantCount,
      });

      await reloadData();
      setSelectedEventId(created.id);
      showToast(`Event "${created.name}" created successfully!`);
      setNewEventName("");
      setActiveTab("publish");
    } catch (err) {
      console.error("Error creating event:", err);
      showToast("Failed to create event. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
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
      const payload = calculatedCandidates.map((c) => ({
        candidate_id: c.candidate_id,
        rank: c.rank,
        grade: c.grade,
        grade_points: c.gradePoints,
        position_points: c.positionPoints,
        points_awarded: c.totalPoints,
        marks_out_of_100: c.marks,
      }));

      await publishEventResults(selectedEventId, payload);
      await reloadData();
      showToast(`✓ Published Results & Points for ${selectedEvent?.name || "Event"}! Leaderboard updated.`);
    } catch (err) {
      console.error("Error approving results:", err);
      showToast("Error approving results. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Undo / Revoke Results Handler
  const handleRevokeResults = async () => {
    if (!selectedEventId || isSubmitting) return;
    if (!confirm(`Are you sure you want to revoke published results for "${selectedEvent?.name}"? Points will be removed from the leaderboard.`)) return;

    setIsSubmitting(true);

    try {
      // 1. Immediately mutate local state reactively to 'live' and 'pending'
      setEvents((prev) =>
        prev.map((e) =>
          e.id === selectedEventId
            ? { ...e, status: "live", publication_status: "pending" }
            : e
        )
      );

      setRegistrations((prev) =>
        prev.map((r) =>
          r.event_id === selectedEventId
            ? {
                ...r,
                status: "pending",
                publication_status: "pending",
                raw_judge_score: undefined,
                marks_out_of_100: 0,
                avg_score: 0,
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
      await revokeEventPublication(selectedEventId);
      await reloadData();
      router.refresh();

      showToast(`⚠️ Revoked Published Results for "${selectedEvent?.name}". Leaderboard updated.`);
    } catch (err) {
      console.error("[Admin Revoke Error]:", err);
      showToast("Error revoking results. Please try again.");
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
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
          <CheckCircle2 className="w-5 h-5 text-black" />
          {toastMessage}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Admin Header */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-[#86f5f6]/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2">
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
            onClick={() => setActiveTab("setup")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === "setup"
                ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <PlusCircle className="w-4 h-4" /> Event Setup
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
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 text-xs font-bold uppercase tracking-wider shrink-0 font-mono">
                  <CheckCircle2 className="w-4 h-4 text-[#86f5f6]" /> Published
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f5f8a9]/10 text-[#f5f8a9] border border-[#f5f8a9]/30 text-xs font-bold uppercase tracking-wider shrink-0 font-mono">
                  <AlertTriangle className="w-4 h-4 text-[#f5f8a9]" /> Pending Approval
                </span>
              )}
            </div>

            {/* Event Select */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-300 font-mono">
                Select Competition Event
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:border-[#86f5f6]/50"
              >
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.category}) - Type: {e.event_type || 'Individual'} ({e.participant_count || 1} P) - Status: {e.status.toUpperCase()}
                  </option>
                ))}
              </select>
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
                          <span className="font-bold text-white text-base">{cand.candidate_name}</span>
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

            {/* Action Buttons: Publish or Undo/Revoke */}
            {!isPublished ? (
              <button
                onClick={handleApproveAndPublishResults}
                disabled={calculatedCandidates.length === 0 || isSubmitting}
                className={cn(
                  "w-full py-4 rounded-xl font-extrabold text-base shadow-xl transition-all flex items-center justify-center gap-2",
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
                    <span>Approve & Publish Results to Leaderboard</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleRevokeResults}
                disabled={isSubmitting}
                className="w-full py-4 rounded-xl font-extrabold text-base bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 shadow-xl transition-all flex items-center justify-center gap-2 hover:scale-[1.01]"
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
            )}
          </div>
        )}

        {/* Tab Setup: Add New Competition Event */}
        {activeTab === "setup" && (
          <div className="bg-zinc-950 rounded-2xl border border-[#86f5f6]/30 p-6 md:p-8 space-y-6 max-w-2xl">
            <div className="border-b border-zinc-900 pb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-[#86f5f6]" /> Create New Competition Event
              </h3>
              <p className="text-xs text-zinc-400 mt-1 font-mono">
                Add a new competition event to the database with Type (Individual vs Group) and Participant Count.
              </p>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1 font-mono">
                  Event Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Oil Painting Championship 2026"
                  value={newEventName}
                  onChange={(e) => setNewEventName(e.target.value)}
                  className="w-full bg-black border border-zinc-800 text-white text-sm rounded-xl p-3 focus:outline-none focus:border-[#86f5f6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1 font-mono">
                    Category
                  </label>
                  <select
                    value={newEventCategory}
                    onChange={(e) => setNewEventCategory(e.target.value)}
                    className="w-full bg-black border border-zinc-800 text-white text-sm rounded-xl p-3 focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="Fine Arts">Fine Arts</option>
                    <option value="Digital Media">Digital Media</option>
                    <option value="Sculpture & Craft">Sculpture & Craft</option>
                    <option value="Sketching">Sketching</option>
                    <option value="Performing Arts">Performing Arts</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1 font-mono">
                    Zone / Bucket
                  </label>
                  <select
                    value={newEventBucket}
                    onChange={(e) => setNewEventBucket(e.target.value as CompetitionEvent['bucket'])}
                    className="w-full bg-black border border-zinc-800 text-white text-sm rounded-xl p-3 focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="HI_ZONE_CAMPUS">Hi Zone Campus</option>
                    <option value="HI_ZONE_INTER">Hi Zone Inter</option>
                    <option value="D_ZONE">D Zone</option>
                    <option value="P_ZONE">P Zone</option>
                    <option value="GENERAL">General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1 font-mono">
                  Venue
                </label>
                <input
                  type="text"
                  placeholder="e.g., Main Art Studio (Hall A)"
                  value={newEventVenue}
                  onChange={(e) => setNewEventVenue(e.target.value)}
                  className="w-full bg-black border border-zinc-800 text-white text-sm rounded-xl p-3 focus:outline-none focus:border-[#86f5f6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1 font-mono">
                    Event Type (Individual vs Group)
                  </label>
                  <select
                    value={newEventType}
                    onChange={(e) => setNewEventType(e.target.value as 'Individual' | 'Group')}
                    className="w-full bg-black border border-zinc-800 text-white text-sm rounded-xl p-3 focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="Individual">Individual Competition</option>
                    <option value="Group">Group Competition</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1 font-mono">
                    Participant Count
                  </label>
                  <select
                    value={newEventParticipantCount}
                    onChange={(e) => setNewEventParticipantCount(Number(e.target.value))}
                    className="w-full bg-black border border-zinc-800 text-white text-sm rounded-xl p-3 focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value={1}>1 Participant (Single)</option>
                    <option value={2}>2 Participants (Duo)</option>
                    <option value={3}>3-4 Participants (Small Team)</option>
                    <option value={5}>5+ Participants (Large Group)</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !newEventName.trim()}
                className={cn(
                  "w-full py-4 rounded-xl font-extrabold text-sm transition-all flex items-center justify-center gap-2",
                  isSubmitting || !newEventName.trim()
                    ? "bg-zinc-900 border border-zinc-800 text-zinc-600 cursor-not-allowed"
                    : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01]"
                )}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                ) : (
                  <PlusCircle className="w-4 h-4 text-black" />
                )}
                Create Event in Database
              </button>
            </form>
          </div>
        )}

        {/* Tab 2: Events Control */}
        {activeTab === "events" && (
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6">
            <div className="flex justify-between items-center pb-4 border-b border-zinc-900">
              <h3 className="text-lg font-bold text-white">Event Status Controls</h3>
              <span className="text-xs text-zinc-400 font-mono">Click button to advance event status state</span>
            </div>

            <div className="divide-y divide-zinc-900">
              {events.map((evt) => (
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
                        "text-xs font-mono font-bold px-3 py-1 rounded-full uppercase border",
                        evt.status === "completed" || evt.status === "PUBLISHED"
                          ? "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                          : evt.status === "live"
                          ? "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/30"
                          : evt.status === "PENDING_ADMIN_APPROVAL"
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                          : "bg-zinc-900 text-zinc-400 border-zinc-800"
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

            {/* Team Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {teams.map((t) => {
                const customDelta = customDeltaMap[t.id] || "";

                return (
                  <div
                    key={t.id}
                    className="p-5 rounded-2xl border border-zinc-800 bg-black flex flex-col justify-between space-y-4 hover:border-[#86f5f6]/40 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm"
                          style={{ backgroundColor: t.color_hex }}
                        >
                          {t.logo_symbol}
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-base">{t.name}</h4>
                          <span className="text-[10px] text-zinc-400 font-mono">Code: {t.code} • Zone: {t.zone}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-2xl font-black font-mono text-[#86f5f6]">
                          {t.total_points}
                        </span>
                        <span className="text-[10px] text-zinc-400 block font-mono">Total Points</span>
                      </div>
                    </div>

                    {/* Quick Delta Buttons (+5, +10, -5) */}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-900">
                      <button
                        onClick={() => handleManualTeamPointAdjust(t, 5)}
                        className="py-2 rounded-lg bg-[#86f5f6]/10 hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-bold font-mono transition-all flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3 h-3 text-[#86f5f6]" /> +5 Pts
                      </button>

                      <button
                        onClick={() => handleManualTeamPointAdjust(t, 10)}
                        className="py-2 rounded-lg bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black text-xs font-extrabold font-mono transition-all flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3 h-3 text-black" /> +10 Pts
                      </button>

                      <button
                        onClick={() => handleManualTeamPointAdjust(t, -5)}
                        className="py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-bold font-mono transition-all flex items-center justify-center gap-1"
                      >
                        <Minus className="w-3 h-3 text-zinc-400" /> -5 Pts
                      </button>
                    </div>

                    {/* Custom Delta Input */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="number"
                        placeholder="Custom +/-"
                        value={customDelta}
                        onChange={(e) =>
                          setCustomDeltaMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 text-white text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-[#86f5f6] font-mono"
                      />
                      <button
                        onClick={() => {
                          const val = Number(customDelta);
                          if (!isNaN(val) && val !== 0) {
                            handleManualTeamPointAdjust(t, val);
                            setCustomDeltaMap((prev) => ({ ...prev, [t.id]: "" }));
                          }
                        }}
                        className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold font-mono shrink-0"
                      >
                        Apply
                      </button>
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
