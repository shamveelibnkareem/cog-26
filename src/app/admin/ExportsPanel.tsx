"use client";

import React, { useState, useMemo, useEffect } from "react";
import { CompetitionEvent, Team, Candidate, EventCandidate } from "@/lib/types";
import {
  FileText,
  Printer,
  Search,
  Filter,
  RefreshCw,
  Menu,
  X,
  MapPin,
  Layers,
  ShieldCheck,
  Users,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface ExportsPanelProps {
  events: CompetitionEvent[];
  teams: Team[];
  candidates: Candidate[];
  registrations: EventCandidate[];
  onOpenMobileSidebar?: () => void;
  onRefreshData?: () => Promise<void>;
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

export function ExportsPanel({
  events,
  teams,
  candidates,
  registrations,
  onOpenMobileSidebar,
  onRefreshData,
}: ExportsPanelProps) {
  // Filters State
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>("ALL");
  const [selectedZoneFilter, setSelectedZoneFilter] = useState<string>("ALL");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const handleRefresh = async () => {
    if (!onRefreshData || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefreshData();
    } finally {
      setIsRefreshing(false);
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
    const query = searchQuery.trim().toLowerCase();

    // Map of group leaders: eventId + teamName -> Set of leader registration IDs
    // For group events: candidates of that team in that event are sorted chronologically by created_at (or chest_number)
    // Chunked by group_size; index 0 of each group chunk is the group leader.
    const groupLeaderRegIds = new Set<string>();

    const groupEventTeamRegs = new Map<string, EventCandidate[]>();

    registrations.forEach((r) => {
      const evt = eventMap.get(r.event_id);
      const isGroup = evt
        ? evt.is_group_event || evt.event_type === "Group" || (evt.group_size != null && evt.group_size > 1)
        : false;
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

      const codeMap = new Map<string, EventCandidate[]>();
      const unassignedCands: EventCandidate[] = [];

      cands.forEach((c) => {
        const cleanCode = (c.secret_code || "").replace(/^Code\s*/i, "").trim().toUpperCase();
        if (cleanCode) {
          if (!codeMap.has(cleanCode)) codeMap.set(cleanCode, []);
          codeMap.get(cleanCode)!.push(c);
        } else {
          unassignedCands.push(c);
        }
      });

      // For coded groups, pick leader (first candidate by created_at)
      codeMap.forEach((members) => {
        members.sort((a, b) => {
          const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
          if (tA !== tB) return tA - tB;
          return (a.chest_number || a.id).localeCompare(b.chest_number || b.id);
        });
        if (members[0]?.id) groupLeaderRegIds.add(members[0].id);
      });

      // For unassigned candidates, chunk by created_at
      unassignedCands.sort((a, b) => {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
        if (tA !== tB) return tA - tB;
        return (a.chest_number || a.id).localeCompare(b.chest_number || b.id);
      });

      for (let i = 0; i < unassignedCands.length; i += groupSize) {
        const leader = unassignedCands[i];
        if (leader?.id) {
          groupLeaderRegIds.add(leader.id);
        }
      }
    });

    // Filter candidate registrations
    const filteredRegs = registrations.filter((reg) => {
      const evt = eventMap.get(reg.event_id);
      const regTeam = (reg.team_name || "").trim().toLowerCase();

      if (selectedTeamFilter !== "ALL") {
        if (regTeam !== selectedTeamFilter.trim().toLowerCase()) {
          return false;
        }
      }

      if (selectedZoneFilter !== "ALL") {
        if (!isRegistrationInZone(reg, evt, selectedZoneFilter)) {
          return false;
        }
      }

      if (selectedCategoryFilter !== "ALL") {
        const evtCategory = (evt?.category || "").trim().toLowerCase();
        if (evtCategory !== selectedCategoryFilter.trim().toLowerCase()) {
          return false;
        }
      }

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

    // Hierarchical Grouping: Team -> Category -> Registrations
    const teamGroupsMap = new Map<string, Map<string, CallListRow[]>>();

    filteredRegs.forEach((reg) => {
      const teamKey = (reg.team_name || "Independent").trim();
      const evt = eventMap.get(reg.event_id);
      const categoryKey = evt?.category?.trim() || "General";
      const isGroup = evt
        ? evt.is_group_event || evt.event_type === "Group" || (evt.group_size != null && evt.group_size > 1)
        : false;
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

    const result: TeamCallListGroup[] = [];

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

      const catKeys = Array.from(catMap.keys()).sort((a, b) => {
        if (a === "Stage") return -1;
        if (b === "Stage") return 1;
        if (a === "Off-Stage") return -1;
        if (b === "Off-Stage") return 1;
        return a.localeCompare(b);
      });

      catKeys.forEach((catKey) => {
        const rows = catMap.get(catKey)!;

        rows.sort((a, b) => {
          const compCompare = a.eventName.localeCompare(b.eventName);
          if (compCompare !== 0) return compCompare;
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
  }, [registrations, eventMap, teamMap, teams, selectedTeamFilter, selectedZoneFilter, selectedCategoryFilter, searchQuery]);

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

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 font-sans print:bg-white print:text-black print:m-0 print:p-0 print:w-full print:max-w-none print:space-y-0">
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

          /* Hide non-printable UI elements */
          .print\\:hidden,
          aside,
          header,
          nav,
          footer,
          button,
          .no-print {
            display: none !important;
          }

          /* Force full width for printable section */
          .call-list-print-container {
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
            font-size: 0.6875rem !important;
          }

          .call-list-table td {
            background-color: #ffffff !important;
            color: #000000 !important;
            border: 1px solid #333333 !important;
            padding: 5px 10px !important;
            font-size: 0.6875rem !important;
          }

          .print-header {
            display: block !important;
            border-bottom: 2px solid #000000 !important;
            padding-bottom: 8px !important;
            margin-bottom: 12px !important;
          }

          .print-team-title {
            font-size: 1.25rem !important;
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
            font-size: 0.75rem !important;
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

      {/* SCREEN ONLY: Module Top Header & Action Controls */}
      <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl print:hidden font-mono">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
          <div className="flex items-center gap-3">
            {onOpenMobileSidebar && (
              <button
                onClick={onOpenMobileSidebar}
                className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
                title="Open Navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#86f5f6]" /> Exports & Reporting Center
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Generate, filter, and print official candidate Call Lists and team competition lineups
              </p>
            </div>
          </div>

          {/* Utility Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {onRefreshData && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-[#86f5f6] hover:border-[#86f5f6]/40 transition-all shadow-sm flex items-center gap-1.5 text-xs cursor-pointer"
                title="Refresh Live Data"
              >
                <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin text-[#86f5f6]")} />
                <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
              </button>
            )}

            {/* Prominent Generate & Print Call List Button */}
            <button
              type="button"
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
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5 text-[#86f5f6]" /> Report Filtering & Parameters
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Filter 1: Select Team */}
            <div className="space-y-1.5">
              <label className="text-[0.6875rem] font-bold text-zinc-400 uppercase block">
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
              <label className="text-[0.6875rem] font-bold text-zinc-400 uppercase block">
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
              <label className="text-[0.6875rem] font-bold text-zinc-400 uppercase block">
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
              <label className="text-[0.6875rem] font-bold text-zinc-400 uppercase block">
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
                    type="button"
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
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400 border-t border-zinc-900">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                <ShieldCheck className="w-3.5 h-3.5 text-[#86f5f6]" />
                <span>
                  Teams: <strong className="text-white">{groupedCallListData.length}</strong>
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Zone: <strong className="text-white">{selectedZoneFilter === "ALL" ? "All Zones" : selectedZoneFilter}</strong>
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                <Layers className="w-3.5 h-3.5 text-[#f5f8a9]" />
                <span>
                  Categories: <strong className="text-white">{totalFilteredCategories}</strong>
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                <Users className="w-3.5 h-3.5 text-[#86f5f6]" />
                <span>
                  Total Participants: <strong className="text-white">{totalCallListParticipants}</strong>
                </span>
              </span>
            </div>

            <div className="text-[0.6875rem] text-zinc-500">
              Tip: Click <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">Print</kbd> or press <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">Ctrl+P</kbd>. Each team prints on a clean A4 page.
            </div>
          </div>
        </div>
      </div>

      {/* REPORT DATA LISTING: Grouped by Team -> Category -> Table */}
      <div className="call-list-print-container print:w-full print:m-0 print:p-0 print:block print:overflow-visible">
        {groupedCallListData.length === 0 ? (
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-12 text-center space-y-3 font-mono print:hidden">
            <FileText className="w-12 h-12 text-zinc-600 mx-auto" />
            <h4 className="text-base font-bold text-zinc-300">No Candidate Registrations Found</h4>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              No registrations matched your active filter criteria (Team: {selectedTeamFilter}, Zone: {selectedZoneFilter}, Category: {selectedCategoryFilter}). Try adjusting the dropdown filters above.
            </p>
            <button
              type="button"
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
          <div className="space-y-8 print:space-y-0 print:w-full print:m-0 print:p-0 print:block">
            {groupedCallListData.map((teamGroup) => {
              return (
                <div
                  key={teamGroup.teamId}
                  className="call-list-team-page bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl print:bg-white print:border-none print:shadow-none print:p-0 print:m-0 print:rounded-none print:w-full print:block print:overflow-visible"
                >
                  {/* Team Section Header (Screen styling) */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-800 print:hidden font-mono">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-4 h-4 rounded-full shrink-0 shadow-sm"
                        style={{ backgroundColor: teamGroup.teamColor }}
                      />
                      <h4 className="text-xl font-black text-white uppercase tracking-wide">
                        {teamGroup.teamName}
                      </h4>
                      {teamGroup.teamCode && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                          {teamGroup.teamCode}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-zinc-400">
                      Total Enrolled:{" "}
                      <strong className="text-[#86f5f6]">{teamGroup.totalParticipants} Candidates</strong>
                    </div>
                  </div>

                  {/* PRINT ONLY: Official A4 Document Header for Team */}
                  <div className="hidden print:block print-header">
                    <div className="flex items-center justify-between pb-2">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-widest text-black font-mono">
                          COGNIZIUM &apos;26 — ZARRAH HORIZON • OFFICIAL CALL LIST
                        </div>
                        <h1 className="print-team-title mt-1">
                          TEAM: {teamGroup.teamName}
                          {teamGroup.teamCode ? ` [${teamGroup.teamCode}]` : ""}
                        </h1>
                      </div>
                      <div className="text-right text-[0.625rem] font-mono text-zinc-700">
                        <div>Official Desk Export</div>
                        <div>
                          Total Candidates: <strong>{teamGroup.totalParticipants}</strong>
                        </div>
                        <div>Date: {new Date().toLocaleDateString("en-GB")}</div>
                      </div>
                    </div>
                  </div>

                  {/* Categories under Team */}
                  <div className="space-y-6 print:space-y-4 font-mono">
                    {teamGroup.categories.map((cat) => {
                      return (
                        <div key={cat.categoryName} className="space-y-3">
                          {/* Category Sub-Header with Count in Brackets */}
                          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800/80 print:rounded-none print-category-header">
                            <span className="text-sm font-bold text-zinc-200 uppercase tracking-wider print:text-black print:text-xs">
                              {cat.categoryName} ({cat.totalParticipants})
                            </span>
                            <span className="text-xs text-zinc-400 print:text-black print:text-[0.625rem]">
                              {cat.rows.length} {cat.rows.length === 1 ? "entry" : "entries"}
                            </span>
                          </div>

                          {/* Clean 3-Column Table: Competition | Chest No | Participant */}
                          <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-black/40 print:rounded-none print:border-none print:bg-white print:overflow-visible print:w-full print:block">
                            <table className="w-full text-left border-collapse text-xs call-list-table">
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
                                            <span className="text-[0.5625rem] px-1.5 py-0.2 rounded bg-zinc-900 text-zinc-400 border border-zinc-800 print:border-black print:text-black print:bg-transparent font-semibold uppercase">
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
                                          <span className="ml-1.5 text-[0.625rem] font-extrabold text-[#f5f8a9] print:text-black print-leader-badge uppercase">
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
      </div>
    </div>
  );
}
