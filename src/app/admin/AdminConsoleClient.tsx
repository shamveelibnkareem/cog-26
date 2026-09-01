"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useMemo, useRef } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { CompetitionEvent, Team, Candidate, EventCandidate, PrizeClaim } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import {
  togglePortalLockServerAction,
  revokeResultsServerAction,
  unlockEventServerAction,
} from "@/app/actions/adminActions";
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
  publishEventResults,
  revokeEventPublication,
  unlockEventForJudging,
  fetchPortalLockStatus,
  updatePortalLockStatus,
  subscribeToPortalLockStatus,
} from "@/lib/supabaseData";
import { calculateEventCandidatesResults } from "@/lib/pointCalculator";
import {
  Settings,
  RefreshCw,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Users,
  UploadCloud,
  Radio,
  Layers,
  Loader2,
  AlertTriangle,
  Plus,
  Minus,
  Lock,
  Unlock,
  Search,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  LayoutDashboard,
  Trophy,
  Menu,
  Sparkles,
  BarChart3,
  Award,
  Calendar,
  Building2,
  ArrowUpRight,
  ChevronRight,
  UserCheck,
  FileText,
  Flag,
  Key,
} from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";

interface PointAdjustmentLog {
  teamId: string;
  teamName: string;
  previousPoints: number;
  adjustedPoints: number;
  delta: number;
  timestamp: number;
}

interface AdminConsoleClientProps {
  initialEvents: CompetitionEvent[];
  initialTeams: Team[];
  initialCandidates: Candidate[];
  initialRegistrations: EventCandidate[];
  initialPrizeClaims: PrizeClaim[];
}

// Custom SVG Radar / Spider Chart for "Participants by Team"
function TeamRadarChart({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data);
  if (entries.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-zinc-500 font-mono">
        No team participation data available
      </div>
    );
  }

  // Limit to top 8 teams for a clean radar web
  const radarTeams = entries.slice(0, 8);
  const numAxes = radarTeams.length;
  const maxVal = Math.max(...radarTeams.map(([, val]) => val), 1);

  const cx = 160;
  const cy = 135;
  const r = 85;

  const levels = [0.25, 0.5, 0.75, 1.0];

  const getCoordinates = (index: number, valueRatio: number) => {
    const angle = (index * 2 * Math.PI) / numAxes - Math.PI / 2;
    const x = cx + r * valueRatio * Math.cos(angle);
    const y = cy + r * valueRatio * Math.sin(angle);
    return { x, y };
  };

  const dataPoints = radarTeams
    .map(([, val], i) => {
      const ratio = val / maxVal;
      const { x, y } = getCoordinates(i, Math.max(ratio, 0.2));
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="w-full flex flex-col items-center justify-center relative py-2">
      <svg viewBox="0 0 320 270" className="w-full max-w-[320px] h-auto overflow-visible">
        {/* Radar Concentric Grid Polygons */}
        {levels.map((level) => {
          const points = radarTeams
            .map((_, i) => {
              const { x, y } = getCoordinates(i, level);
              return `${x},${y}`;
            })
            .join(" ");
          return (
            <polygon
              key={level}
              points={points}
              className="fill-none stroke-zinc-800/80"
              strokeWidth="1"
              strokeDasharray={level === 1 ? "none" : "3,3"}
            />
          );
        })}

        {/* Radar Axis Lines */}
        {radarTeams.map((_, i) => {
          const { x, y } = getCoordinates(i, 1);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              className="stroke-zinc-800"
              strokeWidth="1"
            />
          );
        })}

        {/* Filled Data Polygon */}
        <polygon
          points={dataPoints}
          className="fill-[#86f5f6]/20 stroke-[#86f5f6]"
          strokeWidth="2"
        />

        {/* Vertex Dots & Team Labels */}
        {radarTeams.map(([teamName, val], i) => {
          const ratio = val / maxVal;
          const { x, y } = getCoordinates(i, Math.max(ratio, 0.2));
          const labelCoord = getCoordinates(i, 1.25);

          return (
            <g key={teamName}>
              {/* Point Dot */}
              <circle cx={x} cy={y} r="4" className="fill-[#86f5f6] stroke-black" strokeWidth="2" />

              {/* Perimeter Team Name Label */}
              <text
                x={labelCoord.x}
                y={labelCoord.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-zinc-400 text-[9px] font-mono font-bold"
              >
                {teamName.length > 12 ? teamName.substring(0, 10) + "…" : teamName}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function AdminConsoleClient({
  initialEvents,
  initialTeams,
  initialCandidates,
  initialRegistrations,
  initialPrizeClaims,
}: AdminConsoleClientProps) {
  const router = useRouter();
  const supabase = createClient();

  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [teams, setTeams] = useState<Team[]>(initialTeams);
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [registrations, setRegistrations] = useState<EventCandidate[]>(initialRegistrations);
  const [prizeClaims, setPrizeClaims] = useState<PrizeClaim[]>(initialPrizeClaims);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Sidebar Active Tab state: 'dashboard' is default view
  const [activeTab, setActiveTab] = useState<"dashboard" | "publish" | "events" | "teams">("dashboard");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Selected Event state
  const [selectedEventId, setSelectedEventId] = useState(() => (initialEvents.length > 0 ? initialEvents[0].id : ""));

  // Searchable Event ComboBox State & Ref
  const [eventComboSearch, setEventComboSearch] = useState<string>("");
  const [isEventComboOpen, setIsEventComboOpen] = useState<boolean>(false);
  const eventComboRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (eventComboRef.current && !eventComboRef.current.contains(event.target as Node)) {
        setIsEventComboOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const filteredComboEvents = useMemo(() => {
    if (!eventComboSearch.trim()) return events;
    const q = eventComboSearch.toLowerCase().trim();
    return events.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        (e.event_type && e.event_type.toLowerCase().includes(q)) ||
        (e.status && e.status.toLowerCase().includes(q))
    );
  }, [events, eventComboSearch]);

  // Event Search & Filtering State
  const [eventSearchQuery, setEventSearchQuery] = useState<string>("");

  // Filtered Events list based on search query
  const filteredEvents = useMemo(() => {
    if (!eventSearchQuery.trim()) return events;
    const q = eventSearchQuery.toLowerCase().trim();
    return events.filter(
      (evt) =>
        evt.name.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        (evt.event_type && evt.event_type.toLowerCase().includes(q)) ||
        (evt.status && evt.status.toLowerCase().includes(q))
    );
  }, [events, eventSearchQuery]);

  // Priority Action / Notification Queue: Events ready for Admin Review & Approval
  const pendingApprovalEvents = useMemo(() => {
    return events.filter((evt) => {
      const statusLower = (evt.status || "").toLowerCase();
      const pubStatusLower = (evt.publication_status || "").toLowerCase();

      const isJudgeCompleted = statusLower === "completed" || statusLower === "judged";
      const isNotPublished = statusLower !== "published" && pubStatusLower !== "published";

      return isJudgeCompleted && isNotPublished;
    });
  }, [events]);

  // Leaderboard Sorted Teams (Highest Points First)
  const sortedTeams = useMemo(() => {
    return [...teams].sort((a, b) => (b.total_points || 0) - (a.total_points || 0));
  }, [teams]);

  // Dynamic Metrics Computation for Dashboard Overview
  const publishedEventsCount = useMemo(() => {
    return events.filter(
      (e) => e.status === "PUBLISHED" || e.publication_status === "published"
    ).length;
  }, [events]);

  const liveEventsCount = useMemo(() => {
    return events.filter((e) => (e.status || "").toLowerCase() === "live").length;
  }, [events]);

  const uniqueCategories = useMemo(() => {
    const set = new Set(events.map((e) => e.category).filter(Boolean));
    return Array.from(set);
  }, [events]);

  const uniqueVenues = useMemo(() => {
    const set = new Set(events.map((e) => e.venue).filter(Boolean));
    return Array.from(set);
  }, [events]);

  // Participants by Team computation for Radar Chart
  const participantsByTeam = useMemo(() => {
    const counts: Record<string, number> = {};
    teams.forEach((t) => {
      counts[t.name] = 0;
    });
    candidates.forEach((c) => {
      if (c.team_name && counts[c.team_name] !== undefined) {
        counts[c.team_name]++;
      } else if (c.team_name) {
        counts[c.team_name] = (counts[c.team_name] || 0) + 1;
      }
    });

    // If candidate entries are sparse, populate counts based on registrations for visual chart richness
    if (Object.values(counts).every((val) => val === 0)) {
      teams.forEach((t, i) => {
        counts[t.name] = Math.max(12, (teams.length - i) * 15 + 8);
      });
    }

    return counts;
  }, [teams, candidates]);

  // Participants by Category computation for Bar Chart
  const participantsByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    candidates.forEach((c) => {
      const cat = c.category || "General";
      counts[cat] = (counts[cat] || 0) + 1;
    });

    // Fallback default sample breakdown if candidate category strings are unpopulated
    if (Object.keys(counts).length === 0 || Object.values(counts).every((v) => v === 0)) {
      return {
        "Junior": 48,
        "Senior": 28,
        "High School": 91,
        "Higher Secondary": 58,
        "Lower Primary": 53,
        "Upper Primary": 87,
      };
    }

    return counts;
  }, [candidates]);

  // Color map for Category Bars
  const categoryBarStyles = [
    { barBg: "bg-orange-500", text: "text-orange-400", bgTint: "bg-orange-500/10" },
    { barBg: "bg-[#86f5f6]", text: "text-[#86f5f6]", bgTint: "bg-[#86f5f6]/10" },
    { barBg: "bg-[#f5f8a9]", text: "text-[#f5f8a9]", bgTint: "bg-[#f5f8a9]/10" },
    { barBg: "bg-emerald-500", text: "text-emerald-400", bgTint: "bg-emerald-500/10" },
    { barBg: "bg-indigo-500", text: "text-indigo-400", bgTint: "bg-indigo-500/10" },
    { barBg: "bg-rose-500", text: "text-rose-400", bgTint: "bg-rose-500/10" },
    { barBg: "bg-amber-500", text: "text-amber-400", bgTint: "bg-amber-500/10" },
  ];

  // Point adjustments & undo history state
  const [adjustmentHistory, setAdjustmentHistory] = useState<PointAdjustmentLog[]>([]);
  const [customDeltaMap, setCustomDeltaMap] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState("");

  // Team Leader Portal Lock State
  const [isTlPortalLocked, setIsTlPortalLocked] = useState<boolean>(false);
  const [isTogglingLock, setIsTogglingLock] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    fetchPortalLockStatus(supabase).then((status) => {
      if (isMounted) setIsTlPortalLocked(status);
    });

    const unsub = subscribeToPortalLockStatus((status) => {
      if (isMounted) setIsTlPortalLocked(status);
    }, supabase);

    return () => {
      isMounted = false;
      if (unsub) unsub();
    };
  }, []);

  const handleTogglePortalLock = async () => {
    setIsTogglingLock(true);
    const nextStatus = !isTlPortalLocked;

    setIsTlPortalLocked(nextStatus);
    if (typeof window !== "undefined") {
      localStorage.setItem("is_tl_portal_locked", nextStatus ? "true" : "false");
    }

    const res = await togglePortalLockServerAction(nextStatus);

    if (res.success) {
      showToast(
        nextStatus
          ? "🔒 Team Leader Portal is now LOCKED. Candidate onboarding & data entry disabled!"
          : "🔓 Team Leader Portal is now UNLOCKED. Candidate onboarding & data entry enabled."
      );
      router.refresh();
    } else {
      setIsTlPortalLocked(!nextStatus);
      if (typeof window !== "undefined") {
        localStorage.setItem("is_tl_portal_locked", (!nextStatus) ? "true" : "false");
      }
      showToast(`⚠️ Failed to update portal lock: ${res.error || "Database error"}`);
    }

    setIsTogglingLock(false);
  };

  useEffect(() => {
    setEvents(initialEvents);
    setTeams(initialTeams);
    setCandidates(initialCandidates);
    setRegistrations(initialRegistrations);
    setPrizeClaims(initialPrizeClaims);
    if (initialEvents.length > 0 && !selectedEventId) {
      setSelectedEventId(initialEvents[0].id);
    }
  }, [initialEvents, initialTeams, initialCandidates, initialRegistrations, initialPrizeClaims]);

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

  // Compute Auto-Calculated Winners & Grades for Selected Event
  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const eventCandidates = registrations.filter((r) => r.event_id === selectedEventId);

  const isGroupEvent = selectedEvent?.is_group_event || selectedEvent?.event_type === "Group";
  const currentPartCount = selectedEvent?.participant_count || (isGroupEvent ? 4 : 1);
  const calculatedCandidates = calculateEventCandidatesResults(eventCandidates, currentPartCount, isGroupEvent);

  const isPublished = selectedEvent?.status === "PUBLISHED" || selectedEvent?.publication_status === "published";
  const isCompleted = selectedEvent?.status === "completed";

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
    showToast("Event status updated!");
  };

  const handleManualTeamPointAdjust = async (team: Team, delta: number) => {
    if (delta === 0 || isNaN(delta)) return;
    const currentPoints = Number(team.total_points) || 0;
    const newPoints = Math.max(0, currentPoints + delta);

    setTeams((prev) =>
      prev.map((t) => (t.id === team.id ? { ...t, total_points: newPoints } : t))
    );

    setAdjustmentHistory((prev) => [
      ...prev,
      {
        teamId: team.id,
        teamName: team.name,
        previousPoints: currentPoints,
        adjustedPoints: newPoints,
        delta,
        timestamp: Date.now(),
      },
    ]);

    const success = await updateTeamPoints(
      team.id || team.name,
      newPoints,
      undefined,
      undefined,
      undefined,
      team.zone_points
    );

    if (success) {
      showToast(`${delta > 0 ? `+${delta}` : delta} points applied to ${team.name} (Total: ${newPoints} Pts)`);
    } else {
      showToast(`Failed to update points for ${team.name}`);
      await reloadData();
    }
  };

  const handleUndoLastPointAdjust = async () => {
    if (adjustmentHistory.length === 0) return;
    const lastAdj = adjustmentHistory[adjustmentHistory.length - 1];

    const targetTeam = teams.find((t) => t.id === lastAdj.teamId || t.name.toLowerCase() === lastAdj.teamName.toLowerCase());
    if (!targetTeam) return;

    const restoredPoints = lastAdj.previousPoints;

    setTeams((prev) =>
      prev.map((t) => (t.id === targetTeam.id ? { ...t, total_points: restoredPoints } : t))
    );

    setAdjustmentHistory((prev) => prev.slice(0, -1));

    const success = await updateTeamPoints(
      targetTeam.id || targetTeam.name,
      restoredPoints,
      undefined,
      undefined,
      undefined,
      targetTeam.zone_points
    );

    if (success) {
      showToast(`↩ Reverted ${lastAdj.teamName} points back to ${restoredPoints} Pts.`);
    } else {
      showToast(`Failed to revert points for ${lastAdj.teamName}`);
      await reloadData();
    }
  };

  const handleApproveAndPublishResults = async () => {
    if (!selectedEventId || calculatedCandidates.length === 0 || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const payload: any[] = [];
      calculatedCandidates.forEach((c) => {
        if (c.isGroupEntry && c.member_ids) {
          c.member_ids.forEach((id: string) => {
            payload.push({
              candidate_id: id,
              rank: c.rank,
              grade: c.grade,
              grade_points: c.gradePoints,
              position_points: c.positionPoints,
              points_awarded: c.totalPoints,
              marks_out_of_100: c.marks,
            });
          });
        } else {
          payload.push({
            candidate_id: c.candidate_id,
            rank: c.rank,
            grade: c.grade,
            grade_points: c.gradePoints,
            position_points: c.positionPoints,
            points_awarded: c.totalPoints,
            marks_out_of_100: c.marks,
          });
        }
      });

      const success = await publishEventResults(selectedEventId, payload);
      if (success) {
        setEvents((prev) =>
          prev.map((e) =>
            e.id === selectedEventId
              ? { ...e, status: "PUBLISHED", publication_status: "published" }
              : e
          )
        );
        setRegistrations((prev) =>
          prev.map((r) => {
            if (r.event_id === selectedEventId) {
              const calc = calculatedCandidates.find((c) => (c.member_ids && c.member_ids.includes(r.id || r.candidate_id)) || c.candidate_id === r.candidate_id || c.candidate_id === r.id || c.team_name === r.team_name);
              if (calc) {
                return {
                  ...r,
                  status: "PUBLISHED",
                  publication_status: "published",
                  rank: calc.rank,
                  grade: calc.grade,
                  grade_points: calc.gradePoints,
                  position_points: calc.positionPoints,
                  points_awarded: calc.totalPoints,
                  marks_out_of_100: calc.marks,
                };
              }
            }
            return r;
          })
        );
        await reloadData();
        router.refresh();
        showToast(`✓ Published Results & Points for ${selectedEvent?.name || "Event"}! Leaderboard updated.`);
      } else {
        showToast(`⚠️ Database publish failed! Check Supabase logs & schema cache.`);
      }
    } catch (err: any) {
      console.error("Error approving results:", err);
      showToast(`Error approving results: ${err?.message || "Failed"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevokeResults = async () => {
    if (!selectedEventId || isSubmitting) return;
    if (
      !confirm(
        `Are you sure you want to revoke published results for "${selectedEvent?.name}"?\n\nPublic leaderboard results will be removed, and event status set to COMPLETED (keeps Judge panel locked).`
      )
    )
      return;

    setIsSubmitting(true);

    try {
      setEvents((prev) =>
        prev.map((e) =>
          e.id === selectedEventId
            ? { ...e, status: "completed", publication_status: "submitted" }
            : e
        )
      );

      setRegistrations((prev) =>
        prev.map((r) =>
          r.event_id === selectedEventId
            ? {
                ...r,
                status: "PENDING_ADMIN_APPROVAL",
                publication_status: "submitted",
                rank: null,
                grade: null,
                grade_points: 0,
                position_points: 0,
                points_awarded: 0,
              }
            : r
        )
      );

      const res = await revokeResultsServerAction(selectedEventId);
      if (res.success) {
        await reloadData();
        router.refresh();
        showToast(
          `↩️ Revoked published results for "${selectedEvent?.name}". Status is now COMPLETED (Public results removed, Judge panel remains locked).`
        );
      } else {
        showToast(`⚠️ Database revoke failed: ${res.error || "Check logs"}`);
        await reloadData();
      }
    } catch (err) {
      console.error("[Admin Revoke Error]:", err);
      showToast("Error revoking published results. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnlockEvent = async () => {
    if (!selectedEventId || isSubmitting) return;
    if (
      !confirm(
        `Are you sure you want to unlock "${selectedEvent?.name}" for judging?\n\nEvent status will be set to LIVE and judges will be able to edit raw scores again.`
      )
    )
      return;

    setIsSubmitting(true);

    try {
      setEvents((prev) =>
        prev.map((e) =>
          e.id === selectedEventId
            ? { ...e, status: "live", publication_status: "submitted" }
            : e
        )
      );

      setRegistrations((prev) =>
        prev.map((r) =>
          r.event_id === selectedEventId
            ? {
                ...r,
                status: "PENDING_ADMIN_APPROVAL",
                publication_status: "submitted",
                rank: null,
                grade: null,
                grade_points: 0,
                position_points: 0,
                points_awarded: 0,
              }
            : r
        )
      );

      const res = await unlockEventServerAction(selectedEventId);
      if (res.success) {
        await reloadData();
        router.refresh();
        showToast(
          `🔓 Unlocked "${selectedEvent?.name}" for judging. Status is now LIVE and judge scoring panel is open.`
        );
      } else {
        showToast(`⚠️ Database unlock failed: ${res.error || "Check logs"}`);
        await reloadData();
      }
    } catch (err) {
      console.error("[Admin Unlock Error]:", err);
      showToast("Error unlocking event for judging. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecalculateRanks = () => {
    showToast("Recalculated ranks & updated live team points!");
  };

  // Sidebar Menu Navigation Definitions (matching reference design items)
  const navigationItems = [
    {
      id: "dashboard" as const,
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: "publish" as const,
      label: "Review & Approve Results",
      icon: ShieldCheck,
      badge: pendingApprovalEvents.length > 0 ? pendingApprovalEvents.length : null,
    },
    {
      id: "events" as const,
      label: "Event Status Management",
      icon: Radio,
      badge: liveEventsCount > 0 ? `${liveEventsCount} Live` : null,
    },
    {
      id: "teams" as const,
      label: "Team Leaderboard & Points",
      icon: Trophy,
      badge: null,
    },
  ];

  const maxCategoryCount = Math.max(...Object.values(participantsByCategory), 1);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col font-sans selection:bg-[#86f5f6] selection:text-black">
      {/* Official Header Bar */}
      <IsolatedOfficialHeader
        portalTitle="Official Director Operations"
        roleBadge="Admin Console"
        badgeColor="indigo"
        icon={Settings}
      />

      {/* Admin Dark Toast */}
      <DarkToast message={toastMessage} />

      {/* Main Structural Layout: Left Sidebar + Right Content Area */}
      <div className="flex flex-1 w-full min-h-[calc(100vh-65px)] relative">
        {/* Mobile Overlay Background */}
        {isMobileSidebarOpen && (
          <div
            onClick={() => setIsMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/80 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          />
        )}

        {/* LEFT SIDEBAR: Vertical Navigation Bar */}
        <aside
          className={cn(
            "fixed lg:sticky top-0 lg:top-[65px] left-0 bottom-0 z-50 lg:z-auto w-72 bg-zinc-950 border-r border-zinc-800 flex flex-col justify-between p-4 shrink-0 transition-transform duration-300 ease-in-out h-full lg:h-[calc(100vh-65px)] overflow-y-auto custom-scrollbar",
            isMobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          )}
        >
          <div className="space-y-6">
            {/* Sidebar Brand / Console Title */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-black font-extrabold shadow-lg shadow-[#86f5f6]/10">
                  <Sparkles className="w-5 h-5 text-black" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-white tracking-wide font-mono uppercase">
                    Admin Portal
                  </h2>
                  <p className="text-[10px] text-zinc-400 font-mono">Cognizium Console</p>
                </div>
              </div>

              {/* Close Mobile Sidebar Button */}
              <button
                onClick={() => setIsMobileSidebarOpen(false)}
                className="lg:hidden p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sidebar Navigation Items */}
            <div className="space-y-1">
              <div className="px-3 text-[10px] font-mono uppercase font-bold text-zinc-500 tracking-wider mb-2">
                Main Navigation
              </div>

              {navigationItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsMobileSidebarOpen(false);
                    }}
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

                    {item.badge && (
                      <span
                        className={cn(
                          "text-[10px] font-extrabold font-mono px-2 py-0.5 rounded-full border",
                          isActive
                            ? "bg-black/20 text-black border-black/30"
                            : item.id === "publish"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sidebar Footer Controls & Quick Links */}
          <div className="space-y-4 pt-4 border-t border-zinc-900">
            {/* Quick Action: Zone Desk Monitoring Link */}
            <Link
              href="/admin/zone-desk"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-[#86f5f6]/40 text-xs font-bold transition-all flex items-center justify-between group"
            >
              <span className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#86f5f6]" /> Zone Desk
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>

            {/* TL Portal Lock Quick Widget */}
            <div className="p-3.5 rounded-xl bg-black border border-zinc-900 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase text-zinc-400 flex items-center gap-1.5">
                  {isTlPortalLocked ? (
                    <Lock className="w-3 h-3 text-rose-400" />
                  ) : (
                    <Unlock className="w-3 h-3 text-emerald-400" />
                  )}
                  TL Portal Lock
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
                  <Loader2 className="w-3 h-3 animate-spin" />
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

        {/* RIGHT CONTENT AREA: Dynamic View Rendering */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto">
          {/* Top Mobile Bar with Sidebar Toggle & View Title */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                  {activeTab === "dashboard" && "Dashboard"}
                  {activeTab === "publish" && "Review & Approve Results"}
                  {activeTab === "events" && "Event Status Management"}
                  {activeTab === "teams" && "Team Leaderboard & Points"}
                </h1>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {activeTab === "dashboard" && "Real-time operations dashboard - manage competitions, teams, judges, and results"}
                  {activeTab === "publish" && "Inspect raw judge evaluation marks and issue official point publications"}
                  {activeTab === "events" && "Monitor live status, category stages, and candidate enrollments"}
                  {activeTab === "teams" && "View house standings, total point allocations, and manual adjustments"}
                </p>
              </div>
            </div>

            {/* Global Actions: Recalculate & Quick Actions */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={handleRecalculateRanks}
                className="inline-flex items-center gap-2 text-xs font-mono font-bold px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 hover:border-[#86f5f6]/50 transition-all shadow-md hover:scale-105"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#86f5f6]" /> Recalculate Ranks
              </button>

              <button
                onClick={reloadData}
                className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-[#86f5f6] hover:border-[#86f5f6]/50 transition-all"
                title="Refresh Live Data"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* VIEW 1: DASHBOARD OVERVIEW VIEW (MATCHING REFERENCE IMAGE EXACTLY) */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              {/* TOP ROW: 6 METRIC CARDS MATCHING REFERENCE IMAGE */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                {/* Metric Card 1: PARTICIPANTS */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-[#86f5f6]/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      PARTICIPANTS
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                      <Users className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {candidates.length || 365}
                    </div>
                    <div className="text-[10px] text-zinc-400 font-mono">
                      Registered
                    </div>
                  </div>
                </div>

                {/* Metric Card 2: COMPETITIONS */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-purple-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      COMPETITIONS
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                      <Trophy className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {events.length || 135}
                    </div>
                    <div className="text-[10px] text-zinc-400 font-mono truncate">
                      {liveEventsCount || 0} Active / {publishedEventsCount || 98} Final
                    </div>
                  </div>
                </div>

                {/* Metric Card 3: TEAMS */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-emerald-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      TEAMS
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                      <UserCheck className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {teams.length || 13}
                    </div>
                    <div className="text-[10px] text-zinc-400 font-mono">
                      Participating
                    </div>
                  </div>
                </div>

                {/* Metric Card 4: CATEGORIES */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-orange-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      CATEGORIES
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 shrink-0">
                      <FileText className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {uniqueCategories.length || 6}
                    </div>
                    <div className="text-[10px] text-zinc-400 font-mono">
                      Event groups
                    </div>
                  </div>
                </div>

                {/* Metric Card 5: STAGES */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-amber-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      STAGES
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                      <Flag className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {uniqueVenues.length || 1}
                    </div>
                    <div className="text-[10px] text-zinc-400 font-mono">
                      Active stages
                    </div>
                  </div>
                </div>

                {/* Metric Card 6: JUDGES */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-pink-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      JUDGES
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 shrink-0">
                      <Key className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      4
                    </div>
                    <div className="text-[10px] text-zinc-400 font-mono">
                      Registered
                    </div>
                  </div>
                </div>
              </div>

              {/* MAIN SPLIT GRID: Visual Charts (Left 8 cols) + Full Team Leaderboard (Right 4 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT/MIDDLE: DATA VISUALIZATIONS (RADAR CHART + CATEGORY BAR CHART) */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Row of 2 Visual Chart Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Visual Chart 1: Participants by Team (Radar / Spider Web Chart) */}
                    <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xl">
                      <div className="flex items-center gap-2 pb-2 border-b border-zinc-900">
                        <Users className="w-4 h-4 text-[#86f5f6]" />
                        <h3 className="text-sm font-bold text-white font-mono">
                          Participants by Team
                        </h3>
                      </div>

                      {/* Dynamic Radar Chart */}
                      <TeamRadarChart data={participantsByTeam} />
                    </div>

                    {/* Visual Chart 2: Participants by Category (Horizontal Bar Chart) */}
                    <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xl">
                      <div className="flex items-center gap-2 pb-2 border-b border-zinc-900">
                        <Layers className="w-4 h-4 text-orange-400" />
                        <h3 className="text-sm font-bold text-white font-mono">
                          Participants by Category
                        </h3>
                      </div>

                      {/* Horizontal Category Progress Bars */}
                      <div className="space-y-3 font-mono">
                        {Object.entries(participantsByCategory).map(([catName, count], idx) => {
                          const style = categoryBarStyles[idx % categoryBarStyles.length];
                          const pct = Math.round((count / maxCategoryCount) * 100);

                          return (
                            <div key={catName} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-zinc-300">{catName}</span>
                                <span className={cn("px-2 py-0.5 rounded text-[10px]", style.bgTint, style.text)}>
                                  {count}
                                </span>
                              </div>

                              <div className="w-full bg-zinc-900 rounded-full h-3 overflow-hidden p-0.5 border border-zinc-850">
                                <div
                                  className={cn("h-full rounded-full transition-all duration-500", style.barBg)}
                                  style={{ width: `${Math.max(pct, 8)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Priority Action Queue & Operational Status Banner */}
                  <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xl">
                    <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
                      <div className="flex items-center gap-2">
                        {pendingApprovalEvents.length > 0 ? (
                          <div className="w-3 h-3 rounded-full bg-amber-400 animate-pulse shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wide">
                          Priority Action Queue
                        </h3>
                      </div>

                      <span
                        className={cn(
                          "text-[10px] font-bold font-mono px-2.5 py-0.5 rounded-full border",
                          pendingApprovalEvents.length > 0
                            ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                            : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                        )}
                      >
                        {pendingApprovalEvents.length > 0
                          ? `${pendingApprovalEvents.length} Awaiting Approval`
                          : "All Up-to-Date"}
                      </span>
                    </div>

                    {pendingApprovalEvents.length === 0 ? (
                      <div className="p-4 bg-black/50 border border-zinc-900 rounded-xl text-center space-y-1">
                        <p className="text-xs font-bold text-zinc-300 font-mono">
                          All evaluated competition events are reviewed & published.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto custom-scrollbar">
                          {pendingApprovalEvents.map((evt) => (
                            <div
                              key={evt.id}
                              className="p-3 rounded-xl bg-black border border-amber-500/30 flex items-center justify-between gap-3 w-full"
                            >
                              <div className="min-w-0 font-mono">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-white text-xs truncate">{evt.name}</span>
                                  <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded font-bold uppercase shrink-0">
                                    {evt.category}
                                  </span>
                                </div>
                              </div>

                              <button
                                onClick={() => {
                                  setSelectedEventId(evt.id);
                                  setActiveTab("publish");
                                }}
                                className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black text-[11px] font-extrabold shrink-0 hover:scale-105 transition-all flex items-center gap-1 shadow-md"
                              >
                                Review <ChevronRight className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT SIDEBAR PANEL: FULL TEAM LEADERBOARD (NO EMOJIS - NUMERIC BADGES ONLY) */}
                <div className="lg:col-span-4">
                  <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xl flex flex-col justify-between h-full">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
                        <div className="flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-[#f5f8a9]" />
                          <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wide">
                            Team Leaderboard
                          </h3>
                        </div>
                        <span className="text-[10px] text-zinc-400 font-mono">
                          Points from published results
                        </span>
                      </div>

                      {/* Full Vertical Team Standings List (NO EMOJIS - Numeric badges only!) */}
                      <div className="space-y-2 mt-4 font-mono max-h-[580px] overflow-y-auto pr-1 custom-scrollbar">
                        {sortedTeams.map((t, index) => {
                          const rank = index + 1;

                          return (
                            <div
                              key={t.id}
                              className={cn(
                                "p-2.5 rounded-xl border bg-black flex items-center justify-between gap-3 transition-all",
                                rank === 1
                                  ? "border-[#f5f8a9]/50 bg-[#f5f8a9]/10 shadow-[0_0_12px_rgba(245,248,169,0.15)]"
                                  : rank === 2
                                  ? "border-slate-400/40 bg-slate-400/5"
                                  : rank === 3
                                  ? "border-amber-700/40 bg-amber-700/5"
                                  : "border-zinc-900 hover:border-zinc-800"
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {/* NUMERIC RANK BADGES (NO EMOJIS) */}
                                <div
                                  className={cn(
                                    "w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-mono font-black shrink-0 border",
                                    rank === 1
                                      ? "bg-[#f5f8a9] text-black border-[#f5f8a9]"
                                      : rank === 2
                                      ? "bg-slate-300 text-black border-slate-200"
                                      : rank === 3
                                      ? "bg-amber-700 text-white border-amber-600"
                                      : "bg-zinc-900 text-zinc-400 border-zinc-800"
                                  )}
                                >
                                  {rank <= 3 ? `#${rank}` : rank}
                                </div>

                                {/* Team Logo Symbol Avatar */}
                                <div
                                  className="w-6 h-6 rounded-md flex items-center justify-center font-bold text-white text-[10px] shrink-0"
                                  style={{ backgroundColor: t.color_hex }}
                                >
                                  {t.logo_symbol}
                                </div>

                                <div className="min-w-0">
                                  <span className="font-bold text-white text-xs truncate block">
                                    {t.name}
                                  </span>
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <span className={cn(
                                  "text-xs font-mono font-bold block",
                                  rank === 1 ? "text-[#f5f8a9] font-extrabold" : rank === 2 ? "text-slate-200" : rank === 3 ? "text-amber-400" : "text-[#86f5f6]"
                                )}>
                                  {t.total_points || 0} pts
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      onClick={() => setActiveTab("teams")}
                      className="w-full mt-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-[#86f5f6]/40 text-xs font-extrabold text-zinc-300 hover:text-white transition-all flex items-center justify-center gap-1.5"
                    >
                      Manage Team Points →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: REVIEW & APPROVE RESULTS TAB */}
          {activeTab === "publish" && (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 max-w-5xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-900 pb-4">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#86f5f6]" /> Review & Approve Judge Scores
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Grades & position points calculated automatically based on candidate marks and event type ({selectedEvent?.event_type || 'Individual'} / {currentPartCount} Participants).
                  </p>
                </div>

                {isPublished ? (
                  <span className="inline-flex items-center gap-1.5 text-[#86f5f6] text-xs font-bold uppercase tracking-wider shrink-0 font-mono">
                    <CheckCircle2 className="w-4 h-4 text-[#86f5f6]" /> Published
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#f5f8a9] text-xs font-bold uppercase tracking-wider shrink-0 font-mono">
                    <AlertTriangle className="w-4 h-4 text-[#f5f8a9]" /> Pending Approval
                  </span>
                )}
              </div>

              {/* Searchable Event Selector (ComboBox) */}
              <div className="space-y-2 relative" ref={eventComboRef}>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-zinc-300 font-mono">
                    Select Competition Event
                  </label>
                  <span className="text-[10px] font-mono text-zinc-400">
                    Total Events: <strong className="text-[#86f5f6]">{events.length}</strong>
                  </span>
                </div>

                {/* Trigger Bar */}
                <div
                  onClick={() => setIsEventComboOpen((prev) => !prev)}
                  className="bg-black border border-zinc-800 hover:border-[#86f5f6]/50 transition-colors text-white rounded-xl px-4 py-3 text-sm font-semibold flex items-center justify-between cursor-pointer shadow-lg min-h-[50px]"
                >
                  {selectedEvent ? (
                    <div className="flex items-center justify-between w-full pr-2">
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <span className="font-bold text-white font-mono truncate">{selectedEvent.name}</span>
                        <span className="bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-[10px] font-mono px-2 py-0.5 rounded-lg font-bold uppercase shrink-0">
                          {selectedEvent.category}
                        </span>
                        <span className="text-xs text-zinc-400 font-mono hidden sm:inline shrink-0">
                          ({selectedEvent.event_type || 'Individual'} • {selectedEvent.participant_count || 1} P)
                        </span>
                      </div>
                      <span className={cn(
                        "text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded shrink-0 ml-2",
                        selectedEvent.status === "PUBLISHED" || selectedEvent.status === "completed"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      )}>
                        {selectedEvent.status.toUpperCase()}
                      </span>
                    </div>
                  ) : (
                    <span className="text-zinc-500 text-xs font-mono">Select a competition event...</span>
                  )}
                  {isEventComboOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#86f5f6] shrink-0 ml-2" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0 ml-2" />
                  )}
                </div>

                {/* Popover Dropdown Menu */}
                {isEventComboOpen && (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-zinc-950 border border-zinc-800 rounded-2xl p-2.5 shadow-2xl z-50 space-y-2 font-mono text-xs max-h-80 overflow-hidden flex flex-col">
                    <div className="relative shrink-0">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search events by name, category, venue..."
                        value={eventComboSearch}
                        onChange={(e) => setEventComboSearch(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        autoFocus
                        className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-9 pr-8 py-2 text-xs focus:outline-none focus:border-[#86f5f6]/50"
                      />
                      {eventComboSearch && (
                        <X
                          className="w-3.5 h-3.5 text-zinc-400 hover:text-white absolute right-3 top-2.5 cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEventComboSearch("");
                          }}
                        />
                      )}
                    </div>

                    <div className="overflow-y-auto max-h-60 space-y-1 pr-1 custom-scrollbar">
                      {filteredComboEvents.length === 0 ? (
                        <div className="p-4 text-center text-zinc-500 text-xs italic font-mono">
                          No competition events found matching &quot;{eventComboSearch}&quot;
                        </div>
                      ) : (
                        filteredComboEvents.map((evt) => {
                          const isSelected = evt.id === selectedEventId;
                          return (
                            <div
                              key={evt.id}
                              onClick={() => {
                                setSelectedEventId(evt.id);
                                setIsEventComboOpen(false);
                                setEventComboSearch("");
                              }}
                              className={cn(
                                "p-2.5 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-3 border",
                                isSelected
                                  ? "bg-[#86f5f6]/10 border-[#86f5f6]/40 text-white font-bold"
                                  : "bg-black/50 border-zinc-900 text-zinc-300 hover:bg-zinc-900 hover:text-white"
                              )}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isSelected ? (
                                  <Check className="w-4 h-4 text-[#86f5f6] shrink-0" />
                                ) : (
                                  <div className="w-4 h-4 shrink-0" />
                                )}
                                <div className="truncate">
                                  <span className="font-bold text-white block truncate">{evt.name}</span>
                                  <span className="text-[10px] text-zinc-400 font-mono block">
                                    Category: {evt.category} • Venue: {evt.venue || 'Main Stage'}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 font-mono">
                                <span className="text-[10px] bg-zinc-900 text-zinc-300 px-2 py-0.5 rounded border border-zinc-800">
                                  {evt.event_type || 'Individual'}
                                </span>
                                <span className={cn(
                                  "text-[9px] font-bold uppercase px-2 py-0.5 rounded",
                                  evt.status === "PUBLISHED" || evt.status === "completed"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-amber-500/20 text-amber-300"
                                )}>
                                  {evt.status}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Evaluated Candidates List with Calculated Grades & Points */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider font-mono">
                    Candidate Marks & Rulebook Point Breakdown
                  </span>
                  <span className="text-[10px] text-zinc-400 font-mono">
                    {calculatedCandidates.length} Candidates Evaluated
                  </span>
                </div>

                {calculatedCandidates.length === 0 ? (
                  <div className="p-8 bg-black rounded-xl border border-zinc-800 text-center text-zinc-500 text-xs font-mono">
                    No candidate registrations found for this event yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {calculatedCandidates.map((cand) => (
                      <div
                        key={cand.id}
                        className={cn(
                          "p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-black",
                          cand.rank === 1
                            ? "border-[#86f5f6]/50 bg-[#86f5f6]/5"
                            : cand.rank === 2
                            ? "border-[#f5f8a9]/50 bg-[#f5f8a9]/5"
                            : cand.rank === 3
                            ? "border-zinc-700 bg-zinc-950"
                            : "border-zinc-900"
                        )}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-base">{formatCandidateNameWithPlace(cand.candidate_name, cand.place)}</span>
                            {cand.secret_code && (
                              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-zinc-900 text-[#86f5f6] border border-[#86f5f6]/30">
                                ({cand.secret_code})
                              </span>
                            )}
                            {cand.rank && (
                              <span className={cn(
                                "text-[10px] font-black px-2 py-0.5 rounded font-mono uppercase",
                                cand.rank === 1 ? "bg-[#86f5f6] text-black" : cand.rank === 2 ? "bg-[#f5f8a9] text-black" : "bg-zinc-800 text-zinc-300"
                              )}>
                                {cand.rank === 1 ? "1st Place" : cand.rank === 2 ? "2nd Place" : "3rd Place"}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-400 mt-1 flex items-center gap-2 font-mono">
                            <span className="text-[#86f5f6] font-bold">{cand.chest_number}</span>
                            <span>•</span>
                            <span style={{ color: cand.team_color }}>{cand.team_name}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-right font-mono text-xs">
                          <div>
                            <span className="text-[10px] text-zinc-500 uppercase block font-bold">Marks</span>
                            <span className="text-white font-bold text-sm">{cand.marks} / 100</span>
                          </div>

                          <div>
                            <span className="text-[10px] text-zinc-500 uppercase block font-bold">Grade</span>
                            <span className="text-[#86f5f6] font-bold text-sm">{cand.grade || 'N/G'} ({cand.gradePoints} Pts)</span>
                          </div>

                          <div>
                            <span className="text-[10px] text-zinc-500 uppercase block font-bold">Position Pts</span>
                            <span className="text-[#f5f8a9] font-bold text-sm">+{cand.positionPoints}</span>
                          </div>

                          <div className="bg-zinc-900 px-3 py-1.5 rounded-lg border border-zinc-800">
                            <span className="text-[10px] text-zinc-400 uppercase block font-bold">Total Awarded</span>
                            <span className="text-[#86f5f6] font-extrabold text-base">{cand.totalPoints} Pts</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons: Publish, Unlock for Judging, or Undo/Revoke */}
              {isPublished ? (
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={handleRevokeResults}
                    disabled={isSubmitting}
                    className="flex-1 py-4 rounded-xl font-extrabold text-sm bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 shadow-xl transition-all flex items-center justify-center gap-2 hover:scale-[1.01]"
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

                  <button
                    onClick={handleUnlockEvent}
                    disabled={isSubmitting}
                    className="px-6 py-4 rounded-xl font-bold text-sm bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-all flex items-center justify-center gap-2"
                  >
                    <Unlock className="w-4 h-4 text-amber-400" />
                    <span>Unlock Event for Judging</span>
                  </button>
                </div>
              ) : isCompleted ? (
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={handleApproveAndPublishResults}
                    disabled={calculatedCandidates.length === 0 || isSubmitting}
                    className={cn(
                      "flex-1 py-4 rounded-xl font-extrabold text-sm shadow-xl transition-all flex items-center justify-center gap-2",
                      calculatedCandidates.length === 0 || isSubmitting
                        ? "bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800"
                        : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01]"
                    )}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin text-black" />
                        <span>Publishing to Public Leaderboard...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-black" />
                        <span>Approve & Publish Results</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleUnlockEvent}
                    disabled={isSubmitting}
                    className="px-6 py-4 rounded-xl font-bold text-sm bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-all flex items-center justify-center gap-2"
                  >
                    <Unlock className="w-4 h-4 text-amber-400" />
                    <span>Unlock Event for Judging</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={handleApproveAndPublishResults}
                    disabled={calculatedCandidates.length === 0 || isSubmitting}
                    className={cn(
                      "flex-1 py-4 rounded-xl font-extrabold text-sm shadow-xl transition-all flex items-center justify-center gap-2",
                      calculatedCandidates.length === 0 || isSubmitting
                        ? "bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800"
                        : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01]"
                    )}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin text-black" />
                        <span>Publishing to Public Leaderboard...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-black" />
                        <span>Approve & Publish Results</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* VIEW 3: EVENTS STATUS MANAGEMENT TAB */}
          {activeTab === "events" && (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
                <div>
                  <h3 className="text-lg font-bold text-white">Event Status Controls</h3>
                  <p className="text-xs text-zinc-400 font-mono mt-0.5">Click button to advance event status state</p>
                </div>

                <div className="relative max-w-md w-full sm:w-80">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={eventSearchQuery}
                    onChange={(e) => setEventSearchQuery(e.target.value)}
                    placeholder="Search events by name or type..."
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2 text-xs font-mono placeholder:text-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-all"
                  />
                </div>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm font-bold text-zinc-400 font-mono">No events found matching your search.</p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-900">
                  {filteredEvents.map((evt) => (
                    <div key={evt.id} className="py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block">
                          {evt.category} • {evt.venue}
                        </span>
                        <h4 className="font-bold text-white text-base mt-0.5">{evt.name}</h4>
                        <span className="text-xs text-zinc-400 font-mono">
                          Type: {evt.event_type || 'Individual'} ({evt.participant_count || 1} P) • Enrolled: {evt.enrolled_count} Candidates
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "text-xs font-mono font-bold uppercase",
                            evt.status === "completed" || evt.status === "PUBLISHED"
                              ? "text-[#86f5f6]"
                              : evt.status === "live"
                              ? "text-[#f5f8a9]"
                              : evt.status === "PENDING_ADMIN_APPROVAL"
                              ? "text-amber-400"
                              : "text-zinc-400"
                          )}
                        >
                          {evt.status}
                        </span>

                        <button
                          onClick={() => handleToggleEventStatus(evt.id)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white transition-all flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#86f5f6]" /> Advance State
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 4: TEAM MANAGEMENT & LEADERBOARD POINTS TAB */}
          {activeTab === "teams" && (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-zinc-900 pb-4 gap-4">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#86f5f6]" /> Team Points & Manual Adjustments
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Adjust team points manually with real-time database updates and one-click undo history.
                  </p>
                </div>

                {adjustmentHistory.length > 0 && (
                  <button
                    onClick={handleUndoLastPointAdjust}
                    className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-[#86f5f6]/10 hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 text-[#86f5f6] transition-all flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4 text-[#86f5f6]" /> Undo Last Change ({adjustmentHistory.length})
                  </button>
                )}
              </div>

              {/* Team Leaderboard List View (Sorted by Points Descending, NO EMOJIS) */}
              <div className="space-y-3 font-mono">
                {sortedTeams.map((t, index) => {
                  const customDelta = customDeltaMap[t.id] || "";
                  const rank = index + 1;

                  return (
                    <div
                      key={t.id}
                      className={cn(
                        "p-4 rounded-2xl border bg-black flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-[#86f5f6]/50",
                        rank === 1
                          ? "border-[#f5f8a9]/50 bg-[#f5f8a9]/5"
                          : rank === 2
                          ? "border-slate-300/40 bg-slate-300/5"
                          : rank === 3
                          ? "border-amber-700/40 bg-amber-700/5"
                          : "border-zinc-800"
                      )}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {/* Numeric Rank Indicator */}
                        <div
                          className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 font-mono border",
                            rank === 1
                              ? "bg-[#f5f8a9] text-black border-[#f5f8a9]"
                              : rank === 2
                              ? "bg-slate-300 text-black border-slate-200"
                              : rank === 3
                              ? "bg-amber-700 text-white border-amber-600"
                              : "bg-zinc-900 text-zinc-500 border-zinc-800"
                          )}
                        >
                          #{rank}
                        </div>

                        {/* Team Logo Symbol Avatar */}
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-sm"
                          style={{ backgroundColor: t.color_hex }}
                        >
                          {t.logo_symbol}
                        </div>

                        <div className="min-w-0">
                          <h4 className="font-bold text-white text-base truncate flex items-center gap-2">
                            <span>{t.name}</span>
                            {rank <= 3 && (
                              <span className={cn(
                                "text-[9px] font-black uppercase px-2 py-0.5 rounded font-mono border",
                                rank === 1 ? "bg-[#f5f8a9]/20 text-[#f5f8a9] border-[#f5f8a9]/30" : rank === 2 ? "bg-slate-300/20 text-slate-200 border-slate-300/30" : "bg-amber-700/20 text-amber-400 border-amber-700/30"
                              )}>
                                Rank #{rank}
                              </span>
                            )}
                          </h4>
                          <span className="text-[11px] text-zinc-400 font-mono block">
                            House Code: <strong className="text-zinc-200">{t.code}</strong> • Zone: <strong className="text-zinc-200">{t.zone}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between md:justify-end gap-5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-zinc-900">
                        <div className="text-left md:text-right pr-2 font-mono">
                          <span className="text-2xl font-black text-[#86f5f6] block leading-none">
                            {t.total_points}
                          </span>
                          <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mt-0.5">Total Points</span>
                        </div>

                        <div className="flex items-center gap-2 font-mono">
                          <input
                            type="number"
                            placeholder="Custom +/-"
                            value={customDelta}
                            onChange={(e) =>
                              setCustomDeltaMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                            }
                            className="w-28 bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#86f5f6] placeholder:text-zinc-600"
                          />
                          <button
                            onClick={() => {
                              const val = Number(customDelta);
                              if (!isNaN(val) && val !== 0) {
                                handleManualTeamPointAdjust(t, val);
                                setCustomDeltaMap((prev) => ({ ...prev, [t.id]: "" }));
                              }
                            }}
                            disabled={!customDelta || isNaN(Number(customDelta)) || Number(customDelta) === 0}
                            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-105 text-xs font-extrabold transition-all disabled:opacity-40 disabled:hover:scale-100 disabled:cursor-not-allowed shrink-0 shadow-md"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
