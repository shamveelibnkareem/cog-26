"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import {
  INITIAL_EVENTS,
  INITIAL_TEAMS,
  EventCandidate,
  Team,
  getStoredRegistrations,
  saveStoredRegistrations,
} from "@/lib/mockData";
import {
  fetchRegistrations,
  deleteRegistration,
  subscribeToRegistrations,
  isSupabaseConfigured,
} from "@/lib/supabaseData";
import {
  Users,
  Search,
  CheckCircle2,
  Trash2,
  ArrowLeft,
  Layers,
  RefreshCw,
  Radio,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function AdminZoneDeskPage() {
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isRealtimeActive, setIsRealtimeActive] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<"ALL" | "Hizone" | "Pzone" | "Dzone">("ALL");
  const [selectedEventFilter, setSelectedEventFilter] = useState("ALL");
  const [selectedTeamFilter, setSelectedTeamFilter] = useState("ALL");

  const [toastMessage, setToastMessage] = useState("");

  // Load initial data & subscribe to Supabase Realtime changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsRealtimeActive(isSupabaseConfigured());

      // Fetch from Supabase / cache
      fetchRegistrations().then((data) => {
        setRegistrations(data);
        setIsLoaded(true);
      });

      // Subscribe to Realtime Postgres changes
      const unsubscribe = subscribeToRegistrations(
        (newReg) => {
          setRegistrations((prev) => [newReg, ...prev.filter((r) => r.id !== newReg.id)]);
        },
        (deletedId) => {
          setRegistrations((prev) => prev.filter((r) => r.id !== deletedId));
        },
        (updatedReg) => {
          setRegistrations((prev) => prev.map((r) => (r.id === updatedReg.id ? updatedReg : r)));
        }
      );

      return () => {
        unsubscribe();
      };
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleAdminRemoveRegistration = async (id: string, candidateName: string, chestNo?: string) => {
    setRegistrations((prev) => prev.filter((r) => r.id !== id));
    await deleteRegistration(id);
    showToast(`✓ Removed registration for ${candidateName} [Chest No: ${chestNo || "N/A"}] from Supabase DB`);
  };

  const handleResetToDefaults = async () => {
    if (confirm("Reset all registrations to initial default mock data?")) {
      localStorage.removeItem("zone_desk_registrations_v1");
      const defaultData = getStoredRegistrations();
      setRegistrations(defaultData);
      saveStoredRegistrations(defaultData);
      showToast("✓ Reset registrations to initial defaults.");
    }
  };

  // Helper map team name -> team details
  const teamMap = new Map<string, Team>();
  INITIAL_TEAMS.forEach((t) => teamMap.set(t.name, t));

  // Compute Metrics
  const totalRegistrations = registrations.length;
  const hizoneCount = registrations.filter((r) => r.section === "Hizone" || (!r.section && teamMap.get(r.team_name)?.zone === "HI_ZONE")).length;
  const pzoneCount = registrations.filter((r) => r.section === "Pzone" || (!r.section && teamMap.get(r.team_name)?.zone === "P_ZONE")).length;
  const dzoneCount = registrations.filter((r) => r.section === "Dzone" || (!r.section && teamMap.get(r.team_name)?.zone === "D_ZONE")).length;

  const activeTeamsCount = new Set(registrations.map((r) => r.team_name)).size;

  // Filtered List
  const filteredRegistrations = registrations.filter((item) => {
    // Search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchName = item.candidate_name.toLowerCase().includes(q);
      const matchReg = item.registration_no.toLowerCase().includes(q);
      const matchChest = item.chest_number ? item.chest_number.toLowerCase().includes(q) : false;
      const matchTeam = item.team_name.toLowerCase().includes(q);
      if (!matchName && !matchReg && !matchChest && !matchTeam) return false;
    }

    // Section filter
    if (selectedSectionFilter !== "ALL") {
      const effectiveSection = item.section || (teamMap.get(item.team_name)?.zone === "HI_ZONE" ? "Hizone" : teamMap.get(item.team_name)?.zone === "P_ZONE" ? "Pzone" : "Dzone");
      if (effectiveSection !== selectedSectionFilter) return false;
    }

    // Event filter
    if (selectedEventFilter !== "ALL" && item.event_id !== selectedEventFilter) {
      return false;
    }

    // Team filter
    if (selectedTeamFilter !== "ALL") {
      const team = teamMap.get(item.team_name);
      if (team?.id !== selectedTeamFilter && item.team_name !== selectedTeamFilter) {
        return false;
      }
    }

    return true;
  });

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="text-slate-400 text-xs animate-pulse">Loading Zone Desk Monitoring Dashboard from Supabase...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <IsolatedOfficialHeader
        portalTitle="Zone Desk Operations • Central Lineup Monitoring"
        roleBadge="Zone Desk Ops"
        badgeColor="indigo"
        icon={Users}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-indigo-500 text-slate-950 font-bold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
          <CheckCircle2 className="w-5 h-5 text-slate-950" />
          {toastMessage}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header & Return Bar */}
        <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-900/90 p-6 md:p-8 rounded-2xl border border-indigo-900/40 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">
              <Layers className="w-3.5 h-3.5 text-indigo-400" /> Central Lineup Dashboard
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold font-serif text-white">
              Zone Desk Monitoring Console
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Live incoming participant registrations & smart encoded chest numbers (<span className="font-mono text-amber-400 font-bold">COG4032 format</span>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all hover:scale-105"
            >
              <ArrowLeft className="w-4 h-4 text-amber-400" /> Return to Director Console
            </Link>

            <button
              onClick={handleResetToDefaults}
              className="inline-flex items-center gap-2 text-xs font-bold px-3.5 py-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 border border-indigo-500/30 transition-all"
              title="Reset registrations data"
            >
              <RefreshCw className="w-3.5 h-3.5 text-indigo-400" /> Reset Demo
            </button>
          </div>
        </div>

        {/* Metrics Summary Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block mb-1">
              Total Registrations
            </span>
            <span className="text-3xl font-black font-serif text-white">{totalRegistrations}</span>
            <span className="text-xs text-slate-500 block mt-0.5">Active Lineup Candidates</span>
          </div>

          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block mb-1">
              Hizone Registrations
            </span>
            <span className="text-3xl font-black font-serif text-emerald-400">{hizoneCount}</span>
            <span className="text-xs text-slate-500 block mt-0.5">Campus & Inter Events</span>
          </div>

          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider block mb-1">
              Pzone Registrations
            </span>
            <span className="text-3xl font-black font-serif text-purple-400">{pzoneCount}</span>
            <span className="text-xs text-slate-500 block mt-0.5">Primary Events</span>
          </div>

          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block mb-1">
              Dzone Registrations
            </span>
            <span className="text-3xl font-black font-serif text-cyan-400">{dzoneCount}</span>
            <span className="text-xs text-slate-500 block mt-0.5">District Events</span>
          </div>

          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md col-span-2 md:col-span-1">
            <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block mb-1">
              Active Teams
            </span>
            <span className="text-3xl font-black font-serif text-indigo-400">
              {activeTeamsCount} <span className="text-xs text-slate-500 font-sans font-normal">/ 16</span>
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">Submitting Lineups</span>
          </div>
        </div>

        {/* Monitoring Controls & Filter Toolbar */}
        <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 space-y-6 backdrop-blur-md">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-slate-800">
            <div>
              <h2 className="text-xl font-bold font-serif text-white">Global Lineup & Smart Chest Number Directory</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Filter and audit registrations across sections, events, and house lineups in real-time.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {isRealtimeActive ? (
                <>
                  <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                  <span className="text-xs text-emerald-300 font-mono font-semibold">
                    Live Sync: Listening to Supabase Realtime Submissions
                  </span>
                </>
              ) : (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-xs text-amber-300 font-mono font-semibold">
                    Local Cache Mode (No Supabase Env)
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Search Input */}
            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">Search Directory</label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Participant, COG4032 chest no, team..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl pl-9 pr-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Section Filter */}
            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">Filter by Section</label>
              <select
                value={selectedSectionFilter}
                onChange={(e) => setSelectedSectionFilter(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Sections (Hizone, Pzone, Dzone)</option>
                <option value="Hizone">Hizone</option>
                <option value="Pzone">Pzone</option>
                <option value="Dzone">Dzone</option>
              </select>
            </div>

            {/* Event Filter */}
            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">Filter by Event</label>
              <select
                value={selectedEventFilter}
                onChange={(e) => setSelectedEventFilter(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Events ({INITIAL_EVENTS.length})</option>
                {INITIAL_EVENTS.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name} ({evt.category})
                  </option>
                ))}
              </select>
            </div>

            {/* Team Filter */}
            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">Filter by Team / House</label>
              <select
                value={selectedTeamFilter}
                onChange={(e) => setSelectedTeamFilter(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All 16 Teams</option>
                {INITIAL_TEAMS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.logo_symbol} {t.name} ({t.zone.replace("_", " ")})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Table View */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Chest Number</th>
                  <th className="py-3.5 px-4">Participant Name</th>
                  <th className="py-3.5 px-4">Section</th>
                  <th className="py-3.5 px-4">Team / House</th>
                  <th className="py-3.5 px-4">Competition Event</th>
                  <th className="py-3.5 px-4">Check-in Status</th>
                  <th className="py-3.5 px-4 text-right">Admin Audit Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredRegistrations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No registrations found matching the selected filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredRegistrations.map((item) => {
                    const evt = INITIAL_EVENTS.find((e) => e.id === item.event_id);
                    const team = teamMap.get(item.team_name);
                    const sectionLabel = item.section || (team?.zone === "HI_ZONE" ? "Hizone" : team?.zone === "P_ZONE" ? "Pzone" : "Dzone");

                    return (
                      <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-4 px-4 font-mono font-bold">
                          <span className="bg-amber-500/10 border border-amber-500/30 text-amber-300 px-3 py-1 rounded-xl text-xs shadow-inner">
                            {item.chest_number || "COG4011"}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-bold text-white text-sm block">{item.candidate_name}</span>
                          <span className="font-mono text-[11px] text-slate-400">{item.registration_no}</span>
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={cn(
                              "inline-block text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider border",
                              sectionLabel === "Hizone" && "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
                              sectionLabel === "Pzone" && "bg-purple-500/20 text-purple-300 border-purple-500/30",
                              sectionLabel === "Dzone" && "bg-cyan-500/20 text-cyan-300 border-cyan-500/30"
                            )}
                          >
                            {sectionLabel}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center space-x-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: item.team_color || "#F59E0B" }}
                            />
                            <span className="font-bold text-slate-200">{item.team_name}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-semibold text-slate-100 text-xs block">
                            {evt?.name || item.event_id}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {evt?.category} • Venue: {evt?.venue}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1",
                              item.checkin_status === "checked_in"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            )}
                          >
                            <span
                              className={cn(
                                "w-1.5 h-1.5 rounded-full",
                                item.checkin_status === "checked_in" ? "bg-emerald-400" : "bg-amber-400"
                              )}
                            />
                            {item.checkin_status}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <button
                            onClick={() =>
                              handleAdminRemoveRegistration(item.id, item.candidate_name, item.chest_number)
                            }
                            className="p-2 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 hover:text-rose-300 border border-rose-500/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5"
                            title="Remove Registration from Supabase DB"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
