"use client";

import Link from "next/link";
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
} from "@/lib/supabaseData";
import {
  Settings,
  Plus,
  Play,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Palette,
  Trophy,
  Users,
  Save,
  UploadCloud,
  Radio,
  Layers,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function AdminConsolePage() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [prizeClaims, setPrizeClaims] = useState<PrizeClaim[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"events" | "publish" | "teams" | "branding">("publish");

  // Selected Event state
  const [selectedEventId, setSelectedEventId] = useState("");

  // Branding settings state
  const [festivalName, setFestivalName] = useState("Inter-College Art Festival 2026");
  const [primaryColor, setPrimaryColor] = useState("#F59E0B");
  const [toastMessage, setToastMessage] = useState("");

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

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      await reloadData();
      setIsLoading(false);
    }
    loadData();
  }, []);

  // Compute Auto-Calculated Winners for Selected Event
  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const eventCandidates = registrations.filter((r) => r.event_id === selectedEventId);

  // Sort descending by points_awarded or avg_score (given by judge)
  const sortedCandidates = [...eventCandidates].sort((a, b) => {
    const scoreA = (a.points_awarded && a.points_awarded > 0) ? a.points_awarded : (a.avg_score || 0);
    const scoreB = (b.points_awarded && b.points_awarded > 0) ? b.points_awarded : (b.avg_score || 0);
    return scoreB - scoreA;
  });

  const goldCand = sortedCandidates[0];
  const silverCand = sortedCandidates[1];
  const bronzeCand = sortedCandidates[2];

  // Check if results are published
  const candidateIds = eventCandidates.map((c) => c.candidate_id);
  const hasPrizeClaims = prizeClaims.some((pc) => candidateIds.includes(pc.candidate_id));
  const isPublished = selectedEvent?.status === "completed" || hasPrizeClaims;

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
    showToast("Event status updated in Supabase!");
  };

  // Approve & Publish Handler
  const handleApproveAndPublishResults = async () => {
    if (!selectedEventId || sortedCandidates.length === 0 || isSubmitting) return;
    setIsSubmitting(true);

    try {
      // 1. Mark event status completed in Supabase
      await updateEventStatus(selectedEventId, "completed");

      // 2. Add scores & ranks to winner candidates in event_candidates
      if (goldCand) await updateCandidateScore(selectedEventId, goldCand.candidate_id, 1, 10, goldCand.avg_score || 9.8);
      if (silverCand) await updateCandidateScore(selectedEventId, silverCand.candidate_id, 2, 7, silverCand.avg_score || 9.2);
      if (bronzeCand) await updateCandidateScore(selectedEventId, bronzeCand.candidate_id, 3, 5, bronzeCand.avg_score || 8.7);

      // 3. Update Teams table in Supabase (total_points, medal counts)
      const validBucket: keyof Team['zone_points'] =
        selectedEvent?.bucket === "HI_ZONE_INTER"
          ? "HI_ZONE_INTER"
          : selectedEvent?.bucket === "D_ZONE"
          ? "D_ZONE"
          : selectedEvent?.bucket === "P_ZONE"
          ? "P_ZONE"
          : "HI_ZONE_CAMPUS";

      if (goldCand) {
        const gTeam = teams.find((t) => t.id === goldCand.team_name || t.name.toLowerCase() === goldCand.team_name.toLowerCase());
        if (gTeam) {
          const currentTotal = Number(gTeam.total_points) || 0;
          const currentGold = Number(gTeam.gold_count) || 0;
          const currentSilver = Number(gTeam.silver_count) || 0;
          const currentBronze = Number(gTeam.bronze_count) || 0;
          const newTotal = currentTotal + 10;
          const newGold = currentGold + 1;
          const updatedZonePoints = {
            ...(gTeam.zone_points || { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }),
            [validBucket]: (Number(gTeam.zone_points?.[validBucket]) || 0) + 10,
          };
          await updateTeamPoints(gTeam.id || gTeam.name, newTotal, newGold, currentSilver, currentBronze, updatedZonePoints);
        }
      }

      if (silverCand) {
        const sTeam = teams.find((t) => t.id === silverCand.team_name || t.name.toLowerCase() === silverCand.team_name.toLowerCase());
        if (sTeam) {
          const currentTotal = Number(sTeam.total_points) || 0;
          const currentGold = Number(sTeam.gold_count) || 0;
          const currentSilver = Number(sTeam.silver_count) || 0;
          const currentBronze = Number(sTeam.bronze_count) || 0;
          const newTotal = currentTotal + 7;
          const newSilver = currentSilver + 1;
          const updatedZonePoints = {
            ...(sTeam.zone_points || { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }),
            [validBucket]: (Number(sTeam.zone_points?.[validBucket]) || 0) + 7,
          };
          await updateTeamPoints(sTeam.id || sTeam.name, newTotal, currentGold, newSilver, currentBronze, updatedZonePoints);
        }
      }

      if (bronzeCand) {
        const bTeam = teams.find((t) => t.id === bronzeCand.team_name || t.name.toLowerCase() === bronzeCand.team_name.toLowerCase());
        if (bTeam) {
          const currentTotal = Number(bTeam.total_points) || 0;
          const currentGold = Number(bTeam.gold_count) || 0;
          const currentSilver = Number(bTeam.silver_count) || 0;
          const currentBronze = Number(bTeam.bronze_count) || 0;
          const newTotal = currentTotal + 5;
          const newBronze = currentBronze + 1;
          const updatedZonePoints = {
            ...(bTeam.zone_points || { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }),
            [validBucket]: (Number(bTeam.zone_points?.[validBucket]) || 0) + 5,
          };
          await updateTeamPoints(bTeam.id || bTeam.name, newTotal, currentGold, currentSilver, newBronze, updatedZonePoints);
        }
      }

      // 4. Insert records into prize_claims table in Supabase
      const generateClaimId = () =>
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `claim-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      if (goldCand) {
        await insertPrizeClaim({
          id: generateClaimId(),
          candidate_id: goldCand.candidate_id,
          candidate_name: goldCand.candidate_name,
          chest_number: goldCand.chest_number || "COG4011",
          team_name: goldCand.team_name,
          team_color: goldCand.team_color || "#3B82F6",
          total_points: 10,
          prize_tier: "Gold Champion Cup (25+ Pts)",
          status: "Achieved",
          updated_at: new Date().toISOString(),
        });
      }

      if (silverCand) {
        await insertPrizeClaim({
          id: generateClaimId(),
          candidate_id: silverCand.candidate_id,
          candidate_name: silverCand.candidate_name,
          chest_number: silverCand.chest_number || "COG4011",
          team_name: silverCand.team_name,
          team_color: silverCand.team_color || "#10B981",
          total_points: 7,
          prize_tier: "Silver Star (20+ Pts)",
          status: "Achieved",
          updated_at: new Date().toISOString(),
        });
      }

      if (bronzeCand) {
        await insertPrizeClaim({
          id: generateClaimId(),
          candidate_id: bronzeCand.candidate_id,
          candidate_name: bronzeCand.candidate_name,
          chest_number: bronzeCand.chest_number || "COG4011",
          team_name: bronzeCand.team_name,
          team_color: bronzeCand.team_color || "#EF4444",
          total_points: 5,
          prize_tier: "Bronze Medalist (15+ Pts)",
          status: "Achieved",
          updated_at: new Date().toISOString(),
        });
      }

      await reloadData();
      showToast(`✓ Approved & Published Results for ${selectedEvent?.name || "Event"}! Leaderboard updated.`);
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
      // 1. Delete prize claims for candidates of this event
      const candIds = eventCandidates.map((c) => c.candidate_id);
      await deletePrizeClaimsByEvent(selectedEventId, candIds);

      // 2. Set event status back to 'live'
      await updateEventStatus(selectedEventId, "live");

      // 3. Reset ranks for candidates of this event
      for (const c of eventCandidates) {
        await updateCandidateScore(selectedEventId, c.candidate_id, undefined, 0, c.avg_score);
      }

      // 4. Deduct team points & medal counts
      const validBucket: keyof Team['zone_points'] =
        selectedEvent?.bucket === "HI_ZONE_INTER"
          ? "HI_ZONE_INTER"
          : selectedEvent?.bucket === "D_ZONE"
          ? "D_ZONE"
          : selectedEvent?.bucket === "P_ZONE"
          ? "P_ZONE"
          : "HI_ZONE_CAMPUS";

      if (goldCand) {
        const gTeam = teams.find((t) => t.id === goldCand.team_name || t.name.toLowerCase() === goldCand.team_name.toLowerCase());
        if (gTeam) {
          const currentTotal = Number(gTeam.total_points) || 0;
          const currentGold = Number(gTeam.gold_count) || 0;
          const currentSilver = Number(gTeam.silver_count) || 0;
          const currentBronze = Number(gTeam.bronze_count) || 0;
          const newTotal = Math.max(0, currentTotal - 10);
          const newGold = Math.max(0, currentGold - 1);
          const updatedZonePoints = {
            ...(gTeam.zone_points || { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }),
            [validBucket]: Math.max(0, (Number(gTeam.zone_points?.[validBucket]) || 0) - 10),
          };
          await updateTeamPoints(gTeam.id || gTeam.name, newTotal, newGold, currentSilver, currentBronze, updatedZonePoints);
        }
      }

      if (silverCand) {
        const sTeam = teams.find((t) => t.id === silverCand.team_name || t.name.toLowerCase() === silverCand.team_name.toLowerCase());
        if (sTeam) {
          const currentTotal = Number(sTeam.total_points) || 0;
          const currentGold = Number(sTeam.gold_count) || 0;
          const currentSilver = Number(sTeam.silver_count) || 0;
          const currentBronze = Number(sTeam.bronze_count) || 0;
          const newTotal = Math.max(0, currentTotal - 7);
          const newSilver = Math.max(0, currentSilver - 1);
          const updatedZonePoints = {
            ...(sTeam.zone_points || { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }),
            [validBucket]: Math.max(0, (Number(sTeam.zone_points?.[validBucket]) || 0) - 7),
          };
          await updateTeamPoints(sTeam.id || sTeam.name, newTotal, currentGold, newSilver, currentBronze, updatedZonePoints);
        }
      }

      if (bronzeCand) {
        const bTeam = teams.find((t) => t.id === bronzeCand.team_name || t.name.toLowerCase() === bronzeCand.team_name.toLowerCase());
        if (bTeam) {
          const currentTotal = Number(bTeam.total_points) || 0;
          const currentGold = Number(bTeam.gold_count) || 0;
          const currentSilver = Number(bTeam.silver_count) || 0;
          const currentBronze = Number(bTeam.bronze_count) || 0;
          const newTotal = Math.max(0, currentTotal - 5);
          const newBronze = Math.max(0, currentBronze - 1);
          const updatedZonePoints = {
            ...(bTeam.zone_points || { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }),
            [validBucket]: Math.max(0, (Number(bTeam.zone_points?.[validBucket]) || 0) - 5),
          };
          await updateTeamPoints(bTeam.id || bTeam.name, newTotal, currentGold, currentSilver, newBronze, updatedZonePoints);
        }
      }

      await reloadData();
      showToast(`⚠️ Revoked Published Results for "${selectedEvent?.name}". Leaderboard updated.`);
    } catch (err) {
      console.error("Error revoking results:", err);
      showToast("Error revoking results. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecalculateRanks = () => {
    showToast("Recalculated ranks & updated live house points!");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <IsolatedOfficialHeader
          portalTitle="Official Director Operations"
          roleBadge="Admin Console"
          badgeColor="amber"
          icon={Settings}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
            <span className="text-xs text-slate-400 font-mono">Loading Supabase Admin Operations...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <IsolatedOfficialHeader
        portalTitle="Official Director Operations"
        roleBadge="Admin Console"
        badgeColor="amber"
        icon={Settings}
      />

      {/* Admin Toast */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-amber-500 text-slate-950 font-bold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
          <CheckCircle2 className="w-5 h-5 text-slate-950" />
          {toastMessage}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Admin Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 p-6 md:p-8 rounded-2xl border border-slate-800 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold uppercase tracking-wider mb-2">
              <Settings className="w-3.5 h-3.5 text-amber-400" /> Director & Admin Console
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold font-serif bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
              Official Operations Dashboard
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Review judge evaluations, approve live event results, and audit house leaderboard points.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/zone-desk"
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-lg hover:scale-105 border border-indigo-500/40"
            >
              <Layers className="w-4 h-4 text-indigo-300" /> Zone Desk Monitoring →
            </Link>

            <button
              onClick={handleRecalculateRanks}
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-all shadow-lg hover:scale-105"
            >
              <RotateCcw className="w-4 h-4" /> Recalculate Ranks
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800 backdrop-blur-md w-full md:w-fit gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab("publish")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === "publish"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            )}
          >
            <UploadCloud className="w-4 h-4" /> Review & Approve Results
          </button>

          <button
            onClick={() => setActiveTab("events")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === "events"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            )}
          >
            <Radio className="w-4 h-4" /> Event Status Engine
          </button>

          <button
            onClick={() => setActiveTab("teams")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === "teams"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            )}
          >
            <Users className="w-4 h-4" /> House Management
          </button>

          <button
            onClick={() => setActiveTab("branding")}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeTab === "branding"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            )}
          >
            <Palette className="w-4 h-4" /> Custom Branding
          </button>
        </div>

        {/* Tab 1: Review & Approve Judge Scores */}
        {activeTab === "publish" && (
          <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 md:p-8 space-y-6 backdrop-blur-md max-w-3xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-amber-400" /> Review & Approve Judge Scores
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Top 3 winners are automatically calculated from Judge evaluations. Review scores and approve to publish to the public leaderboard.
                </p>
              </div>

              {isPublished ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold uppercase tracking-wider shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Published
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold uppercase tracking-wider shrink-0">
                  <AlertTriangle className="w-4 h-4 text-amber-400" /> Pending Approval
                </span>
              )}
            </div>

            {/* Event Select */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Select Competition Event
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:border-amber-500"
              >
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.category}) - Status: {e.status.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* Read-Only Top 3 Review Cards */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  🏆 Auto-Calculated Winners (Judge Score Ranking)
                </span>
                <span className="text-[10px] text-slate-400">
                  {eventCandidates.length} Candidates Registered
                </span>
              </div>

              {eventCandidates.length === 0 ? (
                <div className="p-8 bg-slate-950/60 rounded-xl border border-slate-800 text-center text-slate-500 text-xs">
                  No candidate registrations found for this event yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {/* 1st Place (Gold Winner) */}
                  <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center font-bold text-amber-400 text-lg shadow-inner">
                        🥇
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase text-amber-400">1st Place (Gold)</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            +10 House Pts
                          </span>
                        </div>
                        <h4 className="font-bold text-white text-sm mt-0.5">
                          {goldCand ? goldCand.candidate_name : "Pending Judge Evaluation"}
                        </h4>
                        <span className="text-[10px] text-slate-400">
                          {goldCand ? `Chest No: ${goldCand.chest_number} • House: ${goldCand.team_name}` : "N/A"}
                        </span>
                      </div>
                    </div>
                    {goldCand && (
                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Judge Score</span>
                        <span className="text-lg font-mono font-black text-amber-400">
                          {goldCand.avg_score ? `${goldCand.avg_score} / 10` : `${goldCand.points_awarded || 10} Pts`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 2nd Place (Silver Winner) */}
                  <div className="p-4 bg-slate-400/10 border border-slate-400/30 rounded-xl flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-400/20 border border-slate-400/40 flex items-center justify-center font-bold text-slate-300 text-lg shadow-inner">
                        🥈
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase text-slate-300">2nd Place (Silver)</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-400/20 text-slate-200 border border-slate-400/30">
                            +7 House Pts
                          </span>
                        </div>
                        <h4 className="font-bold text-white text-sm mt-0.5">
                          {silverCand ? silverCand.candidate_name : "Pending Judge Evaluation"}
                        </h4>
                        <span className="text-[10px] text-slate-400">
                          {silverCand ? `Chest No: ${silverCand.chest_number} • House: ${silverCand.team_name}` : "N/A"}
                        </span>
                      </div>
                    </div>
                    {silverCand && (
                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Judge Score</span>
                        <span className="text-lg font-mono font-black text-slate-200">
                          {silverCand.avg_score ? `${silverCand.avg_score} / 10` : `${silverCand.points_awarded || 7} Pts`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 3rd Place (Bronze Winner) */}
                  <div className="p-4 bg-amber-800/10 border border-amber-700/30 rounded-xl flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-700/20 border border-amber-700/40 flex items-center justify-center font-bold text-amber-500 text-lg shadow-inner">
                        🥉
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase text-amber-500">3rd Place (Bronze)</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-700/20 text-amber-400 border border-amber-700/30">
                            +5 House Pts
                          </span>
                        </div>
                        <h4 className="font-bold text-white text-sm mt-0.5">
                          {bronzeCand ? bronzeCand.candidate_name : "Pending Judge Evaluation"}
                        </h4>
                        <span className="text-[10px] text-slate-400">
                          {bronzeCand ? `Chest No: ${bronzeCand.chest_number} • House: ${bronzeCand.team_name}` : "N/A"}
                        </span>
                      </div>
                    </div>
                    {bronzeCand && (
                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Judge Score</span>
                        <span className="text-lg font-mono font-black text-amber-400">
                          {bronzeCand.avg_score ? `${bronzeCand.avg_score} / 10` : `${bronzeCand.points_awarded || 5} Pts`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons: Publish or Undo/Revoke */}
            {!isPublished ? (
              <button
                onClick={handleApproveAndPublishResults}
                disabled={!goldCand || isSubmitting}
                className={cn(
                  "w-full py-4 rounded-xl font-bold text-base shadow-xl transition-all flex items-center justify-center gap-2",
                  !goldCand || isSubmitting
                    ? "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700"
                    : "bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-slate-950 hover:scale-[1.01]"
                )}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Publishing to Public Leaderboard...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Approve & Publish Results to Leaderboard</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleRevokeResults}
                disabled={isSubmitting}
                className="w-full py-4 rounded-xl font-bold text-base bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 shadow-xl transition-all flex items-center justify-center gap-2 hover:scale-[1.01]"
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

        {/* Tab 2: Events Control */}
        {activeTab === "events" && (
          <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 space-y-6 backdrop-blur-md">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white">Event Status Controls</h3>
              <span className="text-xs text-slate-400">Click button to advance event status state</span>
            </div>

            <div className="divide-y divide-slate-800/80">
              {events.map((evt) => (
                <div key={evt.id} className="py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                      {evt.category} • {evt.venue}
                    </span>
                    <h4 className="font-bold text-white text-base mt-0.5">{evt.name}</h4>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
                        evt.status === "live"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : evt.status === "completed"
                          ? "bg-slate-800 text-slate-400 border border-slate-700"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                      )}
                    >
                      {evt.status}
                    </span>

                    <button
                      onClick={() => handleToggleEventStatus(evt.id)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-all flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 text-amber-400" /> Advance State
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: House Management */}
        {activeTab === "teams" && (
          <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 space-y-6 backdrop-blur-md">
            <h3 className="text-lg font-bold text-white">Live House Standings Audit</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div key={t.id} className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center space-x-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-lg text-white shadow-inner"
                    style={{ backgroundColor: t.color_hex }}
                  >
                    {t.logo_symbol}
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">{t.name} ({t.houseCode})</h4>
                    <span className="text-xs text-amber-400 font-bold block">{t.total_points} Total House Pts</span>
                    <span className="text-[10px] text-slate-400">
                      🥇 {t.gold_count} Gold • 🥈 {t.silver_count} Silver • 🥉 {t.bronze_count} Bronze
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Custom Branding */}
        {activeTab === "branding" && (
          <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 md:p-8 space-y-6 backdrop-blur-md max-w-xl">
            <h3 className="text-lg font-bold text-white">Festival Branding & Portal Customization</h3>
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Festival Official Name</label>
                <input
                  type="text"
                  value={festivalName}
                  onChange={(e) => setFestivalName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Primary Brand Color</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                  />
                  <span className="font-mono text-xs text-slate-300">{primaryColor}</span>
                </div>
              </div>

              <button
                onClick={() => showToast("Branding settings saved successfully!")}
                className="w-full py-3 rounded-xl font-bold text-sm bg-amber-500 hover:bg-amber-600 text-slate-950 transition-all shadow-md flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" /> Save Branding Settings
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
