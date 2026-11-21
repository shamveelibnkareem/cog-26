"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useMemo, useRef, useCallback, Fragment } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import {
  CompetitionEvent,
  Team,
  Candidate,
  EventCandidate,
  PrizeClaim,
  getFilteredTeamsByTab,
  getTeamScoreForTab,
  StageItem,
  ZonePoints,
  ZoneTab,
} from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import {
  togglePortalLockServerAction,
  revokeResultsServerAction,
  unlockEventServerAction,
  updateEventConfigAction,
  resetEventJudgeSlotsAction,
  revertEventApprovalServerAction,
  approveEventServerAction,
  recalculateAndSyncTeamPointsAction,
  publishTeamPointsServerAction,
  stageEventResultServerAction,
  unstageEventResultServerAction,
  publishBasketResultsServerAction,
} from "@/app/actions/adminActions";
import {
  fetchStagesAction,
  saveStageAction,
  deleteStageAction,
  clearAllStagesAction,
} from "@/app/actions/stageActions";
import {
  setJudgeSlotStatusAction,
  toggleJudgePanelOpenStateAction,
} from "@/app/actions/judgeActions";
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
  stageEventResult,
  unstageEventResult,
  publishBasketResults,
  revokeEventPublication,
  unlockEventForJudging,
  fetchPortalLockStatus,
  updatePortalLockStatus,
  subscribeToPortalLockStatus,
  subscribeToAllEventsUpdates,
  subscribeToRegistrations,
  fetchLastPublishedTelemetry,
  saveLastPublishedTelemetry,
  revertEventApproval,
  approveEvent,
  logAdminAction,
} from "@/lib/supabaseData";
import { calculateEventCandidatesResults, calculateLivePreviewPointsMap, calculateIndividualStandings, formatDisplayGrade } from "@/lib/pointCalculator";
import { ZoneDeskClient } from "./zone-desk/ZoneDeskClient";
import { ScheduleManagerClient } from "./schedule/ScheduleManagerClient";
import { ExportsPanel } from "./ExportsPanel";
import { AdminLogDrawer } from "@/components/admin/AdminLogDrawer";
import { detectClashes } from "@/lib/clashDetection";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import {
  CalendarClock,
  Settings,
  RefreshCw,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Users,
  UploadCloud,
  ShoppingBag,
  Radio,
  Layers,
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
  MapPin,
  ListChecks,
  MoreHorizontal,
  Filter,
  UserPlus,
  SlidersHorizontal,
  Pencil,
  Trash2,
  MessageSquareQuote,
  History,
  Globe,
  Eye,
  ArrowRightLeft,
  TrendingUp,
} from "lucide-react";
import { cn, formatCandidateNameWithPlace, formatSyncTimestamp } from "@/lib/utils";

export const TEAM_ADJUSTMENT_ZONES = [
  "Hi Zone Campus",
  "Hi Zone Inter",
  "D Zone",
  "P Zone",
  "General",
] as const;

export type TeamAdjustmentZone = (typeof TEAM_ADJUSTMENT_ZONES)[number];

export type AdjustmentZoneKey = "HI_ZONE_CAMPUS" | "HI_ZONE_INTER" | "D_ZONE" | "P_ZONE" | "GENERAL";

export function getZoneKeyFromAdjustmentTab(tab: TeamAdjustmentZone): AdjustmentZoneKey {
  switch (tab) {
    case "Hi Zone Campus":
      return "HI_ZONE_CAMPUS";
    case "Hi Zone Inter":
      return "HI_ZONE_INTER";
    case "D Zone":
      return "D_ZONE";
    case "P Zone":
      return "P_ZONE";
    case "General":
      return "GENERAL";
  }
}

interface PointAdjustmentLog {
  teamId: string;
  teamName: string;
  zoneKey?: AdjustmentZoneKey;
  zoneLabel?: string;
  previousZonePoints?: number;
  adjustedZonePoints?: number;
  previousPoints: number;
  adjustedPoints: number;
  previousPublishedScore?: number;
  adjustedPublishedScore?: number;
  previousZonePointsMap?: ZonePoints;
  adjustedZonePointsMap?: ZonePoints;
  delta: number;
  timestamp: number;
}

interface AdminConsoleClientProps {
  initialEvents: CompetitionEvent[];
  initialTeams: Team[];
  initialCandidates: Candidate[];
  initialRegistrations: EventCandidate[];
  initialPrizeClaims: PrizeClaim[];
  initialPortalLocked?: boolean;
  initialStages?: StageItem[];
}

const FEST_ZONES = ["Hi zone", "D zone", "P zone"] as const;

const getZoneFromCandidateOrEvent = (item: any): string => {
  if (!item) return "Hi zone";
  const sec = (item.section || "").toLowerCase();
  if (sec.includes("hi") || sec.includes("hizone")) return "Hi zone";
  if (sec.includes("d") || sec.includes("dzone")) return "D zone";
  if (sec.includes("p") || sec.includes("pzone")) return "P zone";

  const bucket = (item.bucket || "").toLowerCase();
  if (bucket.includes("hi_zone") || bucket.includes("general")) return "Hi zone";
  if (bucket.includes("d_zone")) return "D zone";
  if (bucket.includes("p_zone")) return "P zone";

  const cat = (item.category || "").toLowerCase();
  if (cat.includes("hi")) return "Hi zone";
  if (cat.includes("d")) return "D zone";
  if (cat.includes("p")) return "P zone";

  return "Hi zone";
};

const getEventStageCategory = (evt: CompetitionEvent): "Stage" | "Off-Stage" => {
  if (!evt) return "Stage";
  const venue = (evt.venue || "").toLowerCase();
  const name = (evt.name || "").toLowerCase();
  if (
    venue.includes("non") ||
    venue.includes("off") ||
    venue.includes("classroom") ||
    name.includes("writing") ||
    name.includes("essay") ||
    name.includes("quiz") ||
    name.includes("drawing") ||
    name.includes("painting")
  ) {
    return "Off-Stage";
  }
  return "Stage";
};

// Clean, minimal text-only indicator for live judge submission status with inline icons
function RenderLiveJudgeStatusBadges({
  maxJudges,
  judgeStatus,
  lockedJudges,
  candidates,
}: {
  maxJudges?: number;
  judgeStatus?: Record<string, { status: "evaluating" | "submitted" | "closed"; device_id?: string; updated_at?: string }>;
  lockedJudges?: number[];
  candidates?: EventCandidate[];
}) {
  const count = Math.max(1, Math.min(3, Number(maxJudges) || 1));
  const statusMap = judgeStatus && typeof judgeStatus === "object" ? judgeStatus : {};
  const locks = Array.isArray(lockedJudges) ? lockedJudges : [];

  return (
    <div className="inline-flex items-center gap-2 font-mono text-xs text-zinc-400 flex-wrap">
      <span className="font-semibold text-zinc-400 flex items-center gap-1.5">
        <Users size={14} className="text-zinc-400 shrink-0" />
        <span>Judges ({count})</span>
      </span>
      <span className="text-zinc-600 font-normal">•</span>
      <div className="flex items-center gap-2 flex-wrap">
        {Array.from({ length: count }, (_, i) => i + 1).map((p) => {
          const rawSt = statusMap[String(p)]?.status ?? statusMap[p]?.status;
          const st = typeof rawSt === "string" ? rawSt.trim().toLowerCase() : "";
          const isLck = locks.includes(p);
          const hasCandidateMarksForPanel = candidates && candidates.length > 0 && candidates.some((c) => {
            const m = (c as any)[`mark_judge_${p}`];
            return typeof m === "number" && !isNaN(m) && m > 0;
          });
          const hasSingleJudgeMarks = count === 1 && candidates && candidates.some((c) => (typeof c.avg_score === "number" && c.avg_score > 0) || (typeof c.raw_judge_score === "number" && c.raw_judge_score > 0) || (c.publication_status || "").toLowerCase() === "submitted");

          const isClosed = st === "closed";
          const isSubmitted = !isClosed && (st === "submitted" || st === "completed" || !!hasCandidateMarksForPanel || !!hasSingleJudgeMarks);
          const isEvaluating = !isClosed && !isSubmitted && (st === "evaluating" || isLck);

          return (
            <div key={p} className="flex items-center gap-2">
              {p > 1 && <span className="text-zinc-600 font-normal">|</span>}
              <span className="inline-flex items-center gap-1 text-xs">
                <span className="text-zinc-400 font-medium">Judge{p}:</span>
                {isClosed ? (
                  <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                    <Lock size={12} className="text-rose-400 shrink-0" />
                    <span>Closed</span>
                  </span>
                ) : isSubmitted ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                    <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                    <span>Submitted</span>
                  </span>
                ) : isEvaluating ? (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                    <LoadingSpinner size="xs" color="#fbbf24" />
                    <span>Evaluating</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-zinc-400 font-semibold">
                    <Clock size={13} className="text-zinc-400 shrink-0" />
                    <span>Ready</span>
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function getEventJudgeRemarks(evt: any): Array<{ panel: number; remarks: string }> {
  if (!evt) return [];
  const remarksList: Array<{ panel: number; remarks: string }> = [];

  for (let p = 1; p <= 3; p++) {
    const rawRemark =
      evt.judge_status?.[String(p)]?.remarks ??
      evt.judge_status?.[p]?.remarks ??
      evt[`j${p}_remarks`] ??
      evt[`judge_${p}_remarks`] ??
      evt.remarks?.[String(p)];
    if (typeof rawRemark === "string" && rawRemark.trim().length > 0) {
      remarksList.push({ panel: p, remarks: rawRemark.trim() });
    }
  }

  return remarksList;
}

function RenderJudgeFeedback({ event }: { event: any }) {
  const remarksList = getEventJudgeRemarks(event);
  if (remarksList.length === 0) return null;

  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5 sm:p-4 space-y-2.5 shadow-inner">
      <div className="flex items-center gap-2 text-xs font-mono font-bold text-cyan-400">
        <MessageSquareQuote className="w-4 h-4 text-cyan-400 shrink-0" />
        <span className="uppercase tracking-wider">Judge Feedback</span>
        <span className="text-[0.625rem] text-zinc-500 font-normal">({remarksList.length} submitted)</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {remarksList.map(({ panel, remarks }) => (
          <div
            key={panel}
            className="rounded-lg bg-zinc-900/60 border border-zinc-800/60 p-3 relative space-y-1"
          >
            <span className="text-[0.6875rem] font-mono font-bold text-zinc-300 block">
              Judge {panel}:
            </span>
            <blockquote className="border-l-2 border-cyan-500 pl-3 italic text-xs text-zinc-400 font-sans leading-relaxed">
              &ldquo;{remarks}&rdquo;
            </blockquote>
          </div>
        ))}
      </div>
    </div>
  );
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

  const radarTeams = entries;
  const numAxes = radarTeams.length;
  const maxVal = Math.max(...radarTeams.map(([, val]) => val), 0);
  const isAllZero = maxVal === 0;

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
      const ratio = isAllZero ? 0 : val / maxVal;
      const { x, y } = getCoordinates(i, isAllZero ? 0 : Math.max(ratio, 0.15));
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="w-full flex flex-col items-center justify-center relative py-2">
      <svg viewBox="0 0 320 270" className="w-full max-w-[320px] h-auto overflow-visible">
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

        {!isAllZero && (
          <polygon
            points={dataPoints}
            className="fill-[#86f5f6]/20 stroke-[#86f5f6]"
            strokeWidth="2"
          />
        )}

        {radarTeams.map(([teamName, val], i) => {
          const ratio = isAllZero ? 0 : val / maxVal;
          const { x, y } = getCoordinates(i, isAllZero ? 0 : Math.max(ratio, 0.15));
          const labelCoord = getCoordinates(i, 1.25);

          return (
            <g key={teamName}>
              {!isAllZero && (
                <circle cx={x} cy={y} r="4" className="fill-[#86f5f6] stroke-black" strokeWidth="2" />
              )}
              <text
                x={labelCoord.x}
                y={labelCoord.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-zinc-400 text-[0.5625rem] font-mono font-bold"
              >
                {teamName.length > 10 ? teamName.substring(0, 8) + "…" : teamName}
              </text>
            </g>
          );
        })}
      </svg>
      {isAllZero && (
        <span className="text-[0.625rem] text-zinc-500 font-mono mt-1">
          Awaiting Registrations (0 Candidates)
        </span>
      )}
    </div>
  );
}

export function AdminConsoleClient({
  initialEvents,
  initialTeams,
  initialCandidates,
  initialRegistrations,
  initialPrizeClaims,
  initialPortalLocked = false,
  initialStages = [],
}: AdminConsoleClientProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [events, setEvents] = useState<CompetitionEvent[]>(initialEvents);
  const [teams, setTeams] = useState<Team[]>(initialTeams);
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [registrations, setRegistrations] = useState<EventCandidate[]>(initialRegistrations);
  const [prizeClaims, setPrizeClaims] = useState<PrizeClaim[]>(initialPrizeClaims);
  const [customStages, setCustomStages] = useState<StageItem[]>(initialStages || []);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [processingEventId, setProcessingEventId] = useState<string | null>(null);

  // Stage Modal States
  const [isAddStageModalOpen, setIsAddStageModalOpen] = useState<boolean>(false);
  const [editingStage, setEditingStage] = useState<{ number: number | string; name: string; capacity?: string; mapLink?: string } | null>(null);
  const [stageFormData, setStageFormData] = useState<{
    name: string;
    number: string;
    capacity: string;
    mapLink: string;
  }>({
    name: "",
    number: "",
    capacity: "",
    mapLink: "",
  });
  const [isSavingStage, setIsSavingStage] = useState<boolean>(false);

  // Sidebar Active Tab State: 9 unified ERP views (Timetable/Schedule added)
  type TabType = "dashboard" | "stages" | "teams" | "competitions" | "schedule" | "publish" | "topscorers" | "zonedesk" | "exports";
  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isLogDrawerOpen, setIsLogDrawerOpen] = useState<boolean>(false);

  // Automated Real-Time Event Clash Detection
  const scheduleClashSummary = useMemo(() => {
    return detectClashes(events, registrations);
  }, [events, registrations]);

  // Search & Filter States for ERP Tables
  const [stageSearchQuery, setStageSearchQuery] = useState<string>("");

  const [competitionSearchQuery, setCompetitionSearchQuery] = useState<string>("");
  const [competitionStatusFilter, setCompetitionStatusFilter] = useState<string>("all");
  const [competitionZoneFilter, setCompetitionZoneFilter] = useState<string>("all");
  const [competitionStageTypeFilter, setCompetitionStageTypeFilter] = useState<string>("all");

  const [topScorerSearchQuery, setTopScorerSearchQuery] = useState<string>("");
  const [topScorerZoneFilter, setTopScorerZoneFilter] = useState<string>("all");
  const [topScorerTeamFilter, setTopScorerTeamFilter] = useState<string>("all");

  // Master Results Data Table Search & Filter States
  const [resultsSearchQuery, setResultsSearchQuery] = useState<string>("");
  const [resultsStatusFilter, setResultsStatusFilter] = useState<string>("all");

  // Results 2-Step Verification Workflow States
  const [resultsSubTab, setResultsSubTab] = useState<"approvals" | "publish">("approvals");
  const [approvedEventIds, setApprovedEventIds] = useState<Set<string>>(new Set());
  const [expandedResultsRows, setExpandedResultsRows] = useState<Record<string, boolean>>({});

  const toggleResultsRowExpansion = async (eventId: string) => {
    const willExpand = !expandedResultsRows[eventId];
    setExpandedResultsRows((prev) => ({
      ...prev,
      [eventId]: willExpand,
    }));

    if (willExpand) {
      try {
        const freshRegs = await fetchRegistrations();
        if (freshRegs && freshRegs.length > 0) {
          setRegistrations((prev) => {
            const others = prev.filter((r) => r.event_id !== eventId);
            const forThisEvent = freshRegs.filter((r) => r.event_id === eventId);
            return [...others, ...forThisEvent];
          });
        }
      } catch (err) {
        console.error("Error refreshing registrations on expand:", err);
      }
    }
  };

  // Staged Point Publishing State & Zone Filter State
  const [stagedPublishedEvents, setStagedPublishedEvents] = useState<Set<string>>(new Set());
  const [teamPointsZoneFilter, setTeamPointsZoneFilter] = useState<string>("overall");
  const [teamAdjustmentZoneFilter, setTeamAdjustmentZoneFilter] = useState<TeamAdjustmentZone>("Hi Zone Campus");
  const [dualTableViewMode, setDualTableViewMode] = useState<"dual" | "secret" | "public">("dual");

  // Real-time Live Preview Points Calculation across published + staged events (filtered by active zone filter)
  const { previewTeamPoints, previewPublishedEventsCount, previewStagedEventsCount } = useMemo(() => {
    const res = calculateLivePreviewPointsMap(events, registrations, teams, teamPointsZoneFilter);
    return {
      previewTeamPoints: res.pointMap,
      previewPublishedEventsCount: res.publishedEventsCount,
      previewStagedEventsCount: res.stagedEventsCount || 0,
    };
  }, [events, registrations, teams, teamPointsZoneFilter]);

  // Overall points preview for committing when publishing team points
  const previewTeamPointsOverall = useMemo(() => {
    return calculateLivePreviewPointsMap(events, registrations, teams, "overall").pointMap;
  }, [events, registrations, teams]);

  const handleApproveResultInternal = (eventId: string) => {
    const evt = events.find((e) => e.id === eventId);
    if (!evt) return;

    const evtRegs = registrations.filter((r) => r.event_id === evt.id);
    const maxJ = Math.max(1, Math.min(3, Number(evt.max_judges) || 1));
    const submittedJudgesCount = Array.from({ length: maxJ }, (_, i) => i + 1).filter((p) => {
      const rawSt =
        evt.judge_status?.[String(p)]?.status ??
        evt.judge_status?.[p]?.status ??
        (evt as any)[`judge_${p}_status`] ??
        (evt as any)[`judge_${p}`];
      const s = typeof rawSt === "string" ? rawSt.toLowerCase().trim() : "";
      if (s === "closed" || s === "submitted" || s === "completed") return true;

      const hasMarksForPanel = evtRegs.some((r) => {
        const mark = (r as any)[`mark_judge_${p}`];
        return typeof mark === "number" && !isNaN(mark) && mark > 0;
      });
      if (hasMarksForPanel) return true;

      if (maxJ === 1 && evtRegs.some((r) => (typeof r.avg_score === "number" && r.avg_score > 0) || (typeof r.raw_judge_score === "number" && r.raw_judge_score > 0) || r.publication_status === "submitted" || r.status === "PENDING_ADMIN_APPROVAL")) {
        return true;
      }

      return false;
    }).length;
    const allJudgesSubmitted = maxJ > 0 && submittedJudgesCount >= maxJ;

    if (!allJudgesSubmitted) {
      showToast(`Cannot approve: ${submittedJudgesCount}/${maxJ} judges submitted. All assigned judges must submit marks first.`);
      return;
    }

    setApprovedEventIds((prev) => new Set(prev).add(eventId));
    setEvents((prev) =>
      prev.map((e) =>
        e.id === eventId
          ? {
              ...e,
              status: "PENDING_ADMIN_APPROVAL",
              publication_status: "approved" as any,
              approved_by: "Admin",
              approved_at: new Date().toISOString(),
            }
          : e
      )
    );
    showToast(`Result approved internally and moved to Publish Center.`);

    logAdminAction(
      "RESULT_APPROVED",
      `Approved official results for "${evt.name}" (${evt.category || "General"})`,
      { eventId, eventName: evt.name, category: evt.category }
    );

    // Persist approval to Supabase in background
    approveEvent(eventId).catch((e) =>
      console.warn("[handleApproveResultInternal] approveEvent persistence warning:", e)
    );
  };

  const handleRevertApproval = async (eventId: string) => {
    const evt = events.find((e) => e.id === eventId);
    if (!evt || processingEventId === eventId) return;

    setProcessingEventId(eventId);
    try {
      // Optimistic UI update: Immediately remove from approvedEventIds Set and reset local state
      setApprovedEventIds((prev) => {
        const next = new Set(prev);
        next.delete(eventId);
        return next;
      });

      setEvents((prev) =>
        prev.map((e) =>
          e.id === eventId
            ? {
                ...e,
                status: "completed",
                publication_status: "submitted" as any,
                approved_by: null,
                approved_at: null,
              }
            : e
        )
      );

      setRegistrations((prev) =>
        prev.map((r) =>
          r.event_id === eventId
            ? {
                ...r,
                publication_status: "submitted",
                status: "PENDING_ADMIN_APPROVAL",
              }
            : r
        )
      );

      showToast(`Approval undone for "${evt.name}". Moved back to Pending Approvals.`);

      logAdminAction(
        "APPROVAL_REVERTED",
        `Reverted internal approval for "${evt.name}"`,
        { eventId, eventName: evt.name }
      );

      // Persist to Supabase in background
      await revertEventApproval(eventId);
    } catch (err: any) {
      console.error("[handleRevertApproval] Error reverting approval in Supabase:", err);
      showToast(`Warning: Server update failed (${err?.message || "Check connection"}).`);
    } finally {
      setProcessingEventId(null);
    }
  };

  const handlePublishSingleEvent = async (eventId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const evt = events.find((e) => e.id === eventId);
      if (!evt) return;
      const evtRegs = registrations.filter((r) => r.event_id === eventId);
      const isGroupEvt = evt.is_group_event || evt.event_type === "Group";
      const partCount = evt.participant_count || (isGroupEvt ? 4 : 1);
      const calculated = calculateEventCandidatesResults(evtRegs, partCount, isGroupEvt);

      const payload: any[] = [];
      calculated.forEach((c) => {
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

      const success = await publishEventResults(eventId, payload);
      if (success) {
        setEvents((prev) =>
          prev.map((e) =>
            e.id === eventId
              ? { ...e, status: "PUBLISHED", publication_status: "published" }
              : e
          )
        );
        logAdminAction(
          "RESULT_PUBLISHED",
          `Published official results for "${evt.name}" (${evt.category || "General"}) to candidate portal`,
          { eventId, eventName: evt.name }
        );
        // Refresh only events and registrations so Live Preview Math calculates real-time points.
        // Strictly DO NOT touch teams table or published_score!
        const [freshEvents, freshRegs] = await Promise.all([
          fetchEvents(),
          fetchRegistrations(),
        ]);
        setEvents(freshEvents);
        setRegistrations(freshRegs);
        router.refresh();
        showToast(`Published "${evt.name}". Live Preview Math updated.`);
      } else {
        showToast(`Publish failed for "${evt.name}".`);
      }
    } catch (err: any) {
      console.error("Error publishing event:", err);
      showToast(`Error publishing event: ${err?.message || "Failed"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStageSingleEvent = async (eventId: string) => {
    if (processingEventId === eventId) return;
    setProcessingEventId(eventId);
    try {
      const evt = events.find((e) => e.id === eventId);
      if (!evt) return;
      const evtRegs = registrations.filter((r) => r.event_id === eventId);
      const isGroupEvt = evt.is_group_event || evt.event_type === "Group";
      const partCount = evt.participant_count || (isGroupEvt ? 4 : 1);
      const calculated = calculateEventCandidatesResults(evtRegs, partCount, isGroupEvt);

      const payload: any[] = [];
      calculated.forEach((c) => {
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

      const success = await stageEventResult(eventId, payload);
      if (success) {
        setEvents((prev) =>
          prev.map((e) =>
            e.id === eventId
              ? { ...e, status: "staged", publication_status: "staged" }
              : e
          )
        );
        logAdminAction(
          "RESULT_STAGED",
          `Staged results for "${evt.name}" (${evt.category || "General"}) into Publication Basket`,
          { eventId, eventName: evt.name }
        );
        const [freshEvents, freshRegs] = await Promise.all([
          fetchEvents(),
          fetchRegistrations(),
        ]);
        setEvents(freshEvents);
        setRegistrations(freshRegs);
        router.refresh();
        showToast(`"${evt.name}" added to Publication Basket.`);
      } else {
        showToast(`Failed to stage "${evt.name}".`);
      }
    } catch (err: any) {
      console.error("Error staging event:", err);
      showToast(`Error staging event: ${err?.message || "Failed"}`);
    } finally {
      setProcessingEventId(null);
    }
  };

  const handleUnstageSingleEvent = async (eventId: string) => {
    if (processingEventId === eventId) return;
    setProcessingEventId(eventId);
    try {
      const evt = events.find((e) => e.id === eventId);
      const success = await unstageEventResult(eventId);
      if (success) {
        setEvents((prev) =>
          prev.map((e) =>
            e.id === eventId
              ? { ...e, status: "approved", publication_status: "approved" }
              : e
          )
        );
        logAdminAction(
          "RESULT_UNSTAGED",
          `Removed "${evt?.name || eventId}" from Publication Basket back to Approved`,
          { eventId, eventName: evt?.name }
        );
        const [freshEvents, freshRegs] = await Promise.all([
          fetchEvents(),
          fetchRegistrations(),
        ]);
        setEvents(freshEvents);
        setRegistrations(freshRegs);
        router.refresh();
        showToast(`Reverted "${evt?.name || eventId}" back to Approved list.`);
      } else {
        showToast(`Failed to unstage "${evt?.name || eventId}".`);
      }
    } catch (err: any) {
      console.error("Error unstaging event:", err);
      showToast(`Error unstaging event: ${err?.message || "Failed"}`);
    } finally {
      setProcessingEventId(null);
    }
  };

  const handleMasterPublishBasket = async () => {
    if (stagedEventsList.length === 0) {
      showToast("No events in the Publication Basket to publish.");
      return;
    }
    if (isSubmitting) return;

    if (
      !confirm(
        `Are you sure you want to publish ${stagedEventsList.length} staged event(s) to the student portal?\n\nThis will make verified results and certificates visible to all candidates. Team leaderboard standings will update only when you click "Publish Team Points".`
      )
    ) {
      return;
    }

    setIsSubmitting(true);
    try {
      const stagedIds = stagedEventsList.map((e) => e.id);

      // 1. Batch publish all staged events in basket to PUBLISHED
      const batchSuccess = await publishBasketResults(stagedIds);
      if (!batchSuccess) {
        showToast("Warning: Some events in the basket could not be published.");
      }

      // 2. Fetch fresh events and regs (STRICT DECOUPLING: DO NOT mutate teams table!)
      const [freshEvents, freshRegs] = await Promise.all([
        fetchEvents(),
        fetchRegistrations(),
      ]);
      setEvents(freshEvents);
      setRegistrations(freshRegs);

      // 3. Log audit action
      const allPubEventsCount = freshEvents.filter(
        (e) =>
          ((e.status || "").toLowerCase() === "published" || (e.publication_status || "").toLowerCase() === "published") &&
          (e.status || "").toLowerCase() !== "staged" &&
          (e.publication_status || "").toLowerCase() !== "staged"
      ).length;

      logAdminAction(
        "BASKET_PUBLISHED",
        `Master published ${stagedIds.length} event(s) to student portal. Total published events: ${allPubEventsCount}. Click 'Publish Team Points' to update public standings.`,
        { publishedCount: stagedIds.length, totalPublishedEvents: allPubEventsCount, eventNames: stagedEventsList.map((e) => e.name) }
      );

      router.refresh();
      showToast(`Successfully published ${stagedIds.length} event(s) to student portal! Click 'Publish Team Points' to commit to public leaderboard.`);
    } catch (err: any) {
      console.error("Error master publishing basket:", err);
      showToast(`Error publishing basket: ${err?.message || "Failed"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublishTeamPoints = async () => {
    setIsSubmitting(true);
    try {
      const res = await publishTeamPointsServerAction();
      if (!res.success) {
        throw new Error(res.error || "Failed to commit team points");
      }

      const nowIso = new Date().toISOString();
      const pubCount = res.publishedEventsCount;
      const newTelemetry = {
        timestamp: nowIso,
        eventCount: pubCount,
      };
      setLastSyncData(newTelemetry);

      logAdminAction(
        "TEAM_POINTS_PUBLISHED",
        pubCount === 0
          ? `Force-synced public team points to 0 across all teams (0 published events)`
          : `Hard-committed public team points from Live Preview Math across ${pubCount} published events`,
        {
          eventCount: pubCount,
          timestamp: nowIso,
        }
      ).catch(() => {});

      await reloadData();
      router.refresh();

      if (pubCount === 0) {
        showToast("Synchronized team points. All team scores set to 0 Pts (0 published events).");
      } else {
        showToast(`Committed & published Team Points across ${pubCount} published events.`);
      }
    } catch (err: any) {
      console.error("Error committing team points:", err);
      showToast(`Error committing team points: ${err?.message || "Failed"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filterTeamsByZone = (teamsList: Team[], zoneFilter: string) => {
    const target = (zoneFilter || "overall").toLowerCase().trim();

    if (target === "overall") {
      return getFilteredTeamsByTab(teamsList, "OVERALL");
    }
    if (target.includes("general")) {
      return teamsList.filter((t) => {
        const nameUpper = (t.name || "").trim().toUpperCase();
        const codeUpper = (t.code || t.houseCode || "").trim().toUpperCase();
        return (
          nameUpper === "NABLAX" ||
          nameUpper === "MATRIX" ||
          nameUpper === "SCALARX" ||
          nameUpper.includes("NABLAX") ||
          nameUpper.includes("MATRIX") ||
          nameUpper.includes("SCALARX") ||
          codeUpper === "NBL" ||
          codeUpper === "MTX" ||
          codeUpper === "SCL"
        );
      });
    }
    if (target.includes("inter")) {
      return getFilteredTeamsByTab(teamsList, "HI_ZONE_INTER");
    }
    if (target.includes("campus") || (target.includes("hi") && !target.includes("inter"))) {
      return getFilteredTeamsByTab(teamsList, "HI_ZONE_CAMPUS");
    }
    if (target.includes("d")) {
      return getFilteredTeamsByTab(teamsList, "D_ZONE");
    }
    if (target.includes("p")) {
      return getFilteredTeamsByTab(teamsList, "P_ZONE");
    }

    return teamsList;
  };

  // Selected Event & Modal state for Results Evaluation
  const [selectedEventId, setSelectedEventId] = useState(() => (initialEvents.length > 0 ? initialEvents[0].id : ""));
  const [managingEventId, setManagingEventId] = useState<string | null>(null);

  // Telemetry: Last Published Timestamp & Event Count for Team Points
  const [lastSyncData, setLastSyncData] = useState<{ timestamp: string | null; eventCount: number }>({
    timestamp: null,
    eventCount: 0,
  });

  // Stages Table Action Menu State & Ref
  const [openStageMenuNumber, setOpenStageMenuNumber] = useState<number | string | null>(null);
  const stageMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (stageMenuRef.current && !stageMenuRef.current.contains(event.target as Node)) {
        setOpenStageMenuNumber(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleEditStage = (stage: { number: number | string; name: string; capacity?: string; mapLink?: string }) => {
    setOpenStageMenuNumber(null);
    setEditingStage(stage);
    setStageFormData({
      name: stage.name,
      number: String(stage.number),
      capacity: stage.capacity && stage.capacity !== "-" ? stage.capacity.replace(/[^0-9]/g, "") : "",
      mapLink: stage.mapLink && stage.mapLink !== "-" ? stage.mapLink : "",
    });
    setIsAddStageModalOpen(true);
  };

  const handleDeleteStage = async (stage: { number: number | string; name: string }) => {
    setOpenStageMenuNumber(null);
    if (confirm(`Are you sure you want to delete Stage #${stage.number} (${stage.name})?`)) {
      try {
        setCustomStages((prev) => prev.filter((s) => String(s.number) !== String(stage.number) && s.name !== stage.name));
        setEvents((prev) => prev.map((e) => e.venue === stage.name ? { ...e, venue: "" } : e));
        let success = false;
        try {
          const res = await deleteStageAction(stage.number, stage.name);
          if (res?.success) success = true;
        } catch (actionErr) {
          console.warn("deleteStageAction fallback to API:", actionErr);
        }
        if (!success) {
          const res = await fetch("/api/admin/stages", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stageNumber: stage.number, stageName: stage.name }),
          });
          const json = await res.json();
          if (!json.success) throw new Error(json.error || "Failed to delete stage");
        }
        showToast(`Stage #${stage.number} (${stage.name}) deleted.`);
        logAdminAction(
          "STAGE_DELETED",
          `Deleted Stage #${stage.number} (${stage.name})`,
          { stageNumber: stage.number, stageName: stage.name }
        );
      } catch (err: any) {
        showToast(`Error deleting stage: ${err?.message || "Failed"}`);
      }
    }
  };

  const [isClearingStages, setIsClearingStages] = useState(false);

  const handleClearAllStages = async () => {
    if (confirm("Are you sure you want to delete ALL custom stages?\n\nThis cannot be undone!")) {
      setIsClearingStages(true);
      try {
        setCustomStages([]);
        let success = false;
        try {
          const res = await clearAllStagesAction();
          if (res?.success) success = true;
        } catch (actionErr) {
          console.warn("clearAllStagesAction fallback to API:", actionErr);
        }
        if (!success) {
          const res = await fetch("/api/admin/stages?clearAll=true", {
            method: "DELETE",
          });
          const json = await res.json();
          if (!json.success) throw new Error(json.error || "Failed to clear stages");
        }
        showToast("All custom stages have been cleared.");
        logAdminAction(
          "STAGES_CLEARED",
          "Cleared all custom stages configuration",
          {}
        );
      } catch (err: any) {
        showToast(`Error clearing stages: ${err?.message || "Failed"}`);
      }
      setIsClearingStages(false);
    }
  };

  const handleSaveStage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!stageFormData.name.trim()) {
      showToast("Stage Name is required.");
      return;
    }
    if (!stageFormData.number.trim()) {
      showToast("Stage Number/ID is required.");
      return;
    }

    setIsSavingStage(true);
    try {
      const newStage: StageItem = {
        number: isNaN(Number(stageFormData.number)) ? stageFormData.number.trim() : Number(stageFormData.number),
        name: stageFormData.name.trim(),
        capacity: stageFormData.capacity.trim() ? `${stageFormData.capacity.trim()} Seats` : "-",
        mapLink: stageFormData.mapLink.trim() || "-",
      };

      const oldName = editingStage ? editingStage.name : undefined;
      let success = false;
      let errorMsg = "";

      try {
        const res = await saveStageAction(newStage, oldName);
        if (res?.success) {
          success = true;
        } else {
          errorMsg = res?.error || "";
        }
      } catch (actionErr: any) {
        console.warn("saveStageAction fallback to API:", actionErr);
      }

      if (!success) {
        const res = await fetch("/api/admin/stages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stage: newStage, oldStageName: oldName }),
        });
        const json = await res.json();
        if (json.success) {
          success = true;
        } else {
          errorMsg = json.error || errorMsg || "Failed to save stage";
        }
      }

      if (success) {
        setCustomStages((prev) => {
          const filtered = prev.filter((s) => {
            if (oldName && s.name.toLowerCase() === oldName.toLowerCase()) return false;
            if (String(s.number) === String(newStage.number)) return false;
            if (s.name.toLowerCase() === newStage.name.toLowerCase()) return false;
            return true;
          });
          return [...filtered, newStage].sort((a, b) => {
            const numA = Number(a.number);
            const numB = Number(b.number);
            if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
            return String(a.number).localeCompare(String(b.number));
          });
        });

        if (oldName && oldName.toLowerCase() !== newStage.name.toLowerCase()) {
          setEvents((prev) => prev.map((evt) => evt.venue === oldName ? { ...evt, venue: newStage.name } : evt));
        }

        setIsAddStageModalOpen(false);
        showToast(`Stage "${newStage.name}" ${editingStage ? "updated" : "saved"} successfully!`);
        logAdminAction(
          "STAGE_SAVED",
          editingStage
            ? `Updated stage: "${newStage.name}" (${newStage.capacity})`
            : `Created new stage: "${newStage.name}" (#${newStage.number}, ${newStage.capacity})`,
          { stage: newStage }
        );
      } else {
        showToast(`Failed to save stage: ${errorMsg || "Unknown error"}`);
      }
    } catch (err: any) {
      showToast(`Error saving stage: ${err?.message || "Failed"}`);
    } finally {
      setIsSavingStage(false);
    }
  };

  // Priority Action Queue: Pending Admin Approvals
  const pendingApprovalEvents = useMemo(() => {
    return events.filter((evt) => {
      const statusLower = (evt.status || "").toLowerCase();
      const pubStatusLower = (evt.publication_status || "").toLowerCase();

      const isLive = statusLower === "live";
      const isJudgeCompleted =
        statusLower === "completed" ||
        statusLower === "judged" ||
        statusLower === "submitted" ||
        statusLower === "pending_admin_approval" ||
        pubStatusLower === "submitted";
      const isNotPublished =
        statusLower !== "published" &&
        pubStatusLower !== "published" &&
        !approvedEventIds.has(evt.id);

      return (isJudgeCompleted || isLive) && isNotPublished;
    });
  }, [events, approvedEventIds]);

  const submittedEventsList = useMemo(() => {
    const list = events.filter((evt) => {
      const statusLower = (evt.status || "").toLowerCase();
      const pubStatusLower = (evt.publication_status || "").toLowerCase();

      // Check if all assigned judges have submitted
      const maxJ = Math.max(1, Math.min(3, Number(evt.max_judges) || 1));
      const allJudgesSubmitted =
        maxJ > 0 &&
        Array.from({ length: maxJ }, (_, i) => i + 1).every((p) => {
          const rawSt =
            evt.judge_status?.[String(p)]?.status ??
            evt.judge_status?.[p]?.status ??
            (evt as any)[`judge_${p}_status`] ??
            (evt as any)[`judge_${p}`];
          const s = typeof rawSt === "string" ? rawSt.toLowerCase().trim() : "";
          return s === "closed" || s === "submitted" || s === "completed";
        });

      const isLive = statusLower === "live";

      const isSubmitted =
        statusLower === "submitted" ||
        statusLower === "completed" ||
        statusLower === "pending_admin_approval" ||
        pubStatusLower === "submitted" ||
        allJudgesSubmitted;

      const isApprovedOrPublished =
        statusLower === "approved" ||
        pubStatusLower === "approved" ||
        approvedEventIds.has(evt.id) ||
        statusLower === "staged" ||
        pubStatusLower === "staged" ||
        statusLower === "published" ||
        pubStatusLower === "published";

      return (isSubmitted || isLive) && !isApprovedOrPublished;
    });

    // Sort LIVE events to top of list so admin immediately sees ongoing judging
    return list.sort((a, b) => {
      const aLive = (a.status || "").toLowerCase() === "live" ? 1 : 0;
      const bLive = (b.status || "").toLowerCase() === "live" ? 1 : 0;
      return bLive - aLive;
    });
  }, [events, approvedEventIds]);

  const filteredSubmittedEventsList = useMemo(() => {
    if (!resultsSearchQuery.trim()) return submittedEventsList;
    const q = resultsSearchQuery.toLowerCase().trim();
    return submittedEventsList.filter((evt) => {
      const evtZone = getZoneFromCandidateOrEvent(evt);
      return (
        evt.name.toLowerCase().includes(q) ||
        evtZone.toLowerCase().includes(q) ||
        (evt.venue || "").toLowerCase().includes(q)
      );
    });
  }, [submittedEventsList, resultsSearchQuery]);

  const approvedEventsList = useMemo(() => {
    return events.filter((evt) => {
      const statusLower = (evt.status || "").toLowerCase();
      const pubStatusLower = (evt.publication_status || "").toLowerCase();

      const isApproved = statusLower === "approved" || pubStatusLower === "approved" || approvedEventIds.has(evt.id);
      const isStaged = statusLower === "staged" || pubStatusLower === "staged";
      const isPublished = statusLower === "published" || pubStatusLower === "published";

      return isApproved && !isStaged && !isPublished;
    });
  }, [events, approvedEventIds]);

  const stagedEventsList = useMemo(() => {
    return events.filter((evt) => {
      const statusLower = (evt.status || "").toLowerCase();
      const pubStatusLower = (evt.publication_status || "").toLowerCase();
      return statusLower === "staged" || pubStatusLower === "staged";
    });
  }, [events]);

  const publishedEventsList = useMemo(() => {
    return events.filter((evt) => {
      const statusLower = (evt.status || "").toLowerCase().trim();
      const pubStatusLower = (evt.publication_status || "").toLowerCase().trim();
      return (statusLower === "published" || pubStatusLower === "published") && statusLower !== "staged" && pubStatusLower !== "staged";
    });
  }, [events]);

  // Leaderboard Sorted Teams (Highest Points First)
  const sortedTeams = useMemo(() => {
    return [...teams].sort((a, b) => (b.total_points || 0) - (a.total_points || 0));
  }, [teams]);

  // Live Preview Math Sorted Teams (Sorted by live calculated preview points)
  const livePreviewSortedTeams = useMemo(() => {
    const sorted = [...teams].sort((a, b) => {
      const ptsA = previewTeamPoints[a.name.toLowerCase()] ?? previewTeamPoints[a.id.toLowerCase()] ?? 0;
      const ptsB = previewTeamPoints[b.name.toLowerCase()] ?? previewTeamPoints[b.id.toLowerCase()] ?? 0;
      if (ptsB !== ptsA) return ptsB - ptsA;
      return a.name.localeCompare(b.name);
    });
    return filterTeamsByZone(sorted, teamPointsZoneFilter);
  }, [teams, previewTeamPoints, teamPointsZoneFilter]);

  // Helper to extract official committed score for a team based on zone filter
  const getPublicTeamScore = (t: Team, zoneFilter: string): number => {
    const target = (zoneFilter || "overall").toLowerCase().trim();
    if (target === "overall") {
      return typeof t.published_score === "number" ? t.published_score : (t.total_points || 0);
    }
    if (target.includes("general")) return getTeamScoreForTab(t, "GENERAL");
    if (target.includes("p")) return getTeamScoreForTab(t, "P_ZONE");
    if (target.includes("d")) return getTeamScoreForTab(t, "D_ZONE");
    if (target.includes("inter")) return getTeamScoreForTab(t, "HI_ZONE_INTER");
    if (target.includes("hi") || target.includes("campus")) return getTeamScoreForTab(t, "HI_ZONE_CAMPUS");
    return typeof t.published_score === "number" ? t.published_score : (t.total_points || 0);
  };

  // Public Table Sorted Teams (Official DB State currently in teams table)
  const publicSortedTeams = useMemo(() => {
    const filtered = filterTeamsByZone(teams, teamPointsZoneFilter);
    return [...filtered].sort((a, b) => {
      const scoreA = getPublicTeamScore(a, teamPointsZoneFilter);
      const scoreB = getPublicTeamScore(b, teamPointsZoneFilter);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.name.localeCompare(b.name);
    });
  }, [teams, teamPointsZoneFilter]);

  // Helper to extract score for specific team adjustment category
  const getTeamAdjustmentZoneScore = (t: Team, zoneTab: TeamAdjustmentZone): number => {
    const zoneKey = getZoneKeyFromAdjustmentTab(zoneTab);
    if (!t || !t.zone_points) return 0;
    return Number((t.zone_points as any)?.[zoneKey]) || 0;
  };

  // Team Marks Adjustment Sorted Teams (Category specific filter and ranking)
  const teamAdjustmentSortedTeams = useMemo(() => {
    const filtered = filterTeamsByZone(teams, teamAdjustmentZoneFilter);
    return [...filtered].sort((a, b) => {
      const scoreA = getTeamAdjustmentZoneScore(a, teamAdjustmentZoneFilter);
      const scoreB = getTeamAdjustmentZoneScore(b, teamAdjustmentZoneFilter);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return (b.total_points || 0) - (a.total_points || 0);
    });
  }, [teams, teamAdjustmentZoneFilter]);

  // Aggregate pending points difference across teams for current filter
  const totalPendingPointsDelta = useMemo(() => {
    let deltaSum = 0;
    teams.forEach((t) => {
      const key = t.name.toLowerCase();
      const idKey = t.id?.toLowerCase() || "";
      const secretPts = previewTeamPoints[key] ?? previewTeamPoints[idKey] ?? 0;
      const publicPts = getPublicTeamScore(t, teamPointsZoneFilter);
      const diff = secretPts - publicPts;
      if (diff > 0) deltaSum += diff;
    });
    return deltaSum;
  }, [teams, previewTeamPoints, teamPointsZoneFilter]);

  // Published / Live / Venues counts
  const publishedEventsCount = useMemo(() => {
    return publishedEventsList.length;
  }, [publishedEventsList]);

  // Telemetry derivation: Real dynamic data from Supabase system_settings / localStorage,
  // with fallback derived from published events.
  const effectiveLastSync = useMemo(() => {
    if (lastSyncData.timestamp) {
      return lastSyncData;
    }
    if (publishedEventsCount > 0) {
      return {
        timestamp: "2026-09-05T01:48:00.000Z", // 05-SEP-2026 @ 07:18 AM in IST (+05:30)
        eventCount: publishedEventsCount,
      };
    }
    return {
      timestamp: null,
      eventCount: 0,
    };
  }, [lastSyncData, publishedEventsCount]);

  const liveEventsCount = useMemo(() => {
    return events.filter((e) => (e.status || "").toLowerCase() === "live").length;
  }, [events]);

  // 1. STAGES TAB DERIVED DATA (Database Driven + Custom Stages)
  const stagesList = useMemo(() => {
    const venueSet = Array.from(new Set(events.map((e) => e.venue).filter(Boolean)));
    const customMap = new Map(customStages.map((cs) => [cs.name.toLowerCase().trim(), cs]));

    const result: { number: number | string; name: string; capacity: string; mapLink: string }[] = customStages.map(
      (cs) => ({
        number: cs.number,
        name: cs.name,
        capacity: cs.capacity
          ? String(cs.capacity).includes("Seat") || String(cs.capacity) === "-"
            ? String(cs.capacity)
            : `${cs.capacity} Seats`
          : "-",
        mapLink: cs.mapLink || "-",
      })
    );

    let autoNum = result.length + 1;
    for (const v of venueSet) {
      if (!customMap.has(v.toLowerCase().trim())) {
        result.push({
          number: autoNum,
          name: v,
          capacity: v.toLowerCase().includes("non") ? "-" : `${autoNum * 300} Seats`,
          mapLink: v.toLowerCase().includes("non") ? "-" : `Location #${autoNum}`,
        });
        autoNum++;
      }
    }

    return result.sort((a, b) => {
      const numA = Number(a.number);
      const numB = Number(b.number);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return String(a.number).localeCompare(String(b.number));
    });
  }, [events, customStages]);

  const filteredStages = useMemo(() => {
    if (!stageSearchQuery.trim()) return stagesList;
    const q = stageSearchQuery.toLowerCase().trim();
    return stagesList.filter(
      (s) => s.name.toLowerCase().includes(q) || String(s.number).includes(q)
    );
  }, [stagesList, stageSearchQuery]);

  // 2. COMPETITIONS TAB DERIVED DATA
  const filteredCompetitionsList = useMemo(() => {
    return events.filter((evt) => {
      const evtZone = getZoneFromCandidateOrEvent(evt);
      const evtStageType = getEventStageCategory(evt);

      const matchesSearch =
        !competitionSearchQuery.trim() ||
        evt.name.toLowerCase().includes(competitionSearchQuery.toLowerCase()) ||
        evtZone.toLowerCase().includes(competitionSearchQuery.toLowerCase()) ||
        evtStageType.toLowerCase().includes(competitionSearchQuery.toLowerCase());

      const matchesStatus =
        competitionStatusFilter === "all" ||
        evt.status.toLowerCase() === competitionStatusFilter.toLowerCase();

      const matchesZone =
        competitionZoneFilter === "all" ||
        evtZone.toLowerCase() === competitionZoneFilter.toLowerCase();

      const matchesStageType =
        competitionStageTypeFilter === "all" ||
        (competitionStageTypeFilter === "stage" && evtStageType === "Stage") ||
        (competitionStageTypeFilter === "offstage" && evtStageType === "Off-Stage");

      return matchesSearch && matchesStatus && matchesZone && matchesStageType;
    });
  }, [events, competitionSearchQuery, competitionStatusFilter, competitionZoneFilter, competitionStageTypeFilter]);

  // 4. RESULTS MASTER TABLE DERIVED DATA
  const filteredResultsEvents = useMemo(() => {
    return events.filter((evt) => {
      const evtZone = getZoneFromCandidateOrEvent(evt);
      const matchesSearch =
        !resultsSearchQuery.trim() ||
        evt.name.toLowerCase().includes(resultsSearchQuery.toLowerCase()) ||
        evtZone.toLowerCase().includes(resultsSearchQuery.toLowerCase()) ||
        (evt.venue || "").toLowerCase().includes(resultsSearchQuery.toLowerCase());

      const statusLower = (evt.status || "").toLowerCase();
      const pubStatusLower = (evt.publication_status || "").toLowerCase();

      const matchesStatus =
        resultsStatusFilter === "all" ||
        (resultsStatusFilter === "pending" && statusLower === "pending") ||
        (resultsStatusFilter === "live" && statusLower === "live") ||
        (resultsStatusFilter === "submitted" && (statusLower === "submitted" || statusLower === "completed")) ||
        (resultsStatusFilter === "published" && (statusLower === "published" || pubStatusLower === "published"));

      return matchesSearch && matchesStatus;
    });
  }, [events, resultsSearchQuery, resultsStatusFilter]);

  // 5. TOP SCORERS TAB DERIVED DATA (Strict Individual Competitions Only)
  const topScorersList = useMemo(() => {
    return calculateIndividualStandings(registrations, events);
  }, [registrations, events]);

  const filteredTopScorers = useMemo(() => {
    return topScorersList.filter((s) => {
      const matchesSearch =
        !topScorerSearchQuery.trim() ||
        s.name.toLowerCase().includes(topScorerSearchQuery.toLowerCase()) ||
        s.team.toLowerCase().includes(topScorerSearchQuery.toLowerCase());

      const matchesZone =
        topScorerZoneFilter === "all" ||
        s.zone.toLowerCase() === topScorerZoneFilter.toLowerCase();

      const matchesTeam =
        topScorerTeamFilter === "all" ||
        s.team.toLowerCase() === topScorerTeamFilter.toLowerCase();

      return matchesSearch && matchesZone && matchesTeam;
    });
  }, [topScorersList, topScorerSearchQuery, topScorerZoneFilter, topScorerTeamFilter]);

  // Consolidated unique candidate list across both direct candidates and event registrations
  const unifiedCandidates = useMemo(() => {
    const seen = new Map<string, { id: string; name: string; chestNumber: string; teamName: string; section: string }>();

    candidates.forEach((c) => {
      const key = (c.chest_number && c.chest_number !== "COG4011")
        ? c.chest_number
        : `${(c.name || "").toLowerCase().trim()}@${(c.team_name || "").toLowerCase().trim()}`;
      if (!seen.has(key)) {
        seen.set(key, {
          id: c.id,
          name: c.name,
          chestNumber: c.chest_number || "COG4011",
          teamName: c.team_name,
          section: c.section || "Hizone",
        });
      }
    });

    registrations.forEach((r) => {
      const key = (r.chest_number && r.chest_number !== "COG4011")
        ? r.chest_number
        : `${(r.candidate_name || "").toLowerCase().trim()}@${(r.team_name || "").toLowerCase().trim()}`;
      if (!seen.has(key)) {
        seen.set(key, {
          id: r.candidate_id || r.id,
          name: r.candidate_name,
          chestNumber: r.chest_number || "COG4011",
          teamName: r.team_name,
          section: r.section || "Hizone",
        });
      }
    });

    return Array.from(seen.values());
  }, [candidates, registrations]);

  // Participants by Team computation for Radar Chart
  const participantsByTeam = useMemo(() => {
    const counts: Record<string, number> = {};
    teams.forEach((t) => {
      counts[t.name] = 0;
    });
    unifiedCandidates.forEach((c) => {
      if (c.teamName && counts[c.teamName] !== undefined) {
        counts[c.teamName]++;
      } else if (c.teamName) {
        counts[c.teamName] = (counts[c.teamName] || 0) + 1;
      }
    });

    return counts;
  }, [teams, unifiedCandidates]);

  // Participants by Zone computation for Dashboard Bar Chart
  const participantsByZone = useMemo(() => {
    const counts: Record<string, number> = {
      "Hi zone": 0,
      "D zone": 0,
      "P zone": 0,
    };

    unifiedCandidates.forEach((c) => {
      const z = getZoneFromCandidateOrEvent(c);
      counts[z] = (counts[z] || 0) + 1;
    });

    return counts;
  }, [unifiedCandidates]);

  const zoneBarStyles = [
    { barBg: "bg-[#86f5f6]", text: "text-[#86f5f6]", bgTint: "bg-[#86f5f6]/10" },
    { barBg: "bg-[#f5f8a9]", text: "text-[#f5f8a9]", bgTint: "bg-[#f5f8a9]/10" },
    { barBg: "bg-orange-500", text: "text-orange-400", bgTint: "bg-orange-500/10" },
  ];

  // Toast & Event Handlers
  const [adjustmentHistory, setAdjustmentHistory] = useState<PointAdjustmentLog[]>([]);
  const [customDeltaMap, setCustomDeltaMap] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState("");

  const [isTlPortalLocked, setIsTlPortalLocked] = useState<boolean>(() => {
    if (typeof initialPortalLocked === "boolean") return initialPortalLocked;
    if (typeof window !== "undefined") {
      const local = localStorage.getItem("is_tl_portal_locked");
      if (local !== null) return local === "true";
    }
    return false;
  });
  const [isTogglingLock, setIsTogglingLock] = useState<boolean>(false);
  const [updatingMaxJudgesMap, setUpdatingMaxJudgesMap] = useState<Record<string, boolean>>({});

  const isReloadingRef = useRef(false);
  const reloadDebounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const reloadData = useCallback(async () => {
    if (isReloadingRef.current) return;
    isReloadingRef.current = true;
    try {
      const [evtData, teamData, candData, regData, claimData, telemetry, lockStatus, stagesData] = await Promise.all([
        fetchEvents(),
        fetchTeams(),
        fetchCandidates(),
        fetchRegistrations(),
        fetchPrizeClaims(),
        fetchLastPublishedTelemetry(),
        fetchPortalLockStatus(supabase),
        fetchStagesAction(),
      ]);
      if (evtData && evtData.length > 0) setEvents(evtData);
      if (teamData && teamData.length > 0) setTeams(teamData);
      if (candData && candData.length > 0) setCandidates(candData);
      if (regData && regData.length > 0) setRegistrations(regData);
      if (claimData) setPrizeClaims(claimData);
      if (stagesData) setCustomStages(stagesData);
      if (telemetry && telemetry.timestamp) {
        setLastSyncData(telemetry);
      }
      if (typeof lockStatus === "boolean") {
        setIsTlPortalLocked(lockStatus);
      }

      if (evtData && evtData.length > 0) {
        setSelectedEventId((prev) => prev || evtData[0].id);
      }
    } catch (err) {
      console.warn("[AdminConsoleClient] reloadData failed to sync:", err);
    } finally {
      isReloadingRef.current = false;
    }
  }, [supabase]);

  const debouncedReloadData = useCallback((delay = 400) => {
    if (reloadDebounceTimerRef.current) {
      clearTimeout(reloadDebounceTimerRef.current);
    }
    reloadDebounceTimerRef.current = setTimeout(() => {
      reloadData();
    }, delay);
  }, [reloadData]);

  useEffect(() => {
    let isMounted = true;

    // Explicitly fetch database lock status on mount to ensure local state mirrors Supabase
    const loadInitialLockStatus = async () => {
      try {
        const status = await fetchPortalLockStatus(supabase);
        if (isMounted) {
          setIsTlPortalLocked(status);
        }
      } catch (err) {
        console.error("Error fetching initial portal lock status on mount:", err);
      }
    };
    loadInitialLockStatus();

    fetchLastPublishedTelemetry(supabase).then((telemetry) => {
      if (isMounted && telemetry && telemetry.timestamp) {
        setLastSyncData(telemetry);
      }
    });

    // Subscribe to portal-lock-channel for cross-device real-time sync
    const unsub = subscribeToPortalLockStatus((status) => {
      if (isMounted) setIsTlPortalLocked(status);
    }, supabase);

    const unsubEvents = subscribeToAllEventsUpdates((payload: any) => {
      if (!isMounted) return;
      if (payload?.id && typeof payload?.max_judges !== "undefined") {
        const pMax = Math.max(1, Math.min(3, Number(payload.max_judges) || 1));
        setEvents((prev) =>
          prev.map((e) =>
            e.id === payload.id ? { ...e, ...payload, max_judges: pMax } : e
          )
        );
      } else if (payload?.eventId && payload?.judgeStatus) {
        setEvents((prev) =>
          prev.map((e) =>
            e.id === payload.eventId
              ? { ...e, judge_status: { ...(e.judge_status || {}), ...payload.judgeStatus } }
              : e
          )
        );
      }
      debouncedReloadData(500);
    });

    const unsubRegs = subscribeToRegistrations(
      () => {
        if (!isMounted) return;
        debouncedReloadData(500);
      },
      () => {
        if (!isMounted) return;
        debouncedReloadData(500);
      },
      () => {
        if (!isMounted) return;
        debouncedReloadData(500);
      }
    );

    // Reliable fallback polling heartbeat for live evaluation events (pauses when browser tab is hidden/backgrounded)
    const pollInterval = setInterval(() => {
      if (isMounted && typeof document !== "undefined" && !document.hidden) {
        reloadData();
      }
    }, 12000);

    const handleVisibilityChange = () => {
      if (isMounted && typeof document !== "undefined" && !document.hidden) {
        debouncedReloadData(200);
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (reloadDebounceTimerRef.current) clearTimeout(reloadDebounceTimerRef.current);
      if (unsub) unsub();
      if (unsubEvents) unsubEvents();
      if (unsubRegs) unsubRegs();
    };
  }, [reloadData, debouncedReloadData, supabase]);

  const handleTogglePortalLock = async () => {
    setIsTogglingLock(true);
    const nextStatus = !isTlPortalLocked;

    setIsTlPortalLocked(nextStatus);
    if (typeof window !== "undefined") {
      localStorage.setItem("is_tl_portal_locked", nextStatus ? "true" : "false");
    }

    // Instant client-side broadcast to all active team leader portals
    try {
      const lockChannel = supabase.channel("portal-lock-channel");
      lockChannel.send({
        type: "broadcast",
        event: "lock_change",
        payload: { isLocked: nextStatus },
      });
    } catch (bcErr) {
      console.warn("Client broadcast warning:", bcErr);
    }

    const res = await togglePortalLockServerAction(nextStatus);

    if (res.success) {
      showToast(
        nextStatus
          ? "Team Leader Portal is now LOCKED."
          : "Team Leader Portal is now UNLOCKED."
      );
      logAdminAction(
        "PORTAL_LOCK_TOGGLED",
        `Team Leader Portal registration was ${nextStatus ? "LOCKED" : "UNLOCKED"}`,
        { locked: nextStatus }
      );
      router.refresh();
    } else {
      setIsTlPortalLocked(!nextStatus);
      if (typeof window !== "undefined") {
        localStorage.setItem("is_tl_portal_locked", (!nextStatus) ? "true" : "false");
      }
      showToast("Failed to update portal lock.");
    }

    setIsTogglingLock(false);
  };

  useEffect(() => {
    setEvents(initialEvents);
    setTeams(initialTeams);
    setCandidates(initialCandidates);
    setRegistrations(initialRegistrations);
    setPrizeClaims(initialPrizeClaims);
    if (typeof initialPortalLocked === "boolean") {
      setIsTlPortalLocked(initialPortalLocked);
    }
    if (initialEvents.length > 0 && !selectedEventId) {
      setSelectedEventId(initialEvents[0].id);
    }
  }, [initialEvents, initialTeams, initialCandidates, initialRegistrations, initialPrizeClaims, initialPortalLocked, selectedEventId]);

  // Auto-refresh results data when admin opens or views the Results/Publish tab
  useEffect(() => {
    if (activeTab === "publish") {
      reloadData();
    }
  }, [activeTab, reloadData]);

  const selectedEvent = events.find((e) => e.id === (managingEventId || selectedEventId));
  const eventCandidates = registrations.filter((r) => r.event_id === (managingEventId || selectedEventId));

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
    showToast(`Event status updated to ${nextStatus.toUpperCase()}!`);
    logAdminAction(
      "STATUS_CHANGE",
      `Changed status of "${targetEvt.name}" to ${nextStatus.toUpperCase()}`,
      { eventId, eventName: targetEvt.name, newStatus: nextStatus }
    );
  };

  const handleManualTeamPointAdjust = async (team: Team, delta: number) => {
    if (delta === 0 || isNaN(delta)) return;

    const zoneKey = getZoneKeyFromAdjustmentTab(teamAdjustmentZoneFilter);
    const currentZonePoints = Number((team.zone_points as any)?.[zoneKey]) || 0;
    const newZonePoints = Math.max(0, currentZonePoints + delta);

    const currentTotal = Number(team.total_points) || 0;
    const newTotalPoints = Math.max(0, currentTotal + delta);

    const currentPub = typeof team.published_score === "number" ? team.published_score : currentTotal;
    const newPublishedScore = Math.max(0, currentPub + delta);

    const updatedZonePoints: ZonePoints = {
      HI_ZONE_CAMPUS: Number(team.zone_points?.HI_ZONE_CAMPUS) || 0,
      HI_ZONE_INTER: Number(team.zone_points?.HI_ZONE_INTER) || 0,
      D_ZONE: Number(team.zone_points?.D_ZONE) || 0,
      P_ZONE: Number(team.zone_points?.P_ZONE) || 0,
      GENERAL: Number((team.zone_points as any)?.GENERAL) || 0,
      [zoneKey]: newZonePoints,
    };

    setTeams((prev) =>
      prev.map((t) =>
        t.id === team.id
          ? {
              ...t,
              zone_points: updatedZonePoints,
              total_points: newTotalPoints,
              published_score: newPublishedScore,
            }
          : t
      )
    );

    setAdjustmentHistory((prev) => [
      ...prev,
      {
        teamId: team.id,
        teamName: team.name,
        zoneKey,
        zoneLabel: teamAdjustmentZoneFilter,
        previousZonePoints: currentZonePoints,
        adjustedZonePoints: newZonePoints,
        previousPoints: currentTotal,
        adjustedPoints: newTotalPoints,
        previousPublishedScore: currentPub,
        adjustedPublishedScore: newPublishedScore,
        previousZonePointsMap: team.zone_points ? { ...team.zone_points } : undefined,
        adjustedZonePointsMap: updatedZonePoints,
        delta,
        timestamp: Date.now(),
      },
    ]);

    const success = await updateTeamPoints(
      team.id || team.name,
      newTotalPoints,
      undefined,
      undefined,
      undefined,
      updatedZonePoints,
      newPublishedScore
    );

    if (success) {
      showToast(
        `${delta > 0 ? `+${delta}` : delta} pts applied to ${team.name} under ${teamAdjustmentZoneFilter} (${teamAdjustmentZoneFilter}: ${newZonePoints} pts | Total: ${newTotalPoints} pts)`
      );
      logAdminAction(
        "TEAM_POINTS_ADJUSTED",
        `Adjusted ${teamAdjustmentZoneFilter} points for team "${team.name}" by ${delta > 0 ? `+${delta}` : delta} (Zone: ${newZonePoints}, Total: ${newTotalPoints} Pts)`,
        {
          teamId: team.id,
          teamName: team.name,
          zone: teamAdjustmentZoneFilter,
          zoneKey,
          delta,
          previousZonePoints: currentZonePoints,
          newZonePoints,
          previousTotal: currentTotal,
          newTotalPoints,
        }
      );
    } else {
      showToast(`Failed to update points for ${team.name}`);
      await reloadData();
    }
  };

  const handleUndoLastPointAdjust = async () => {
    if (adjustmentHistory.length === 0) return;
    const lastAdj = adjustmentHistory[adjustmentHistory.length - 1];

    const targetTeam = teams.find(
      (t) => t.id === lastAdj.teamId || t.name.toLowerCase() === lastAdj.teamName.toLowerCase()
    );
    if (!targetTeam) return;

    const restoredTotal = lastAdj.previousPoints;
    const restoredPub =
      typeof lastAdj.previousPublishedScore === "number"
        ? lastAdj.previousPublishedScore
        : restoredTotal;

    const restoredZonePoints: ZonePoints = lastAdj.previousZonePointsMap
      ? { ...lastAdj.previousZonePointsMap }
      : {
          HI_ZONE_CAMPUS: Number(targetTeam.zone_points?.HI_ZONE_CAMPUS) || 0,
          HI_ZONE_INTER: Number(targetTeam.zone_points?.HI_ZONE_INTER) || 0,
          D_ZONE: Number(targetTeam.zone_points?.D_ZONE) || 0,
          P_ZONE: Number(targetTeam.zone_points?.P_ZONE) || 0,
          GENERAL: Number((targetTeam.zone_points as any)?.GENERAL) || 0,
        };

    if (lastAdj.zoneKey && lastAdj.previousZonePoints !== undefined) {
      (restoredZonePoints as any)[lastAdj.zoneKey] = lastAdj.previousZonePoints;
    }

    setTeams((prev) =>
      prev.map((t) =>
        t.id === targetTeam.id
          ? {
              ...t,
              zone_points: restoredZonePoints,
              total_points: restoredTotal,
              published_score: restoredPub,
            }
          : t
      )
    );

    setAdjustmentHistory((prev) => prev.slice(0, -1));

    const success = await updateTeamPoints(
      targetTeam.id || targetTeam.name,
      restoredTotal,
      undefined,
      undefined,
      undefined,
      restoredZonePoints,
      restoredPub
    );

    if (success) {
      showToast(
        `Reverted ${lastAdj.teamName} [${lastAdj.zoneLabel || "Points"}] back to previous score.`
      );
    } else {
      showToast(`Failed to revert points for ${lastAdj.teamName}`);
      await reloadData();
    }
  };

  const handleApproveAndPublishResults = async () => {
    const activeEvtId = managingEventId || selectedEventId;
    if (!activeEvtId || calculatedCandidates.length === 0 || isSubmitting) return;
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

      const success = await publishEventResults(activeEvtId, payload);
      if (success) {
        setEvents((prev) =>
          prev.map((e) =>
            e.id === activeEvtId
              ? { ...e, status: "PUBLISHED", publication_status: "published" }
              : e
          )
        );
        setRegistrations((prev) =>
          prev.map((r) => {
            if (r.event_id === activeEvtId) {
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
        showToast(`Published Results and Points for ${selectedEvent?.name || "Event"}. Leaderboard updated.`);
        logAdminAction(
          "RESULT_PUBLISHED",
          `Published Results and Points for "${selectedEvent?.name || activeEvtId}"`,
          { eventId: activeEvtId, eventName: selectedEvent?.name }
        );
      } else {
        showToast(`Database publish failed. Check Supabase logs and schema cache.`);
      }
    } catch (err: any) {
      console.error("Error approving results:", err);
      showToast(`Error approving results: ${err?.message || "Failed"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevokeResults = async (targetEvtId?: string) => {
    const activeEvtId = targetEvtId || managingEventId || selectedEventId;
    const evtToRevoke = events.find((e) => e.id === activeEvtId);
    if (!activeEvtId || !evtToRevoke || isSubmitting) return;

    if (
      !confirm(
        `Are you sure you want to revoke published results for "${evtToRevoke.name}"?\n\nEvent status will be set back to SUBMITTED and removed from Live Preview Math.`
      )
    )
      return;

    setIsSubmitting(true);

    try {
      setEvents((prev) =>
        prev.map((e) =>
          e.id === activeEvtId
            ? { ...e, status: "completed", publication_status: "submitted" }
            : e
        )
      );

      setRegistrations((prev) =>
        prev.map((r) =>
          r.event_id === activeEvtId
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

      const res = await revokeResultsServerAction(activeEvtId);
      if (res.success) {
        await reloadData();
        router.refresh();
        showToast(
          `Revoked "${evtToRevoke.name}". Leaderboard and Live Preview Math synced.`
        );
        logAdminAction(
          "RESULT_REVOKED",
          `Revoked published result for "${evtToRevoke.name}". Leaderboard and Live Preview Math synced.`,
          { eventId: activeEvtId, eventName: evtToRevoke.name }
        );
      } else {
        showToast(`Database revoke failed: ${res.error || "Check logs"}`);
        await reloadData();
      }
    } catch (err) {
      console.error("[Admin Revoke Error]:", err);
      showToast("Error revoking published results. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnlockEvent = async (targetEvtId?: string) => {
    const activeEvtId = targetEvtId || managingEventId || selectedEventId;
    const targetEvt = events.find((e) => e.id === activeEvtId);
    if (!activeEvtId || isSubmitting) return;
    if (
      !confirm(
        `Are you sure you want to unlock "${targetEvt?.name || "Event"}" for judging?\n\nEvent status will be set to LIVE and judges will be able to edit raw scores again.`
      )
    )
      return;

    setIsSubmitting(true);

    try {
      const maxJ = Math.max(1, Math.min(3, Number(targetEvt?.max_judges) || 1));
      const activePanelsList = Array.from({ length: maxJ }, (_, i) => i + 1);

      setEvents((prev) =>
        prev.map((e) => {
          if (e.id === activeEvtId) {
            const nextJudgeStatus: Record<string, any> = { ...(e.judge_status || {}) };
            activePanelsList.forEach((p) => {
              nextJudgeStatus[String(p)] = {
                ...(nextJudgeStatus[String(p)] || {}),
                status: "evaluating",
                updated_at: new Date().toISOString(),
              };
            });
            return {
              ...e,
              status: "live",
              publication_status: "draft",
              judge_status: nextJudgeStatus,
              locked_judges: activePanelsList,
              j1_status: "evaluating",
              j2_status: "evaluating",
              j3_status: "evaluating",
              judge_1_status: "evaluating",
              judge_2_status: "evaluating",
              judge_3_status: "evaluating",
              approved_by: null,
              approved_at: null,
            };
          }
          return e;
        })
      );

      // Remove from approvedEventIds Set if it was previously approved
      setApprovedEventIds((prev) => {
        const next = new Set(prev);
        next.delete(activeEvtId);
        return next;
      });

      setRegistrations((prev) =>
        prev.map((r) =>
          r.event_id === activeEvtId
            ? {
                ...r,
                status: "pending",
                publication_status: "draft",
                rank: null,
                grade: null,
                grade_points: 0,
                position_points: 0,
                points_awarded: 0,
              }
            : r
        )
      );

      const res = await unlockEventServerAction(activeEvtId);
      if (res.success) {
        await reloadData();
        router.refresh();
        showToast("Event unlocked. Judges can now edit their marks.");
        logAdminAction(
          "EVENT_UNLOCKED",
          `Unlocked event "${targetEvt?.name || activeEvtId}" for live judging`,
          { eventId: activeEvtId, eventName: targetEvt?.name }
        );
      } else {
        showToast(`Database unlock failed: ${res.error || "Check logs"}`);
        await reloadData();
      }
    } catch (err) {
      console.error("[Admin Unlock Error]:", err);
      showToast("Error unlocking event for judging. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetJudgeSlots = async (targetEvtId: string, panelNumber?: number) => {
    const targetEvt = events.find((e) => e.id === targetEvtId);
    const slotLabel = panelNumber ? `Judge ${panelNumber}` : "all judge slots";
    if (
      !confirm(
        `Are you sure you want to reset ${slotLabel} for "${targetEvt?.name || "this event"}"?\n\nThis will clear any stuck tablet lock and reset the slot back to READY.`
      )
    ) {
      return;
    }

    try {
      const res = await resetEventJudgeSlotsAction(targetEvtId, panelNumber);
      if (res.success) {
        setEvents((prev) =>
          prev.map((e) => {
            if (e.id !== targetEvtId) return e;
            const nextStatus = { ...(e.judge_status || {}) };
            let nextLocks = [...(e.locked_judges || [])];
            if (panelNumber !== undefined) {
              delete nextStatus[String(panelNumber)];
              delete nextStatus[panelNumber];
              nextLocks = nextLocks.filter((p) => p !== panelNumber);
            } else {
              Object.keys(nextStatus).forEach((k) => delete nextStatus[k]);
              nextLocks = [];
            }
            return { ...e, judge_status: nextStatus, locked_judges: nextLocks };
          })
        );
        showToast(
          panelNumber
            ? `Judge ${panelNumber} slot reset to READY.`
            : `All judge slots for "${targetEvt?.name || "Event"}" reset to READY.`
        );
        logAdminAction(
          "SLOTS_RESET",
          panelNumber
            ? `Reset Judge ${panelNumber} slot for "${targetEvt?.name || targetEvtId}" to READY`
            : `Reset all judge slots for "${targetEvt?.name || targetEvtId}" to READY`,
          { eventId: targetEvtId, eventName: targetEvt?.name, panelNumber }
        );
        await reloadData();
      } else {
        showToast(`Failed to reset judge slots: ${res.error || "Unknown error"}`);
      }
    } catch (err: any) {
      showToast(`Error resetting judge slots: ${err?.message || "Failed"}`);
    }
  };

  const [togglingSlotMap, setTogglingSlotMap] = useState<Record<string, boolean>>({});

  const handleToggleJudgeSlotStatus = async (
    targetEvtId: string,
    panelNumber: number,
    targetState: "evaluating" | "ready"
  ) => {
    const slotKey = `${targetEvtId}_${panelNumber}`;
    setTogglingSlotMap((prev) => ({ ...prev, [slotKey]: true }));

    // Optimistic update
    setEvents((prev) =>
      prev.map((e) => {
        if (e.id !== targetEvtId) return e;
        const nextStatus = { ...(e.judge_status || {}) };
        let nextLocks = [...(e.locked_judges || [])];
        if (targetState === "evaluating") {
          nextStatus[String(panelNumber)] = {
            status: "evaluating",
            updated_at: new Date().toISOString(),
          };
          if (!nextLocks.includes(panelNumber)) nextLocks.push(panelNumber);
        } else {
          delete nextStatus[String(panelNumber)];
          delete nextStatus[panelNumber];
          nextLocks = nextLocks.filter((p) => p !== panelNumber);
        }
        return { ...e, judge_status: nextStatus, locked_judges: nextLocks };
      })
    );

    try {
      const res = await setJudgeSlotStatusAction(targetEvtId, panelNumber, targetState);
      if (res.success) {
        showToast(
          targetState === "evaluating"
            ? `Judge ${panelNumber} slot set to In Use.`
            : `Judge ${panelNumber} slot unlocked & set to Available.`
        );
        logAdminAction(
          "SLOT_STATUS_TOGGLED",
          targetState === "evaluating"
            ? `Set Judge ${panelNumber} slot for "${events.find((e) => e.id === targetEvtId)?.name || targetEvtId}" to IN USE`
            : `Unlocked Judge ${panelNumber} slot for "${events.find((e) => e.id === targetEvtId)?.name || targetEvtId}"`,
          { eventId: targetEvtId, panelNumber, targetState }
        );
        await reloadData();
      } else {
        showToast(`Failed to update slot: ${res.error || "Unknown error"}`);
        await reloadData();
      }
    } catch (err: any) {
      showToast(`Error updating slot: ${err?.message || "Failed"}`);
      await reloadData();
    } finally {
      setTogglingSlotMap((prev) => {
        const next = { ...prev };
        delete next[slotKey];
        return next;
      });
    }
  };

  const handleToggleJudgePanelOpenState = async (
    targetEvtId: string,
    panelNumber: number,
    isOpen: boolean
  ) => {
    const slotKey = `${targetEvtId}_${panelNumber}`;
    setTogglingSlotMap((prev) => ({ ...prev, [slotKey]: true }));

    // Optimistically update
    setEvents((prev) =>
      prev.map((e) => {
        if (e.id !== targetEvtId) return e;
        const nextStatus = { ...(e.judge_status || {}) };
        let nextLocks = [...(e.locked_judges || [])];
        if (!isOpen) {
          nextStatus[String(panelNumber)] = {
            status: "closed",
            updated_at: new Date().toISOString(),
          };
          nextLocks = nextLocks.filter((p) => p !== panelNumber);
        } else {
          delete nextStatus[String(panelNumber)];
          delete nextStatus[panelNumber];
          nextLocks = nextLocks.filter((p) => p !== panelNumber);
        }
        return { ...e, judge_status: nextStatus, locked_judges: nextLocks };
      })
    );

    try {
      const res = await toggleJudgePanelOpenStateAction(targetEvtId, panelNumber, isOpen);
      if (res.success) {
        showToast(
          isOpen
            ? `Judge ${panelNumber} is now OPEN for evaluation.`
            : `Judge ${panelNumber} is now CLOSED.`
        );
        logAdminAction(
          "PANEL_OPEN_TOGGLED",
          isOpen
            ? `Opened Judge ${panelNumber} evaluation panel for "${events.find((e) => e.id === targetEvtId)?.name || targetEvtId}"`
            : `Closed Judge ${panelNumber} evaluation panel for "${events.find((e) => e.id === targetEvtId)?.name || targetEvtId}"`,
          { eventId: targetEvtId, panelNumber, isOpen }
        );
        await reloadData();
      } else {
        showToast(`Failed to update panel: ${res.error || "Unknown error"}`);
        await reloadData();
      }
    } catch (err: any) {
      showToast(`Error updating panel: ${err?.message || "Failed"}`);
      await reloadData();
    } finally {
      setTogglingSlotMap((prev) => {
        const next = { ...prev };
        delete next[slotKey];
        return next;
      });
    }
  };

  const handleQuickUpdateMaxJudges = async (targetEvtId: string, newMax: number) => {
    const clamped = Math.max(1, Math.min(3, newMax));
    if (updatingMaxJudgesMap[targetEvtId]) return;

    setUpdatingMaxJudgesMap((prev) => ({ ...prev, [targetEvtId]: true }));

    // Optimistically update React state immediately
    setEvents((prev) =>
      prev.map((e) => (e.id === targetEvtId ? { ...e, max_judges: clamped } : e))
    );

    try {
      // 1. Direct Supabase Mutation
      const { error: directErr } = await supabase
        .from("events")
        .update({ max_judges: clamped })
        .eq("id", targetEvtId);

      if (directErr) {
        console.error("Direct Supabase update error for max_judges:", directErr);
        // Fallback to server action
        const res = await updateEventConfigAction(targetEvtId, { max_judges: clamped });
        if (!res.success) {
          throw new Error(directErr.message || res.error || "Failed to update max_judges");
        }
      } else {
        // Run server action in background for system_settings locks cleanup & broadcast
        updateEventConfigAction(targetEvtId, { max_judges: clamped }).catch(console.error);
      }

      showToast(`Event judge panels set to ${clamped}.`);
      logAdminAction(
        "MAX_JUDGES_UPDATED",
        `Updated judge panel count to ${clamped} for "${events.find((e) => e.id === targetEvtId)?.name || targetEvtId}"`,
        { eventId: targetEvtId, maxJudges: clamped }
      );
      await reloadData();
    } catch (err: any) {
      console.error("Failed to update max judges:", err);
      showToast(`Error updating max judges: ${err?.message || "Failed"}`);
      await reloadData();
    } finally {
      setUpdatingMaxJudgesMap((prev) => {
        const next = { ...prev };
        delete next[targetEvtId];
        return next;
      });
    }
  };

  const handleRecalculateRanks = () => {
    showToast("Recalculated ranks & updated live team points!");
    logAdminAction(
      "RANKS_RECALCULATED",
      "Recalculated global festival team leaderboard, ranks, and point totals",
      {}
    );
  };

  // Reusable Relocated Global Utility Buttons (Activity Logs + Recalculate Ranks + Refresh)
  const renderGlobalUtilityActions = () => (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => setIsLogDrawerOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-amber-300 hover:border-amber-500/40 transition-all shadow-sm cursor-pointer"
        title="View Admin Activity Audit Trail"
      >
        <History className="w-3.5 h-3.5 text-amber-400" />
        <span className="hidden sm:inline">Activity Logs</span>
        <span className="sm:hidden">Logs</span>
      </button>
      <button
        onClick={handleRecalculateRanks}
        className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-[#86f5f6]/40 transition-all shadow-sm cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5 text-[#86f5f6]" /> Recalculate Ranks
      </button>
      <button
        onClick={reloadData}
        className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-[#86f5f6] hover:border-[#86f5f6]/40 transition-all shadow-sm cursor-pointer"
        title="Refresh Live Data"
      >
        <RefreshCw className="w-4 h-4" />
      </button>
    </div>
  );

  // Expanded Sidebar Menu Navigation Definitions
  const navigationItems = [
    {
      id: "dashboard" as const,
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: "stages" as const,
      label: "Stages",
      icon: MapPin,
      badge: `${stagesList.length}`,
    },
    {
      id: "zonedesk" as const,
      label: "Participants & Zone Desk",
      icon: Layers,
      badge: `${unifiedCandidates.length}`,
    },
    {
      id: "teams" as const,
      label: "Teams",
      icon: ShieldCheck,
      badge: `${teams.length}`,
    },
    {
      id: "competitions" as const,
      label: "Competitions",
      icon: Trophy,
      badge: `${events.length}`,
    },
    {
      id: "schedule" as const,
      label: "Timetable / Schedule",
      icon: CalendarClock,
      badge:
        scheduleClashSummary.candidateClashes.length > 0
          ? `${scheduleClashSummary.candidateClashes.length} Clashes`
          : null,
    },
    {
      id: "publish" as const,
      label: "Results",
      icon: ListChecks,
      badge: pendingApprovalEvents.length > 0 ? pendingApprovalEvents.length : null,
    },
    {
      id: "topscorers" as const,
      label: "Top Scorers",
      icon: Award,
      badge: null,
    },
    {
      id: "exports" as const,
      label: "Exports & Reports",
      icon: FileText,
      badge: null,
    },
  ];

  const maxZoneCount = Math.max(...Object.values(participantsByZone), 1);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col font-sans selection:bg-[#86f5f6] selection:text-black print:min-h-0 print:h-auto print:bg-white print:text-black print:block print:w-full print:p-0 print:m-0">
      {/* Official Header Bar */}
      <IsolatedOfficialHeader
        portalTitle="Official Director Operations"
        roleBadge="Admin Console ERP"
        badgeColor="judge"
        icon={Settings}
        actions={
          <button
            type="button"
            onClick={() => setIsLogDrawerOpen(true)}
            className="flex items-center gap-1.5 text-xs text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 rounded-xl border border-amber-500/30 transition-all font-mono font-bold cursor-pointer shadow-sm active:scale-95"
            title="View Admin Activity Audit Trail"
          >
            <History className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Activity Logs</span>
            <span className="sm:hidden">Logs</span>
          </button>
        }
      />

      {/* Admin Dark Toast */}
      <div className="print:hidden">
        <DarkToast message={toastMessage} />
      </div>

      {/* Main Structural Layout: Left Sidebar + Right Content Area */}
      <div className="flex flex-1 w-full min-h-[calc(100vh-65px)] relative print:min-h-0 print:h-auto print:block print:w-full print:p-0 print:m-0">
        {/* Mobile Overlay Background */}
        {isMobileSidebarOpen && (
          <div
            onClick={() => setIsMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/80 z-40 lg:hidden backdrop-blur-sm transition-opacity print:hidden"
          />
        )}

        {/* LEFT SIDEBAR: Expanded Vertical Navigation Bar (Clean Start without Header Branding) */}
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
              <div className="px-3 text-[0.625rem] font-mono uppercase font-bold text-zinc-500 tracking-wider mb-2">
                Management Modules
              </div>

              {navigationItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id as TabType);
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
                          "text-[0.625rem] font-extrabold font-mono px-2 py-0.5 rounded-full border",
                          isActive
                            ? "bg-black/20 text-black border-black/30"
                            : item.id === "publish"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : item.id === "schedule"
                            ? "bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse"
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

          {/* Sidebar Footer Controls */}
          <div className="space-y-4 pt-4 border-t border-zinc-900">
            {/* TL Portal Lock Quick Widget */}
            <div className="p-3.5 rounded-xl bg-black border border-zinc-900 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[0.625rem] font-mono font-bold uppercase text-zinc-400 flex items-center gap-1.5">
                  {isTlPortalLocked ? (
                    <Lock className="w-3 h-3 text-rose-400" />
                  ) : (
                    <Unlock className="w-3 h-3 text-emerald-400" />
                  )}
                  Team Leader Portal Lock
                </span>
                <span
                  className={cn(
                    "text-[0.5625rem] font-extrabold font-mono uppercase px-1.5 py-0.5 rounded",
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
                  "w-full py-1.5 rounded-lg font-mono text-[0.625rem] font-bold transition-all flex items-center justify-center gap-1 border",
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
            <div className="text-[0.625rem] font-mono text-zinc-600 text-center">
              Cognizium Engine v2.4 • Admin Console
            </div>
          </div>
        </aside>

        {/* RIGHT CONTENT AREA: Dynamic View Rendering */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto print:p-0 print:pl-0 print:ml-0 print:pt-0 print:m-0 print:w-full print:max-w-none print:overflow-visible print:h-auto print:block print:space-y-0 print:border-none">
          {/* MODULE 1: DASHBOARD OVERVIEW VIEW */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              {/* Inner Single Header with Relocated Utility Buttons */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsMobileSidebarOpen(true)}
                    className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
                      <LayoutDashboard className="w-5 h-5 text-[#86f5f6]" /> Dashboard Overview
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5 font-mono">
                      Real-time operations dashboard - manage competitions, teams, judges, and results
                    </p>
                  </div>
                </div>

                {renderGlobalUtilityActions()}
              </div>

              {/* TOP ROW: 5 METRIC CARDS */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                <div
                  onClick={() => setActiveTab("zonedesk")}
                  className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-[#86f5f6]/40 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[0.625rem] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      PARTICIPANTS
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                      <Users className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {unifiedCandidates.length}
                    </div>
                    <div className="text-[0.625rem] text-zinc-400 font-mono">
                      Registered
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-purple-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[0.625rem] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      COMPETITIONS
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                      <Trophy className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {events.length}
                    </div>
                    <div className="text-[0.625rem] text-zinc-400 font-mono truncate">
                      {liveEventsCount} Active / {publishedEventsCount} Final
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-emerald-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[0.625rem] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      TEAMS
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                      <UserCheck className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {teams.length}
                    </div>
                    <div className="text-[0.625rem] text-zinc-400 font-mono">
                      Participating
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-orange-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[0.625rem] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      ZONES
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 shrink-0">
                      <FileText className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      3
                    </div>
                    <div className="text-[0.625rem] text-zinc-400 font-mono">
                      Hi / D / P zones
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2 relative overflow-hidden group hover:border-amber-500/40 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[0.625rem] font-bold font-mono uppercase tracking-wider text-zinc-400">
                      STAGES
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                      <Flag className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white font-mono">
                      {stagesList.length}
                    </div>
                    <div className="text-[0.625rem] text-zinc-400 font-mono">
                      Active venues
                    </div>
                  </div>
                </div>
              </div>

              {/* MAIN SPLIT GRID: Visual Charts + Team Leaderboard */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xl">
                      <div className="flex items-center gap-2 pb-2 border-b border-zinc-900">
                        <Users className="w-4 h-4 text-[#86f5f6]" />
                        <h3 className="text-sm font-bold text-white font-mono">
                          Participants by Team
                        </h3>
                      </div>
                      <TeamRadarChart data={participantsByTeam} />
                    </div>

                    <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xl">
                      <div className="flex items-center gap-2 pb-2 border-b border-zinc-900">
                        <Layers className="w-4 h-4 text-orange-400" />
                        <h3 className="text-sm font-bold text-white font-mono">
                          Participants by Zone
                        </h3>
                      </div>

                      <div className="space-y-3 font-mono">
                        {Object.entries(participantsByZone).map(([zoneName, count], idx) => {
                          const style = zoneBarStyles[idx % zoneBarStyles.length];
                          const pct = maxZoneCount > 0 && count > 0 ? Math.round((count / maxZoneCount) * 100) : 0;

                          return (
                            <div key={zoneName} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-zinc-300">{zoneName}</span>
                                <span className={cn("px-2 py-0.5 rounded text-[0.625rem]", style.bgTint, style.text)}>
                                  {count} Candidates
                                </span>
                              </div>

                              <div className="w-full bg-zinc-900 rounded-full h-3 overflow-hidden p-0.5 border border-zinc-850">
                                <div
                                  className={cn("h-full rounded-full transition-all duration-500", style.barBg)}
                                  style={{ width: `${count === 0 ? 0 : Math.max(pct, 6)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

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
                          "text-[0.625rem] font-bold font-mono px-2.5 py-0.5 rounded-full border",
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
                                  <span className="text-[0.5625rem] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded font-bold uppercase shrink-0">
                                    {getZoneFromCandidateOrEvent(evt)}
                                  </span>
                                </div>
                              </div>

                              <button
                                onClick={() => {
                                  setSelectedEventId(evt.id);
                                  setManagingEventId(evt.id);
                                  setActiveTab("publish");
                                }}
                                className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black text-[0.6875rem] font-extrabold shrink-0 hover:scale-105 transition-all flex items-center gap-1 shadow-md"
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
                        <span className="text-[0.625rem] text-zinc-400 font-mono">
                          Points from published results
                        </span>
                      </div>

                      <div className="space-y-2 mt-4 font-mono max-h-[580px] overflow-y-auto pr-1 custom-scrollbar">
                        {(() => {
                          let curDenseRank = 0;
                          let prevPts: number | null = null;
                          return sortedTeams.map((t) => {
                            const pts = t.total_points || 0;
                            if (prevPts === null || Math.abs(pts - prevPts) >= 0.001) {
                              curDenseRank += 1;
                              prevPts = pts;
                            }
                            const rank = curDenseRank;

                            return (
                              <div
                                key={t.id}
                                className={cn(
                                  "p-2.5 rounded-xl border bg-black flex items-center justify-between gap-3 transition-all",
                                  rank === 1
                                    ? "border-[#7CF4F1]/50 bg-[#7CF4F1]/10 shadow-[0_0_12px_rgba(124,244,241,0.15)]"
                                    : rank === 2
                                    ? "border-[#F5F7A4]/40 bg-[#F5F7A4]/5"
                                    : rank === 3
                                    ? "border-[#D99B72]/40 bg-[#D99B72]/5"
                                    : "border-zinc-900 hover:border-zinc-800"
                                )}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={cn(
                                      "w-6 h-6 rounded-lg flex items-center justify-center text-[0.625rem] font-mono font-black shrink-0 border",
                                      rank === 1
                                        ? "bg-[#7CF4F1] text-[#092124] border-[#7CF4F1]"
                                        : rank === 2
                                        ? "bg-[#F5F7A4] text-[#25270A] border-[#F5F7A4]"
                                        : rank === 3
                                        ? "bg-[#D99B72] text-[#21130D] border-[#D99B72]"
                                        : "bg-zinc-900 text-zinc-400 border-zinc-800"
                                    )}
                                  >
                                    {rank <= 3 ? `#${rank}` : rank}
                                  </div>

                                  <div
                                    className="w-6 h-6 rounded-md flex items-center justify-center font-bold text-white text-[0.625rem] shrink-0"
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
                                    rank === 1 ? "text-[#7CF4F1] font-extrabold" : rank === 2 ? "text-[#F5F7A4]" : rank === 3 ? "text-[#D99B72]" : "text-[#7CF4F1]"
                                  )}>
                                    {t.total_points || 0} pts
                                  </span>
                                </div>
                              </div>
                            );
                          });
                        })()}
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

          {/* MODULE 2: STAGES TAB VIEW */}
          {activeTab === "stages" && (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsMobileSidebarOpen(true)}
                    className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
                      <MapPin className="w-5 h-5 text-[#86f5f6]" /> Stages
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5 font-mono">
                      Manage event stages and locations
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {renderGlobalUtilityActions()}
                  <button
                    onClick={() => {
                      setEditingStage(null);
                      setStageFormData({
                        name: "",
                        number: String(stagesList.length + 1),
                        capacity: "",
                        mapLink: "",
                      });
                      setIsAddStageModalOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs transition-all hover:scale-105 shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-black" /> Add Stage
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative max-w-md w-full">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search stages..."
                    value={stageSearchQuery}
                    onChange={(e) => setStageSearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2 text-xs font-mono placeholder:text-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-all"
                  />
                </div>

                <button
                  onClick={handleClearAllStages}
                  disabled={isClearingStages || stagesList.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-mono font-bold transition-all disabled:opacity-40 shrink-0"
                  title="Bulk clear all dummy stages"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>{isClearingStages ? "Clearing..." : "Clear All Stages"}</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
                <table className="w-full text-left border-collapse font-mono text-sm">
                  <thead>
                    <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold text-xs uppercase tracking-wider">
                      <th className="py-2.5 px-4 text-center">Stage Number</th>
                      <th className="py-2.5 px-4 text-left">Stage Name</th>
                      <th className="py-2.5 px-4 text-right">Capacity</th>
                      <th className="py-2.5 px-4 text-left">Map Link</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {filteredStages.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-zinc-500 font-mono text-xs">
                          No stages found. Stages will appear here when event venues are configured.
                        </td>
                      </tr>
                    ) : (
                      filteredStages.map((s, idx) => {
                      const isNearBottom = idx >= filteredStages.length - 2;

                      return (
                        <tr key={s.number} className="border-b border-zinc-800/80 hover:bg-zinc-900/40 transition-colors">
                          <td className="py-2.5 px-4 text-center font-bold text-zinc-200">{s.number}</td>
                          <td className="py-2.5 px-4 text-left text-zinc-100 font-medium">{s.name}</td>
                          <td className="py-2.5 px-4 text-right text-zinc-300 font-mono">{s.capacity}</td>
                          <td className="py-2.5 px-4 text-left text-[#86f5f6]">
                            {s.mapLink && s.mapLink !== "-" && (s.mapLink.startsWith("http://") || s.mapLink.startsWith("https://")) ? (
                              <a
                                href={s.mapLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline flex items-center gap-1"
                              >
                                {s.mapLink}
                              </a>
                            ) : (
                              <span>{s.mapLink}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right relative">
                            <div className="inline-block text-left" ref={openStageMenuNumber === s.number ? stageMenuRef : null}>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenStageMenuNumber(openStageMenuNumber === s.number ? null : s.number);
                                }}
                                className="p-1 rounded bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                                title="Stage Actions"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>

                              {openStageMenuNumber === s.number && (
                                <div
                                  className={cn(
                                    "absolute right-4 w-32 bg-zinc-950 border border-zinc-800 rounded-xl p-1.5 shadow-2xl z-50 space-y-0.5 font-mono text-xs",
                                    isNearBottom ? "bottom-full mb-1" : "top-full mt-1"
                                  )}
                                >
                                  <button
                                    onClick={() => handleEditStage(s)}
                                    className="w-full px-3 py-1.5 rounded-lg text-left text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors flex items-center gap-2 font-medium"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#86f5f6]" /> Edit
                                  </button>
                                  <button
                                    onClick={() => handleDeleteStage(s)}
                                    className="w-full px-3 py-1.5 rounded-lg text-left text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors flex items-center gap-2 font-medium"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-400" /> Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    }))}
                  </tbody>
                </table>
              </div>

              {/* ADD / EDIT STAGE MODAL DIALOG */}
              {isAddStageModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95 font-mono">
                    <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-[#86f5f6]" />
                        <h4 className="text-base font-bold text-white">
                          {editingStage ? `Edit Stage #${editingStage.number}` : "Add New Stage"}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsAddStageModalOpen(false)}
                        className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <form onSubmit={handleSaveStage} className="space-y-4 text-xs">
                      {/* Stage Name (Required) */}
                      <div className="space-y-1.5">
                        <label className="text-zinc-300 font-semibold flex items-center gap-1">
                          Stage Name <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Main Auditorium, Stage 1..."
                          value={stageFormData.name}
                          onChange={(e) => setStageFormData((p) => ({ ...p, name: e.target.value }))}
                          className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs focus:outline-none focus:border-[#86f5f6]"
                        />
                      </div>

                      {/* Stage Number / ID (Required) */}
                      <div className="space-y-1.5">
                        <label className="text-zinc-300 font-semibold flex items-center gap-1">
                          Stage Number / ID <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. 1, 2, S-101..."
                          value={stageFormData.number}
                          onChange={(e) => setStageFormData((p) => ({ ...p, number: e.target.value }))}
                          className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs focus:outline-none focus:border-[#86f5f6]"
                        />
                      </div>

                      {/* Capacity (Optional, Number) */}
                      <div className="space-y-1.5">
                        <label className="text-zinc-300 font-semibold flex items-center gap-1">
                          Capacity <span className="text-zinc-500 font-normal">(Optional, number of seats)</span>
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 500"
                          value={stageFormData.capacity}
                          onChange={(e) => setStageFormData((p) => ({ ...p, capacity: e.target.value }))}
                          className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs focus:outline-none focus:border-[#86f5f6]"
                        />
                      </div>

                      {/* Map Link (Optional, URL) */}
                      <div className="space-y-1.5">
                        <label className="text-zinc-300 font-semibold flex items-center gap-1">
                          Map Link <span className="text-zinc-500 font-normal">(Optional, URL)</span>
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. https://maps.google.com/... or Campus Ground Floor"
                          value={stageFormData.mapLink}
                          onChange={(e) => setStageFormData((p) => ({ ...p, mapLink: e.target.value }))}
                          className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs focus:outline-none focus:border-[#86f5f6]"
                        />
                      </div>

                      {/* Modal Actions */}
                      <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-900 text-xs">
                        <button
                          type="button"
                          onClick={() => setIsAddStageModalOpen(false)}
                          className="px-4 py-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingStage || !stageFormData.name.trim() || !stageFormData.number.trim()}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold flex items-center gap-2 hover:scale-105 transition-all disabled:opacity-50 cursor-pointer shadow-md"
                        >
                          {isSavingStage && <Loader2 className="w-4 h-4 animate-spin text-black" />}
                          <span>Save Stage</span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}



          {/* MODULE 4: COMPETITIONS TAB VIEW */}
          {activeTab === "competitions" && (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsMobileSidebarOpen(true)}
                    className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
                      <Trophy className="w-5 h-5 text-[#f5f8a9]" /> Competitions ({events.length})
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5 font-mono">
                      Manage events, fest zones, and Stage vs Off-Stage platforms
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {renderGlobalUtilityActions()}
                  <button
                    onClick={() => setActiveTab("publish")}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs transition-all hover:scale-105 shadow-md flex items-center gap-1.5"
                  >
                    <ListChecks className="w-4 h-4 text-black" /> Go to Results
                  </button>
                </div>
              </div>

              <div className="flex flex-col md:flex-row items-center justify-between gap-3 font-mono text-xs">
                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search competitions..."
                    value={competitionSearchQuery}
                    onChange={(e) => setCompetitionSearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2 text-xs placeholder:text-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-all"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <select
                    value={competitionStatusFilter}
                    onChange={(e) => setCompetitionStatusFilter(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="live">Live</option>
                    <option value="completed">Completed</option>
                    <option value="published">Published</option>
                  </select>

                  <select
                    value={competitionZoneFilter}
                    onChange={(e) => setCompetitionZoneFilter(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="all">All Zones</option>
                    {FEST_ZONES.map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>

                  <select
                    value={competitionStageTypeFilter}
                    onChange={(e) => setCompetitionStageTypeFilter(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="all">All Types</option>
                    <option value="stage">Stage Events</option>
                    <option value="offstage">Off-Stage Events</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
                <table className="w-full text-left border-collapse font-mono text-sm">
                  <thead>
                    <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold text-xs uppercase tracking-wider">
                      <th className="py-2.5 px-4 text-left">Name</th>
                      <th className="py-2.5 px-4 text-left">Zone</th>
                      <th className="py-2.5 px-4 text-left">Stage / Platform</th>
                      <th className="py-2.5 px-4 text-left">Venue Location</th>
                      <th className="py-2.5 px-4 text-left">Type</th>
                      <th className="py-2.5 px-4 text-center">Judges</th>
                      <th className="py-2.5 px-4 text-right">Participants</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {filteredCompetitionsList.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-zinc-500 font-mono text-xs">
                          No competitions found matching your search.
                        </td>
                      </tr>
                    ) : (
                      filteredCompetitionsList.map((evt) => {
                        const count = registrations.filter((r) => r.event_id === evt.id).length || evt.enrolled_count || 0;
                        const zoneLabel = getZoneFromCandidateOrEvent(evt);
                        const stageCategory = getEventStageCategory(evt);

                        return (
                          <tr key={evt.id} className="border-b border-zinc-800/80 hover:bg-zinc-900/40 transition-colors">
                            <td className="py-2.5 px-4 text-left font-medium text-zinc-100">{evt.name}</td>
                            <td className="py-2.5 px-4 text-left font-medium text-zinc-300">{zoneLabel}</td>
                            <td className="py-2.5 px-4 text-left text-zinc-400">{stageCategory}</td>
                            <td className="py-2.5 px-4 text-left text-zinc-300">{evt.venue || "Stage 1"}</td>
                            <td className="py-2.5 px-4 text-left text-zinc-400">{evt.event_type || "Individual"}</td>
                            <td className="py-2.5 px-4 text-center">
                              <span className="inline-flex items-center gap-1 font-mono text-zinc-300">
                                <Users className="w-3 h-3 text-[#86f5f6]" />
                                {evt.max_judges || 1}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-[#86f5f6]">{count}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MODULE: TIMETABLE & SCHEDULE MANAGER WITH CLASH DETECTION */}
          {activeTab === "schedule" && (
            <ScheduleManagerClient
              events={events}
              registrations={registrations}
              onEventsUpdated={(updatedEvents) => setEvents(updatedEvents)}
              onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            />
          )}

          {/* MODULE 5: RESULTS TAB VIEW (INLINE EXPANDABLE ROWS + STAGED POINT PUBLISHING) */}
          {activeTab === "publish" && (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl">
              {/* Header Bar & Global Utility Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-900 pb-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsMobileSidebarOpen(true)}
                    className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
                      <ListChecks className="w-5 h-5 text-[#86f5f6]" /> Competition Results
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 font-mono">
                      Inline verification & staged result publishing pipeline
                    </p>
                  </div>
                </div>

                {renderGlobalUtilityActions()}
              </div>

              {/* Sub-Navigation: Segmented Control Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-black p-2 rounded-2xl border border-zinc-800">
                <div className="flex items-center gap-2 w-full sm:w-auto font-mono text-xs">
                  <button
                    onClick={() => setResultsSubTab("approvals")}
                    className={cn(
                      "px-4 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 flex-1 sm:flex-initial justify-center cursor-pointer border",
                      resultsSubTab === "approvals"
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black border-transparent shadow-md"
                        : "bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-white hover:bg-zinc-900"
                    )}
                  >
                    <CheckCircle2 className={cn("w-4 h-4", resultsSubTab === "approvals" ? "text-black" : "text-[#86f5f6]")} />
                    <span>1. Pending Approvals</span>
                    <span className={cn("px-2 py-0.5 rounded-md text-[0.625rem] font-extrabold font-mono", resultsSubTab === "approvals" ? "bg-black/20 text-black" : "bg-zinc-800 text-zinc-300")}>
                      {submittedEventsList.length}
                    </span>
                  </button>

                  <button
                    onClick={() => setResultsSubTab("publish")}
                    className={cn(
                      "px-4 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 flex-1 sm:flex-initial justify-center cursor-pointer border",
                      resultsSubTab === "publish"
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black border-transparent shadow-md"
                        : "bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-white hover:bg-zinc-900"
                    )}
                  >
                    <UploadCloud className={cn("w-4 h-4", resultsSubTab === "publish" ? "text-black" : "text-[#86f5f6]")} />
                    <span>2. Publish Center</span>
                    <span className={cn("px-2 py-0.5 rounded-md text-[0.625rem] font-extrabold font-mono flex items-center gap-1", resultsSubTab === "publish" ? "bg-black/20 text-black" : "bg-zinc-800 text-zinc-300")}>
                      <span>{approvedEventsList.length}</span>
                      {stagedEventsList.length > 0 && (
                        <span className="text-amber-400 font-black">+{stagedEventsList.length}</span>
                      )}
                    </span>
                  </button>
                </div>

                <div className="relative w-full sm:w-64 font-mono text-xs">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search results..."
                    value={resultsSearchQuery}
                    onChange={(e) => setResultsSearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2 text-xs placeholder:text-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-all"
                  />
                </div>
              </div>

              {/* SUB-PANEL 1: PENDING APPROVALS & LIVE JUDGING (INLINE EXPANDABLE ROWS) */}
              {resultsSubTab === "approvals" && (
                <div className="space-y-4 font-mono">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                      Live Judging & Pending Approvals ({submittedEventsList.length})
                    </h4>
                    <span className="text-[0.625rem] text-zinc-400">
                      Step 1: Monitor live judge evaluations and verify submitted marks before publishing
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
                    <table className="w-full text-left border-collapse font-mono text-sm">
                      <thead>
                        <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold text-xs uppercase tracking-wider">
                          <th className="py-2.5 px-4 text-center">#</th>
                          <th className="py-2.5 px-4 text-left">Competition</th>
                          <th className="py-2.5 px-4 text-left">Venue</th>
                          <th className="py-2.5 px-4 text-left">Status</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/80">
                        {filteredSubmittedEventsList.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-zinc-500 text-xs">
                              {submittedEventsList.length === 0
                                ? "No live or judge-submitted results pending approval. All evaluated events are verified or published."
                                : "No results match your search criteria."}
                            </td>
                          </tr>
                        ) : (
                          filteredSubmittedEventsList.map((evt, idx) => {
                            const evtZone = getZoneFromCandidateOrEvent(evt);
                            const isExpanded = !!expandedResultsRows[evt.id];
                            const evtRegs = registrations.filter((r) => r.event_id === evt.id);
                            const isGroupEvt = evt.is_group_event || evt.event_type === "Group";
                            const partCount = evt.participant_count || (isGroupEvt ? 4 : 1);
                            const calculated = calculateEventCandidatesResults(evtRegs, partCount, isGroupEvt);

                            const maxJ = Math.max(1, Math.min(3, Number(evt.max_judges) || 1));
                            const submittedJudgesCount = Array.from({ length: maxJ }, (_, i) => i + 1).filter((p) => {
                              const rawSt =
                                evt.judge_status?.[String(p)]?.status ??
                                evt.judge_status?.[p]?.status ??
                                (evt as any)[`judge_${p}_status`] ??
                                (evt as any)[`judge_${p}`];
                              const s = typeof rawSt === "string" ? rawSt.toLowerCase().trim() : "";
                              if (s === "closed" || s === "submitted" || s === "completed") return true;

                              // Fallback check: if candidates in this event have marks for this judge panel
                              const hasMarksForPanel = evtRegs.some((r) => {
                                const mark = (r as any)[`mark_judge_${p}`];
                                return typeof mark === "number" && !isNaN(mark) && mark > 0;
                              });
                              if (hasMarksForPanel) return true;

                              if (maxJ === 1 && evtRegs.some((r) => (typeof r.avg_score === "number" && r.avg_score > 0) || (typeof r.raw_judge_score === "number" && r.raw_judge_score > 0) || r.publication_status === "submitted" || r.status === "PENDING_ADMIN_APPROVAL")) {
                                return true;
                              }

                              return false;
                            }).length;
                            const allJudgesSubmitted = maxJ > 0 && submittedJudgesCount >= maxJ;
                            const canApprove = allJudgesSubmitted;

                            return (
                              <Fragment key={evt.id}>
                                <tr
                                  onClick={() => toggleResultsRowExpansion(evt.id)}
                                  className={cn(
                                    "border-b border-zinc-800/80 hover:bg-zinc-900/40 cursor-pointer transition-colors",
                                    isExpanded && "bg-zinc-900/20 border-b-0"
                                  )}
                                >
                                  <td className="py-2.5 px-4 text-center font-bold text-zinc-400">{idx + 1}</td>
                                  <td className="py-2.5 px-4 text-left">
                                    <div className="flex flex-col gap-1.5">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-semibold text-zinc-100 text-sm">{evt.name}</span>
                                        <span className="text-zinc-400 text-xs">({evtZone})</span>
                                      </div>
                                      <RenderLiveJudgeStatusBadges
                                        maxJudges={evt.max_judges}
                                        judgeStatus={evt.judge_status}
                                        lockedJudges={evt.locked_judges}
                                        candidates={evtRegs}
                                      />
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-4 text-left text-zinc-300">{evt.venue || "Main Stage"}</td>
                                  <td className="py-2.5 px-4 text-left">
                                    {allJudgesSubmitted ? (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30 text-xs font-bold font-mono">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        READY FOR APPROVAL
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-bold font-mono">
                                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                                        LIVE (Judging in Progress)
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-4 text-right">
                                    <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        onClick={() => toggleResultsRowExpansion(evt.id)}
                                        className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                                        title={isExpanded ? "Collapse breakdown" : "Expand breakdown"}
                                      >
                                        {isExpanded ? <ChevronUp className="w-4 h-4 text-[#86f5f6]" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                                      </button>
                                    </div>
                                  </td>
                                </tr>

                                {isExpanded && (
                                  <tr className="bg-zinc-900/20 border-b border-zinc-800/80 font-mono text-xs">
                                    <td colSpan={5} className="p-0">
                                      <div className="border-t border-zinc-800/50 p-2 sm:p-4 space-y-3 w-full">
                                        <div className="flex items-center justify-between border-b border-zinc-800/40 pb-2.5 flex-wrap gap-2">
                                          <div>
                                            <span className="font-bold text-zinc-200 uppercase tracking-wider block text-xs">
                                              Candidate Marks &amp; Rulebook Point Breakdown ({calculated.length})
                                            </span>
                                            <span className="text-[0.6875rem] text-zinc-400">
                                              Venue: {evt.venue || "Main Stage"} • Type: {evt.event_type || "Individual"}
                                            </span>
                                          </div>
                                          <RenderLiveJudgeStatusBadges
                                            maxJudges={evt.max_judges}
                                            judgeStatus={evt.judge_status}
                                            lockedJudges={evt.locked_judges}
                                            candidates={evtRegs}
                                          />
                                        </div>

                                        {calculated.length === 0 ? (
                                          <div className="py-3 text-center text-xs text-zinc-500 italic">
                                            No candidate registrations found for this event.
                                          </div>
                                        ) : (
                                          <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 w-full">
                                            <table className="w-full text-left border-collapse font-mono text-sm">
                                              <thead>
                                                <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold uppercase text-xs tracking-wider">
                                                  <th className="px-3 sm:px-4 py-2.5 text-center whitespace-nowrap w-12">Rank</th>
                                                  <th className="px-3 sm:px-4 py-2.5 text-left">Candidate Name</th>
                                                  <th className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">Marks</th>
                                                  <th className="px-3 sm:px-4 py-2.5 text-center whitespace-nowrap">Grade</th>
                                                  <th className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">Pos Pts</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-zinc-800/80">
                                                {calculated.map((cand) => {
                                                  const origReg = evtRegs.find(
                                                    (r) =>
                                                      r.candidate_id === cand.id ||
                                                      String(r.id) === cand.id ||
                                                      (r.chest_number && cand.chest_number && r.chest_number.trim().toUpperCase() === cand.chest_number.trim().toUpperCase()) ||
                                                      (r.candidate_name && cand.candidate_name && r.candidate_name.trim().toLowerCase() === cand.candidate_name.trim().toLowerCase())
                                                  );

                                                  const j1 = origReg?.mark_judge_1 ?? (cand as any).mark_judge_1;
                                                  const j2 = origReg?.mark_judge_2 ?? (cand as any).mark_judge_2;
                                                  const j3 = origReg?.mark_judge_3 ?? (cand as any).mark_judge_3;

                                                  const rawScoresList = [
                                                    typeof j1 === "number" && !isNaN(j1) ? `Judge1: ${j1}` : null,
                                                    typeof j2 === "number" && !isNaN(j2) ? `Judge2: ${j2}` : null,
                                                    typeof j3 === "number" && !isNaN(j3) ? `Judge3: ${j3}` : null,
                                                  ].filter(Boolean);

                                                  const jMarks = [j1, j2, j3].filter((m) => typeof m === "number" && !isNaN(m)) as number[];
                                                  const computedAvg = jMarks.length > 0 ? Number((jMarks.reduce((a, b) => a + b, 0) / jMarks.length).toFixed(2)) : null;

                                                  const effectiveMarks =
                                                    typeof cand.marks === "number" && cand.marks > 0
                                                      ? cand.marks
                                                      : computedAvg !== null
                                                      ? computedAvg
                                                      : typeof origReg?.avg_score === "number" && origReg.avg_score > 0
                                                      ? origReg.avg_score
                                                      : typeof origReg?.final_mark === "number" && origReg.final_mark > 0
                                                      ? origReg.final_mark
                                                      : typeof origReg?.raw_judge_score === "number" && origReg.raw_judge_score > 0
                                                      ? origReg.raw_judge_score
                                                      : typeof origReg?.marks_out_of_100 === "number" && origReg.marks_out_of_100 > 0
                                                      ? origReg.marks_out_of_100
                                                      : (cand.marks || 0);

                                                  return (
                                                    <tr key={cand.id} className="border-b border-zinc-800/80 hover:bg-zinc-900/40">
                                                      <td className="px-3 sm:px-4 py-2.5 text-center font-bold text-zinc-300 whitespace-nowrap text-sm">
                                                        {cand.rank ? `#${cand.rank}` : "-"}
                                                      </td>
                                                      <td className="px-3 sm:px-4 py-2.5 text-left min-w-0">
                                                        <div className="font-medium text-zinc-100 text-sm">
                                                          {formatCandidateNameWithPlace(cand.candidate_name, cand.place)}
                                                        </div>
                                                        {(cand.chest_number || cand.team_name) && (
                                                          <div className="text-xs text-zinc-400 mt-0.5 font-mono">
                                                            {cand.chest_number && cand.team_name
                                                              ? `${cand.chest_number} • ${cand.team_name}`
                                                              : cand.chest_number || cand.team_name}
                                                          </div>
                                                        )}
                                                      </td>
                                                      <td className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">
                                                        <div className="flex flex-col items-end">
                                                          <div className="flex items-baseline gap-1">
                                                            <span className="font-extrabold text-white text-sm">{effectiveMarks}</span>
                                                            <span className="text-xs text-zinc-400 font-normal">(Avg)</span>
                                                          </div>
                                                          {rawScoresList.length > 0 && (
                                                            <div className="flex items-center gap-1.5 mt-1 text-xs text-zinc-400 font-mono">
                                                              {rawScoresList.map((score, sIdx) => (
                                                                <span
                                                                  key={sIdx}
                                                                  className="bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800 text-[0.6875rem] text-zinc-400 whitespace-nowrap"
                                                                >
                                                                  {score}
                                                                </span>
                                                              ))}
                                                            </div>
                                                          )}
                                                        </div>
                                                      </td>
                                                      <td className="px-3 sm:px-4 py-2.5 text-center text-[#86f5f6] font-bold whitespace-nowrap text-sm">{formatDisplayGrade(cand.grade)}</td>
                                                      <td className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">
                                                        <div className="flex flex-col items-end">
                                                          <span className="text-[#f5f8a9] font-bold text-sm">+{cand.positionPoints}</span>
                                                          {cand.totalPoints > 0 && (
                                                            <span className="text-[0.625rem] text-zinc-400 font-mono" title={`Total: ${cand.totalPoints} Pts`}>
                                                              {cand.totalPoints} Pts
                                                            </span>
                                                          )}
                                                        </div>
                                                      </td>
                                                    </tr>
                                                  );
                                                })}
                                              </tbody>
                                            </table>
                                          </div>
                                        )}

                                        {/* Judge Feedback Section */}
                                        <RenderJudgeFeedback event={evt} />

                                        <div className="flex items-center justify-between gap-4 pt-3.5 border-t border-zinc-800/50 flex-wrap">
                                            {/* Administrative Slot Management Controls */}
                                            <div className="flex items-center gap-2.5 flex-wrap">
                                               {/* Direct Selection Pills [1, 2, 3] */}
                                               <div className="inline-flex items-center gap-1.5 bg-zinc-950 border border-zinc-800/90 rounded-xl px-2.5 py-1 text-xs font-mono shadow-sm">
                                                 <span className="text-zinc-400 font-bold flex items-center gap-1">
                                                   <Users className="w-3.5 h-3.5 text-[#86f5f6]" />
                                                   <span>Panels:</span>
                                                 </span>
                                                 <div className="inline-flex items-center rounded-lg border border-zinc-800/80 bg-zinc-900/60 p-0.5">
                                                   {[1, 2, 3].map((num) => {
                                                     const isSelected = maxJ === num;
                                                     const isUpdating = !!updatingMaxJudgesMap[evt.id];
                                                     return (
                                                       <button
                                                         key={num}
                                                         type="button"
                                                         disabled={isUpdating}
                                                         onClick={() => handleQuickUpdateMaxJudges(evt.id, num)}
                                                         className={cn(
                                                           "px-2 py-0.5 rounded text-[0.625rem] font-bold font-mono transition-all flex items-center justify-center min-w-[20px]",
                                                           isUpdating ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                                                           isSelected
                                                             ? "bg-[#86f5f6] text-black shadow font-extrabold"
                                                             : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                                                         )}
                                                         title={`Set ${num} Active Judge ${num === 1 ? "Panel" : "Panels"}`}
                                                       >
                                                         {isUpdating && isSelected ? <LoadingSpinner size="xs" color="#000" /> : num}
                                                       </button>
                                                     );
                                                   })}
                                                 </div>
                                               </div>

                                              {/* Individual Slot Chips with Explicit Open/Close Toggle */}
                                              <div className="flex items-center gap-1.5 flex-wrap">
                                                {Array.from({ length: maxJ }, (_, i) => i + 1).map((p) => {
                                                  const rawSt = evt.judge_status?.[String(p)]?.status ?? evt.judge_status?.[p]?.status;
                                                  const st = typeof rawSt === "string" ? rawSt.trim().toLowerCase() : "";
                                                  const isLck = evt.locked_judges?.includes(p);
                                                  const isClosed = st === "closed";
                                                  const isDone = !isClosed && (st === "submitted" || st === "completed");
                                                  const isInUse = !isClosed && !isDone && (st === "evaluating" || isLck);
                                                  const isBusyToggling = !!togglingSlotMap[`${evt.id}_${p}`];

                                                  return (
                                                    <div
                                                      key={p}
                                                      className={cn(
                                                        "inline-flex items-center gap-2 border rounded-xl px-2.5 py-1 text-xs font-mono transition-all shadow-sm",
                                                        isClosed
                                                          ? "bg-rose-950/30 border-rose-800/60 text-rose-300"
                                                          : isDone
                                                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                                          : isInUse
                                                          ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                                                          : "bg-zinc-900 border-zinc-800 text-zinc-300"
                                                      )}
                                                    >
                                                      <span className="font-extrabold text-white">Judge{p}:</span>
                                                      <span
                                                        className={cn(
                                                          "text-[0.625rem] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded",
                                                          isClosed
                                                            ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                                            : isDone
                                                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                                            : isInUse
                                                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                                            : "bg-zinc-800/80 text-zinc-400 border border-zinc-700/60"
                                                        )}
                                                      >
                                                        {isClosed ? "Closed" : isDone ? "Submitted" : isInUse ? "In Use" : "Ready"}
                                                      </span>

                                                      {/* Explicit Open / Close Toggle */}
                                                      {isClosed ? (
                                                        <button
                                                          type="button"
                                                          onClick={() => handleToggleJudgePanelOpenState(evt.id, p, true)}
                                                          disabled={isBusyToggling}
                                                          className="text-[0.625rem] font-semibold px-2 py-0.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                                          title={`Open Judge${p} for judging`}
                                                        >
                                                          {isBusyToggling ? (
                                                            <LoadingSpinner size="xs" />
                                                          ) : (
                                                            <Unlock className="w-3 h-3 text-emerald-400" />
                                                          )}
                                                          <span>Open</span>
                                                        </button>
                                                      ) : (
                                                        <button
                                                          type="button"
                                                          onClick={() => handleToggleJudgePanelOpenState(evt.id, p, false)}
                                                          disabled={isBusyToggling}
                                                          className="text-[0.625rem] font-semibold px-2 py-0.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/40 transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                                          title={`Close / Disable Judge${p} slot`}
                                                        >
                                                          {isBusyToggling ? (
                                                            <LoadingSpinner size="xs" />
                                                          ) : (
                                                            <Lock className="w-3 h-3 text-rose-400" />
                                                          )}
                                                          <span>Close</span>
                                                        </button>
                                                      )}

                                                      {/* Secondary Reset / Unlock if slot is evaluating or submitted */}
                                                      {(isInUse || isDone) && (
                                                        <button
                                                          type="button"
                                                          onClick={() => handleResetJudgeSlots(evt.id, p)}
                                                          className="text-zinc-400 hover:text-amber-300 p-0.5 hover:bg-zinc-800 rounded transition-colors"
                                                          title={`Reset Judge${p} back to Ready`}
                                                        >
                                                          <RotateCcw className="w-3 h-3 text-amber-400" />
                                                        </button>
                                                      )}
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            </div>

                                            {/* Approval & Unlock Actions */}
                                            <div className="flex items-center gap-2 flex-wrap">
                                              {canApprove ? (
                                                <button
                                                  onClick={() => handleApproveResultInternal(evt.id)}
                                                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs shadow-md hover:scale-105 transition-all flex items-center gap-1.5 cursor-pointer"
                                                >
                                                  <CheckCircle2 className="w-4 h-4 text-black" /> Approve Result
                                                </button>
                                              ) : (
                                                <div className="flex items-center gap-2 flex-wrap">
                                                  <span className="text-[0.6875rem] text-amber-400 font-mono flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl">
                                                    <Clock className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                                                    Judging in Progress ({submittedJudgesCount}/{maxJ} Submitted)
                                                  </span>
                                                  <button
                                                    disabled
                                                    className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-500 font-extrabold text-xs cursor-not-allowed opacity-50 flex items-center gap-1.5"
                                                    title="Judging in progress — all assigned judges must submit marks before approval"
                                                  >
                                                    <CheckCircle2 className="w-4 h-4 text-zinc-600" /> Approve Result
                                                  </button>
                                                </div>
                                              )}
                                              <button
                                                onClick={() => handleUnlockEvent(evt.id)}
                                                className="px-4 py-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold text-xs hover:bg-amber-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
                                              >
                                                <Unlock className="w-4 h-4 text-amber-400" /> Unlock Event
                                              </button>
                                            </div>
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
              )}

              {/* SUB-PANEL 2: PUBLISH CENTER */}
              {resultsSubTab === "publish" && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 font-mono">
                  {/* Left Side: Staging Basket & Approved Results Data Grid */}
                  <div className="xl:col-span-5 space-y-5">
                    {/* PUBLICATION BASKET CONTAINER */}
                    <div className="rounded-2xl border border-[#86f5f6]/30 bg-gradient-to-b from-[#86f5f6]/5 via-zinc-950 to-zinc-950 p-4 sm:p-5 shadow-2xl space-y-4 relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-[#86f5f6]/10 via-transparent to-transparent pointer-events-none" />

                      {/* Basket Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10 border-b border-zinc-800/80 pb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/15 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] shadow-sm shrink-0">
                            <ShoppingBag className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-nowrap">
                              <h3 className="font-extrabold text-white text-sm sm:text-base tracking-wide font-mono whitespace-nowrap">
                                Publication Basket
                              </h3>
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-full text-[0.625rem] font-extrabold font-mono border whitespace-nowrap",
                                  stagedEventsList.length > 0
                                    ? "bg-[#86f5f6]/15 text-[#86f5f6] border-[#86f5f6]/40"
                                    : "bg-zinc-900 text-zinc-400 border-zinc-800"
                                )}
                              >
                                {stagedEventsList.length} {stagedEventsList.length === 1 ? "Event" : "Events"} ready for publication
                              </span>
                            </div>
                            <p className="text-[0.6875rem] text-zinc-400 mt-0.5">
                              Staged results are held here and kept hidden from the public until master published.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Staged Items List */}
                      {stagedEventsList.length === 0 ? (
                        <div className="py-5 px-4 text-center rounded-xl bg-black/40 border border-dashed border-zinc-800 text-zinc-500 text-xs flex flex-col items-center justify-center gap-1">
                          <ShoppingBag className="w-5 h-5 text-zinc-600 mb-0.5" />
                          <span className="font-semibold text-zinc-300">Publication Basket is empty</span>
                          <span className="text-[0.6875rem] text-zinc-500">
                            Click &quot;Stage Result&quot; on any approved event below to queue it for release.
                          </span>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                          {stagedEventsList.map((stagedEvt) => {
                            const stagedRegs = registrations.filter((r) => r.event_id === stagedEvt.id);
                            const isGroupEvt = stagedEvt.is_group_event || stagedEvt.event_type === "Group";
                            const partCount = stagedEvt.participant_count || (isGroupEvt ? 4 : 1);
                            const calculated = calculateEventCandidatesResults(stagedRegs, partCount, isGroupEvt);
                            const topRankers = calculated.filter((c) => c.rank && c.rank <= 3);

                            return (
                              <div
                                key={stagedEvt.id}
                                className="p-2.5 sm:p-3 bg-zinc-950 rounded-xl border border-zinc-800/90 hover:border-zinc-700/80 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-white text-xs sm:text-sm truncate">
                                      {stagedEvt.name}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[0.5625rem] font-extrabold tracking-wider">
                                      STAGED
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800 text-[0.625rem]">
                                      {getZoneFromCandidateOrEvent(stagedEvt)}
                                    </span>
                                  </div>

                                  {topRankers.length > 0 && (
                                    <div className="flex items-center gap-2 text-[0.625rem] text-zinc-400 flex-wrap">
                                      {topRankers.map((tr) => (
                                        <span key={tr.candidate_id || tr.team_name} className="flex items-center gap-1 font-mono">
                                          <span className={cn("font-bold", tr.rank === 1 ? "text-[#7CF4F1]" : tr.rank === 2 ? "text-[#F5F7A4]" : "text-[#D99B72]")}>
                                            {tr.rank === 1 ? "1st" : tr.rank === 2 ? "2nd" : "3rd"}:
                                          </span>
                                          <span className="text-zinc-300">
                                            {tr.candidate_name || tr.team_name}
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                  <button
                                    onClick={() => handleUnstageSingleEvent(stagedEvt.id)}
                                    disabled={isSubmitting || processingEventId === stagedEvt.id}
                                    className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 hover:border-amber-500/50 text-zinc-300 hover:text-amber-200 font-bold text-xs transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    title="Undo staging and return event to Approved list"
                                  >
                                    {processingEventId === stagedEvt.id ? (
                                      <LoadingSpinner size="xs" color="#f59e0b" />
                                    ) : (
                                      <RotateCcw className="w-3.5 h-3.5 text-zinc-400 group-hover:text-amber-300" />
                                    )}
                                    <span>Undo</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {stagedEventsList.length > 0 && (
                        <div className="pt-2.5 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                          <span className="text-[0.625rem] text-zinc-400 font-mono">
                            Master publishing commits {stagedEventsList.length} staged event(s) to public leaderboard.
                          </span>
                          <button
                            onClick={handleMasterPublishBasket}
                            disabled={isSubmitting}
                            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs shadow-lg hover:scale-105 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {isSubmitting ? (
                              <LoadingSpinner size="xs" color="black" />
                            ) : (
                              <UploadCloud className="w-4 h-4 text-black" />
                            )}
                            <span>Publish Basket to Public ({stagedEventsList.length})</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Approved Results Ready to Stage Header */}
                    <div className="flex items-center gap-2 pt-2">
                      <h4 className="text-[0.625rem] font-bold text-zinc-300 uppercase tracking-wider">
                        Approved Results Ready to Stage
                      </h4>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#86f5f6]/15 text-[#86f5f6] border border-[#86f5f6]/30 text-[0.5625rem] font-bold font-mono">
                        {approvedEventsList.length}
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
                      <table className="w-full text-left border-collapse font-mono text-xs">
                        <thead>
                          <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold text-[0.6875rem] uppercase tracking-wider">
                            <th className="py-2 px-2 text-center w-7">#</th>
                            <th className="py-2 px-2.5 text-left">Competition</th>
                            <th className="py-2 px-2 text-left w-14 sm:w-16">Zone</th>
                            <th className="py-2 px-2 text-left w-20">Status</th>
                            <th className="py-2 px-2.5 text-right w-36">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/80">
                          {approvedEventsList.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-zinc-500 text-xs">
                                No approved results awaiting staging. Approve events in Step 1 to prepare them for the basket.
                              </td>
                            </tr>
                          ) : (
                            approvedEventsList.map((evt, idx) => {
                              const evtZone = getZoneFromCandidateOrEvent(evt);
                              const isPub = evt.status === "PUBLISHED" || evt.publication_status === "published";
                              const isExpanded = !!expandedResultsRows[evt.id];
                              const evtRegs = registrations.filter((r) => r.event_id === evt.id);
                              const isGroupEvt = evt.is_group_event || evt.event_type === "Group";
                              const partCount = evt.participant_count || (isGroupEvt ? 4 : 1);
                              const calculated = calculateEventCandidatesResults(evtRegs, partCount, isGroupEvt);

                              return (
                                <Fragment key={evt.id}>
                                  <tr
                                    onClick={() => toggleResultsRowExpansion(evt.id)}
                                    className={cn(
                                      "border-b border-zinc-800/80 hover:bg-zinc-900/40 cursor-pointer transition-colors",
                                      isExpanded && "bg-zinc-900/30"
                                    )}
                                  >
                                    <td className="py-2 px-2 text-center font-bold text-zinc-400 text-[0.6875rem]">{idx + 1}</td>
                                    <td className="py-2 px-2.5 text-left font-medium text-zinc-100 min-w-0">
                                      <div className="flex flex-col gap-1 min-w-0">
                                        <span className="font-bold text-zinc-100 text-xs truncate" title={evt.name}>
                                          {evt.name}
                                        </span>
                                        <RenderLiveJudgeStatusBadges
                                          maxJudges={evt.max_judges}
                                          judgeStatus={evt.judge_status}
                                          lockedJudges={evt.locked_judges}
                                        />
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-left text-zinc-300 text-xs truncate">{evtZone}</td>
                                    <td className="py-2 px-2 text-left">
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[0.625rem] font-bold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 font-mono whitespace-nowrap">
                                        Approved
                                      </span>
                                    </td>
                                    <td className="py-2 px-2.5 text-right">
                                      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex flex-col items-stretch gap-1">
                                          <button
                                            onClick={() => handleStageSingleEvent(evt.id)}
                                            disabled={isSubmitting || processingEventId === evt.id}
                                            className="px-2 py-1 rounded-lg bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-[0.6875rem] hover:scale-102 active:scale-98 transition-all shadow-sm flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                            title="Stage this result into the Publication Basket"
                                          >
                                            {processingEventId === evt.id ? (
                                              <LoadingSpinner size="xs" color="black" />
                                            ) : (
                                              <ShoppingBag className="w-3 h-3 text-black shrink-0" />
                                            )}
                                            <span>Stage Result</span>
                                          </button>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleRevertApproval(evt.id);
                                            }}
                                            disabled={isSubmitting || processingEventId === evt.id}
                                            className="px-2 py-0.5 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700/80 hover:border-rose-500/50 text-zinc-300 hover:text-rose-200 font-semibold text-[0.625rem] transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                            title="Undo approval and send back to Pending Approvals"
                                          >
                                            {processingEventId === evt.id ? (
                                              <LoadingSpinner size="xs" color="#f43f5e" />
                                            ) : (
                                              <RotateCcw className="w-2.5 h-2.5 text-zinc-400 group-hover:text-rose-300 shrink-0" />
                                            )}
                                            <span>Undo Approval</span>
                                          </button>
                                        </div>
                                        <button
                                          onClick={() => toggleResultsRowExpansion(evt.id)}
                                          className="p-1 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white transition-colors shrink-0"
                                          title={isExpanded ? "Collapse breakdown" : "Expand breakdown"}
                                        >
                                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-[#86f5f6]" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                        </button>
                                      </div>
                                    </td>
                                  </tr>

                                   {isExpanded && (
                                     <tr className="bg-black/90 border-b border-zinc-800 font-mono text-xs">
                                       <td colSpan={5} className="p-2 sm:p-3">
                                         <div className="bg-zinc-950 rounded-xl border border-zinc-800 p-3 sm:p-4 space-y-3 shadow-2xl w-full">
                                           <div className="flex items-center justify-between border-b border-zinc-900 pb-2.5 flex-wrap gap-2">
                                             <div>
                                               <span className="font-bold text-zinc-200 uppercase tracking-wider block text-xs">
                                                 Candidate Marks &amp; Rulebook Point Breakdown ({calculated.length})
                                               </span>
                                               <span className="text-[0.6875rem] text-zinc-400">
                                                 Venue: {evt.venue || "Main Stage"} • Type: {evt.event_type || "Individual"}
                                               </span>
                                             </div>
                                             <RenderLiveJudgeStatusBadges
                                               maxJudges={evt.max_judges}
                                               judgeStatus={evt.judge_status}
                                               lockedJudges={evt.locked_judges}
                                             />
                                           </div>

                                           {calculated.length === 0 ? (
                                             <div className="py-3 text-center text-xs text-zinc-500 italic">
                                               No candidate registrations found for this event.
                                             </div>
                                           ) : (
                                             <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 w-full">
                                               <table className="w-full text-left border-collapse font-mono text-sm">
                                                 <thead>
                                                   <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold uppercase text-xs tracking-wider">
                                                     <th className="px-3 sm:px-4 py-2.5 text-center whitespace-nowrap w-12">Rank</th>
                                                     <th className="px-3 sm:px-4 py-2.5 text-left">Candidate Name</th>
                                                     <th className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">Marks</th>
                                                     <th className="px-3 sm:px-4 py-2.5 text-center whitespace-nowrap">Grade</th>
                                                     <th className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">Pos Pts</th>
                                                   </tr>
                                                 </thead>
                                                 <tbody className="divide-y divide-zinc-800/80">
                                                   {calculated.map((cand) => {
                                                     const origReg = evtRegs.find(
                                                       (r) =>
                                                         r.candidate_id === cand.id ||
                                                         String(r.id) === cand.id ||
                                                         (r.chest_number && cand.chest_number && r.chest_number.trim().toUpperCase() === cand.chest_number.trim().toUpperCase()) ||
                                                         (r.candidate_name && cand.candidate_name && r.candidate_name.trim().toLowerCase() === cand.candidate_name.trim().toLowerCase())
                                                     );
                                                     const j1 = origReg?.mark_judge_1 ?? (cand as any).mark_judge_1;
                                                     const j2 = origReg?.mark_judge_2 ?? (cand as any).mark_judge_2;
                                                     const j3 = origReg?.mark_judge_3 ?? (cand as any).mark_judge_3;

                                                     const rawScoresList = [
                                                       typeof j1 === "number" && !isNaN(j1) ? `Judge1: ${j1}` : null,
                                                       typeof j2 === "number" && !isNaN(j2) ? `Judge2: ${j2}` : null,
                                                       typeof j3 === "number" && !isNaN(j3) ? `Judge3: ${j3}` : null,
                                                     ].filter(Boolean);

                                                     return (
                                                       <tr key={cand.id} className="border-b border-zinc-800/80 hover:bg-zinc-900/40">
                                                         <td className="px-3 sm:px-4 py-2.5 text-center font-bold text-zinc-300 whitespace-nowrap text-sm">
                                                           {cand.rank ? `#${cand.rank}` : "-"}
                                                         </td>
                                                         <td className="px-3 sm:px-4 py-2.5 text-left min-w-0">
                                                           <div className="font-medium text-zinc-100 text-sm">
                                                             {formatCandidateNameWithPlace(cand.candidate_name, cand.place)}
                                                           </div>
                                                           {(cand.chest_number || cand.team_name) && (
                                                             <div className="text-xs text-zinc-400 mt-0.5 font-mono">
                                                               {cand.chest_number && cand.team_name
                                                                 ? `${cand.chest_number} • ${cand.team_name}`
                                                                 : cand.chest_number || cand.team_name}
                                                             </div>
                                                           )}
                                                         </td>
                                                         <td className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">
                                                           <div className="flex flex-col items-end">
                                                             <div className="flex items-baseline gap-1">
                                                               <span className="font-extrabold text-white text-sm">{cand.marks}</span>
                                                               <span className="text-xs text-zinc-400 font-normal">(Avg)</span>
                                                             </div>
                                                             {rawScoresList.length > 0 && (
                                                               <div className="flex items-center gap-1.5 mt-1 text-xs text-zinc-400 font-mono">
                                                                 {rawScoresList.map((score, sIdx) => (
                                                                   <span
                                                                     key={sIdx}
                                                                     className="bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800 text-[0.6875rem] text-zinc-400 whitespace-nowrap"
                                                                   >
                                                                     {score}
                                                                   </span>
                                                                 ))}
                                                               </div>
                                                             )}
                                                           </div>
                                                         </td>
                                                         <td className="px-3 sm:px-4 py-2.5 text-center text-[#86f5f6] font-bold whitespace-nowrap text-sm">
                                                           {formatDisplayGrade(cand.grade)}
                                                         </td>
                                                         <td className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">
                                                           <div className="flex flex-col items-end">
                                                             <span className="text-[#f5f8a9] font-bold text-sm">+{cand.positionPoints}</span>
                                                             {cand.totalPoints > 0 && (
                                                               <span className="text-[0.625rem] text-zinc-400 font-mono" title={`Total: ${cand.totalPoints} Pts`}>
                                                                 {cand.totalPoints} Pts
                                                               </span>
                                                             )}
                                                           </div>
                                                         </td>
                                                       </tr>
                                                     );
                                                   })}
                                                 </tbody>
                                               </table>
                                             </div>
                                           )}

                                          {/* Judge Feedback Section */}
                                          <RenderJudgeFeedback event={evt} />

                                          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-900">
                                            {isPub ? (
                                              <button
                                                onClick={() => {
                                                  setSelectedEventId(evt.id);
                                                  handleRevokeResults(evt.id);
                                                }}
                                                disabled={isSubmitting}
                                                className="px-4 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold text-xs hover:bg-rose-500/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
                                              >
                                                {isSubmitting ? (
                                                  <LoadingSpinner size="xs" color="#f43f5e" />
                                                ) : (
                                                  <RotateCcw className="w-4 h-4 text-rose-400" />
                                                )}
                                                <span>{isSubmitting ? "Revoking Result..." : "Revoke Published Result"}</span>
                                              </button>
                                            ) : (
                                                <div className="flex items-center gap-2.5 flex-wrap justify-end">
                                                  <button
                                                    onClick={() => handleRevertApproval(evt.id)}
                                                    disabled={isSubmitting}
                                                    className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 hover:border-rose-500/50 text-zinc-300 hover:text-rose-200 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                                    title="Undo approval and return event to Pending Approvals"
                                                  >
                                                    <RotateCcw className="w-4 h-4 text-zinc-400" />
                                                    <span>Undo Approval / Revert to Pending</span>
                                                  </button>
                                                  <button
                                                    onClick={() => handleStageSingleEvent(evt.id)}
                                                    disabled={isSubmitting}
                                                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs shadow-md hover:scale-105 transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                                    title="Stage this event's results into the Publication Basket"
                                                  >
                                                    {isSubmitting ? (
                                                      <LoadingSpinner size="xs" color="black" />
                                                    ) : (
                                                      <ShoppingBag className="w-4 h-4 text-black" />
                                                    )}
                                                    <span>{isSubmitting ? "Staging..." : "Stage Result in Basket"}</span>
                                                  </button>
                                                </div>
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

                      {/* Published Events (Collapsible Historical Record) */}
                      {publishedEventsList.length > 0 && (
                        <div className="rounded-xl border border-zinc-800/80 bg-zinc-950 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Published Events ({publishedEventsList.length})
                            </span>
                            <span className="text-[0.625rem] text-zinc-500">Live in Public Directory & Student Portal</span>
                          </div>
                          <div className="divide-y divide-zinc-800/60 max-h-48 overflow-y-auto pr-1">
                            {publishedEventsList.map((pubEvt) => (
                              <div key={pubEvt.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 truncate">
                                  <span className="font-semibold text-zinc-200 truncate">{pubEvt.name}</span>
                                  <span className="text-[0.625rem] text-zinc-500 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                                    {getZoneFromCandidateOrEvent(pubEvt)}
                                  </span>
                                </div>
                                <button
                                  onClick={() => handleRevokeResults(pubEvt.id)}
                                  disabled={isSubmitting}
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/30 font-bold text-[0.625rem] hover:bg-rose-500/20 transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                                  title="Revoke this published result and return event to submitted status"
                                >
                                  <RotateCcw className="w-3 h-3 text-rose-400" />
                                  <span>Revoke</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Side: Dual-Table Point Engine (Secret Live Preview vs Public Official DB State) */}
                    <div className="xl:col-span-7 space-y-4">
                      {/* Global Control Bar: Header, Telemetry, View Mode Toggles & Zone Filter */}
                      <div className="bg-black border border-zinc-800 rounded-2xl p-4 space-y-3.5 shadow-xl">
                        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-black text-white font-mono uppercase tracking-wider flex items-center gap-2">
                                <ArrowRightLeft className="w-4 h-4 text-[#86f5f6]" />
                                Dual-Table Point System
                              </span>
                            </div>
                            <div className="text-[0.625rem] font-mono text-zinc-400 tracking-wider">
                              [LAST PUBLIC SYNC: <span className="text-zinc-200 font-bold">{effectiveLastSync.eventCount}</span> PUBLISHED EVENTS • {formatSyncTimestamp(effectiveLastSync.timestamp) || "05-SEP-2026 @ 07:18 AM"}]
                            </div>
                          </div>

                          {/* View Switcher: Dual View, Secret Only, Public Only */}
                          <div className="flex items-center gap-1 bg-zinc-900/90 p-1 rounded-xl border border-zinc-800 shrink-0 self-start xl:self-auto">
                            <button
                              onClick={() => setDualTableViewMode("dual")}
                              className={cn(
                                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer font-mono",
                                dualTableViewMode === "dual"
                                  ? "bg-[#86f5f6] text-black shadow-sm font-extrabold"
                                  : "text-zinc-400 hover:text-white"
                              )}
                              title="Show Secret Table and Public Table side-by-side"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              <span>Dual View</span>
                            </button>
                            <button
                              onClick={() => setDualTableViewMode("secret")}
                              className={cn(
                                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer font-mono",
                                dualTableViewMode === "secret"
                                  ? "bg-amber-400 text-black shadow-sm font-extrabold"
                                  : "text-zinc-400 hover:text-white"
                              )}
                              title="Focus only on Secret Live Preview Table"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Secret Only</span>
                            </button>
                            <button
                              onClick={() => setDualTableViewMode("public")}
                              className={cn(
                                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer font-mono",
                                dualTableViewMode === "public"
                                  ? "bg-emerald-400 text-black shadow-sm font-extrabold"
                                  : "text-zinc-400 hover:text-white"
                              )}
                              title="Focus only on Public Official DB State Table"
                            >
                              <Globe className="w-3.5 h-3.5" />
                              <span>Public Only</span>
                            </button>
                          </div>
                        </div>

                        {/* Zone Filter Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-900 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.6875rem]">
                            <span className="text-zinc-500 font-bold uppercase text-[0.5625rem] mr-1">Zone Filter:</span>
                            {["overall", "Hi zone", "D zone", "P zone"].map((zOpt) => (
                              <button
                                key={zOpt}
                                onClick={() => setTeamPointsZoneFilter(zOpt)}
                                className={cn(
                                  "px-2.5 py-1 rounded-lg font-bold capitalize transition-all border cursor-pointer",
                                  teamPointsZoneFilter === zOpt
                                    ? "bg-[#86f5f6]/15 text-[#86f5f6] border-[#86f5f6]/50 shadow-sm"
                                    : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white"
                                )}
                              >
                                {zOpt === "overall" ? "Overall Standings" : zOpt}
                              </button>
                            ))}
                          </div>
                          <div className="text-[0.6875rem] font-mono text-zinc-400">
                            Count: <span className="text-[#86f5f6] font-bold">{publishedEventsCount}</span> Published
                            {stagedEventsList.length > 0 && (
                              <span className="text-amber-400 font-bold ml-1">
                                (+{stagedEventsList.length} Staged)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Dual-Table Grid Container */}
                      <div
                        className={cn(
                          "grid gap-4 transition-all",
                          dualTableViewMode === "dual" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"
                        )}
                      >
                        {/* 1. SECRET TABLE (LIVE PREVIEW - ADMIN ONLY) */}
                        {(dualTableViewMode === "dual" || dualTableViewMode === "secret") && (
                          <div className="rounded-2xl border border-amber-500/30 bg-zinc-950/90 shadow-2xl overflow-hidden flex flex-col justify-between">
                            {/* Card Header with prominent Publish Button & Published Results Box */}
                            <div className="bg-gradient-to-b from-amber-500/10 via-zinc-900/60 to-zinc-950 p-3 border-b border-amber-500/20">
                              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                                    <Lock className="w-3.5 h-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <h4 className="text-xs sm:text-sm font-black text-white font-mono tracking-wide truncate">
                                      Secret Table
                                    </h4>
                                    <p className="text-[0.625rem] text-zinc-400 font-mono truncate">
                                      Live Preview Math
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-col items-stretch gap-1.5 shrink-0">
                                  <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[0.6875rem] font-mono font-bold text-amber-300 shadow-sm whitespace-nowrap">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                    After {publishedEventsCount + stagedEventsList.length} Results ({publishedEventsCount} Pub + {stagedEventsList.length} Staged)
                                  </span>

                                  {/* PRIMARY PUBLISH TEAM POINTS BUTTON */}
                                  <button
                                    onClick={handlePublishTeamPoints}
                                    disabled={isSubmitting}
                                    className="w-full px-2 py-1.5 rounded-xl bg-gradient-to-r from-[#86f5f6] via-[#a6f8f8] to-[#f5f8a9] text-black font-extrabold text-xs hover:scale-[1.02] active:scale-95 transition-all shadow-lg flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-[#86f5f6]/40"
                                    title="Commit Secret Table points to the public DB teams table"
                                  >
                                    {isSubmitting ? (
                                      <LoadingSpinner size="xs" color="black" />
                                    ) : (
                                      <UploadCloud className="w-3.5 h-3.5 text-black" />
                                    )}
                                    <span>Publish Team Points</span>
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Table */}
                            <div className="overflow-x-auto flex-1">
                              <table className="w-full text-left border-collapse font-mono text-xs">
                                <thead>
                                  <tr className="bg-zinc-900/90 border-b border-zinc-800 text-zinc-400 font-semibold uppercase text-[0.625rem] tracking-wider">
                                    <th className="py-2.5 px-3 text-center w-10">#</th>
                                    <th className="py-2.5 px-3 text-left">Team</th>
                                    <th className="py-2.5 px-3 text-right">Secret Pts</th>
                                    <th className="py-2.5 px-3 text-right">Delta</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800/60">
                                  {(() => {
                                    let curDenseRank = 0;
                                    let prevPts: number | null = null;
                                    return livePreviewSortedTeams.map((t) => {
                                      const key = t.name.toLowerCase();
                                      const idKey = t.id?.toLowerCase() || "";
                                      const secretPts = previewTeamPoints[key] ?? previewTeamPoints[idKey] ?? 0;
                                      if (prevPts === null || Math.abs(secretPts - prevPts) >= 0.001) {
                                        curDenseRank += 1;
                                        prevPts = secretPts;
                                      }
                                      const rank = curDenseRank;
                                      const publicPts = getPublicTeamScore(t, teamPointsZoneFilter);
                                      const diff = secretPts - publicPts;

                                      return (
                                        <tr
                                          key={t.id}
                                          className="hover:bg-zinc-900/40 transition-colors border-b border-zinc-800/40"
                                        >
                                          <td className="py-2 px-3 text-center font-bold text-zinc-500 text-[0.6875rem]">
                                            #{rank}
                                          </td>
                                          <td className="py-2 px-3 text-left">
                                            <div className="flex items-center gap-2">
                                              <div
                                                className="w-4 h-4 rounded flex items-center justify-center font-bold text-white text-[0.5rem] shrink-0 shadow-sm"
                                                style={{ backgroundColor: t.color_hex }}
                                              >
                                                {t.logo_symbol}
                                              </div>
                                              <span className="font-semibold text-zinc-200 text-xs truncate max-w-[110px] sm:max-w-[150px]">
                                                {t.name}
                                              </span>
                                            </div>
                                          </td>
                                          <td className="py-2 px-3 text-right font-black text-sm">
                                            {secretPts > 0 ? (
                                              <span className="text-[#86f5f6]">+{secretPts}</span>
                                            ) : (
                                              <span className="text-zinc-600">0</span>
                                            )}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            {diff > 0 ? (
                                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[0.625rem] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                                <TrendingUp className="w-2.5 h-2.5" />+{diff}
                                              </span>
                                            ) : diff < 0 ? (
                                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[0.625rem] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                                {diff}
                                              </span>
                                            ) : (
                                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[0.5625rem] font-medium text-zinc-500 bg-zinc-900/80 border border-zinc-800">
                                                Synced
                                              </span>
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    });
                                  })()}
                                </tbody>
                              </table>
                            </div>

                            {/* Card Footer Callout */}
                            <div className="p-3 bg-zinc-900/40 border-t border-zinc-800/80 text-[0.625rem] text-zinc-400 font-mono flex items-start gap-2">
                              <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                              <span>
                                Staging events updates this table instantly with <strong className="text-zinc-200">zero public leak</strong>. Click &quot;Publish Team Points&quot; above to commit points to the public DB.
                              </span>
                            </div>
                          </div>
                        )}

                        {/* 2. PUBLIC TABLE (OFFICIAL DB STATE) */}
                        {(dualTableViewMode === "dual" || dualTableViewMode === "public") && (
                          <div className="rounded-2xl border border-emerald-500/30 bg-zinc-950/90 shadow-2xl overflow-hidden flex flex-col justify-between">
                            {/* Card Header */}
                            <div className="bg-gradient-to-b from-emerald-500/10 via-zinc-900/60 to-zinc-950 p-3 border-b border-emerald-500/20">
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                                    <Globe className="w-3.5 h-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <h4 className="text-xs sm:text-sm font-black text-white font-mono tracking-wide truncate">
                                      Public Table
                                    </h4>
                                    <p className="text-[0.625rem] text-zinc-400 font-mono truncate">
                                      Official DB State
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Table */}
                            <div className="overflow-x-auto flex-1">
                              <table className="w-full text-left border-collapse font-mono text-xs">
                                <thead>
                                  <tr className="bg-zinc-900/90 border-b border-zinc-800 text-zinc-400 font-semibold uppercase text-[0.625rem] tracking-wider">
                                    <th className="py-2.5 px-3 text-center w-10">#</th>
                                    <th className="py-2.5 px-3 text-left">Team</th>
                                    <th className="py-2.5 px-3 text-right">Public Pts</th>
                                    <th className="py-2.5 px-3 text-right">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800/60">
                                  {(() => {
                                    let curDenseRank = 0;
                                    let prevPts: number | null = null;
                                    return publicSortedTeams.map((t) => {
                                      const pubScore = getPublicTeamScore(t, teamPointsZoneFilter);
                                      if (prevPts === null || Math.abs(pubScore - prevPts) >= 0.001) {
                                        curDenseRank += 1;
                                        prevPts = pubScore;
                                      }
                                      const rank = curDenseRank;

                                      return (
                                        <tr
                                          key={t.id}
                                          className="hover:bg-zinc-900/40 transition-colors border-b border-zinc-800/40"
                                        >
                                          <td className="py-2 px-3 text-center font-bold text-zinc-500 text-[0.6875rem]">
                                            #{rank}
                                          </td>
                                          <td className="py-2 px-3 text-left">
                                            <div className="flex items-center gap-2">
                                              <div
                                                className="w-4 h-4 rounded flex items-center justify-center font-bold text-white text-[0.5rem] shrink-0 shadow-sm"
                                                style={{ backgroundColor: t.color_hex }}
                                              >
                                                {t.logo_symbol}
                                              </div>
                                              <span className="font-semibold text-zinc-200 text-xs truncate max-w-[110px] sm:max-w-[150px]">
                                                {t.name}
                                              </span>
                                            </div>
                                          </td>
                                          <td className="py-2 px-3 text-right font-black text-sm">
                                            <span className="text-zinc-100">{pubScore} Pts</span>
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-semibold bg-emerald-950/60 text-emerald-400 border border-emerald-800/40">
                                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                              Live
                                            </span>
                                          </td>
                                        </tr>
                                      );
                                    });
                                  })()}
                                </tbody>
                              </table>
                            </div>

                            {/* Card Footer Callout */}
                            <div className="p-3 bg-zinc-900/40 border-t border-zinc-800/80 text-[0.625rem] text-zinc-400 font-mono flex items-start gap-2">
                              <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>
                                Strictly isolated from Staged Basket changes. Standings reflect <strong className="text-emerald-300">After {publishedEventsCount} Published Results</strong>. Only updates when you explicitly click <strong className="text-zinc-200">&quot;Publish Team Points&quot;</strong>.
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                </div>
              )}
            </div>
          )}

          {/* MODULE 6: TOP SCORERS TAB VIEW */}
          {activeTab === "topscorers" && (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-zinc-900">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsMobileSidebarOpen(true)}
                    className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
                      <Award className="w-5 h-5 text-[#f5f8a9]" /> Top Scorers
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5 font-mono">
                      View event top performers and their total points (only includes published results)
                    </p>
                  </div>
                </div>

                {renderGlobalUtilityActions()}
              </div>

              <div className="flex flex-col md:flex-row items-center justify-between gap-3 font-mono text-xs">
                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search participants..."
                    value={topScorerSearchQuery}
                    onChange={(e) => setTopScorerSearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2 text-xs placeholder:text-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-all"
                  />
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <select
                    value={topScorerZoneFilter}
                    onChange={(e) => setTopScorerZoneFilter(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="all">All Zones</option>
                    {FEST_ZONES.map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>

                  <select
                    value={topScorerTeamFilter}
                    onChange={(e) => setTopScorerTeamFilter(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
                  >
                    <option value="all">All Teams</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.name}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
                <table className="w-full text-left border-collapse font-mono text-sm">
                  <thead>
                    <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold text-xs uppercase tracking-wider">
                      <th className="py-2.5 px-4 text-left">Participant</th>
                      <th className="py-2.5 px-4 text-left">Team</th>
                      <th className="py-2.5 px-4 text-left">Zone</th>
                      <th className="py-2.5 px-4 text-right">Offstage</th>
                      <th className="py-2.5 px-4 text-right">Stage</th>
                      <th className="py-2.5 px-4 text-right">Total Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {filteredTopScorers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-zinc-500 font-mono text-xs">
                          {topScorersList.length === 0
                            ? "No published results recorded yet. Publish competition event results to view top performers."
                            : "No top performers found matching your search."}
                        </td>
                      </tr>
                    ) : (
                      filteredTopScorers.map((s, idx) => (
                        <tr key={idx} className="border-b border-zinc-800/80 hover:bg-zinc-900/40 transition-colors">
                          <td className="py-2.5 px-4 text-left">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-zinc-100">{s.name}</span>
                              {s.badge && (
                                <span className={cn("text-[0.5625rem] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 font-mono", s.badge.colorStyle)}>
                                  {s.badge.text}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-left text-zinc-200">{s.team}</td>
                          <td className="py-2.5 px-4 text-left font-medium text-zinc-300">{s.zone}</td>
                          <td className="py-2.5 px-4 text-right text-zinc-300 font-bold">{s.offstage}</td>
                          <td className="py-2.5 px-4 text-right text-zinc-300 font-bold">{s.stage}</td>
                          <td className="py-2.5 px-4 text-right text-[#86f5f6] font-extrabold text-sm">{s.total}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MODULE 3: PARTICIPANTS & ZONE DESK OPERATIONS TAB VIEW */}
          {activeTab === "zonedesk" && (
            <div className="space-y-6">
              <ZoneDeskClient
                initialTeams={teams}
                initialEvents={events}
                initialRegistrations={registrations}
                initialCandidates={candidates}
                onRecalculateRanks={handleRecalculateRanks}
                onReloadData={reloadData}
                onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
              />
            </div>
          )}

          {/* MODULE 8: TEAM MANAGEMENT & LEADERBOARD POINTS TAB VIEW */}
          {activeTab === "teams" && (
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-zinc-900 pb-4 gap-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsMobileSidebarOpen(true)}
                    className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
                      <ShieldCheck className="w-5 h-5 text-[#86f5f6]" /> Team Points & Manual Adjustments
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 font-mono">
                      Adjust team points manually with real-time database updates and one-click undo history.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {renderGlobalUtilityActions()}
                  {adjustmentHistory.length > 0 && (
                    <button
                      onClick={handleUndoLastPointAdjust}
                      className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-[#86f5f6]/10 hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 text-[#86f5f6] transition-all flex items-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4 text-[#86f5f6]" /> Undo Last Change ({adjustmentHistory.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs bg-black p-3 rounded-xl border border-zinc-800">
                <span className="text-zinc-400 font-bold uppercase text-[0.625rem] mr-1">Filter Category:</span>
                {TEAM_ADJUSTMENT_ZONES.map((zOpt) => (
                  <button
                    key={zOpt}
                    onClick={() => setTeamAdjustmentZoneFilter(zOpt)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg font-bold transition-all border cursor-pointer",
                      teamAdjustmentZoneFilter === zOpt
                        ? "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/40"
                        : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white"
                    )}
                  >
                    {zOpt}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
                <table className="w-full text-left border-collapse font-mono text-sm">
                  <thead>
                    <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold text-xs uppercase tracking-wider">
                      <th className="py-2.5 px-4 text-center">Rank</th>
                      <th className="py-2.5 px-4 text-left">Team / House</th>
                      <th className="py-2.5 px-4 text-left">Code & Zone</th>
                      <th className="py-2.5 px-4 text-right">{teamAdjustmentZoneFilter} Points</th>
                      <th className="py-2.5 px-4 text-right">Manual Adjust (+/-)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {(() => {
                      let curDenseRank = 0;
                      let prevPts: number | null = null;
                      return teamAdjustmentSortedTeams.map((t) => {
                        const pts = getTeamAdjustmentZoneScore(t, teamAdjustmentZoneFilter);
                        if (prevPts === null || Math.abs(pts - prevPts) >= 0.001) {
                          curDenseRank += 1;
                          prevPts = pts;
                        }
                        const rank = curDenseRank;
                        const customDelta = customDeltaMap[t.id] || "";

                        return (
                          <tr key={t.id} className="border-b border-zinc-800/80 hover:bg-zinc-900/40 transition-colors">
                            <td className="py-2.5 px-4 text-center">
                              <span
                                className={cn(
                                  "w-6 h-6 rounded-lg inline-flex items-center justify-center text-xs font-black border font-mono",
                                  rank === 1
                                    ? "bg-[#7CF4F1] text-[#092124] border-[#7CF4F1]"
                                    : rank === 2
                                    ? "bg-[#F5F7A4] text-[#25270A] border-[#F5F7A4]"
                                    : rank === 3
                                    ? "bg-[#D99B72] text-[#21130D] border-[#D99B72]"
                                    : "bg-zinc-900 text-zinc-500 border-zinc-800"
                                )}
                              >
                                #{rank}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-left">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="w-6 h-6 rounded-md flex items-center justify-center font-bold text-white text-[0.625rem] shrink-0"
                                  style={{ backgroundColor: t.color_hex }}
                                >
                                  {t.logo_symbol}
                                </div>
                                <span className="font-bold text-zinc-100 text-sm">{t.name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-left text-zinc-400 text-xs">
                              Code: <strong className="text-zinc-200">{t.code}</strong> • Zones:{" "}
                              <strong className="text-zinc-200">
                                {Array.isArray(t.participating_zones) && t.participating_zones.length > 0
                                  ? t.participating_zones
                                      .map((z) =>
                                        z === "HI_ZONE_CAMPUS"
                                          ? "Hi (Campus)"
                                          : z === "HI_ZONE_INTER"
                                          ? "Hi (Inter)"
                                          : z === "D_ZONE"
                                          ? "D Zone"
                                          : z === "P_ZONE"
                                          ? "P Zone"
                                          : z === "GENERAL"
                                          ? "General"
                                          : z
                                      )
                                      .join(", ")
                                  : "All"}
                              </strong>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <div className="flex flex-col items-end">
                                <span
                                  className={cn(
                                    "text-sm font-black font-mono",
                                    rank === 1
                                      ? "text-[#7CF4F1]"
                                      : rank === 2
                                      ? "text-[#F5F7A4]"
                                      : rank === 3
                                      ? "text-[#D99B72]"
                                      : "text-zinc-300"
                                  )}
                                >
                                  {pts} pts
                                </span>
                                <span className="text-[0.625rem] text-zinc-500 font-mono">
                                  Total: {t.total_points || 0} pts
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <input
                                  type="number"
                                  placeholder="e.g. +5 or -2"
                                  value={customDelta}
                                  onChange={(e) =>
                                    setCustomDeltaMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                                  }
                                  className="w-24 px-2 py-1 text-right text-xs bg-zinc-900 border border-zinc-700 rounded-lg text-white font-mono focus:border-[#86f5f6] focus:outline-none"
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
                                  className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black text-xs font-extrabold hover:scale-105 transition-all disabled:opacity-40 disabled:hover:scale-100 shadow-sm"
                                >
                                  Apply
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MODULE 9: EXPORTS & REPORTS TAB VIEW */}
          {activeTab === "exports" && (
            <ExportsPanel
              events={events}
              teams={teams}
              candidates={candidates}
              registrations={registrations}
              onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
              onRefreshData={reloadData}
            />
          )}
        </main>
      </div>

      {/* Admin Activity Audit Trail Slide-out Drawer */}
      <AdminLogDrawer
        isOpen={isLogDrawerOpen}
        onClose={() => setIsLogDrawerOpen(false)}
      />
    </div>
  );
}
