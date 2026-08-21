"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import {
  EventCandidate,
  Team,
  CompetitionEvent,
} from "@/lib/types";
import {
  fetchTeams,
  fetchEvents,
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
  Radio,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function AdminZoneDeskPage() {
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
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
    let unsubscribe: (() => void) | undefined;
    let isMounted = true;

    async function loadData() {
      if (typeof window !== "undefined") {
        setIsRealtimeActive(isSupabaseConfigured());

        const [tmData, evtData, regData] = await Promise.all([
          fetchTeams(),
          fetchEvents(),
          fetchRegistrations(),
        ]);

        if (!isMounted) return;

        setTeams(tmData);
        setEvents(evtData);
        setRegistrations(regData);
        setIsLoaded(true);

        unsubscribe = subscribeToRegistrations(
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
      }
    }

    loadData();

    return () => {
      isMounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleAdminRemoveRegistration = async (id: string, candidateName: string, chestNo?: string) => {
    setRegistrations((prev) => prev.filter((r) => r.id !== id));
    await deleteRegistration(id, chestNo);
    showToast(`Removed registration for ${candidateName} [Chest No: ${chestNo || "N/A"}]`);
  };

  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.name, t));

  const totalRegistrations = registrations.length;
  const hizoneCount = registrations.filter((r) => r.section === "Hizone" || (!r.section && teamMap.get(r.team_name)?.zone === "HI_ZONE")).length;
  const pzoneCount = registrations.filter((r) => r.section === "Pzone" || (!r.section && teamMap.get(r.team_name)?.zone === "P_ZONE")).length;
  const dzoneCount = registrations.filter((r) => r.section === "Dzone" || (!r.section && teamMap.get(r.team_name)?.zone === "D_ZONE")).length;

  const activeTeamsCount = new Set(registrations.map((r) => r.team_name)).size;

  const filteredRegistrations = registrations.filter((item) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchName = item.candidate_name.toLowerCase().includes(q);
      const matchChest = item.chest_number ? item.chest_number.toLowerCase().includes(q) : false;
      const matchTeam = item.team_name.toLowerCase().includes(q);
      if (!matchName && !matchChest && !matchTeam) return false;
    }

    if (selectedSectionFilter !== "ALL") {
      const effectiveSection = item.section || (teamMap.get(item.team_name)?.zone === "HI_ZONE" ? "Hizone" : teamMap.get(item.team_name)?.zone === "P_ZONE" ? "Pzone" : "Dzone");
      if (effectiveSection !== selectedSectionFilter) return false;
    }

    if (selectedEventFilter !== "ALL" && item.event_id !== selectedEventFilter) {
      return false;
    }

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
      <div className="min-h-screen bg-black text-white flex items-center justify-center font-mono text-xs">
        Loading Zone Desk Monitoring Dashboard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <IsolatedOfficialHeader
        portalTitle="Zone Desk Operations • Central Lineup Monitoring"
        roleBadge="Zone Desk Ops"
        badgeColor="indigo"
        icon={Users}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold px-6 py-3 rounded-2xl flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-black" />
          {toastMessage}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header & Return Bar */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-[#86f5f6]/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2">
              <Layers className="w-3.5 h-3.5 text-[#86f5f6]" /> Central Lineup Dashboard
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Zone Desk Monitoring Console
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Live incoming participant registrations & smart encoded chest numbers (<span className="font-mono text-[#86f5f6] font-bold">COG4032 format</span>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 text-xs font-extrabold px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105"
            >
              <ArrowLeft className="w-4 h-4 text-black" /> Return to Director Console
            </Link>
          </div>
        </div>

        {/* Metrics Summary Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#86f5f6]/20">
            <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block mb-1">
              Total Registrations
            </span>
            <span className="text-3xl font-black font-mono text-white">{totalRegistrations}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">Active Lineup Candidates</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#f5f8a9]/20">
            <span className="text-[10px] font-mono font-bold text-[#f5f8a9] uppercase tracking-wider block mb-1">
              Hizone Registrations
            </span>
            <span className="text-3xl font-black font-mono text-[#f5f8a9]">{hizoneCount}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">Campus & Inter Events</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#86f5f6]/20">
            <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block mb-1">
              Pzone Registrations
            </span>
            <span className="text-3xl font-black font-mono text-[#86f5f6]">{pzoneCount}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">Primary Events</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#f5f8a9]/20">
            <span className="text-[10px] font-mono font-bold text-[#f5f8a9] uppercase tracking-wider block mb-1">
              Dzone Registrations
            </span>
            <span className="text-3xl font-black font-mono text-[#f5f8a9]">{dzoneCount}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">District Events</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800 col-span-2 md:col-span-1">
            <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Active Teams
            </span>
            <span className="text-3xl font-black font-mono text-white">
              {activeTeamsCount} <span className="text-xs text-zinc-500 font-sans font-normal">/ 16</span>
            </span>
            <span className="text-xs text-zinc-500 block mt-0.5">Submitting Lineups</span>
          </div>
        </div>

        {/* Monitoring Controls & Filter Toolbar */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-zinc-900">
            <div>
              <h2 className="text-xl font-bold text-white">Global Lineup Directory</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Filter and audit registrations across sections, events, and house lineups in real-time.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {isRealtimeActive ? (
                <>
                  <Radio className="w-4 h-4 text-[#86f5f6] animate-pulse" />
                  <span className="text-xs text-[#86f5f6] font-mono font-semibold">
                    Realtime Sync Live
                  </span>
                </>
              ) : (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#f5f8a9] animate-pulse" />
                  <span className="text-xs text-[#f5f8a9] font-mono font-semibold">
                    Local Mode
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
            {/* Search Input */}
            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Search Directory</label>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Participant, chest no, team..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-9 pr-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50"
                />
              </div>
            </div>

            {/* Section Filter */}
            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Filter by Section</label>
              <select
                value={selectedSectionFilter}
                onChange={(e) => setSelectedSectionFilter(e.target.value as any)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50"
              >
                <option value="ALL">All Sections (Hizone, Pzone, Dzone)</option>
                <option value="Hizone">Hizone</option>
                <option value="Pzone">Pzone</option>
                <option value="Dzone">Dzone</option>
              </select>
            </div>

            {/* Event Filter */}
            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Filter by Event</label>
              <select
                value={selectedEventFilter}
                onChange={(e) => setSelectedEventFilter(e.target.value)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50"
              >
                <option value="ALL">All Events ({events.length})</option>
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name} ({evt.category})
                  </option>
                ))}
              </select>
            </div>

            {/* Team Filter */}
            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Filter by Team / House</label>
              <select
                value={selectedTeamFilter}
                onChange={(e) => setSelectedTeamFilter(e.target.value)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50"
              >
                <option value="ALL">All Teams ({teams.length})</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.houseCode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Table View */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead>
                <tr className="border-b border-zinc-900 text-zinc-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Chest Number</th>
                  <th className="py-3.5 px-4">Participant Name</th>
                  <th className="py-3.5 px-4">Section</th>
                  <th className="py-3.5 px-4">Team / House</th>
                  <th className="py-3.5 px-4">Competition Event</th>
                  <th className="py-3.5 px-4">Check-in Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {filteredRegistrations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-2 py-4">
                        <Users className="w-8 h-8 text-zinc-600 mb-1" />
                        <span className="font-semibold text-zinc-400 text-sm">No registrations found</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRegistrations.map((item) => {
                    const evt = events.find((e) => e.id === item.event_id);
                    const team = teamMap.get(item.team_name);
                    const sectionLabel = item.section || (team?.zone === "HI_ZONE" ? "Hizone" : team?.zone === "P_ZONE" ? "Pzone" : "Dzone");

                    return (
                      <tr key={item.id} className="hover:bg-black transition-colors">
                        <td className="py-4 px-4 font-mono font-bold">
                          <span className="bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] px-3 py-1 rounded-xl text-xs">
                            {item.chest_number || "COG4011"}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-bold text-white text-sm block">{item.candidate_name}</span>
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={cn(
                              "inline-block text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider border font-mono",
                              sectionLabel === "Hizone" && "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30",
                              sectionLabel === "Pzone" && "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/30",
                              sectionLabel === "Dzone" && "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                            )}
                          >
                            {sectionLabel}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center space-x-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: item.team_color || "#86f5f6" }}
                            />
                            <span className="font-bold text-zinc-200">{item.team_name}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-semibold text-zinc-100 text-xs block">
                            {evt?.name || item.event_id}
                          </span>
                          <span className="text-[10px] text-zinc-400">
                            {evt?.category} • Venue: {evt?.venue}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 font-mono",
                              item.checkin_status === "checked_in"
                                ? "bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                                : "bg-[#f5f8a9]/10 text-[#f5f8a9] border border-[#f5f8a9]/30"
                            )}
                          >
                            {item.checkin_status}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <button
                            onClick={() =>
                              handleAdminRemoveRegistration(item.id, item.candidate_name, item.chest_number)
                            }
                            className="p-2 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5"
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
