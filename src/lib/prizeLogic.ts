import { CompetitionEvent, EventCandidate, Team } from "@/lib/types";
import { formatDisplayGrade } from "@/lib/pointCalculator";

export type EventPrizeType = "Individual" | "Group";

export type NormalizedGrade = "A+" | "A" | "B" | "C" | "NO GRADE";

/**
 * Normalizes any grade string to the 5 recognized grades: A+, A, B, C, or NO GRADE.
 */
export function normalizeGrade(grade?: string | null): NormalizedGrade {
  if (!grade) return "NO GRADE";
  const upper = grade.trim().toUpperCase();
  if (upper === "A+" || upper === "A_PLUS") return "A+";
  if (upper === "A") return "A";
  if (upper === "B") return "B";
  if (upper === "C") return "C";
  return "NO GRADE";
}

/**
 * Calculates Prize Money (INR) based on the official Cognizium 2026 payout matrix:
 *
 * INDIVIDUAL:
 * - 1st Rank: A+ (230), A (200), B (170), C (140), NO GRADE (70)
 * - 2nd Rank: A+ (210), A (180), B (150), C (110), NO GRADE (50)
 *
 * GROUP:
 * - 1st Rank: A+ (160), A (140), B (120), C (100)
 * - 2nd Rank: A+ (135), A (110), B (85), C (60)
 *
 * Returns 0 for any unlisted combinations (e.g. 3rd rank or below, group with no grade).
 */
export function calculatePrize(
  type: "Individual" | "Group",
  rank: number,
  grade: string
): number {
  if (rank !== 1 && rank !== 2) {
    return 0;
  }

  const cleanGrade = normalizeGrade(grade);
  const cleanType: EventPrizeType =
    type?.toLowerCase() === "group" ? "Group" : "Individual";

  if (cleanType === "Individual") {
    if (rank === 1) {
      switch (cleanGrade) {
        case "A+": return 230;
        case "A": return 200;
        case "B": return 170;
        case "C": return 140;
        case "NO GRADE": return 70;
        default: return 0;
      }
    } else if (rank === 2) {
      switch (cleanGrade) {
        case "A+": return 210;
        case "A": return 180;
        case "B": return 150;
        case "C": return 110;
        case "NO GRADE": return 50;
        default: return 0;
      }
    }
  } else if (cleanType === "Group") {
    if (rank === 1) {
      switch (cleanGrade) {
        case "A+": return 160;
        case "A": return 140;
        case "B": return 120;
        case "C": return 100;
        default: return 0; // Unlisted in group matrix (e.g. NO GRADE) -> 0
      }
    } else if (rank === 2) {
      switch (cleanGrade) {
        case "A+": return 135;
        case "A": return 110;
        case "B": return 85;
        case "C": return 60;
        default: return 0; // Unlisted in group matrix -> 0
      }
    }
  }

  return 0;
}

export interface CandidatePrizeItem {
  eventId: string;
  eventName: string;
  eventType: EventPrizeType;
  rank: number;
  grade: NormalizedGrade;
  prizeAmount: number;
}

/**
 * Determines if an event is officially published.
 */
function isEventPublished(event?: CompetitionEvent): boolean {
  if (!event) return true; // Fallback if events list is unprovided
  const status = (event.status || "").toLowerCase();
  const pubStatus = (event.publication_status || "").toLowerCase();
  return status === "published" || pubStatus === "published";
}

/**
 * Determines if an event candidate entry is officially published.
 */
function isCandidatePublished(cand: EventCandidate): boolean {
  const status = (cand.status || "").toLowerCase();
  const pubStatus = (cand.publication_status || "").toLowerCase();
  return status === "published" || pubStatus === "published";
}

/**
 * Returns itemized list of eligible prize winnings for a specific candidate.
 */
export function calculateCandidatePrizes(
  candidateChestOrId: string,
  registrations: EventCandidate[],
  events: CompetitionEvent[] = []
): CandidatePrizeItem[] {
  if (!candidateChestOrId) return [];

  const query = candidateChestOrId.trim().toLowerCase();
  const eventMap = new Map<string, CompetitionEvent>();
  events.forEach((e) => eventMap.set(e.id, e));

  // Find candidate's published registrations with rank 1 or 2
  const candidateRegs = registrations.filter((r) => {
    const matchesChest = r.chest_number && r.chest_number.trim().toLowerCase() === query;
    const matchesId = r.candidate_id && r.candidate_id.trim().toLowerCase() === query;
    if (!matchesChest && !matchesId) return false;

    // Must be published
    if (!isCandidatePublished(r)) return false;

    // Event itself must be published if mapped
    const evt = eventMap.get(r.event_id);
    if (evt && !isEventPublished(evt)) return false;

    // Must have 1st or 2nd rank
    const rk = Number(r.rank);
    return rk === 1 || rk === 2;
  });

  const prizeItems: CandidatePrizeItem[] = [];

  candidateRegs.forEach((r) => {
    const evt = eventMap.get(r.event_id);
    const isGroup =
      evt?.event_type === "Group" ||
      evt?.is_group_event === true ||
      (typeof evt?.group_size === "number" && evt.group_size > 1) ||
      (r as any).isGroupEntry === true ||
      (typeof (r as any).group_size === "number" && (r as any).group_size > 1);

    const eventType: EventPrizeType = isGroup ? "Group" : "Individual";
    const rank = Number(r.rank);
    const rawGrade = r.grade || (r.marks_out_of_100 ? formatDisplayGrade(r.grade) : "NO GRADE");
    const grade = normalizeGrade(rawGrade);
    const prizeAmount = calculatePrize(eventType, rank, grade);

    if (prizeAmount > 0) {
      prizeItems.push({
        eventId: r.event_id,
        eventName: evt?.name || r.event_id,
        eventType,
        rank,
        grade,
        prizeAmount,
      });
    }
  });

  return prizeItems;
}

/**
 * Calculates total prize money accumulated by a specific candidate.
 */
export function calculateCandidateTotalPrize(
  candidateChestOrId: string,
  registrations: EventCandidate[],
  events: CompetitionEvent[] = []
): number {
  const items = calculateCandidatePrizes(candidateChestOrId, registrations, events);
  return items.reduce((sum, item) => sum + item.prizeAmount, 0);
}

export interface CandidateDrillDown {
  candidateId: string;
  candidateName: string;
  chestNumber: string;
  totalPrize: number;
  winnings: CandidatePrizeItem[];
}

export interface TeamPrizeSummary {
  teamId: string;
  teamName: string;
  teamCode: string;
  teamColor: string;
  totalPrizeAmount: number;
  winningCandidateCount: number;
  winningEventsCount: number;
  candidates: CandidateDrillDown[];
}

/**
 * Computes team-grouped prize distribution totals and candidate drill-downs
 * for the finance/prize distribution desk.
 */
export function calculateTeamPrizesSummary(
  registrations: EventCandidate[],
  events: CompetitionEvent[] = [],
  teams: Team[] = []
): TeamPrizeSummary[] {
  const eventMap = new Map<string, CompetitionEvent>();
  events.forEach((e) => eventMap.set(e.id, e));

  // Build map of team -> candidate -> winnings
  const teamDataMap = new Map<
    string,
    Map<string, { candidateName: string; chestNumber: string; candidateId: string; winnings: CandidatePrizeItem[] }>
  >();

  // Only consider published registrations with rank 1 or 2
  registrations.forEach((r) => {
    if (!isCandidatePublished(r)) return;
    const evt = eventMap.get(r.event_id);
    if (evt && !isEventPublished(evt)) return;

    const rank = Number(r.rank);
    if (rank !== 1 && rank !== 2) return;

    const rawTeam = (r.team_name || "Independent").trim();
    const candKey = (r.candidate_id || r.chest_number || r.candidate_name || "cand").trim().toLowerCase();

    const isGroup =
      evt?.event_type === "Group" ||
      evt?.is_group_event === true ||
      (typeof evt?.group_size === "number" && evt.group_size > 1) ||
      (r as any).isGroupEntry === true ||
      (typeof (r as any).group_size === "number" && (r as any).group_size > 1);

    const eventType: EventPrizeType = isGroup ? "Group" : "Individual";
    const rawGrade = r.grade || (r.marks_out_of_100 ? formatDisplayGrade(r.grade) : "NO GRADE");
    const grade = normalizeGrade(rawGrade);
    const prizeAmount = calculatePrize(eventType, rank, grade);

    if (prizeAmount <= 0) return;

    if (!teamDataMap.has(rawTeam)) {
      teamDataMap.set(rawTeam, new Map());
    }

    const candMap = teamDataMap.get(rawTeam)!;
    if (!candMap.has(candKey)) {
      candMap.set(candKey, {
        candidateId: r.candidate_id || candKey,
        candidateName: r.candidate_name || "Candidate",
        chestNumber: r.chest_number || "",
        winnings: [],
      });
    }

    candMap.get(candKey)!.winnings.push({
      eventId: r.event_id,
      eventName: evt?.name || r.event_id,
      eventType,
      rank,
      grade,
      prizeAmount,
    });
  });

  // Map to structured TeamPrizeSummary array
  const teamMetaMap = new Map<string, Team>();
  teams.forEach((t) => {
    teamMetaMap.set(t.name.trim().toLowerCase(), t);
  });

  const summaries: TeamPrizeSummary[] = [];

  // Include all teams from teams list (or from teamDataMap)
  const allTeamNames = new Set<string>();
  teams.forEach((t) => allTeamNames.add(t.name.trim()));
  teamDataMap.forEach((_, tName) => allTeamNames.add(tName));

  allTeamNames.forEach((tName) => {
    const meta = teamMetaMap.get(tName.toLowerCase());
    const candMap = teamDataMap.get(tName) || new Map();

    const candidatesList: CandidateDrillDown[] = [];
    let teamTotal = 0;
    const eventIdsSet = new Set<string>();

    candMap.forEach((cand) => {
      const candTotal = cand.winnings.reduce((s: number, w: CandidatePrizeItem) => s + w.prizeAmount, 0);
      cand.winnings.forEach((w: CandidatePrizeItem) => eventIdsSet.add(w.eventId));
      teamTotal += candTotal;

      candidatesList.push({
        candidateId: cand.candidateId,
        candidateName: cand.candidateName,
        chestNumber: cand.chestNumber,
        totalPrize: candTotal,
        winnings: cand.winnings,
      });
    });

    // Sort candidates within team by totalPrize descending
    candidatesList.sort((a, b) => b.totalPrize - a.totalPrize);

    summaries.push({
      teamId: meta?.id || ("team-" + tName.toLowerCase().replace(/\s+/g, "-")),
      teamName: meta?.name || tName,
      teamCode: meta?.code || meta?.houseCode || tName.substring(0, 3).toUpperCase(),
      teamColor: meta?.color_hex || "#86f5f6",
      totalPrizeAmount: teamTotal,
      winningCandidateCount: candidatesList.length,
      winningEventsCount: eventIdsSet.size,
      candidates: candidatesList,
    });
  });

  // Sort teams by totalPrizeAmount descending
  summaries.sort((a, b) => b.totalPrizeAmount - a.totalPrizeAmount);

  return summaries;
}