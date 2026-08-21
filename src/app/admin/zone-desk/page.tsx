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
  RotateCcw,
  QrCode,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { QRCodeSVG } from "qrcode.react";

interface PendingRemoval {
  id: string;
  candidateName: string;
  chestNo?: string;
  timerId: ReturnType<typeof setTimeout>;
}

export default function AdminZoneDeskPage() {
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isRealtimeActive, setIsRealtimeActive] = useState(false);
  const [selectedQrCandidate, setSelectedQrCandidate] = useState<EventCandidate | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<"ALL" | "Hizone" | "Pzone" | "Dzone">("ALL");
  const [selectedEventFilter, setSelectedEventFilter] = useState("ALL");
  const [selectedTeamFilter, setSelectedTeamFilter] = useState("ALL");

  // Safety Undo & Removal State
  const [pendingRemovals, setPendingRemovals] = useState<Record<string, PendingRemoval>>({});
  const [lastRemovedId, setLastRemovedId] = useState<string | null>(null);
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
    setTimeout(() => setToastMessage(""), 4500);
  };

  // Safety Remove with 5-Second Undo Window
  const handleAdminRemoveRegistration = (id: string, candidateName: string, chestNo?: string) => {
    if (pendingRemovals[id]) return;

    const timerId = setTimeout(async () => {
      await deleteRegistration(id, chestNo);
      setRegistrations((prev) => prev.filter((r) => r.id !== id));
      setPendingRemovals((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setLastRemovedId((current) => (current === id ? null : current));
    }, 5000);

    setPendingRemovals((prev) => ({
      ...prev,
      [id]: { id, candidateName, chestNo, timerId },
    }));

    setLastRemovedId(id);
    showToast(`Marked ${candidateName} [Chest No: ${chestNo || "N/A"}] for removal. Deleting in 5s...`);
  };

  // Undo Pending Removal
  const handleUndoRemoveRegistration = (id: string) => {
    const pending = pendingRemovals[id];
    if (!pending) return;

    clearTimeout(pending.timerId);
    setPendingRemovals((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setLastRemovedId((current) => (current === id ? null : current));
    showToast(`✓ Restored candidate registration for ${pending.candidateName}`);
  };

  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.name, t));

  const activeRegistrations = registrations.filter((r) => !pendingRemovals[r.id]);
  const totalRegistrations = activeRegistrations.length;
  const hizoneCount = activeRegistrations.filter((r) => r.section === "Hizone" || (!r.section && teamMap.get(r.team_name)?.zone === "HI_ZONE")).length;
  const pzoneCount = activeRegistrations.filter((r) => r.section === "Pzone" || (!r.section && teamMap.get(r.team_name)?.zone === "P_ZONE")).length;
  const dzoneCount = activeRegistrations.filter((r) => r.section === "Dzone" || (!r.section && teamMap.get(r.team_name)?.zone === "D_ZONE")).length;

  const activeTeamsCount = new Set(activeRegistrations.map((r) => r.team_name)).size;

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

      {/* Toast Notification with Safety Undo Action */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold px-6 py-3 rounded-2xl flex items-center gap-3 shadow-2xl animate-slide-up">
          <CheckCircle2 className="w-5 h-5 text-black" />
          <span>{toastMessage}</span>
          {lastRemovedId && pendingRemovals[lastRemovedId] && (
            <button
              onClick={() => handleUndoRemoveRegistration(lastRemovedId)}
              className="ml-2 px-3 py-1 rounded-xl bg-black text-[#86f5f6] hover:bg-zinc-900 border border-[#86f5f6]/40 text-xs font-mono font-bold transition-all flex items-center gap-1.5 shadow-md hover:scale-105"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#86f5f6]" /> Undo Removal
            </button>
          )}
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
              Hizone Candidates
            </span>
            <span className="text-3xl font-black font-mono text-white">{hizoneCount}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">Campus & Inter-Campus</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#86f5f6]/20">
            <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block mb-1">
              Pzone Candidates
            </span>
            <span className="text-3xl font-black font-mono text-white">{pzoneCount}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">Primary Zone Entries</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#f5f8a9]/20">
            <span className="text-[10px] font-mono font-bold text-[#f5f8a9] uppercase tracking-wider block mb-1">
              Dzone Candidates
            </span>
            <span className="text-3xl font-black font-mono text-white">{dzoneCount}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">Degree Zone Entries</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#86f5f6]/20 col-span-2 md:col-span-1">
            <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block mb-1">
              Active Teams
            </span>
            <span className="text-3xl font-black font-mono text-white">{activeTeamsCount}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">Represented Houses</span>
          </div>
        </div>

        {/* Global Directory Section */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#86f5f6]" /> Global Lineup Directory
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Full list of all registered candidates across sections and houses.
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search name, chest no, house..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black border border-zinc-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-[#86f5f6]/50 font-mono"
              />
            </div>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-black p-4 rounded-xl border border-zinc-900">
            {/* Section Filter */}
            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Filter by Section</label>
              <select
                value={selectedSectionFilter}
                onChange={(e) => setSelectedSectionFilter(e.target.value as any)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50"
              >
                <option value="ALL">All Sections (Hizone, Pzone, Dzone)</option>
                <option value="Hizone">Hizone Only ({hizoneCount})</option>
                <option value="Pzone">Pzone Only ({pzoneCount})</option>
                <option value="Dzone">Dzone Only ({dzoneCount})</option>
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
                    const isPendingRemoval = !!pendingRemovals[item.id];
                    const evt = events.find((e) => e.id === item.event_id);
                    const team = teamMap.get(item.team_name);
                    const sectionLabel = item.section || (team?.zone === "HI_ZONE" ? "Hizone" : team?.zone === "P_ZONE" ? "Pzone" : "Dzone");

                    if (isPendingRemoval) {
                      return (
                        <tr key={item.id} className="bg-rose-950/20 border-l-4 border-l-rose-500 transition-colors">
                          <td colSpan={7} className="py-4 px-4 font-mono text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-rose-300 font-bold flex items-center gap-2">
                                <Trash2 className="w-4 h-4 text-rose-400 animate-pulse" />
                                Pending Removal: <strong className="text-white">{item.candidate_name}</strong> [{item.chest_number || "COG4011"}] — Deleting from database in 5s...
                              </span>
                              <button
                                onClick={() => handleUndoRemoveRegistration(item.id)}
                                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-mono font-extrabold text-xs transition-all hover:scale-105 flex items-center gap-1.5 shadow-md"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-black" /> Undo Removal
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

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
                          <div className="flex items-center justify-end gap-2 font-mono">
                            <button
                              onClick={() => setSelectedQrCandidate(item)}
                              className="p-2 rounded-xl bg-[#86f5f6]/10 text-[#86f5f6] hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5"
                              title="View Dynamic QR Gate Pass"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>View QR Pass</span>
                            </button>
                            <button
                              onClick={() =>
                                handleAdminRemoveRegistration(item.id, item.candidate_name, item.chest_number)
                              }
                              className="p-2 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5"
                              title="Remove Registration (5s Undo safety)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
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

      {/* Admin Zone Desk QR Pass Modal */}
      {selectedQrCandidate && (
        <div className="fixed inset-0 z-50 bg-[#000000]/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#000000] border border-[#86f5f6]/20 rounded-3xl max-w-sm w-full p-6 text-center space-y-5 relative font-mono shadow-none">
            <button
              onClick={() => setSelectedQrCandidate(null)}
              className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-white rounded-full bg-black border border-[#86f5f6]/20 transition-colors"
            >
              <X className="w-4 h-4 text-[#86f5f6]" />
            </button>

            <div className="space-y-1.5">
              <span className="text-[10px] uppercase tracking-widest text-[#86f5f6] bg-[#86f5f6]/10 px-3 py-1 rounded-full border border-[#86f5f6]/20 inline-block font-bold">
                Admin Zone Desk Gate Verification
              </span>
              <h2 className="text-xl font-bold text-white pt-1 font-serif">
                {selectedQrCandidate.candidate_name}
              </h2>
              <p className="text-xs text-zinc-400">
                {selectedQrCandidate.team_name} • {selectedQrCandidate.section || "Hizone"}
              </p>
            </div>

            {/* Dynamic QR Rendering */}
            <div className="bg-white p-4 rounded-2xl mx-auto w-48 h-48 flex items-center justify-center border border-[#86f5f6]/30">
              <QRCodeSVG
                value={selectedQrCandidate.chest_number || selectedQrCandidate.candidate_id}
                size={160}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="bg-black p-3.5 rounded-xl border border-[#86f5f6]/20 text-center">
              <span className="text-[10px] text-zinc-500 uppercase block">Candidate Chest Number Payload</span>
              <span className="text-xl font-black bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] bg-clip-text text-transparent tracking-widest">
                {selectedQrCandidate.chest_number || "COG4011"}
              </span>
            </div>

            <div className="text-[11px] text-zinc-400 border-t border-zinc-900 pt-3 space-y-1 text-left">
              <div className="flex justify-between">
                <span>Enrolled Event:</span>
                <strong className="text-white">{events.find(e => e.id === selectedQrCandidate.event_id)?.name || selectedQrCandidate.event_id}</strong>
              </div>
              <div className="flex justify-between">
                <span>Check-in Status:</span>
                <span className="text-[#86f5f6] font-bold uppercase">{selectedQrCandidate.checkin_status}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
