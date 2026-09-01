"use client";

import { useState, useEffect, useMemo, Fragment } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import {
  EventCandidate,
  Team,
  CompetitionEvent,
  Candidate,
} from "@/lib/types";
import {
  fetchTeams,
  fetchEvents,
  fetchRegistrations,
  fetchCandidates,
  deleteRegistration,
  deleteCandidate,
  subscribeToRegistrations,
  subscribeToCandidates,
  isSupabaseConfigured,
} from "@/lib/supabaseData";
import { CandidateIdCardsSubportal } from "@/components/admin/CandidateIdCardsSubportal";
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
  Loader2,
  ChevronDown,
  ChevronUp,
  Radio,
  CreditCard,
} from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";
import { QRCodeSVG } from "qrcode.react";

interface PendingRemoval {
  id: string;
  candidateName: string;
  chestNo?: string;
  timerId: ReturnType<typeof setTimeout>;
}

interface CandidateGroup {
  groupKey: string;
  candidateName: string;
  chestNumber: string;
  section: string;
  teamName: string;
  teamColor: string;
  registrations: EventCandidate[];
  candidateId?: string;
  place?: string;
}

interface ZoneDeskClientProps {
  initialTeams: Team[];
  initialEvents: CompetitionEvent[];
  initialRegistrations: EventCandidate[];
  initialCandidates?: Candidate[];
}

export function ZoneDeskClient({
  initialTeams,
  initialEvents,
  initialRegistrations,
  initialCandidates = [],
}: ZoneDeskClientProps) {
  const router = useRouter();
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [registrations, setRegistrations] = useState<EventCandidate[]>(initialRegistrations);
  const [teams, setTeams] = useState<Team[]>(initialTeams);
  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [isLoaded, setIsLoaded] = useState(true);
  const [isRealtimeActive, setIsRealtimeActive] = useState(false);
  const [selectedQrCandidate, setSelectedQrCandidate] = useState<EventCandidate | null>(null);
  const [showIdCardPortal, setShowIdCardPortal] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<"ALL" | "Hizone" | "Pzone" | "Dzone">("ALL");
  const [selectedEventFilter, setSelectedEventFilter] = useState("ALL");
  const [selectedTeamFilter, setSelectedTeamFilter] = useState("ALL");

  // Accordion Expandable Row State
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  // Safety Undo & Removal State
  const [pendingRemovals, setPendingRemovals] = useState<Record<string, PendingRemoval>>({});
  const [lastRemovedId, setLastRemovedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState("");

  // Sync props when server revalidates & subscribe to Supabase Realtime changes
  useEffect(() => {
    setTeams(initialTeams);
    setEvents(initialEvents);
    setRegistrations(initialRegistrations);
    if (initialCandidates) setCandidates(initialCandidates);
  }, [initialTeams, initialEvents, initialRegistrations, initialCandidates]);

  useEffect(() => {
    let unsubRegs: (() => void) | undefined;
    let unsubCands: (() => void) | undefined;

    if (typeof window !== "undefined") {
      setIsRealtimeActive(isSupabaseConfigured());

      unsubRegs = subscribeToRegistrations(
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

      unsubCands = subscribeToCandidates(
        (newCand) => {
          setCandidates((prev) => [newCand, ...prev.filter((c) => c.id !== newCand.id)]);
        },
        (deletedId) => {
          setCandidates((prev) => prev.filter((c) => c.id !== deletedId));
        },
        (updatedCand) => {
          setCandidates((prev) => prev.map((c) => (c.id === updatedCand.id ? updatedCand : c)));
        }
      );
    }

    return () => {
      if (unsubRegs) unsubRegs();
      if (unsubCands) unsubCands();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4500);
  };

  // Robust Case-Insensitive Team Matcher
  const findTeam = (teamNameOrId: string | undefined): Team | undefined => {
    if (!teamNameOrId) return undefined;
    const clean = teamNameOrId.trim().toLowerCase();
    const cleanWithoutPrefix = clean.replace(/^team-/, "");
    return teams.find(
      (t) =>
        t.id.toLowerCase() === clean ||
        t.id.toLowerCase() === `team-${cleanWithoutPrefix}` ||
        t.name.toLowerCase() === clean ||
        t.name.toLowerCase() === cleanWithoutPrefix ||
        t.code.toLowerCase() === clean ||
        (t.houseCode && t.houseCode.toLowerCase() === clean)
    );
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
    showToast(`Marked ${candidateName} for removal. Deleting from database in 5s...`);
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

  // Completely Delete Candidate Profile & All Mapped Events
  const handleAdminDeleteCandidate = async (group: CandidateGroup) => {
    const confirmMsg = `Are you sure you want to completely delete candidate "${group.candidateName}" [Chest No: ${group.chestNumber}]?\n\nThis will permanently delete their candidate profile from the database and remove all ${group.registrations.length} assigned competition event(s).`;
    if (!window.confirm(confirmMsg)) return;

    const candId = group.candidateId || group.registrations[0]?.candidate_id || group.groupKey;
    const chestNo = group.chestNumber;

    // Optimistic UI updates
    setCandidates((prev) => prev.filter((c) => c.id !== candId && c.chest_number !== chestNo));
    setRegistrations((prev) => prev.filter((r) => r.candidate_id !== candId && r.chest_number !== chestNo));

    await deleteCandidate(candId, chestNo);
    showToast(`✓ Completely deleted candidate profile for "${group.candidateName}"!`);
  };

  const toggleRowExpansion = (key: string) => {
    setExpandedRows((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Unified Candidate Key Resolver
  const getCandidateKey = (item: { chest_number?: string; candidate_id?: string; id?: string; candidate_name?: string; name?: string; team_name?: string }) => {
    const chest = (item.chest_number || "").trim().toUpperCase();
    if (chest && chest !== "COG4011") return `CHEST:${chest}`;

    const cName = (item.candidate_name || item.name || "").trim().toLowerCase();
    const tName = (item.team_name || "").trim().toLowerCase();
    if (cName && tName) return `NAME:${cName}@${tName}`;

    const cId = (item.candidate_id || item.id || "").trim().toLowerCase();
    if (cId) return `ID:${cId}`;

    return `CHEST:${chest || 'UNKNOWN'}`;
  };

  // Group filtered registrations & onboarded candidates for Accordion view
  const groupedCandidates = useMemo(() => {
    const groupsMap = new Map<string, CandidateGroup>();

    // 1. Seed onboarded candidate profiles from candidates state
    candidates.forEach((cand) => {
      const key = getCandidateKey(cand);
      const teamObj = findTeam(cand.team_name) || findTeam(cand.team_id);
      const officialTeamName = teamObj ? teamObj.name : cand.team_name;
      const officialTeamColor = teamObj ? (teamObj.color_hex || "#86f5f6") : (cand.team_color || "#86f5f6");
      const sectionLabel = cand.section || (teamObj?.zone === "HI_ZONE" ? "Hizone" : teamObj?.zone === "P_ZONE" ? "Pzone" : "Dzone");

      groupsMap.set(key, {
        groupKey: key,
        candidateName: cand.name,
        chestNumber: cand.chest_number || "COG4011",
        section: sectionLabel,
        teamName: officialTeamName,
        teamColor: officialTeamColor,
        registrations: [],
        candidateId: cand.id,
        place: cand.place,
      });
    });

    // 2. Associate event registrations from registrations state
    registrations.forEach((reg) => {
      const key = getCandidateKey(reg);
      const teamObj = findTeam(reg.team_name);
      const officialTeamName = teamObj ? teamObj.name : reg.team_name;
      const officialTeamColor = teamObj ? (teamObj.color_hex || "#86f5f6") : (reg.team_color || "#86f5f6");
      const sectionLabel = reg.section || (teamObj?.zone === "HI_ZONE" ? "Hizone" : teamObj?.zone === "P_ZONE" ? "Pzone" : "Dzone");

      const existingGroup = groupsMap.get(key);
      if (existingGroup) {
        if (!existingGroup.place && (reg as any).place) {
          existingGroup.place = (reg as any).place;
        }
        // Strict unique check: Candidate can never have the same event twice
        if (!existingGroup.registrations.some((r) => r.event_id === reg.event_id)) {
          existingGroup.registrations.push(reg);
        }
      } else {
        groupsMap.set(key, {
          groupKey: key,
          candidateName: reg.candidate_name,
          chestNumber: reg.chest_number || "COG4011",
          section: sectionLabel,
          teamName: officialTeamName,
          teamColor: officialTeamColor,
          registrations: [reg],
          place: (reg as any).place,
        });
      }
    });

    // 3. Filter candidate groups
    return Array.from(groupsMap.values()).filter((group) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = group.candidateName.toLowerCase().includes(q);
        const matchChest = group.chestNumber.toLowerCase().includes(q);
        const matchTeam = group.teamName.toLowerCase().includes(q);
        const matchEvent = group.registrations.some((r) => {
          const evt = events.find((e) => e.id === r.event_id);
          return evt ? evt.name.toLowerCase().includes(q) : false;
        });
        if (!matchName && !matchChest && !matchTeam && !matchEvent) return false;
      }

      if (selectedSectionFilter !== "ALL") {
        if (group.section !== selectedSectionFilter) return false;
      }

      if (selectedEventFilter !== "ALL") {
        const hasEvent = group.registrations.some((r) => r.event_id === selectedEventFilter);
        if (!hasEvent) return false;
      }

      if (selectedTeamFilter !== "ALL") {
        const filterTeamObj = findTeam(selectedTeamFilter);
        const groupTeamObj = findTeam(group.teamName);

        if (filterTeamObj && groupTeamObj) {
          if (filterTeamObj.id !== groupTeamObj.id && filterTeamObj.name.toLowerCase() !== groupTeamObj.name.toLowerCase()) {
            return false;
          }
        } else {
          const cleanFilter = selectedTeamFilter.toLowerCase().replace(/^team-/, "");
          const cleanGroup = group.teamName.toLowerCase().replace(/^team-/, "");
          if (cleanGroup !== cleanFilter) return false;
        }
      }

      return true;
    });
  }, [candidates, registrations, searchQuery, selectedSectionFilter, selectedEventFilter, selectedTeamFilter, events, teams]);

  const totalRegistrations = registrations.length;
  const uniqueCandidatesCount = groupedCandidates.length;
  const hizoneCount = groupedCandidates.filter((g) => g.section === "Hizone").length;
  const pzoneCount = groupedCandidates.filter((g) => g.section === "Pzone").length;
  const dzoneCount = groupedCandidates.filter((g) => g.section === "Dzone").length;
  const activeTeamsCount = new Set(groupedCandidates.map((g) => g.teamName)).size;

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center font-mono text-xs">
        Loading Zone Desk Monitoring Dashboard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans">
      <IsolatedOfficialHeader
        portalTitle="Zone Desk Operations • Central Lineup Monitoring"
        roleBadge="Zone Desk Ops"
        badgeColor="indigo"
        icon={Users}
      />

      {/* Toast Notification with Safety Undo Action */}
      <DarkToast
        message={toastMessage}
        onUndo={lastRemovedId && pendingRemovals[lastRemovedId] ? () => handleUndoRemoveRegistration(lastRemovedId) : undefined}
        undoLabel="Undo Removal"
      />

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
            <button
              onClick={() => setShowIdCardPortal(true)}
              className="inline-flex items-center gap-2 text-xs font-extrabold px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#86f5f6] border border-[#86f5f6]/30 transition-all hover:scale-105"
            >
              <CreditCard className="w-4 h-4 text-[#86f5f6]" /> Generate Candidate ID Cards
            </button>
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
              Total Candidates
            </span>
            <span className="text-3xl font-black font-mono text-white">{uniqueCandidatesCount}</span>
            <span className="text-xs text-zinc-500 block mt-0.5">{totalRegistrations} Event Registrations</span>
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



        {/* Global Directory Section (Expandable Row Accordion Architecture) */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#86f5f6]" /> Global Lineup Directory
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Grouped candidate roster. Click any row to expand registered competition events and manage entries.
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search candidate name, chest no, team..."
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
              <label className="text-xs font-bold text-zinc-400 block mb-1 font-mono">Filter by Section</label>
              <select
                value={selectedSectionFilter}
                onChange={(e) => setSelectedSectionFilter(e.target.value as any)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50 font-mono"
              >
                <option value="ALL">All Sections (Hizone, Pzone, Dzone)</option>
                <option value="Hizone">Hizone Only ({hizoneCount})</option>
                <option value="Pzone">Pzone Only ({pzoneCount})</option>
                <option value="Dzone">Dzone Only ({dzoneCount})</option>
              </select>
            </div>

            {/* Event Filter */}
            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1 font-mono">Filter by Event</label>
              <select
                value={selectedEventFilter}
                onChange={(e) => setSelectedEventFilter(e.target.value)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50 font-mono"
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
              <label className="text-xs font-bold text-zinc-400 block mb-1 font-mono">Filter by Team / House</label>
              <select
                value={selectedTeamFilter}
                onChange={(e) => setSelectedTeamFilter(e.target.value)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50 font-mono"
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

          {/* Table View (Expandable Row Accordion Design) */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead>
                <tr className="border-b border-zinc-900 text-zinc-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Chest Number</th>
                  <th className="py-3.5 px-4">Participant Name</th>
                  <th className="py-3.5 px-4">Section</th>
                  <th className="py-3.5 px-4">Team / House</th>
                  <th className="py-3.5 px-4">Enrolled Events</th>
                  <th className="py-3.5 px-4 text-right">Actions / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {groupedCandidates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-2 py-4 font-mono">
                        <Users className="w-8 h-8 text-zinc-600 mb-1" />
                        <span className="font-semibold text-zinc-400 text-sm">No candidate registrations found matching filters</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  groupedCandidates.map((group) => {
                    const isExpanded = !!expandedRows[group.groupKey];

                    return (
                      <Fragment key={group.groupKey}>
                        {/* Master Candidate Level Row */}
                        <tr
                          onClick={() => toggleRowExpansion(group.groupKey)}
                          className={cn(
                            "hover:bg-zinc-900/60 cursor-pointer transition-colors border-b border-zinc-900/80",
                            isExpanded && "bg-zinc-900/40"
                          )}
                        >
                          <td className="py-4 px-4 font-mono font-bold">
                            <span className="bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] px-3 py-1 rounded-xl text-xs">
                              {group.chestNumber}
                            </span>
                          </td>
                          <td className="py-4 px-4 font-bold text-white text-sm">
                            {formatCandidateNameWithPlace(group.candidateName, group.place)}
                          </td>
                          <td className="py-4 px-4">
                            <span
                              className={cn(
                                "inline-block text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider border font-mono",
                                group.section === "Hizone" && "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30",
                                group.section === "Pzone" && "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/30",
                                group.section === "Dzone" && "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                              )}
                            >
                              {group.section}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center space-x-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: group.teamColor }}
                              />
                              <span className="font-bold text-zinc-200">{group.teamName}</span>
                            </div>
                          </td>
                          <td className="py-4 px-4 font-mono">
                            <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-bold inline-flex items-center gap-1.5">
                              <Layers className="w-3.5 h-3.5 text-[#86f5f6]" />
                              {group.registrations.length} {group.registrations.length === 1 ? "Event" : "Events"}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right">
                            <div className="flex items-center justify-end gap-2 font-mono" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => setSelectedQrCandidate(group.registrations[0] || { candidate_name: group.candidateName, chest_number: group.chestNumber, team_name: group.teamName, section: group.section, candidate_id: group.groupKey, event_id: "general" } as any)}
                                className="p-2 rounded-xl bg-[#86f5f6]/10 text-[#86f5f6] hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5"
                                title="View Dynamic QR Gate Pass"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>QR Pass</span>
                              </button>

                              <button
                                onClick={() => handleAdminDeleteCandidate(group)}
                                className="p-2 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5"
                                title="Completely delete candidate profile & event mappings"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span className="hidden md:inline">Delete Candidate</span>
                              </button>

                              <button
                                onClick={() => toggleRowExpansion(group.groupKey)}
                                className="p-2 rounded-xl bg-black border border-zinc-800 text-zinc-300 hover:text-white hover:border-[#86f5f6]/50 transition-all inline-flex items-center gap-1 text-xs"
                                title={isExpanded ? "Collapse event details" : "Expand event details"}
                              >
                                {isExpanded ? (
                                  <>
                                    <ChevronUp className="w-4 h-4 text-[#86f5f6]" />
                                    <span className="text-[10px] text-[#86f5f6] hidden sm:inline">Hide</span>
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="w-4 h-4 text-zinc-400" />
                                    <span className="text-[10px] text-zinc-400 hidden sm:inline">Expand</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Expanded Detail View (Event Level Sub-Table) */}
                        {isExpanded && (
                          <tr className="bg-black/90 border-b border-zinc-900">
                            <td colSpan={6} className="p-4 sm:pl-8">
                              <div className="bg-zinc-950/90 rounded-2xl border border-zinc-800 p-4 space-y-3 shadow-2xl">
                                <div className="flex items-center justify-between border-b border-zinc-900 pb-2.5">
                                  <span className="text-xs font-mono font-bold text-[#86f5f6] flex items-center gap-2 uppercase tracking-wider">
                                    <Radio className="w-3.5 h-3.5 text-[#86f5f6]" />
                                    Enrolled Competition Events for {group.candidateName} ({group.registrations.length})
                                  </span>
                                  <span className="text-[10px] text-zinc-500 font-mono">
                                    Chest No: {group.chestNumber}
                                  </span>
                                </div>

                                <div className="divide-y divide-zinc-900/60 font-mono">
                                  {group.registrations.length === 0 ? (
                                    <div className="py-4 text-center text-xs text-zinc-500 italic font-mono">
                                      Candidate profile onboarded. No competition events mapped yet in Step 2.
                                    </div>
                                  ) : (
                                    group.registrations.map((item) => {
                                      const isPendingRemoval = !!pendingRemovals[item.id];
                                      const evt = events.find((e) => e.id === item.event_id);

                                      if (isPendingRemoval) {
                                        return (
                                          <div key={item.id} className="py-3 px-3 bg-rose-950/20 border-l-4 border-l-rose-500 rounded-lg flex items-center justify-between my-1">
                                            <span className="text-rose-300 text-xs font-bold flex items-center gap-2">
                                              <Trash2 className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                                              Pending Removal for &quot;{evt?.name || item.event_id}&quot; — Deleting from DB in 5s...
                                            </span>
                                            <button
                                              onClick={() => handleUndoRemoveRegistration(item.id)}
                                              className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs transition-all hover:scale-105 flex items-center gap-1 shadow-md"
                                            >
                                              <RotateCcw className="w-3 h-3 text-black" /> Undo Removal
                                            </button>
                                          </div>
                                        );
                                      }

                                      return (
                                        <div key={item.id} className="py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-black/50 px-3 rounded-lg transition-colors">
                                          <div>
                                            <h5 className="font-bold text-white text-xs flex items-center gap-2">
                                              {evt?.name || item.event_id}
                                            </h5>
                                            <span className="text-[10px] text-zinc-400">
                                              Category: <strong>{evt?.category || "Solo"}</strong> • Venue: <strong>{evt?.venue || "Main Stage"}</strong>
                                            </span>
                                          </div>

                                          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                                            <span
                                              className={cn(
                                                "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 font-mono border",
                                                item.checkin_status === "checked_in"
                                                  ? "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                                                  : "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/30"
                                              )}
                                            >
                                              {item.checkin_status === "checked_in" ? "Checked In" : "Pending Check-in"}
                                            </span>

                                            <button
                                              onClick={() => handleAdminRemoveRegistration(item.id, group.candidateName, item.chest_number)}
                                              className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5"
                                              title="Remove candidate from this specific event"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                              <span>Remove Event</span>
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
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
                <span className="text-[#86f5f6] font-bold uppercase">{selectedQrCandidate.checkin_status || "pending"}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Candidate ID Cards & Badges Generator Subportal */}
      <CandidateIdCardsSubportal
        isOpen={showIdCardPortal}
        onClose={() => setShowIdCardPortal(false)}
        candidateGroups={groupedCandidates}
        candidates={candidates}
        teams={teams}
      />
    </div>
  );
}
