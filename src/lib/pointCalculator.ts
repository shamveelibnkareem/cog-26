export type Grade = 'A+' | 'A' | 'B' | 'C' | null;

export interface CalculationResult {
  marks: number;
  grade: Grade;
  gradePoints: number;
  rank: 1 | 2 | 3 | null;
  positionPoints: number;
  totalPoints: number;
}

/**
 * Determine letter grade from marks out of 100.
 * 90-100 = A+, 70-89 = A, 60-69 = B, 50-59 = C, <50 = No Grade
 */
export function calculateGrade(marks: number): Grade {
  const m = Number(marks) || 0;
  if (m >= 90) return 'A+';
  if (m >= 70) return 'A';
  if (m >= 60) return 'B';
  if (m >= 50) return 'C';
  return null;
}

/**
 * Formats letter grade for display across the application.
 * Returns 'NO GRADE' for missing/empty grade, 'N/G', or 'NO_GRADE'.
 */
export function formatDisplayGrade(grade?: string | null): string {
  if (!grade || grade === 'N/G' || grade === 'NO_GRADE') {
    return 'NO GRADE';
  }
  return grade;
}

/**
 * Calculate Grade Points based on letter grade and participant count (Individual vs Group).
 * Individual (Count = 1): A+=7, A=5, B=3, C=1
 * Group (Count > 1): A+=10, A=7, B=5, C=3
 */
export function getGradePoints(grade: Grade, participantCount: number): number {
  if (!grade) return 0;
  const isIndividual = participantCount === 1;

  if (isIndividual) {
    switch (grade) {
      case 'A+': return 7;
      case 'A': return 5;
      case 'B': return 3;
      case 'C': return 1;
      default: return 0;
    }
  } else {
    // Group event (participantCount > 1)
    switch (grade) {
      case 'A+': return 10;
      case 'A': return 7;
      case 'B': return 5;
      case 'C': return 3;
      default: return 0;
    }
  }
}

/**
 * Calculate Position Points based on rank (1st, 2nd, 3rd) and participant count.
 * Count = 1: 1st=3, 2nd=2, 3rd=1
 * Count = 2: 1st=5, 2nd=3, 3rd=2
 * Count = 3 or 4: 1st=10, 2nd=6, 3rd=4
 * Count >= 5: 1st=15, 2nd=10, 3rd=5
 */
export function getPositionPoints(rank: 1 | 2 | 3 | null, participantCount: number): number {
  if (!rank) return 0;

  if (participantCount === 1) {
    if (rank === 1) return 3;
    if (rank === 2) return 2;
    if (rank === 3) return 1;
  } else if (participantCount === 2) {
    if (rank === 1) return 5;
    if (rank === 2) return 3;
    if (rank === 3) return 2;
  } else if (participantCount === 3 || participantCount === 4) {
    if (rank === 1) return 10;
    if (rank === 2) return 6;
    if (rank === 3) return 4;
  } else if (participantCount >= 5) {
    if (rank === 1) return 15;
    if (rank === 2) return 10;
    if (rank === 3) return 5;
  }

  return 0;
}

/**
 * Helper to get candidate effective marks using complete score priority chain.
 */
export function getCandidateMarks(cand: any): number {
  if (typeof cand?.admin_override_score === "number" && !isNaN(cand.admin_override_score)) {
    return cand.admin_override_score;
  }

  // Check individual judge marks first if available
  const jMarks = [cand?.mark_judge_1, cand?.mark_judge_2, cand?.mark_judge_3].filter(
    (m) => typeof m === "number" && !isNaN(m) && m !== null
  ) as number[];

  if (jMarks.length > 0) {
    const avg = Number((jMarks.reduce((a, b) => a + b, 0) / jMarks.length).toFixed(2));
    if (avg > 0) return avg;
  }

  if (typeof cand?.final_mark === "number" && !isNaN(cand.final_mark) && cand.final_mark > 0) return cand.final_mark;
  if (typeof cand?.avg_score === "number" && !isNaN(cand.avg_score) && cand.avg_score > 0) return cand.avg_score;
  if (typeof cand?.raw_judge_score === "number" && !isNaN(cand.raw_judge_score) && cand.raw_judge_score > 0) return cand.raw_judge_score;
  if (typeof cand?.marks_out_of_100 === "number" && !isNaN(cand.marks_out_of_100) && cand.marks_out_of_100 > 0) return cand.marks_out_of_100;

  if (typeof cand?.final_mark === "number" && !isNaN(cand.final_mark)) return cand.final_mark;
  if (typeof cand?.avg_score === "number" && !isNaN(cand.avg_score)) return cand.avg_score;
  if (typeof cand?.raw_judge_score === "number" && !isNaN(cand.raw_judge_score)) return cand.raw_judge_score;
  if (typeof cand?.marks_out_of_100 === "number" && !isNaN(cand.marks_out_of_100)) return cand.marks_out_of_100;

  return 0;
}

/**
 * Group candidates by team for Group events.
 * Returns array of representative Group objects per team.
 */
export function groupCandidatesByTeam<T extends { id: string; team_name?: string; team_color?: string; secret_code?: string; candidate_name?: string }>(
  candidates: T[]
): Array<T & { isGroupEntry: true; group_size: number; member_ids: string[]; member_names: string[] }> {
  const teamMap = new Map<string, {
    rep: T;
    members: T[];
  }>();

  candidates.forEach((cand) => {
    const tName = (cand.team_name || "House").trim();
    if (!teamMap.has(tName)) {
      teamMap.set(tName, { rep: cand, members: [cand] });
    } else {
      teamMap.get(tName)!.members.push(cand);
    }
  });

  return Array.from(teamMap.values()).map(({ rep, members }) => {
    const size = members.length;
    const memberIds = members.map((m) => m.id);
    const memberNames = members.map((m) => m.candidate_name || "Student").filter(Boolean);
    const firstCandName = members[0]?.candidate_name || rep.candidate_name || rep.team_name || "Participant";

    return {
      ...rep,
      candidate_name: `${firstCandName} & Team`,
      isGroupEntry: true as const,
      group_size: size,
      member_ids: memberIds,
      member_names: memberNames,
    };
  });
}

/**
 * Calculate complete result breakdown for a set of candidate evaluation marks.
 * Ranks candidates by marks descending, computes Grade Points + Position Points.
 */
export function calculateEventCandidatesResults<T extends { id: string; team_name?: string; marks_out_of_100?: number; raw_judge_score?: number; admin_override_score?: number; avg_score?: number }>(
  candidates: T[],
  participantCount: number = 1,
  isGroupEvent: boolean = false
): Array<T & CalculationResult & { isGroupEntry?: boolean; group_size?: number; member_ids?: string[] }> {
  let targetList: any[] = candidates;

  if (isGroupEvent) {
    targetList = groupCandidatesByTeam(candidates);
  }

  // Sort candidates by marks descending using full score fallback chain
  const sorted = [...targetList].sort((a, b) => getCandidateMarks(b) - getCandidateMarks(a));

  return sorted.map((cand, index) => {
    const marks = getCandidateMarks(cand);
    const grade = calculateGrade(marks);
    const effectivePartCount = isGroupEvent ? (cand.group_size || participantCount || 2) : participantCount;
    const gradePoints = getGradePoints(grade, effectivePartCount);

    let rank: 1 | 2 | 3 | null = null;
    if (marks > 0 && index < 3) {
      rank = (index + 1) as 1 | 2 | 3;
    }

    const positionPoints = getPositionPoints(rank, effectivePartCount);
    const totalPoints = gradePoints + positionPoints;

    return {
      ...cand,
      marks,
      grade,
      gradePoints,
      rank,
      positionPoints,
      totalPoints,
    };
  });
}

export interface TeamScoreBreakdown {
  total: number;
  hizone: number;
  pzone: number;
  dzone: number;
}

/**
 * Recalculate team total scores and zone point breakdowns from published candidate results.
 * Deduplicates Group event points so that awarded points for a Group event are added to
 * a Team's overall score ONLY ONCE per winning event, regardless of how many candidates
 * from that team participated in it.
 */
export function calculateTeamTotalsFromCandidates<
  T extends {
    event_id: string;
    team_name?: string;
    points_awarded?: number;
    section?: string;
    rank?: number | null;
    isGroupEntry?: boolean;
    group_size?: number;
  },
  E extends {
    id: string;
    event_type?: string;
    is_group_event?: boolean;
    group_size?: number;
  }
>(
  publishedCandidates: T[],
  events: E[] = []
): Map<string, TeamScoreBreakdown> {
  const eventGroupMap = new Map<string, boolean>();
  const eventZoneMap = new Map<string, string>();
  events.forEach((evt) => {
    const isGroup =
      evt.event_type === "Group" ||
      evt.is_group_event === true ||
      (typeof evt.group_size === "number" && evt.group_size > 1);
    eventGroupMap.set(evt.id, isGroup);

    const sec = ((evt as any).section || "").toLowerCase();
    const bucket = ((evt as any).bucket || "").toLowerCase();
    const cat = ((evt as any).category || "").toLowerCase();

    if (sec.includes("d") || sec.includes("dzone") || bucket.includes("d_zone") || cat.includes("d")) {
      eventZoneMap.set(evt.id, "dzone");
    } else if (sec.includes("p") || sec.includes("pzone") || bucket.includes("p_zone") || cat.includes("p")) {
      eventZoneMap.set(evt.id, "pzone");
    } else {
      eventZoneMap.set(evt.id, "hizone");
    }
  });

  const processedGroupTeamEvents = new Set<string>();
  const teamTotalsMap = new Map<string, TeamScoreBreakdown>();

  publishedCandidates.forEach((cand) => {
    const rawTeamName = cand.team_name?.trim();
    if (!rawTeamName) return;

    const pts = Number(cand.points_awarded) || 0;
    if (pts <= 0) return;

    const eventId = cand.event_id;
    let isGroup = eventGroupMap.get(eventId);
    if (isGroup === undefined) {
      isGroup = Boolean(cand.isGroupEntry || (cand.group_size && cand.group_size > 1));
    }

    if (isGroup) {
      const groupKey = `${eventId}::${rawTeamName.toLowerCase()}`;
      if (processedGroupTeamEvents.has(groupKey)) {
        return;
      }
      processedGroupTeamEvents.add(groupKey);
    }

    const current = teamTotalsMap.get(rawTeamName) || { total: 0, hizone: 0, pzone: 0, dzone: 0 };
    current.total += pts;

    const candSec = (cand.section || "").toLowerCase();
    let zone = "hizone";
    if (candSec.includes("d") || candSec.includes("dzone")) zone = "dzone";
    else if (candSec.includes("p") || candSec.includes("pzone")) zone = "pzone";
    else if (candSec.includes("hi") || candSec.includes("hizone")) zone = "hizone";
    else {
      zone = eventZoneMap.get(eventId) || "hizone";
    }

    if (zone === "hizone") current.hizone += pts;
    else if (zone === "pzone") current.pzone += pts;
    else if (zone === "dzone") current.dzone += pts;

    teamTotalsMap.set(rawTeamName, current);
  });

  return teamTotalsMap;
}

export interface LivePreviewPointsResult {
  pointMap: Record<string, number>;
  publishedEventsCount: number;
}

/**
 * Dynamically aggregates team points for live preview in the Admin Publisher UI.
 * - Dynamically computes points from raw candidate results in published events (status === 'PUBLISHED' || publication_status === 'published')
 * - Deduplicates Group event scores per team so a team only earns points once per winning group event
 * - Filters by active zone (overall, Hi zone, D zone, P zone)
 * - Returns the point map keyed by lowercased team name (and team ID) along with matching published event count
 */
export function calculateLivePreviewPointsMap<
  T extends {
    event_id: string;
    team_name?: string;
    points_awarded?: number;
    grade_points?: number;
    position_points?: number;
    section?: string;
    isGroupEntry?: boolean;
    group_size?: number;
  },
  E extends {
    id: string;
    name?: string;
    status?: string;
    publication_status?: string;
    bucket?: string;
    category?: string;
    section?: string;
    event_type?: string;
    is_group_event?: boolean;
    group_size?: number;
  },
  M extends {
    id: string;
    name: string;
  }
>(
  events: E[],
  registrations: T[],
  teams: M[],
  zoneFilter: string = "overall"
): LivePreviewPointsResult {
  const targetZone = (zoneFilter || "overall").toLowerCase().trim();

  // Helper to determine event zone
  const getEventZone = (evt: E): string => {
    const sec = ((evt as any).section || "").toLowerCase();
    const bucket = ((evt as any).bucket || "").toLowerCase();
    const cat = ((evt as any).category || "").toLowerCase();

    if (sec.includes("d") || sec.includes("dzone") || bucket.includes("d_zone") || cat.includes("d")) {
      return "d zone";
    }
    if (sec.includes("p") || sec.includes("pzone") || bucket.includes("p_zone") || cat.includes("p")) {
      return "p zone";
    }
    return "hi zone";
  };

  // Filter published events
  const publishedEvents = events.filter((evt) => {
    const status = (evt.status || "").toLowerCase();
    const pubStatus = (evt.publication_status || "").toLowerCase();
    const isPublished = status === "published" || pubStatus === "published";
    if (!isPublished) return false;

    if (targetZone === "overall") return true;

    const evtZone = getEventZone(evt);
    if (targetZone.includes("hi")) return evtZone === "hi zone";
    if (targetZone.includes("d")) return evtZone === "d zone";
    if (targetZone.includes("p")) return evtZone === "p zone";
    return true;
  });

  const matchingEventIds = new Set(publishedEvents.map((e) => e.id));

  // Map for group events
  const eventGroupMap = new Map<string, boolean>();
  events.forEach((evt) => {
    const isGroup =
      evt.event_type === "Group" ||
      evt.is_group_event === true ||
      (typeof evt.group_size === "number" && evt.group_size > 1);
    eventGroupMap.set(evt.id, isGroup);
  });

  const pointMap: Record<string, number> = {};
  teams.forEach((t) => {
    pointMap[t.name.toLowerCase()] = 0;
    if (t.id) pointMap[t.id.toLowerCase()] = 0;
  });

  const processedGroupTeamEvents = new Set<string>();

  registrations.forEach((r) => {
    if (!r.event_id || !matchingEventIds.has(r.event_id)) return;

    const rawTeamName = r.team_name?.trim();
    if (!rawTeamName) return;

    const pts =
      Number(r.points_awarded) ||
      (Number(r.grade_points || 0) + Number(r.position_points || 0)) ||
      0;
    if (pts <= 0) return;

    let isGroup = eventGroupMap.get(r.event_id);
    if (isGroup === undefined) {
      isGroup = Boolean(r.isGroupEntry || (r.group_size && r.group_size > 1));
    }

    if (isGroup) {
      const groupKey = `${r.event_id}::${rawTeamName.toLowerCase()}`;
      if (processedGroupTeamEvents.has(groupKey)) {
        return;
      }
      processedGroupTeamEvents.add(groupKey);
    }

    const key = rawTeamName.toLowerCase();
    pointMap[key] = (pointMap[key] || 0) + pts;
  });

  // Mirror by ID as well
  teams.forEach((t) => {
    const nKey = t.name.toLowerCase();
    if (t.id) {
      pointMap[t.id.toLowerCase()] = pointMap[nKey] || 0;
    }
  });

  return {
    pointMap,
    publishedEventsCount: publishedEvents.length,
  };
}

export interface IndividualStanding {
  name: string;
  team: string;
  zone: string;
  offstage: number;
  stage: number;
  total: number;
  candidate_id?: string;
  badge?: { text: string; colorStyle: string };
}

/**
 * Calculate individual candidate standings strictly from published Individual competitions.
 * Per the festival rulebook: Group competition points go exclusively to the Team total
 * and MUST NOT be calculated into individual candidate championship profiles.
 *
 * @param registrations All candidate event registrations
 * @param events List of competition events for event_type and venue inspection
 * @returns Sorted list of individual candidate standings with awards/badges
 */
export function calculateIndividualStandings<
  T extends {
    id?: string;
    event_id: string;
    candidate_id?: string;
    candidate_name?: string;
    team_name?: string;
    points_awarded?: number;
    grade_points?: number;
    position_points?: number;
    section?: string;
    status?: string;
    publication_status?: string;
    venue?: string;
    event_type?: string;
    is_group_event?: boolean;
    isGroupEntry?: boolean;
    group_size?: number;
  },
  E extends {
    id: string;
    venue?: string;
    name?: string;
    event_type?: string;
    is_group_event?: boolean;
    group_size?: number;
    section?: string;
    bucket?: string;
    category?: string;
  }
>(
  registrations: T[],
  events: E[] = []
): IndividualStanding[] {
  const eventMap = new Map<string, E>();
  events.forEach((e) => eventMap.set(e.id, e));

  const scorerMap: Record<string, IndividualStanding> = {};

  const publishedRegs = registrations.filter(
    (r) => r.status === "PUBLISHED" || r.publication_status === "published" || (r.points_awarded || 0) > 0
  );

  publishedRegs.forEach((r) => {
    if (!r.candidate_name) return;

    const evt = eventMap.get(r.event_id);
    const isGroup =
      evt?.event_type === "Group" ||
      evt?.is_group_event === true ||
      (typeof evt?.group_size === "number" && evt.group_size > 1) ||
      r.event_type === "Group" ||
      r.is_group_event === true ||
      r.isGroupEntry === true ||
      (typeof r.group_size === "number" && r.group_size > 1);

    // CRITICAL FESTIVAL RULE:
    // Group competition points go exclusively to the Team total
    // and MUST NOT be calculated into individual candidate championship profiles.
    if (isGroup) {
      return;
    }

    const key = r.candidate_id || r.candidate_name;

    if (!scorerMap[key]) {
      const sec = (r.section || (evt as any)?.section || "").toLowerCase();
      const bucket = ((evt as any)?.bucket || "").toLowerCase();
      const cat = ((evt as any)?.category || "").toLowerCase();
      let zone = "Hi zone";
      if (sec.includes("d") || sec.includes("dzone") || bucket.includes("d_zone") || cat.includes("d")) {
        zone = "D zone";
      } else if (sec.includes("p") || sec.includes("pzone") || bucket.includes("p_zone") || cat.includes("p")) {
        zone = "P zone";
      } else {
        zone = "Hi zone";
      }

      scorerMap[key] = {
        name: r.candidate_name,
        team: r.team_name || "Unassigned",
        zone,
        offstage: 0,
        stage: 0,
        total: 0,
        candidate_id: r.candidate_id || "",
      };
    }

    const points = Number(r.points_awarded) || 0;
    if (points <= 0) return;

    const isStage = evt
      ? !((evt.venue || "").toLowerCase().includes("non") ||
          (evt.venue || "").toLowerCase().includes("off") ||
          (evt.venue || "").toLowerCase().includes("classroom") ||
          (evt.name || "").toLowerCase().includes("writing") ||
          (evt.name || "").toLowerCase().includes("essay") ||
          (evt.name || "").toLowerCase().includes("quiz") ||
          (evt.name || "").toLowerCase().includes("drawing") ||
          (evt.name || "").toLowerCase().includes("painting"))
      : (((r as any).venue || "").toLowerCase().includes("stage") && !((r as any).venue || "").toLowerCase().includes("non"));

    if (isStage) {
      scorerMap[key].stage += points;
    } else {
      scorerMap[key].offstage += points;
    }
    scorerMap[key].total += points;
  });

  const calculatedList = Object.values(scorerMap).sort((a, b) => b.total - a.total);

  if (calculatedList.length > 0) {
    if (calculatedList[0]) calculatedList[0].badge = { text: "Vocal of the Fest", colorStyle: "bg-rose-500/20 text-rose-300 border-rose-500/40" };
    if (calculatedList[1]) calculatedList[1].badge = { text: "Pen of the Fest", colorStyle: "bg-zinc-800 text-zinc-200 border-zinc-700" };
    if (calculatedList[2]) calculatedList[2].badge = { text: "Star of Cognizium", colorStyle: "bg-[#86f5f6]/20 text-[#86f5f6] border-[#86f5f6]/40" };
  }

  return calculatedList;
}
