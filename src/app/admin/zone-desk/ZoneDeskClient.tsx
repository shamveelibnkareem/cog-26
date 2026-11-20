"use client";

import { useState, useEffect, useMemo, Fragment } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DarkToast } from "@/components/ui/DarkToast";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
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
  insertCandidate,
  updateCandidate,
  subscribeToRegistrations,
  subscribeToCandidates,
  isSupabaseConfigured,
} from "@/lib/supabaseData";
import dynamic from "next/dynamic";

const CandidateIdCardsSubportal = dynamic(
  () => import("@/components/admin/CandidateIdCardsSubportal").then((mod) => mod.CandidateIdCardsSubportal),
  { ssr: false }
);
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
  ChevronDown,
  ChevronUp,
  Radio,
  CreditCard,
  Pencil,
  Printer,
  UserPlus,
  RefreshCw,
  Menu,
  Sparkles,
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
  onRecalculateRanks?: () => void;
  onReloadData?: () => void;
  onOpenMobileSidebar?: () => void;
}

export function ZoneDeskClient({
  initialTeams,
  initialEvents,
  initialRegistrations,
  initialCandidates = [],
  onRecalculateRanks,
  onReloadData,
  onOpenMobileSidebar,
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
  const [idCardFilterPrefill, setIdCardFilterPrefill] = useState("");

  // Merged Header Action Modals: New Participant, Edit, Groups
  const [showNewParticipantModal, setShowNewParticipantModal] = useState(false);
  const [newCandName, setNewCandName] = useState("");
  const [newCandPlace, setNewCandPlace] = useState("");
  const [newCandChest, setNewCandChest] = useState("");
  const [newCandTeam, setNewCandTeam] = useState("");
  const [newCandSection, setNewCandSection] = useState<"Hizone" | "Pzone" | "Dzone">("Hizone");
  const [isSavingNewCand, setIsSavingNewCand] = useState(false);

  const [editingCandidate, setEditingCandidate] = useState<CandidateGroup | null>(null);
  const [editName, setEditName] = useState("");
  const [editPlace, setEditPlace] = useState("");
  const [editChest, setEditChest] = useState("");
  const [editTeam, setEditTeam] = useState("");
  const [editSection, setEditSection] = useState<"Hizone" | "Pzone" | "Dzone">("Hizone");
  const [isSavingEditCand, setIsSavingEditCand] = useState(false);

  const [showGroupsModal, setShowGroupsModal] = useState(false);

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
    showToast(`Restored candidate registration for ${pending.candidateName}.`);
  };

  // Completely Delete Candidate Profile & All Mapped Events
  const handleAdminDeleteCandidate = async (group: CandidateGroup) => {
    const confirmMsg = `Are you sure you want to delete candidate "${group.candidateName}" [Chest No: ${group.chestNumber}]?\n\nThis will permanently delete their profile and remove all ${group.registrations.length} assigned competition event(s).`;
    if (!window.confirm(confirmMsg)) return;

    const candId = group.candidateId || group.registrations[0]?.candidate_id || group.groupKey;
    const chestNo = group.chestNumber;

    setCandidates((prev) => prev.filter((c) => c.id !== candId && c.chest_number !== chestNo));
    setRegistrations((prev) => prev.filter((r) => r.candidate_id !== candId && r.chest_number !== chestNo));

    await deleteCandidate(candId, chestNo);
    showToast(`Deleted candidate profile for "${group.candidateName}".`);
    if (onReloadData) onReloadData();
  };

  // Print single candidate ID card
  const handlePrintSingleIdCard = (group: CandidateGroup) => {
    const query = group.chestNumber && group.chestNumber !== "COG4011" ? group.chestNumber : group.candidateName;
    setIdCardFilterPrefill(query);
    setShowIdCardPortal(true);
  };

  // Handle Onboarding New Participant
  const handleSaveNewParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCandName.trim()) {
      showToast("Candidate name is required.");
      return;
    }
    const teamName = newCandTeam || (teams[0]?.name || "SCALARX");
    const teamObj = findTeam(teamName);
    const chestNo = newCandChest.trim() || `COG${1000 + candidates.length + 1}`;

    setIsSavingNewCand(true);
    try {
      const created = await insertCandidate({
        name: newCandName.trim(),
        place: newCandPlace.trim() || undefined,
        chest_number: chestNo,
        team_name: teamName,
        team_color: teamObj?.color_hex || "#86f5f6",
        section: newCandSection,
      });

      setCandidates((prev) => [created, ...prev]);
      setShowNewParticipantModal(false);
      setNewCandName("");
      setNewCandPlace("");
      setNewCandChest("");
      showToast(`Candidate "${created.name}" onboarded successfully.`);
      if (onReloadData) onReloadData();
    } catch (err: any) {
      console.error("Error creating candidate:", err);
      showToast("Failed to create candidate.");
    } finally {
      setIsSavingNewCand(false);
    }
  };

  // Handle Editing Candidate Profile
  const handleOpenEditCandidate = (group: CandidateGroup) => {
    setEditingCandidate(group);
    setEditName(group.candidateName);
    setEditPlace(group.place || "");
    setEditChest(group.chestNumber);
    setEditTeam(group.teamName);
    setEditSection((group.section as any) || "Hizone");
  };

  const handleSaveEditCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCandidate || !editName.trim()) {
      showToast("Candidate name is required.");
      return;
    }

    const candId = editingCandidate.candidateId || editingCandidate.groupKey;
    const oldChest = editingCandidate.chestNumber;
    const newChest = editChest.trim() || oldChest;
    const teamObj = findTeam(editTeam);

    setIsSavingEditCand(true);
    try {
      await updateCandidate(candId, oldChest, {
        name: editName.trim(),
        place: editPlace.trim(),
        chest_number: newChest,
        team_name: editTeam,
        team_color: teamObj?.color_hex || "#86f5f6",
        section: editSection,
      });

      setCandidates((prev) =>
        prev.map((c) =>
          c.id === candId || c.chest_number === oldChest
            ? {
                ...c,
                name: editName.trim(),
                place: editPlace.trim(),
                chest_number: newChest,
                team_name: editTeam,
                section: editSection,
              }
            : c
        )
      );

      setRegistrations((prev) =>
        prev.map((r) =>
          r.candidate_id === candId || r.chest_number === oldChest
            ? {
                ...r,
                candidate_name: editName.trim(),
                chest_number: newChest,
                team_name: editTeam,
                section: editSection,
                place: editPlace.trim(),
              }
            : r
        )
      );

      setEditingCandidate(null);
      showToast(`Candidate "${editName.trim()}" profile updated.`);
      if (onReloadData) onReloadData();
    } catch (err: any) {
      console.error("Error updating candidate:", err);
      showToast("Failed to update candidate.");
    } finally {
      setIsSavingEditCand(false);
    }
  };

  const toggleRowExpansion = (key: string) => {
    setExpandedRows((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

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

  const groupedCandidates = useMemo(() => {
    const groupsMap = new Map<string, CandidateGroup>();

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
      <div className="p-6 text-zinc-400 font-mono text-xs">
        Loading Zone Desk Monitoring Dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-6 text-white font-sans">
      {/* Toast Notification */}
      <DarkToast
        message={toastMessage}
        onUndo={lastRemovedId && pendingRemovals[lastRemovedId] ? () => handleUndoRemoveRegistration(lastRemovedId) : undefined}
        undoLabel="Undo Removal"
      />

      {/* Inner Control Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
        <div className="flex items-center gap-3">
          {onOpenMobileSidebar && (
            <button
              onClick={onOpenMobileSidebar}
              className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
              <Layers className="w-5 h-5 text-[#86f5f6]" /> Participants & Zone Desk
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5 font-mono">
              Live incoming participant lineup, candidate management & check-in monitoring ({uniqueCandidatesCount} Candidates)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {onRecalculateRanks && (
            <button
              onClick={onRecalculateRanks}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-[#86f5f6]/40 transition-all shadow-sm"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#86f5f6]" /> Recalculate Ranks
            </button>
          )}
          {onReloadData && (
            <button
              onClick={onReloadData}
              className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-[#86f5f6] hover:border-[#86f5f6]/40 transition-all shadow-sm"
              title="Refresh Live Data"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setShowGroupsModal(true)}
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white font-extrabold text-xs transition-all flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5 text-[#86f5f6]" /> Groups
          </button>
          <button
            onClick={() => setShowNewParticipantModal(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs transition-all hover:scale-105 shadow-md flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4 text-black" /> New Participant
          </button>
          <button
            onClick={() => {
              setIdCardFilterPrefill("");
              setShowIdCardPortal(true);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[#86f5f6] hover:text-white hover:border-[#86f5f6]/40 transition-all shadow-sm"
          >
            <CreditCard className="w-4 h-4 text-[#86f5f6]" /> Generate Candidate ID Cards
          </button>
        </div>
      </div>

      {/* Metrics Summary Grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 font-mono">
        <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
          <span className="text-[0.625rem] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
            Total Candidates
          </span>
          <span className="text-2xl font-extrabold text-white">{uniqueCandidatesCount}</span>
          <span className="text-[0.625rem] text-zinc-500 block mt-0.5">{totalRegistrations} Registrations</span>
        </div>

        <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
          <span className="text-[0.625rem] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
            Hizone Candidates
          </span>
          <span className="text-2xl font-extrabold text-white">{hizoneCount}</span>
          <span className="text-[0.625rem] text-zinc-500 block mt-0.5">Campus Entries</span>
        </div>

        <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
          <span className="text-[0.625rem] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
            Pzone Candidates
          </span>
          <span className="text-2xl font-extrabold text-white">{pzoneCount}</span>
          <span className="text-[0.625rem] text-zinc-500 block mt-0.5">Primary Entries</span>
        </div>

        <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
          <span className="text-[0.625rem] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
            Dzone Candidates
          </span>
          <span className="text-2xl font-extrabold text-white">{dzoneCount}</span>
          <span className="text-[0.625rem] text-zinc-500 block mt-0.5">Degree Entries</span>
        </div>

        <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800 col-span-2 md:col-span-1">
          <span className="text-[0.625rem] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
            Active Teams
          </span>
          <span className="text-2xl font-extrabold text-white">{activeTeamsCount}</span>
          <span className="text-[0.625rem] text-zinc-500 block mt-0.5">Teams</span>
        </div>
      </div>

      {/* Global Lineup Directory Section */}
      <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2 font-mono">
              <Users className="w-4 h-4 text-[#86f5f6]" /> Global Lineup Directory
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5 font-mono">
              Click any candidate row to expand enrolled competition events and manage entries
            </p>
          </div>

          <div className="relative w-full md:w-72 font-mono text-xs">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search candidate name, chest no, team..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-[#86f5f6]/50"
            />
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-zinc-950 p-4 rounded-xl border border-zinc-800 font-mono text-xs">
          <div>
            <label className="text-[0.625rem] font-bold text-zinc-400 block mb-1 uppercase">Filter by Section</label>
            <select
              value={selectedSectionFilter}
              onChange={(e) => setSelectedSectionFilter(e.target.value as any)}
              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
            >
              <option value="ALL">All Sections (Hizone, Pzone, Dzone)</option>
              <option value="Hizone">Hizone Only ({hizoneCount})</option>
              <option value="Pzone">Pzone Only ({pzoneCount})</option>
              <option value="Dzone">Dzone Only ({dzoneCount})</option>
            </select>
          </div>

          <div>
            <label className="text-[0.625rem] font-bold text-zinc-400 block mb-1 uppercase">Filter by Event</label>
            <select
              value={selectedEventFilter}
              onChange={(e) => setSelectedEventFilter(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
            >
              <option value="ALL">All Events ({events.length})</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[0.625rem] font-bold text-zinc-400 block mb-1 uppercase">Filter by Team</label>
            <select
              value={selectedTeamFilter}
              onChange={(e) => setSelectedTeamFilter(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
            >
              <option value="ALL">All Teams ({teams.length})</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Utilitarian Candidate Table (No Colored Badges, Compact Padding py-2.5 px-4) */}
        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
          <table className="w-full text-left border-collapse font-mono text-sm">
            <thead>
              <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold text-xs uppercase tracking-wider">
                <th className="py-2.5 px-4 text-right">Chest No.</th>
                <th className="py-2.5 px-4 text-left">Participant Name</th>
                <th className="py-2.5 px-4 text-left">Section</th>
                <th className="py-2.5 px-4 text-left">Team / House</th>
                <th className="py-2.5 px-4 text-left">Events</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {groupedCandidates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-zinc-500 font-mono text-xs">
                    No candidate registrations found matching filter criteria.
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
                          "border-b border-zinc-800/80 hover:bg-zinc-900/40 cursor-pointer transition-colors",
                          isExpanded && "bg-zinc-900/30"
                        )}
                      >
                        <td className="py-2.5 px-4 text-right font-bold text-zinc-200">{group.chestNumber}</td>
                        <td className="py-2.5 px-4 text-left font-medium text-zinc-100">
                          {formatCandidateNameWithPlace(group.candidateName, group.place)}
                        </td>
                        <td className="py-2.5 px-4 text-left text-zinc-300 font-medium">{group.section}</td>
                        <td className="py-2.5 px-4 text-left text-zinc-200">{group.teamName}</td>
                        <td className="py-2.5 px-4 text-left text-zinc-400 font-mono text-xs">
                          {group.registrations.length} {group.registrations.length === 1 ? "Event" : "Events"}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5 font-mono" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => handlePrintSingleIdCard(group)}
                              className="p-1.5 rounded bg-zinc-900 text-zinc-400 hover:text-[#86f5f6] hover:bg-zinc-800 transition-colors"
                              title="Print Candidate ID Card"
                            >
                              <Printer className="w-4 h-4 text-[#86f5f6]" />
                            </button>

                            <button
                              onClick={() => setSelectedQrCandidate(group.registrations[0] || { candidate_name: group.candidateName, chest_number: group.chestNumber, team_name: group.teamName, section: group.section, candidate_id: group.candidateId || group.groupKey, event_id: "general" } as any)}
                              className="p-1.5 rounded bg-zinc-900 text-zinc-400 hover:text-[#86f5f6] hover:bg-zinc-800 transition-colors"
                              title="View Dynamic QR Pass"
                            >
                              <QrCode className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => handleOpenEditCandidate(group)}
                              className="p-1.5 rounded bg-zinc-900 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 transition-colors"
                              title="Edit candidate profile"
                            >
                              <Pencil className="w-4 h-4 text-amber-400" />
                            </button>

                            <button
                              onClick={() => handleAdminDeleteCandidate(group)}
                              className="p-1.5 rounded bg-zinc-900 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
                              title="Delete candidate profile"
                            >
                              <Trash2 className="w-4 h-4 text-rose-400" />
                            </button>

                            <button
                              onClick={() => toggleRowExpansion(group.groupKey)}
                              className="p-1.5 rounded bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                              title={isExpanded ? "Collapse event details" : "Expand event details"}
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-[#86f5f6]" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-zinc-400" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Sub-Table View */}
                      {isExpanded && (
                        <tr className="bg-black/80 border-b border-zinc-800/80 font-mono text-xs">
                          <td colSpan={6} className="p-4 sm:pl-8">
                            <div className="bg-zinc-950 rounded-xl border border-zinc-800 p-4 space-y-3">
                              <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                                <span className="font-bold text-zinc-300 uppercase tracking-wider">
                                  Enrolled Competition Events for {group.candidateName} ({group.registrations.length})
                                </span>
                                <span className="text-[0.625rem] text-zinc-500">
                                  Chest No: {group.chestNumber}
                                </span>
                              </div>

                              <div className="divide-y divide-zinc-800/80">
                                {group.registrations.length === 0 ? (
                                  <div className="py-3 text-center text-xs text-zinc-500 italic">
                                    No competition events assigned to candidate.
                                  </div>
                                ) : (
                                  group.registrations.map((item) => {
                                    const isPendingRemoval = !!pendingRemovals[item.id];
                                    const evt = events.find((e) => e.id === item.event_id);

                                    if (isPendingRemoval) {
                                      return (
                                        <div key={item.id} className="py-2.5 px-3 bg-rose-950/20 border-l-2 border-l-rose-500 rounded flex items-center justify-between my-1">
                                          <span className="text-rose-300 text-xs font-bold flex items-center gap-2">
                                            <Trash2 className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                                            Pending Removal for &quot;{evt?.name || item.event_id}&quot; — Deleting in 5s...
                                          </span>
                                          <button
                                            onClick={() => handleUndoRemoveRegistration(item.id)}
                                            className="px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-[#86f5f6] font-bold text-xs hover:text-white"
                                          >
                                            Undo Removal
                                          </button>
                                        </div>
                                      );
                                    }

                                    return (
                                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 hover:bg-zinc-900/40 px-2 rounded transition-colors">
                                        <div>
                                          <h5 className="font-medium text-zinc-100 text-xs">
                                            {evt?.name || item.event_id}
                                          </h5>
                                          <span className="text-[0.625rem] text-zinc-400">
                                            Venue: <strong>{evt?.venue || "Main Stage"}</strong>
                                          </span>
                                        </div>

                                        <div className="flex items-center gap-3">
                                          <span className="text-zinc-400 text-xs">
                                            {item.checkin_status === "checked_in" ? "Checked In" : "Pending Check-in"}
                                          </span>

                                          <button
                                            onClick={() => handleAdminRemoveRegistration(item.id, group.candidateName, item.chest_number)}
                                            className="p-1 rounded bg-zinc-900 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
                                            title="Remove candidate from this event"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Admin Zone Desk QR Pass Modal */}
      {selectedQrCandidate && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-sm w-full p-6 text-center space-y-4 relative font-mono shadow-2xl">
            <button
              onClick={() => setSelectedQrCandidate(null)}
              className="absolute top-4 right-4 p-1.5 text-zinc-400 hover:text-white rounded-lg bg-zinc-900 border border-zinc-800 transition-colors"
            >
              <X className="w-4 h-4 text-zinc-300" />
            </button>

            <div className="space-y-1">
              <span className="text-[0.625rem] uppercase font-bold text-[#86f5f6]">
                Zone Desk Gate Pass
              </span>
              <h2 className="text-lg font-bold text-white pt-1">
                {selectedQrCandidate.candidate_name}
              </h2>
              <p className="text-xs text-zinc-400">
                {selectedQrCandidate.team_name} • {selectedQrCandidate.section || "Hizone"}
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl mx-auto w-44 h-44 flex items-center justify-center border border-zinc-800">
              <QRCodeSVG
                value={selectedQrCandidate.chest_number || selectedQrCandidate.candidate_id}
                size={144}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="bg-black p-3 rounded-xl border border-zinc-800 text-center">
              <span className="text-[0.625rem] text-zinc-500 uppercase block">Chest Number Payload</span>
              <span className="text-lg font-extrabold text-[#86f5f6] tracking-wider">
                {selectedQrCandidate.chest_number || "COG4011"}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* New Participant Modal */}
      {showNewParticipantModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 relative font-mono shadow-2xl">
            <button
              onClick={() => setShowNewParticipantModal(false)}
              className="absolute top-4 right-4 p-1.5 text-zinc-400 hover:text-white rounded-lg bg-zinc-900 border border-zinc-800 transition-colors"
            >
              <X className="w-4 h-4 text-zinc-300" />
            </button>

            <div className="border-b border-zinc-900 pb-3">
              <span className="text-[0.625rem] uppercase font-bold text-[#86f5f6]">
                Participant Onboarding
              </span>
              <h2 className="text-lg font-bold text-white pt-0.5">
                Register New Candidate
              </h2>
              <p className="text-xs text-zinc-400">
                Add candidate profile to festival registry and zone database
              </p>
            </div>

            <form onSubmit={handleSaveNewParticipant} className="space-y-3.5 text-xs">
              <div>
                <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe"
                  value={newCandName}
                  onChange={(e) => setNewCandName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                    Place / Town
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Calicut"
                    value={newCandPlace}
                    onChange={(e) => setNewCandPlace(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                  />
                </div>

                <div>
                  <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                    Chest Number
                  </label>
                  <input
                    type="text"
                    placeholder={`e.g. COG${1000 + candidates.length + 1}`}
                    value={newCandChest}
                    onChange={(e) => setNewCandChest(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                    Team / House *
                  </label>
                  <select
                    value={newCandTeam || (teams[0]?.name || "")}
                    onChange={(e) => setNewCandTeam(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                    Zone / Section *
                  </label>
                  <select
                    value={newCandSection}
                    onChange={(e) => setNewCandSection(e.target.value as any)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="Hizone">Hizone (Senior)</option>
                    <option value="Pzone">Pzone (Primary)</option>
                    <option value="Dzone">Dzone (Degree)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setShowNewParticipantModal(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingNewCand}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold hover:scale-105 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSavingNewCand ? (
                    <>
                      <LoadingSpinner size="sm" color="black" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    "Create Participant"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Candidate Modal */}
      {editingCandidate && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 relative font-mono shadow-2xl">
            <button
              onClick={() => setEditingCandidate(null)}
              className="absolute top-4 right-4 p-1.5 text-zinc-400 hover:text-white rounded-lg bg-zinc-900 border border-zinc-800 transition-colors"
            >
              <X className="w-4 h-4 text-zinc-300" />
            </button>

            <div className="border-b border-zinc-900 pb-3">
              <span className="text-[0.625rem] uppercase font-bold text-amber-400">
                Candidate Management
              </span>
              <h2 className="text-lg font-bold text-white pt-0.5">
                Edit Candidate Profile
              </h2>
              <p className="text-xs text-zinc-400">
                Update candidate details and sync across all enrolled competitions
              </p>
            </div>

            <form onSubmit={handleSaveEditCandidate} className="space-y-3.5 text-xs">
              <div>
                <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                    Place / Town
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Calicut"
                    value={editPlace}
                    onChange={(e) => setEditPlace(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                  />
                </div>

                <div>
                  <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                    Chest Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={editChest}
                    onChange={(e) => setEditChest(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                    Team / House *
                  </label>
                  <select
                    value={editTeam}
                    onChange={(e) => setEditTeam(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[0.625rem] font-bold text-zinc-400 uppercase block mb-1">
                    Zone / Section *
                  </label>
                  <select
                    value={editSection}
                    onChange={(e) => setEditSection(e.target.value as any)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="Hizone">Hizone (Senior)</option>
                    <option value="Pzone">Pzone (Primary)</option>
                    <option value="Dzone">Dzone (Degree)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setEditingCandidate(null)}
                  className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditCand}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold hover:scale-105 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSavingEditCand ? (
                    <>
                      <LoadingSpinner size="sm" color="black" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    "Update Profile"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Groups Lineup Overview Modal */}
      {showGroupsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 relative font-mono shadow-2xl max-h-[85vh] flex flex-col">
            <button
              onClick={() => setShowGroupsModal(false)}
              className="absolute top-4 right-4 p-1.5 text-zinc-400 hover:text-white rounded-lg bg-zinc-900 border border-zinc-800 transition-colors"
            >
              <X className="w-4 h-4 text-zinc-300" />
            </button>

            <div className="border-b border-zinc-900 pb-3">
              <span className="text-[0.625rem] uppercase font-bold text-[#86f5f6]">
                Group Competitions
              </span>
              <h2 className="text-lg font-bold text-white pt-0.5">
                Group Events & Team Lineups
              </h2>
              <p className="text-xs text-zinc-400">
                Registered teams and members participating in group category events
              </p>
            </div>

            <div className="overflow-y-auto space-y-3 flex-1 pr-1 custom-scrollbar">
              {events.filter((e) => e.event_type === "Group" || (e as any).is_group_event || (e.group_size && e.group_size > 1)).length === 0 ? (
                <div className="py-8 text-center text-zinc-500 text-xs">
                  No group category events currently scheduled.
                </div>
              ) : (
                events
                  .filter((e) => e.event_type === "Group" || (e as any).is_group_event || (e.group_size && e.group_size > 1))
                  .map((grpEvt) => {
                    const evtRegs = registrations.filter((r) => r.event_id === grpEvt.id);
                    const teamsWithCandidates = teams.map((t) => ({
                      team: t,
                      members: evtRegs.filter((r) => r.team_name.toLowerCase() === t.name.toLowerCase()),
                    })).filter((x) => x.members.length > 0);

                    return (
                      <div key={grpEvt.id} className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800/80 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-white text-sm">
                            {grpEvt.name}
                          </h4>
                          <span className="text-[0.625rem] px-2 py-0.5 rounded bg-zinc-800 text-[#86f5f6] font-bold">
                            Venue: {grpEvt.venue || "Stage"}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {teamsWithCandidates.length === 0 ? (
                            <div className="text-zinc-500 italic col-span-2 py-1">
                              No team members enrolled yet.
                            </div>
                          ) : (
                            teamsWithCandidates.map(({ team, members }) => (
                              <div key={team.id} className="p-2.5 bg-black/50 border border-zinc-850 rounded-lg">
                                <div className="flex items-center justify-between text-xs font-bold text-zinc-200 mb-1">
                                  <span style={{ color: team.color_hex || "#86f5f6" }}>{team.name}</span>
                                  <span className="text-[0.625rem] text-zinc-400">{members.length} members</span>
                                </div>
                                <div className="text-[0.625rem] text-zinc-400 truncate">
                                  {members.map((m) => m.candidate_name).join(", ")}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })
              )}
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
        initialSearchQuery={idCardFilterPrefill}
      />
    </div>
  );
}
