"use client";

import Link from "next/link";
import { useState } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { INITIAL_EVENTS, INITIAL_TEAMS, INITIAL_CANDIDATES, CompetitionEvent, Team } from "@/lib/mockData";
import { Settings, Plus, Play, CheckCircle2, RotateCcw, ShieldCheck, Palette, Trophy, Users, Save, UploadCloud, Radio, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AdminConsolePage() {
  const [events, setEvents] = useState<CompetitionEvent[]>(INITIAL_EVENTS);
  const [teams, setTeams] = useState<Team[]>(INITIAL_TEAMS);
  const [activeTab, setActiveTab] = useState<"events" | "publish" | "teams" | "branding">("publish");

  // Publish manual result state
  const [selectedEventId, setSelectedEventId] = useState(INITIAL_EVENTS[3].id); // Charcoal Expressive Portrait
  const [goldCandidateId, setGoldCandidateId] = useState(INITIAL_CANDIDATES[0].id);
  const [silverCandidateId, setSilverCandidateId] = useState(INITIAL_CANDIDATES[1].id);
  const [bronzeCandidateId, setBronzeCandidateId] = useState(INITIAL_CANDIDATES[2].id);

  // Branding settings state
  const [festivalName, setFestivalName] = useState("Inter-College Art Festival 2026");
  const [primaryColor, setPrimaryColor] = useState("#F59E0B");
  const [toastMessage, setToastMessage] = useState("");

  const handleToggleEventStatus = (eventId: string) => {
    setEvents((prev) =>
      prev.map((e) => {
        if (e.id === eventId) {
          const nextStatus = e.status === "pending" ? "live" : e.status === "live" ? "completed" : "pending";
          return { ...e, status: nextStatus };
        }
        return e;
      })
    );
    showToast("Event status updated!");
  };

  const handlePublishResults = () => {
    // Mark event as completed and update team points
    setEvents((prev) =>
      prev.map((e) => (e.id === selectedEventId ? { ...e, status: "completed" } : e))
    );
    
    // Add points to winner teams
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id === INITIAL_CANDIDATES.find(c => c.id === goldCandidateId)?.team_id) {
          return { ...t, total_points: t.total_points + 10, gold_count: t.gold_count + 1 };
        }
        if (t.id === INITIAL_CANDIDATES.find(c => c.id === silverCandidateId)?.team_id) {
          return { ...t, total_points: t.total_points + 7, silver_count: t.silver_count + 1 };
        }
        if (t.id === INITIAL_CANDIDATES.find(c => c.id === bronzeCandidateId)?.team_id) {
          return { ...t, total_points: t.total_points + 5, bronze_count: t.bronze_count + 1 };
        }
        return t;
      })
    );

    showToast("Official Event Results Published & House Leaderboard Updated!");
  };

  const handleRecalculateRanks = () => {
    showToast("Recalculated ranks & updated live house points!");
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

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
                  {INITIAL_CANDIDATES.map((c) => (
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
                  {INITIAL_CANDIDATES.map((c) => (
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
                  {INITIAL_CANDIDATES.map((c) => (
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

