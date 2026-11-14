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
    return avg; // A valid score of 0 is still a valid score — do not skip it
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
export function groupCandidatesByTeam<T extends { id: string; team_name?: string; team_color?: string; secret_code?: string; candidate_name?: string; status?: string; checkin_status?: string }>(
  candidates: T[]
): Array<T & { isGroupEntry: true; group_size: number; member_ids: string[]; member_names: string[]; status?: string; checkin_status?: string }> {
  const teamMap = new Map<string, {
    rep: T;
    members: T[];
  }>();

  candidates.forEach((cand) => {
    const tName = (cand.team_name || "House").trim();
    const rawCode = (cand.secret_code || (cand as any).code_letter || "").toString().replace(/^Code\s*/i, "").trim().toUpperCase();
    const groupKey = rawCode ? `${tName}__${rawCode}` : tName;

    if (!teamMap.has(groupKey)) {
      teamMap.set(groupKey, { rep: cand, members: [cand] });
    } else {
      teamMap.get(groupKey)!.members.push(cand);
    }
  });

  return Array.from(teamMap.values()).map(({ rep, members }) => {
    const size = members.length;
    const memberIds = members.map((m) => m.id);
    const memberNames = members.map((m) => m.candidate_name || "Student").filter(Boolean);
    const firstCandName = members[0]?.candidate_name || rep.candidate_name || rep.team_name || "Participant";
    const isAllAbsent = members.every(
      (m: any) =>
        m.status === "ABSENT" ||
        m.status === "absent" ||
        m.checkin_status === "absent"
    );

    return {
      ...rep,
      candidate_name: `${firstCandName} & Team`,
      isGroupEntry: true as const,
      group_size: size,
      member_ids: memberIds,
      member_names: memberNames,
      ...(isAllAbsent ? { status: "ABSENT", checkin_status: "absent" } : {}),
    };
  });
}

/**
 * Calculate complete result breakdown for a set of candidate evaluation marks.
 * Ranks candidates by marks descending, computes Grade Points + Position Points.
 * Strictly excludes absent candidates from rank assignment and position/grade points.
 */
export function calculateEventCandidatesResults<T extends {
  id: string;
  candidate_id?: string;
  team_name?: string;
  marks_out_of_100?: number;
  raw_judge_score?: number;
  admin_override_score?: number;
  avg_score?: number;
  status?: string;
  checkin_status?: string;
}>(
  candidates: T[],
  participantCount: number = 1,
  isGroupEvent: boolean = false
): Array<T & CalculationResult & { isGroupEntry?: boolean; group_size?: number; member_ids?: string[] }> {
  let targetList: any[] = candidates;

  if (isGroupEvent) {
    targetList = groupCandidatesByTeam(candidates);
  }

  // Filter out absent candidates from ranking & point eligibility
  const isAbsentCandidate = (cand: any) =>
    cand.status === "ABSENT" ||
    cand.status === "absent" ||
    cand.checkin_status === "absent";

  const activeCandidates = targetList.filter((c) => !isAbsentCandidate(c));
  const absentCandidates = targetList.filter((c) => isAbsentCandidate(c));

  // Sort active candidates by marks descending using full score fallback chain
  const sortedActive = [...activeCandidates].sort((a, b) => getCandidateMarks(b) - getCandidateMarks(a));

  let currentDenseRank = 0;
  let prevCandidateMarks: number | null = null;

  const rankedActive = sortedActive.map((cand) => {
    const marks = getCandidateMarks(cand);
    const grade = calculateGrade(marks);
    const effectivePartCount = isGroupEvent ? (cand.group_size || participantCount || 2) : participantCount;
    const gradePoints = getGradePoints(grade, effectivePartCount);

    let rank: 1 | 2 | 3 | null = null;
    if (marks > 0) {
      if (prevCandidateMarks === null || Math.abs(marks - prevCandidateMarks) >= 0.001) {
        currentDenseRank += 1;
        prevCandidateMarks = marks;
      }
      if (currentDenseRank <= 3) {
        rank = currentDenseRank as 1 | 2 | 3;
      }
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

  // Absent candidates are strictly awarded 0 marks, null rank, and 0 points
  const rankedAbsent = absentCandidates.map((cand) => {
    return {
      ...cand,
      marks: 0,
      grade: null as Grade,
      gradePoints: 0,
      rank: null as 1 | 2 | 3 | null,
      positionPoints: 0,
      totalPoints: 0,
    };
  });

  return [...rankedActive, ...rankedAbsent];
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
    secret_code?: string;
    code_letter?: string;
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
      const rawCode = ((cand as any).secret_code || (cand as any).code_letter || "").toString().replace(/^Code\s*/i, "").trim().toUpperCase();
      const groupKey = rawCode
        ? `${eventId}::${rawTeamName.toLowerCase()}::${rawCode}`
        : `${eventId}::${rawTeamName.toLowerCase()}`;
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
  stagedEventsCount?: number;
}

/**
 * Dynamically aggregates team points for live preview in the Admin Publisher UI.
 * - Dynamically computes points from raw candidate results in published or staged events (status/publication_status === 'published' | 'staged')
 * - Deduplicates Group event scores per team so a team only earns points once per winning group event
 * - Filters by active zone (overall, Hi zone, D zone, P zone)
 * - Returns the point map keyed by lowercased team name (and team ID) along with matching published and staged event counts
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
    secret_code?: string;
    code_letter?: string;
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

  // Filter published and staged events
  const previewEvents = events.filter((evt) => {
    const status = (evt.status || "").toLowerCase();
    const pubStatus = (evt.publication_status || "").toLowerCase();
    const isPubOrStaged =
      status === "published" ||
      pubStatus === "published" ||
      status === "staged" ||
      pubStatus === "staged";
    if (!isPubOrStaged) return false;

    if (targetZone === "overall") return true;

    const evtZone = getEventZone(evt);
    if (targetZone.includes("hi")) return evtZone === "hi zone";
    if (targetZone.includes("d")) return evtZone === "d zone";
    if (targetZone.includes("p")) return evtZone === "p zone";
    return true;
  });

  const matchingEventIds = new Set(previewEvents.map((e) => e.id));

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
      const rawCode = ((r as any).secret_code || (r as any).code_letter || "").toString().replace(/^Code\s*/i, "").trim().toUpperCase();
      const groupKey = rawCode
        ? `${r.event_id}::${rawTeamName.toLowerCase()}::${rawCode}`
        : `${r.event_id}::${rawTeamName.toLowerCase()}`;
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

  const pubCount = previewEvents.filter((e) => {
    const s = (e.status || "").toLowerCase();
    const ps = (e.publication_status || "").toLowerCase();
    return s === "published" || ps === "published";
  }).length;

  const stagedCount = previewEvents.filter((e) => {
    const s = (e.status || "").toLowerCase();
    const ps = (e.publication_status || "").toLowerCase();
    return (s === "staged" || ps === "staged") && s !== "published" && ps !== "published";
  }).length;

  return {
    pointMap,
    publishedEventsCount: pubCount,
    stagedEventsCount: stagedCount,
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
  chest_number?: string;
  badge?: { text: string; colorStyle: string };
  stageFirstPrizes?: number;
  offstageFirstPrizes?: number;
}

/**
 * Calculate individual candidate standings strictly from published Individual competitions.
 * Per the festival rulebook: Group competition points go exclusively to the Team total
 * and MUST NOT be calculated into individual candidate championship profiles.
 *
 * Titles:
 * - Star of the Fest: Highest total points earned exclusively from Stage events (event.category === 'Stage')
 * - Pen of the Fest: Highest total points earned exclusively from Off-Stage events (event.category === 'Off-Stage')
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
    chest_number?: string;
    team_name?: string;
    points_awarded?: number;
    grade_points?: number;
    position_points?: number;
    rank?: number | null;
    place?: string;
    section?: string;
    status?: string;
    publication_status?: string;
    venue?: string;
    event_type?: string;
    is_group_event?: boolean;
    isGroupEntry?: boolean;
    group_size?: number;
    category?: string;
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
    status?: string;
    publication_status?: string;
  }
>(
  registrations: T[],
  events: E[] = []
): IndividualStanding[] {
  const eventMap = new Map<string, E>();
  events.forEach((e) => eventMap.set(e.id, e));

  const scorerMap: Record<string, IndividualStanding> = {};

  const publishedRegs = registrations.filter((r) => {
    const isCandPublished =
      (r.status?.toUpperCase() === "PUBLISHED" || r.publication_status?.toLowerCase() === "published" || (!r.status && !r.publication_status)) &&
      (Number(r.points_awarded) || 0) > 0;
    if (!isCandPublished) return false;

    const evt = eventMap.get(r.event_id);
    if (evt && (evt.status || evt.publication_status)) {
      const isEvtPublished =
        evt.status?.toUpperCase() === "PUBLISHED" ||
        evt.status?.toLowerCase() === "completed" ||
        evt.publication_status?.toLowerCase() === "published";
      if (!isEvtPublished) return false;
    }
    return true;
  });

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
        chest_number: r.chest_number || "",
        stageFirstPrizes: 0,
        offstageFirstPrizes: 0,
      };
    } else if (r.chest_number && !scorerMap[key].chest_number) {
      scorerMap[key].chest_number = r.chest_number;
    }

    const points = Number(r.points_awarded) || 0;
    if (points <= 0) return;

    // Strict Fest Category classification:
    // event.category === 'Stage' => Stage event
    // event.category === 'Off-Stage' => Off-Stage event
    const rawCat = ((evt?.category || (r as any).category || "")).trim().toLowerCase();
    let isStage = false;
    if (rawCat === "stage") {
      isStage = true;
    } else if (rawCat === "off-stage" || rawCat === "off stage" || rawCat === "offstage") {
      isStage = false;
    } else if (evt) {
      // Fallback heuristics based on venue and event name
      const venue = (evt.venue || "").toLowerCase();
      const name = (evt.name || "").toLowerCase();
      const isOffstageHeuristic =
        venue.includes("non") ||
        venue.includes("off") ||
        venue.includes("classroom") ||
        name.includes("writing") ||
        name.includes("essay") ||
        name.includes("quiz") ||
        name.includes("drawing") ||
        name.includes("painting");

      isStage = !isOffstageHeuristic;
    } else {
      const venue = (((r as any).venue || "")).toLowerCase();
      isStage = venue.includes("stage") && !venue.includes("non");
    }

    // Check if this performance was a 1st prize
    const isFirstPrize =
      r.rank === 1 ||
      (r as any).place === "1st" ||
      (r as any).place === "First" ||
      (r as any).place === "1" ||
      (typeof r.position_points === "number" && r.position_points >= 5);

    if (isStage) {
      scorerMap[key].stage += points;
      if (isFirstPrize) {
        scorerMap[key].stageFirstPrizes = (scorerMap[key].stageFirstPrizes || 0) + 1;
      }
    } else {
      scorerMap[key].offstage += points;
      if (isFirstPrize) {
        scorerMap[key].offstageFirstPrizes = (scorerMap[key].offstageFirstPrizes || 0) + 1;
      }
    }
    scorerMap[key].total += points;
  });

  // 1. Determine "Star of the Fest" strictly from Stage events (highest stage points)
  const stageCandidates = Object.values(scorerMap)
    .filter((c) => c.stage > 0)
    .sort((a, b) => {
      // Primary: Highest stage points
      if (b.stage !== a.stage) return b.stage - a.stage;
      // Tie-breaker: Highest number of 1st prizes in Stage events
      const b1st = b.stageFirstPrizes || 0;
      const a1st = a.stageFirstPrizes || 0;
      if (b1st !== a1st) return b1st - a1st;
      // Secondary fallback: Total overall points
      return b.total - a.total;
    });

  const starWinnerKeys = new Set<string>();
  if (stageCandidates.length > 0) {
    const topStagePts = stageCandidates[0].stage;
    const topStage1st = stageCandidates[0].stageFirstPrizes || 0;
    // Candidates who tie on top stage points AND top stage 1st prizes share the title
    stageCandidates
      .filter((c) => c.stage === topStagePts && (c.stageFirstPrizes || 0) === topStage1st)
      .forEach((c) => starWinnerKeys.add(c.candidate_id || c.name));
  }

  // 2. Determine "Pen of the Fest" strictly from Off-Stage events (highest off-stage points)
  const offStageCandidates = Object.values(scorerMap)
    .filter((c) => c.offstage > 0)
    .sort((a, b) => {
      // Primary: Highest off-stage points
      if (b.offstage !== a.offstage) return b.offstage - a.offstage;
      // Tie-breaker: Highest number of 1st prizes in Off-Stage events
      const b1st = b.offstageFirstPrizes || 0;
      const a1st = a.offstageFirstPrizes || 0;
      if (b1st !== a1st) return b1st - a1st;
      // Secondary fallback: Total overall points
      return b.total - a.total;
    });

  const penWinnerKeys = new Set<string>();
  if (offStageCandidates.length > 0) {
    const topOffPts = offStageCandidates[0].offstage;
    const topOff1st = offStageCandidates[0].offstageFirstPrizes || 0;
    // Candidates who tie on top offstage points AND top offstage 1st prizes share the title
    offStageCandidates
      .filter((c) => c.offstage === topOffPts && (c.offstageFirstPrizes || 0) === topOff1st)
      .forEach((c) => penWinnerKeys.add(c.candidate_id || c.name));
  }

  // 3. Overall standings sorted by Total Points (descending)
  const calculatedList = Object.values(scorerMap).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.stage !== a.stage) return b.stage - a.stage;
    return b.offstage - a.offstage;
  });

  // 4. Assign badges according to fest titles
  calculatedList.forEach((cand) => {
    const key = cand.candidate_id || cand.name;
    const isStar = starWinnerKeys.has(key);
    const isPen = penWinnerKeys.has(key);

    if (isStar && isPen) {
      cand.badge = {
        text: "Star & Pen of the Fest",
        colorStyle: "bg-gradient-to-r from-[#86f5f6]/20 to-[#f5f8a9]/20 text-[#86f5f6] border-[#86f5f6]/40",
      };
    } else if (isStar) {
      cand.badge = {
        text: starWinnerKeys.size > 1 ? "Star of the Fest (Shared)" : "Star of the Fest",
        colorStyle: "bg-[#86f5f6]/20 text-[#86f5f6] border-[#86f5f6]/40",
      };
    } else if (isPen) {
      cand.badge = {
        text: penWinnerKeys.size > 1 ? "Pen of the Fest (Shared)" : "Pen of the Fest",
        colorStyle: "bg-[#f5f8a9]/20 text-[#f5f8a9] border-[#f5f8a9]/40",
      };
    }
  });

  return calculatedList;
}
