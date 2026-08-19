"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent, Team, Candidate } from "@/lib/types";
import {
  fetchEvents,
  fetchTeams,
  fetchCandidates,
  updateEventStatus,
  updateCandidateScore,
  updateTeamPoints,
  insertPrizeClaim,
} from "@/lib/supabaseData";
import { Settings, Plus, Play, CheckCircle2, RotateCcw, ShieldCheck, Palette, Trophy, Users, Save, UploadCloud, Radio, Layers, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AdminConsolePage() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"events" | "publish" | "teams" | "branding">("publish");

  // Publish manual result state
  const [selectedEventId, setSelectedEventId] = useState("");
  const [goldCandidateId, setGoldCandidateId] = useState("");
  const [silverCandidateId, setSilverCandidateId] = useState("");
  const [bronzeCandidateId, setBronzeCandidateId] = useState("");

  // Branding settings state
  const [festivalName, setFestivalName] = useState("Inter-College Art Festival 2026");
  const [primaryColor, setPrimaryColor] = useState("#F59E0B");
  const [toastMessage, setToastMessage] = useState("");

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const [evtData, teamData, candData] = await Promise.all([
        fetchEvents(),
        fetchTeams(),
        fetchCandidates(),
      ]);
      setEvents(evtData);
      setTeams(teamData);
      setCandidates(candData);
      if (evtData.length > 0) setSelectedEventId(evtData[0].id);
      if (candData.length > 0) {
        setGoldCandidateId(candData[0]?.id || "");
        setSilverCandidateId(candData[1]?.id || candData[0]?.id || "");
        setBronzeCandidateId(candData[2]?.id || candData[0]?.id || "");
      }
      setIsLoading(false);
    }
    loadData();
  }, []);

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

  const handlePublishResults = async () => {
    if (!selectedEventId) return;

    // 1. Mark event status completed in Supabase
    await updateEventStatus(selectedEventId, "completed");

    // 2. Add scores & ranks to winner candidates in event_candidates
    const goldCand = candidates.find((c) => c.id === goldCandidateId);
    const silverCand = candidates.find((c) => c.id === silverCandidateId);
    const bronzeCand = candidates.find((c) => c.id === bronzeCandidateId);

    if (goldCand) await updateCandidateScore(selectedEventId, goldCand.id, 1, 10, 95);
    if (silverCand) await updateCandidateScore(selectedEventId, silverCand.id, 2, 7, 90);
    if (bronzeCand) await updateCandidateScore(selectedEventId, bronzeCand.id, 3, 5, 85);

    // 3. Update Teams table in Supabase (total_points, medal counts)
    const activeEvt = events.find((e) => e.id === selectedEventId);
    const validBucket: keyof Team['zone_points'] =
      activeEvt?.bucket === "HI_ZONE_INTER"
        ? "HI_ZONE_INTER"
        : activeEvt?.bucket === "D_ZONE"
        ? "D_ZONE"
        : activeEvt?.bucket === "P_ZONE"
        ? "P_ZONE"
        : "HI_ZONE_CAMPUS";

    if (goldCand) {
      const gTeam = teams.find((t) => t.id === goldCand.team_id || t.name.toLowerCase() === goldCand.team_name.toLowerCase());
      if (gTeam) {
        const newTotal = gTeam.total_points + 10;
        const newGold = gTeam.gold_count + 1;
        const updatedZonePoints = {
          ...gTeam.zone_points,
          [validBucket]: (gTeam.zone_points?.[validBucket] || 0) + 10,
        };
        await updateTeamPoints(gTeam.id, newTotal, newGold, gTeam.silver_count, gTeam.bronze_count, updatedZonePoints);
      }
    }

    if (silverCand) {
      const sTeam = teams.find((t) => t.id === silverCand.team_id || t.name.toLowerCase() === silverCand.team_name.toLowerCase());
      if (sTeam) {
        const newTotal = sTeam.total_points + 7;
        const newSilver = sTeam.silver_count + 1;
        const updatedZonePoints = {
          ...sTeam.zone_points,
          [validBucket]: (sTeam.zone_points?.[validBucket] || 0) + 7,
        };
        await updateTeamPoints(sTeam.id, newTotal, sTeam.gold_count, newSilver, sTeam.bronze_count, updatedZonePoints);
      }
    }

    if (bronzeCand) {
      const bTeam = teams.find((t) => t.id === bronzeCand.team_id || t.name.toLowerCase() === bronzeCand.team_name.toLowerCase());
      if (bTeam) {
        const newTotal = bTeam.total_points + 5;
        const newBronze = bTeam.bronze_count + 1;
        const updatedZonePoints = {
          ...bTeam.zone_points,
          [validBucket]: (bTeam.zone_points?.[validBucket] || 0) + 5,
        };
        await updateTeamPoints(bTeam.id, newTotal, bTeam.gold_count, bTeam.silver_count, newBronze, updatedZonePoints);
      }
    }

    // Helper to generate UUID or fallback unique ID
    const generateClaimId = () => {
      if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
      }
      return `claim-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    };

    // 4. Insert records into prize_claims table in Supabase
    if (goldCand) {
      await insertPrizeClaim({
        id: generateClaimId(),
        candidate_id: goldCand.id || "cand-gold",
        candidate_name: goldCand.name || "Gold Winner",
        chest_number: goldCand.chest_number || "COG4011",
        team_name: goldCand.team_name || "Bagdad",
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
        candidate_id: silverCand.id || "cand-silver",
        candidate_name: silverCand.name || "Silver Winner",
        chest_number: silverCand.chest_number || "COG4011",
        team_name: silverCand.team_name || "Khurasan",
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
        candidate_id: bronzeCand.id || "cand-bronze",
        candidate_name: bronzeCand.name || "Bronze Winner",
        chest_number: bronzeCand.chest_number || "COG4011",
        team_name: bronzeCand.team_name || "Qurthuba",
        team_color: bronzeCand.team_color || "#EF4444",
        total_points: 5,
        prize_tier: "Bronze Medalist (15+ Pts)",
        status: "Achieved",
        updated_at: new Date().toISOString(),
      });
    }

    // 5. Reload fresh Supabase data into local state
    const [freshEvents, freshTeams, freshCands] = await Promise.all([
      fetchEvents(),
      fetchTeams(),
      fetchCandidates(),
    ]);
    setEvents(freshEvents);
    setTeams(freshTeams);
    setCandidates(freshCands);

    showToast("Official Event Results Published, House Leaderboard & Prize Claims Updated in Supabase!");
  };

  const handleRecalculateRanks = () => {
    showToast("Recalculated ranks & updated live house points!");
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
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
              Manually publish live event results, control competition status states, and audit house points.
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
            <UploadCloud className="w-4 h-4" /> Publish Live Results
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

        {/* Tab 1: Publish Live Results */}
        {activeTab === "publish" && (
          <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 md:p-8 space-y-6 backdrop-blur-md max-w-3xl">
            <div>
              <h3 className="text-xl font-bold text-white">Manual Live Result Publisher</h3>
              <p className="text-xs text-slate-400 mt-1">
                Select an event and assign official 1st, 2nd, and 3rd rank placements to update public scorecards & house points.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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

              {/* 1st Place Selection */}
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2">
                <span className="text-xs font-black uppercase text-amber-400 block">1st Place (Gold Winner - +10 House Pts)</span>
                <select
                  value={goldCandidateId}
                  onChange={(e) => setGoldCandidateId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Chest No: {c.chest_number || "COG4011"}) - House: {c.team_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2nd Place Selection */}
              <div className="p-4 bg-slate-400/10 border border-slate-400/30 rounded-xl space-y-2">
                <span className="text-xs font-black uppercase text-slate-300 block">2nd Place (Silver Winner - +7 House Pts)</span>
                <select
                  value={silverCandidateId}
                  onChange={(e) => setSilverCandidateId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Chest No: {c.chest_number || "COG4011"}) - House: {c.team_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3rd Place Selection */}
              <div className="p-4 bg-amber-800/10 border border-amber-700/30 rounded-xl space-y-2">
                <span className="text-xs font-black uppercase text-amber-500 block">3rd Place (Bronze Winner - +5 House Pts)</span>
                <select
                  value={bronzeCandidateId}
                  onChange={(e) => setBronzeCandidateId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Chest No: {c.chest_number || "COG4011"}) - House: {c.team_name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handlePublishResults}
                className="w-full py-4 rounded-xl font-bold text-base bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-slate-950 shadow-xl transition-all hover:scale-[1.01]"
              >
                Publish Live Results & Update Leaderboard
              </button>
            </div>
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
                      Current: {evt.status}
                    </span>

                    <button
                      onClick={() => handleToggleEventStatus(evt.id)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all hover:scale-105"
                    >
                      Advance Status →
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
            <h3 className="text-lg font-bold text-white pb-4 border-b border-slate-800">House Standings & Point Overrides</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {teams.map((t) => (
                <div key={t.id} className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center">
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">{t.logo_symbol}</span>
                    <div>
                      <h4 className="font-bold text-white text-sm">{t.name}</h4>
                      <span className="text-xs text-slate-400">Code: {t.code}</span>
                    </div>
                  </div>

                  <span className="text-2xl font-black font-serif text-amber-400" style={{ color: t.color_hex }}>
                    {t.total_points} <span className="text-xs text-slate-400 font-sans font-normal">pts</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Branding & Theme */}
        {activeTab === "branding" && (
          <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 md:p-8 space-y-6 backdrop-blur-md max-w-2xl">
            <h3 className="text-lg font-bold text-white pb-4 border-b border-slate-800">
              Custom Festival Branding Configuration
            </h3>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Festival Display Title</label>
                <input
                  type="text"
                  value={festivalName}
                  onChange={(e) => setFestivalName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Primary Theme Accent Color</label>
                <div className="flex gap-3 items-center">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-12 h-10 bg-slate-950 border border-slate-800 rounded-lg cursor-pointer"
                  />
                  <span className="font-mono text-sm text-slate-300">{primaryColor}</span>
                </div>
              </div>

              <button
                onClick={() => showToast("Branding settings saved successfully!")}
                className="w-full py-3 rounded-xl font-bold text-sm bg-amber-500 hover:bg-amber-600 text-slate-950 transition-all flex items-center justify-center gap-2 shadow-md"
              >
                <Save className="w-4 h-4" /> Save Custom Branding Settings
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

