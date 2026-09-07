"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { CompetitionEvent, Team, Candidate, EventCandidate } from "@/lib/types";
import {
  fetchEvents,
  fetchTeams,
  fetchCandidates,
  fetchRegistrations,
  fetchPortalLockStatus,
  subscribeToRegistrations,
} from "@/lib/supabaseData";
import { togglePortalLockServerAction } from "@/app/actions/adminActions";
import {
  FileText,
  Printer,
  Search,
  Filter,
  RefreshCw,
  Menu,
  X,
  LayoutDashboard,
  MapPin,
  Layers,
  ShieldCheck,
  Trophy,
  ListChecks,
  Award,
  Lock,
  Unlock,
  Settings,
  Users,
  ChevronDown,
  CheckCircle2,
  Calendar,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ExportsClientProps {
  initialEvents: CompetitionEvent[];
  initialTeams: Team[];
  initialCandidates: Candidate[];
  initialRegistrations: EventCandidate[];
  initialPortalLocked?: boolean;
}

interface CallListRow {
  regId: string;
  eventName: string;
  eventId: string;
  category: string;
  isGroupEvent: boolean;
  chestNumber: string;
  participantName: string;
  isLeader: boolean;
  createdAt: string;
}

interface CategoryGroup {
  categoryName: string;
  rows: CallListRow[];
  totalParticipants: number;
}

interface TeamCallListGroup {
  teamId: string;
  teamName: string;
  teamColor: string;
  teamCode?: string;
  categories: CategoryGroup[];
  totalParticipants: number;
}

export function ExportsClient({
  initialEvents,
  initialTeams,
  initialCandidates,
  initialRegistrations,
  initialPortalLocked = false,
}: ExportsClientProps) {
  const router = useRouter();

  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [teams, setTeams] = useState<Team[]>(initialTeams);
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [registrations, setRegistrations] = useState<EventCandidate[]>(initialRegistrations);
  const [isTlPortalLocked, setIsTlPortalLocked] = useState<boolean>(initialPortalLocked);
  const [isTogglingLock, setIsTogglingLock] = useState<boolean>(false);

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filters State
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>("ALL");
  const [selectedZoneFilter, setSelectedZoneFilter] = useState<string>("ALL");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Real-time subscription to registrations
  useEffect(() => {
    let unsubRegs: (() => void) | undefined;
    if (typeof window !== "undefined") {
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
    }
    return () => {
      if (unsubRegs) unsubRegs();
    };
  }, []);

  // Reload data from Supabase
  const reloadData = async () => {
    setIsRefreshing(true);
    try {
      const [freshEvents, freshTeams, freshCandidates, freshRegs, freshLock] = await Promise.all([
        fetchEvents(),
        fetchTeams(),
        fetchCandidates(),
        fetchRegistrations(),
        fetchPortalLockStatus(),
      ]);
      setEvents(freshEvents);
      setTeams(freshTeams);
      setCandidates(freshCandidates);
      setRegistrations(freshRegs);
      setIsTlPortalLocked(freshLock);
      showToast("Report data synced with Supabase.");
    } catch (err) {
      console.error("Error refreshing data:", err);
      showToast("Failed to refresh reporting data.");
    } finally {
      setIsRefreshing(false);
    }
  };

  // Toggle portal lock
  const handleTogglePortalLock = async () => {
    setIsTogglingLock(true);
    try {
      const targetState = !isTlPortalLocked;
      const res = await togglePortalLockServerAction(targetState);
      if (res.success) {
        setIsTlPortalLocked(targetState);
        showToast(
          targetState
            ? "Team Leader Portal is now LOCKED."
            : "Team Leader Portal is now UNLOCKED."
        );
      } else {
        showToast(res.error || "Failed to toggle portal lock status.");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to update portal lock.");
    } finally {
      setIsTogglingLock(false);
    }
  };

  // Quick lookup map for events by ID
  const eventMap = useMemo(() => {
    const map = new Map<string, CompetitionEvent>();
    events.forEach((e) => map.set(e.id, e));
    return map;
  }, [events]);

  // Quick lookup map for teams by name (case-insensitive)
  const teamMap = useMemo(() => {
    const map = new Map<string, Team>();
    teams.forEach((t) => {
      map.set(t.name.trim().toLowerCase(), t);
      map.set(t.id, t);
      if (t.code) map.set(t.code.trim().toLowerCase(), t);
    });
    return map;
  }, [teams]);

  // Robust Team-to-Zone Association with case-insensitive handling and dynamic fallback
  const isTeamInZone = (team: Team | undefined, zoneTarget: string): boolean => {
    if (!team) return false;
    const zLower = zoneTarget.toLowerCase().trim();
    if (zLower === "all") return true;

    const pZones = (team.participating_zones || []).map((z) => String(z).toUpperCase());
    const tZone = String(team.zone || "").toUpperCase();
    const name = String(team.name || "").toUpperCase();
    const code = String(team.code || "").toUpperCase();

    if (zLower.includes("p")) {
      // P Zone: NABLAX, MATRIX, SCALARX or explicit P_ZONE/PZONE tags
      return (
        pZones.some((z) => z.includes("P_ZONE") || z.includes("PZONE")) ||
        tZone.includes("P") ||
        name === "NABLAX" ||
        name === "MATRIX" ||
        name === "SCALARX" ||
        code === "NBL" ||
        code === "MTX" ||
        code === "SCL"
      );
    }

    if (zLower.includes("d")) {
      // D Zone: Group 1 & Group 2 teams or explicit D_ZONE/DZONE tags
      return (
        pZones.some((z) => z.includes("D_ZONE") || z.includes("DZONE")) ||
        tZone.includes("D") ||
        name === "NABLAX" ||
        name === "MATRIX" ||
        name === "SCALARX" ||
        name === "RADIPHY" ||
        name === "DECIPHY" ||
        name === "LOGIPHY" ||
        name === "NOMOPHY" ||
        name === "METRIPHY" ||
        ["NBL", "MTX", "SCL", "RAD", "DEC", "LOG", "NOM", "MET"].includes(code)
      );
    }

    if (zLower.includes("hi")) {
      // Hi Zone: All 9 teams
      return true;
    }

    return true;
  };

  // Comprehensive Registration-to-Zone check with metadata, exclusion defense, and team fallback
  const isRegistrationInZone = (
    reg: EventCandidate,
    evt: CompetitionEvent | undefined,
    zoneTarget: string
  ): boolean => {
    if (zoneTarget === "ALL") return true;
    const zLower = zoneTarget.toLowerCase().trim();

    const regSec = String(reg.section || "").toLowerCase().trim();
    const evtBucket = String(evt?.bucket || "").toLowerCase().trim();

    // 1. Conflict exclusions: if a record is explicitly marked for another specific zone, exclude it
    if (zLower.includes("p")) {
      if (
        (regSec.includes("dzone") || regSec.includes("d_zone") || evtBucket.includes("d_zone")) &&
        !regSec.includes("p") &&
        !evtBucket.includes("p")
      ) {
        return false;
      }
    } else if (zLower.includes("d")) {
      if (
        (regSec.includes("pzone") || regSec.includes("p_zone") || evtBucket.includes("p_zone")) &&
        !regSec.includes("d") &&
        !evtBucket.includes("d")
      ) {
        return false;
      }
    }

    // 2. Direct metadata match on registration or event
    if (zLower.includes("p")) {
      if (regSec.includes("pzone") || regSec.includes("p_zone") || evtBucket.includes("p_zone")) {
        return true;
      }
    } else if (zLower.includes("d")) {
      if (regSec.includes("dzone") || regSec.includes("d_zone") || evtBucket.includes("d_zone")) {
        return true;
      }
    } else if (zLower.includes("hi")) {
      if (regSec.includes("hizone") || regSec.includes("hi_zone") || evtBucket.includes("hi_zone")) {
        return true;
      }
    }

    // 3. Team-to-zone association (Defensive check and dynamic fallback)
    const team = teamMap.get((reg.team_name || "").trim().toLowerCase());
    return isTeamInZone(team, zoneTarget);
  };

  // Dynamically filter teams available in the selected zone
  const availableTeamsForZone = useMemo(() => {
    if (selectedZoneFilter === "ALL") return teams;
    return teams.filter((t) => isTeamInZone(t, selectedZoneFilter));
  }, [teams, selectedZoneFilter]);

  // If active selected team is not in available teams for this zone, reset to ALL
  useEffect(() => {
    if (selectedTeamFilter !== "ALL") {
      const isStillAvailable = availableTeamsForZone.some(
        (t) => t.name.trim().toLowerCase() === selectedTeamFilter.trim().toLowerCase()
      );
      if (!isStillAvailable) {
        setSelectedTeamFilter("ALL");
      }
    }
  }, [availableTeamsForZone, selectedTeamFilter]);

  // Distinct zones for zone dropdown
  const zoneOptions = ["Hi zone", "D zone", "P zone"];

  // Extract distinct categories for category dropdown
  const categoryOptions = useMemo(() => {
    const categories = new Set<string>(["Stage", "Off-Stage"]);
    events.forEach((evt) => {
      if (evt.category && evt.category.trim()) {
        categories.add(evt.category.trim());
      }
    });
    return Array.from(categories).sort();
  }, [events]);

  // Master Call List Data Builder with Group Leader Detection & Hierarchy Grouping
  const groupedCallListData: TeamCallListGroup[] = useMemo(() => {
    // 1. Filter registrations based on selected filters
    const query = searchQuery.trim().toLowerCase();

    // Map of group leaders: eventId + teamName -> Set of leader registration IDs
    // For group events: candidates of that team in that event are sorted chronologically by created_at (or chest_number)
    // Chunked by group_size; index 0 of each group chunk is the group leader.
    const groupLeaderRegIds = new Set<string>();

    // Index group events registrations to compute leaders
    const groupEventTeamRegs = new Map<string, EventCandidate[]>();

    registrations.forEach((r) => {
      const evt = eventMap.get(r.event_id);
      const isGroup = evt ? (evt.is_group_event || evt.event_type === "Group" || (evt.group_size && evt.group_size > 1)) : false;
      if (isGroup && r.event_id && r.team_name) {
        const key = `${r.event_id}:::${r.team_name.trim().toLowerCase()}`;
        if (!groupEventTeamRegs.has(key)) {
          groupEventTeamRegs.set(key, []);
        }
        groupEventTeamRegs.get(key)!.push(r);
      }
    });

    groupEventTeamRegs.forEach((cands, key) => {
      const [eventId] = key.split(":::");
      const evt = eventMap.get(eventId);
      const groupSize = evt?.group_size != null ? Math.max(1, Number(evt.group_size)) : 2;

      // Sort chronologically (earliest first), fallback to chest number
      cands.sort((a, b) => {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
        if (tA !== tB) return tA - tB;
        return (a.chest_number || a.id).localeCompare(b.chest_number || b.id);
      });

      // Assign leader to the first member of each group chunk
      for (let i = 0; i < cands.length; i += groupSize) {
        const leader = cands[i];
        if (leader?.id) {
          groupLeaderRegIds.add(leader.id);
        }
      }
    });

    // 2. Filter candidate registrations
    const filteredRegs = registrations.filter((reg) => {
      const evt = eventMap.get(reg.event_id);
      const regTeam = (reg.team_name || "").trim().toLowerCase();

      // Team filter
      if (selectedTeamFilter !== "ALL") {
        if (regTeam !== selectedTeamFilter.trim().toLowerCase()) {
          return false;
        }
      }

      // Zone filter
      if (selectedZoneFilter !== "ALL") {
        if (!isRegistrationInZone(reg, evt, selectedZoneFilter)) {
          return false;
        }
      }

      // Category filter
      if (selectedCategoryFilter !== "ALL") {
        const evtCategory = (evt?.category || "").trim().toLowerCase();
        if (evtCategory !== selectedCategoryFilter.trim().toLowerCase()) {
          return false;
        }
      }

      // Search query
      if (query) {
        const nameMatch = (reg.candidate_name || "").toLowerCase().includes(query);
        const chestMatch = (reg.chest_number || "").toLowerCase().includes(query);
        const eventMatch = (evt?.name || "").toLowerCase().includes(query);
        const teamMatch = regTeam.includes(query);
        if (!nameMatch && !chestMatch && !eventMatch && !teamMatch) {
          return false;
        }
      }

      return true;
    });

    // 3. Hierarchical Grouping: Team -> Category -> Registrations
    const teamGroupsMap = new Map<string, Map<string, CallListRow[]>>();

    filteredRegs.forEach((reg) => {
      const teamKey = (reg.team_name || "Independent").trim();
      const evt = eventMap.get(reg.event_id);
      const categoryKey = evt?.category?.trim() || "General";
      const isGroup = evt ? (evt.is_group_event || evt.event_type === "Group" || (evt.group_size && evt.group_size > 1)) : false;
      const isLeader = Boolean(isGroup && groupLeaderRegIds.has(reg.id));

      if (!teamGroupsMap.has(teamKey)) {
        teamGroupsMap.set(teamKey, new Map<string, CallListRow[]>());
      }
      const catMap = teamGroupsMap.get(teamKey)!;
      if (!catMap.has(categoryKey)) {
        catMap.set(categoryKey, []);
      }

      catMap.get(categoryKey)!.push({
        regId: reg.id,
        eventName: evt?.name || "Competition Event",
        eventId: reg.event_id,
        category: categoryKey,
        isGroupEvent: Boolean(isGroup),
        chestNumber: reg.chest_number || "—",
        participantName: reg.candidate_name || "Participant",
        isLeader,
        createdAt: reg.created_at || "",
      });
    });

    // 4. Format into final sorted structure
    const result: TeamCallListGroup[] = [];

    // Order teams matching the official teams list or alphabetical
    const orderedTeamNames = teams.map((t) => t.name.trim());
    const allGroupedTeamNames = Array.from(teamGroupsMap.keys()).sort((a, b) => {
      const idxA = orderedTeamNames.indexOf(a);
      const idxB = orderedTeamNames.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    allGroupedTeamNames.forEach((teamName) => {
      const catMap = teamGroupsMap.get(teamName)!;
      const teamObj = teamMap.get(teamName.toLowerCase());

      const categories: CategoryGroup[] = [];
      let teamTotalParticipants = 0;

      // Sort categories: Stage first, then Off-Stage, then alphabetical
      const catKeys = Array.from(catMap.keys()).sort((a, b) => {
        if (a === "Stage") return -1;
        if (b === "Stage") return 1;
        if (a === "Off-Stage") return -1;
        if (b === "Off-Stage") return 1;
        return a.localeCompare(b);
      });

      catKeys.forEach((catKey) => {
        const rows = catMap.get(catKey)!;

        // Sort rows by Competition Name, then group leader first, then chest number
        rows.sort((a, b) => {
          const compCompare = a.eventName.localeCompare(b.eventName);
          if (compCompare !== 0) return compCompare;
          // In same competition, leader comes first
          if (a.isLeader && !b.isLeader) return -1;
          if (!a.isLeader && b.isLeader) return 1;
          return a.chestNumber.localeCompare(b.chestNumber);
        });

        categories.push({
          categoryName: catKey,
          rows,
          totalParticipants: rows.length,
        });

        teamTotalParticipants += rows.length;
      });

      result.push({
        teamId: teamObj?.id || teamName,
        teamName,
        teamColor: teamObj?.color_hex || "#86f5f6",
        teamCode: teamObj?.code || teamObj?.houseCode || "",
        categories,
        totalParticipants: teamTotalParticipants,
      });
    });

    return result;
  }, [registrations, eventMap, teamMap, teams, selectedTeamFilter, selectedCategoryFilter, searchQuery]);

  // Overall counts for summary pills
  const totalCallListParticipants = useMemo(() => {
    return groupedCallListData.reduce((sum, t) => sum + t.totalParticipants, 0);
  }, [groupedCallListData]);

  const totalFilteredCategories = useMemo(() => {
    const set = new Set<string>();
    groupedCallListData.forEach((t) => {
      t.categories.forEach((c) => set.add(c.categoryName));
    });
    return set.size;
  }, [groupedCallListData]);

  // Trigger browser print
  const handlePrint = () => {
    window.print();
  };

  // Sidebar navigation definitions mirroring AdminConsoleClient
  const navigationItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      href: "/admin",
    },
    {
      id: "stages",
      label: "Stages",
      icon: MapPin,
      href: "/admin",
    },
    {
      id: "zonedesk",
      label: "Participants & Zone Desk",
      icon: Layers,
      href: "/admin/zone-desk",
    },
    {
      id: "teams",
      label: "Teams",
      icon: ShieldCheck,
      href: "/admin",
    },
    {
      id: "competitions",
      label: "Competitions",
      icon: Trophy,
      href: "/admin",
    },
    {
      id: "publish",
      label: "Results",
      icon: ListChecks,
      href: "/admin",
    },
    {
      id: "topscorers",
      label: "Top Scorers",
      icon: Award,
      href: "/admin",
    },
    {
      id: "exports",
      label: "Exports & Reports",
      icon: FileText,
      href: "/admin/exports",
      isActive: true,
    },
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col font-sans selection:bg-[#86f5f6] selection:text-black print:bg-white print:text-black">
      {/* Embedded Print CSS for pure black-and-white A4 printing with per-team page breaks */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 12mm;
          }

          body {
            background-color: #ffffff !important;
            color: #000000 !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          /* Completely hide non-printable UI elements */
          .print\\:hidden,
          aside,
          header,
          nav,
          footer,
          button,
          .no-print {
            display: none !important;
          }

          /* Force full width and auto height for main content */
          main {
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            overflow: visible !important;
            width: 100% !important;
          }

          /* Page break after each team's call list section */
          .call-list-team-page {
            page-break-after: always !important;
            break-after: page !important;
            margin-bottom: 0 !important;
            padding-bottom: 0 !important;
          }

          .call-list-team-page:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }

          /* Prevent table rows from splitting across page breaks */
          tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          table {
            page-break-inside: auto !important;
            width: 100% !important;
            border-collapse: collapse !important;
          }

          /* Black-and-white table borders & headers for clear ink printing */
          .call-list-table {
            border: 1px solid #000000 !important;
            color: #000000 !important;
            background: #ffffff !important;
          }

          .call-list-table th {
            background-color: #f0f0f0 !important;
            color: #000000 !important;
            border: 1px solid #000000 !important;
            font-weight: 800 !important;
            text-transform: uppercase !important;
            padding: 6px 10px !important;
            font-size: 11px !important;
          }

          .call-list-table td {
            background-color: #ffffff !important;
            color: #000000 !important;
            border: 1px solid #333333 !important;
            padding: 5px 10px !important;
            font-size: 11px !important;
          }

          .print-header {
            display: block !important;
            border-bottom: 2px solid #000000 !important;
            padding-bottom: 8px !important;
            margin-bottom: 12px !important;
          }

          .print-team-title {
            font-size: 20px !important;
            font-weight: 900 !important;
            color: #000000 !important;
            text-transform: uppercase !important;
          }

          .print-category-header {
            background-color: #e5e7eb !important;
            color: #000000 !important;
            border: 1px solid #000000 !important;
            font-weight: 800 !important;
            padding: 4px 8px !important;
            font-size: 12px !important;
            margin-top: 12px !important;
            margin-bottom: 4px !important;
          }

          .print-leader-badge {
            font-weight: 800 !important;
            color: #000000 !important;
            font-style: italic !important;
          }
        }
      `,
        }}
      />

      {/* Official Header Bar (Hidden in Print) */}
      <div className="print:hidden">
        <IsolatedOfficialHeader
          portalTitle="Official Director Operations"
          roleBadge="Admin Console ERP"
          badgeColor="indigo"
          icon={Settings}
        />
      </div>

      {/* Admin Dark Toast */}
      <DarkToast message={toastMessage} />

      {/* Main Structural Layout: Left Sidebar + Right Content Area */}
      <div className="flex flex-1 w-full min-h-[calc(100vh-65px)] relative">
        {/* Mobile Overlay Background (Hidden in Print) */}
        {isMobileSidebarOpen && (
          <div
            onClick={() => setIsMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/80 z-40 lg:hidden backdrop-blur-sm transition-opacity print:hidden"
          />
        )}

        {/* LEFT SIDEBAR: Expanded Vertical Navigation Bar (Hidden in Print) */}
        <aside
          className={cn(
            "fixed lg:sticky top-0 lg:top-[65px] left-0 bottom-0 z-50 lg:z-auto w-72 bg-zinc-950 border-r border-zinc-800 flex flex-col justify-between p-4 shrink-0 transition-transform duration-300 ease-in-out h-full lg:h-[calc(100vh-65px)] overflow-y-auto custom-scrollbar print:hidden",
            isMobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          )}
        >
          <div className="space-y-4">
            {/* Mobile Close Button Header */}
            <div className="flex lg:hidden items-center justify-between pb-2 border-b border-zinc-900">
              <span className="text-xs font-mono uppercase font-bold text-zinc-400">Navigation</span>
              <button
                onClick={() => setIsMobileSidebarOpen(false)}
                className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sidebar Navigation Items */}
            <div className="space-y-1">
              <div className="px-3 text-[10px] font-mono uppercase font-bold text-zinc-500 tracking-wider mb-2">
                Management Modules
              </div>

              {navigationItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.isActive || item.id === "exports";

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setIsMobileSidebarOpen(false)}
                    className={cn(
                      "w-full px-3.5 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between group cursor-pointer text-left border",
                      isActive
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black border-transparent shadow-lg shadow-[#86f5f6]/10"
                        : "bg-transparent text-zinc-400 hover:text-white hover:bg-zinc-900/80 border-transparent"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Icon
                        className={cn(
                          "w-4 h-4 transition-transform group-hover:scale-110",
                          isActive ? "text-black" : "text-[#86f5f6]"
                        )}
                      />
                      <span>{item.label}</span>
                    </div>

                    {item.id === "exports" && (
                      <span
                        className={cn(
                          "text-[10px] font-extrabold font-mono px-2 py-0.5 rounded-full border",
                          isActive
                            ? "bg-black/20 text-black border-black/30"
                            : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                        )}
                      >
                        Active
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Sidebar Footer Controls */}
          <div className="space-y-4 pt-4 border-t border-zinc-900">
            {/* TL Portal Lock Quick Widget */}
            <div className="p-3.5 rounded-xl bg-black border border-zinc-900 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase text-zinc-400 flex items-center gap-1.5">
                  {isTlPortalLocked ? (
                    <Lock className="w-3 h-3 text-rose-400" />
                  ) : (
                    <Unlock className="w-3 h-3 text-emerald-400" />
                  )}
                  Team Leader Portal Lock
                </span>
                <span
                  className={cn(
                    "text-[9px] font-extrabold font-mono uppercase px-1.5 py-0.5 rounded",
                    isTlPortalLocked ? "bg-rose-500/20 text-rose-400" : "bg-emerald-500/20 text-emerald-400"
                  )}
                >
                  {isTlPortalLocked ? "Locked" : "Open"}
                </span>
              </div>

              <button
                onClick={handleTogglePortalLock}
                disabled={isTogglingLock}
                className={cn(
                  "w-full py-1.5 rounded-lg font-mono text-[10px] font-bold transition-all flex items-center justify-center gap-1 border",
                  isTlPortalLocked
                    ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20"
                    : "bg-rose-500/10 text-rose-300 border-rose-500/30 hover:bg-rose-500/20"
                )}
              >
                {isTogglingLock ? (
                  <LoadingSpinner size="xs" />
                ) : isTlPortalLocked ? (
                  "Unlock Entry"
                ) : (
                  "Lock Entry"
                )}
              </button>
            </div>

            {/* Version Footer */}
            <div className="text-[10px] font-mono text-zinc-600 text-center">
              Cognizium Engine v2.4 • Admin Console
            </div>
          </div>
        </aside>

        {/* RIGHT CONTENT AREA: Dedicated Export & Call List Reporting UI */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto print:p-0 print:m-0 print:overflow-visible">
          {/* SCREEN ONLY: Module Top Header & Action Controls */}
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl print:hidden">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
                  title="Open Navigation"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
                    <FileText className="w-5 h-5 text-[#86f5f6]" /> Exports & Reporting Center
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5 font-mono">
                    Generate, filter, and print official candidate Call Lists and team competition lineups
                  </p>
                </div>
              </div>

              {/* Utility Action Buttons */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  onClick={reloadData}
                  disabled={isRefreshing}
                  className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-[#86f5f6] hover:border-[#86f5f6]/40 transition-all shadow-sm flex items-center gap-1.5 text-xs font-mono"
                  title="Refresh Live Data"
                >
                  <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin text-[#86f5f6]")} />
                  <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
                </button>

                {/* Prominent Generate & Print Call List Button */}
                <button
                  onClick={handlePrint}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs transition-all hover:scale-105 shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-black" />
                  <span>Generate & Print Call List</span>
                </button>
              </div>
            </div>

            {/* FILTERS TOOLBAR */}
            <div className="bg-black p-4 rounded-2xl border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-zinc-400 uppercase tracking-wider">
                <Filter className="w-3.5 h-3.5 text-[#86f5f6]" /> Report Filtering & Parameters
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs">
                {/* Filter 1: Select Team */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase block">
                    Select Team
                  </label>
                  <div className="relative">
                    <select
                      value={selectedTeamFilter}
                      onChange={(e) => setSelectedTeamFilter(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#86f5f6] transition-all appearance-none cursor-pointer"
                    >
                      <option value="ALL">All Teams ({availableTeamsForZone.length} Teams)</option>
                      {availableTeamsForZone.map((t) => (
                        <option key={t.id} value={t.name}>
                          {t.name} {t.code ? `(${t.code})` : ""}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Filter 2: Select Zone */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase block">
                    Select Zone
                  </label>
                  <div className="relative">
                    <select
                      value={selectedZoneFilter}
                      onChange={(e) => setSelectedZoneFilter(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#86f5f6] transition-all appearance-none cursor-pointer"
                    >
                      <option value="ALL">All Zones</option>
                      {zoneOptions.map((zone) => (
                        <option key={zone} value={zone}>
                          {zone}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Filter 3: Select Category */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase block">
                    Select Category
                  </label>
                  <div className="relative">
                    <select
                      value={selectedCategoryFilter}
                      onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#86f5f6] transition-all appearance-none cursor-pointer"
                    >
                      <option value="ALL">All Categories</option>
                      {categoryOptions.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Filter 4: Quick Search Filter */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase block">
                    Search Within Report
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Candidate, Chest No, or Event..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2.5 text-xs placeholder:text-zinc-500 focus:outline-none focus:border-[#86f5f6] transition-all"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Active Filter Metrics Summary Bar */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-zinc-400 border-t border-zinc-900">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#86f5f6]" />
                    <span>Teams: <strong className="text-white">{groupedCallListData.length}</strong></span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Zone: <strong className="text-white">{selectedZoneFilter === "ALL" ? "All Zones" : selectedZoneFilter}</strong></span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                    <Layers className="w-3.5 h-3.5 text-[#f5f8a9]" />
                    <span>Categories: <strong className="text-white">{totalFilteredCategories}</strong></span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                    <Users className="w-3.5 h-3.5 text-[#86f5f6]" />
                    <span>Total Participants: <strong className="text-white">{totalCallListParticipants}</strong></span>
                  </span>
                </div>

                <div className="text-[11px] text-zinc-500">
                  Tip: Use browser Print (<kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">Ctrl+P</kbd>) or click Print button. Each team prints on a fresh A4 page.
                </div>
              </div>
            </div>
          </div>

          {/* REPORT DATA LISTING: Grouped by Team -> Category -> Table */}
          {groupedCallListData.length === 0 ? (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-12 text-center space-y-3 font-mono print:hidden">
              <FileText className="w-12 h-12 text-zinc-600 mx-auto" />
              <h4 className="text-base font-bold text-zinc-300">No Candidate Registrations Found</h4>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                No registrations matched your active filter criteria (Team: {selectedTeamFilter}, Zone: {selectedZoneFilter}, Category: {selectedCategoryFilter}). Try adjusting the dropdown filters above.
              </p>
              <button
                onClick={() => {
                  setSelectedTeamFilter("ALL");
                  setSelectedZoneFilter("ALL");
                  setSelectedCategoryFilter("ALL");
                  setSearchQuery("");
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-[#86f5f6] hover:bg-zinc-800 transition-all font-bold cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-8 print:space-y-0">
              {groupedCallListData.map((teamGroup, teamIndex) => {
                return (
                  <div
                    key={teamGroup.teamId}
                    className="call-list-team-page bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl print:bg-white print:border-none print:shadow-none print:p-0 print:rounded-none"
                  >
                    {/* Team Section Header (Screen styling) */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-800 print:hidden">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-4 h-4 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: teamGroup.teamColor }}
                        />
                        <h4 className="text-xl font-black text-white font-mono uppercase tracking-wide">
                          {teamGroup.teamName}
                        </h4>
                        {teamGroup.teamCode && (
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                            {teamGroup.teamCode}
                          </span>
                        )}
                      </div>

                      <div className="text-xs font-mono text-zinc-400">
                        Total Enrolled:{" "}
                        <strong className="text-[#86f5f6]">{teamGroup.totalParticipants} Candidates</strong>
                      </div>
                    </div>

                    {/* PRINT ONLY: Official A4 Document Header for Team */}
                    <div className="hidden print:block print-header">
                      <div className="flex items-center justify-between pb-2">
                        <div>
                          <div className="text-xs font-bold uppercase tracking-widest text-black font-mono">
                            COGNIZIUM '26 — ZARRAH HORIZON • OFFICIAL CALL LIST
                          </div>
                          <h1 className="print-team-title mt-1">
                            TEAM: {teamGroup.teamName}
                            {teamGroup.teamCode ? ` [${teamGroup.teamCode}]` : ""}
                          </h1>
                        </div>
                        <div className="text-right text-[10px] font-mono text-zinc-700">
                          <div>Official Desk Export</div>
                          <div>Total Candidates: <strong>{teamGroup.totalParticipants}</strong></div>
                          <div>Date: {new Date().toLocaleDateString("en-GB")}</div>
                        </div>
                      </div>
                    </div>

                    {/* Categories under Team */}
                    <div className="space-y-6 print:space-y-4">
                      {teamGroup.categories.map((cat) => {
                        return (
                          <div key={cat.categoryName} className="space-y-3">
                            {/* Category Sub-Header with Count in Brackets */}
                            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800/80 print:rounded-none print-category-header">
                              <span className="text-sm font-bold text-zinc-200 font-mono uppercase tracking-wider print:text-black print:text-xs">
                                {cat.categoryName} ({cat.totalParticipants})
                              </span>
                              <span className="text-xs font-mono text-zinc-400 print:text-black print:text-[10px]">
                                {cat.rows.length} {cat.rows.length === 1 ? "entry" : "entries"}
                              </span>
                            </div>

                            {/* Clean 3-Column Table: Competition | Chest No | Participant */}
                            <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-black/40 print:rounded-none print:border-none print:bg-white">
                              <table className="w-full text-left border-collapse font-mono text-xs call-list-table">
                                <thead>
                                  <tr className="bg-zinc-900/90 border-b border-zinc-800 text-zinc-400 font-bold uppercase tracking-wider print:bg-zinc-100 print:text-black print:border-b-2 print:border-black">
                                    <th className="py-2.5 px-4 text-left w-2/5">Competition</th>
                                    <th className="py-2.5 px-4 text-left w-1/5">Chest No</th>
                                    <th className="py-2.5 px-4 text-left w-2/5">Participant</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800/60 print:divide-zinc-400">
                                  {cat.rows.map((row) => {
                                    return (
                                      <tr
                                        key={row.regId}
                                        className="hover:bg-zinc-900/40 transition-colors print:hover:bg-transparent"
                                      >
                                        <td className="py-2.5 px-4 text-left font-medium text-zinc-100 print:text-black">
                                          <div className="flex items-center gap-1.5">
                                            <span>{row.eventName}</span>
                                            {row.isGroupEvent && (
                                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-zinc-900 text-zinc-400 border border-zinc-800 print:border-black print:text-black print:bg-transparent font-semibold uppercase">
                                                Group
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-4 text-left font-bold text-[#86f5f6] print:text-black tracking-wide">
                                          {row.chestNumber}
                                        </td>
                                        <td className="py-2.5 px-4 text-left font-medium text-zinc-200 print:text-black">
                                          <span>{row.participantName}</span>
                                          {row.isLeader && (
                                            <span className="ml-1.5 text-[10px] font-extrabold text-[#f5f8a9] print:text-black print-leader-badge uppercase">
                                              (Leader)
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
