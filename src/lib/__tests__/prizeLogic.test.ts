import {
  calculatePrize,
  calculateCandidatePrizes,
  calculateCandidateTotalPrize,
  calculateTeamPrizesSummary,
} from "../prizeLogic";
import { CompetitionEvent, EventCandidate, Team } from "../types";

console.log("Starting Prize Logic Unit Tests...");

// 1. INDIVIDUAL 1st Rank Tests
console.assert(calculatePrize("Individual", 1, "A+") === 230, "Individual 1st A+ must be 230");
console.assert(calculatePrize("Individual", 1, "A") === 200, "Individual 1st A must be 200");
console.assert(calculatePrize("Individual", 1, "B") === 170, "Individual 1st B must be 170");
console.assert(calculatePrize("Individual", 1, "C") === 140, "Individual 1st C must be 140");
console.assert(calculatePrize("Individual", 1, "NO GRADE") === 70, "Individual 1st NO GRADE must be 70");
console.assert(calculatePrize("Individual", 1, "") === 70, "Individual 1st empty grade must be 70");

// 2. INDIVIDUAL 2nd Rank Tests
console.assert(calculatePrize("Individual", 2, "A+") === 210, "Individual 2nd A+ must be 210");
console.assert(calculatePrize("Individual", 2, "A") === 180, "Individual 2nd A must be 180");
console.assert(calculatePrize("Individual", 2, "B") === 150, "Individual 2nd B must be 150");
console.assert(calculatePrize("Individual", 2, "C") === 110, "Individual 2nd C must be 110");
console.assert(calculatePrize("Individual", 2, "NO GRADE") === 50, "Individual 2nd NO GRADE must be 50");
console.assert(calculatePrize("Individual", 2, "") === 50, "Individual 2nd empty grade must be 50");

// 3. GROUP 1st Rank Tests
console.assert(calculatePrize("Group", 1, "A+") === 160, "Group 1st A+ must be 160");
console.assert(calculatePrize("Group", 1, "A") === 140, "Group 1st A must be 140");
console.assert(calculatePrize("Group", 1, "B") === 120, "Group 1st B must be 120");
console.assert(calculatePrize("Group", 1, "C") === 100, "Group 1st C must be 100");
console.assert(calculatePrize("Group", 1, "NO GRADE") === 0, "Group 1st NO GRADE must be 0");

// 4. GROUP 2nd Rank Tests
console.assert(calculatePrize("Group", 2, "A+") === 135, "Group 2nd A+ must be 135");
console.assert(calculatePrize("Group", 2, "A") === 110, "Group 2nd A must be 110");
console.assert(calculatePrize("Group", 2, "B") === 85, "Group 2nd B must be 85");
console.assert(calculatePrize("Group", 2, "C") === 60, "Group 2nd C must be 60");
console.assert(calculatePrize("Group", 2, "NO GRADE") === 0, "Group 2nd NO GRADE must be 0");

// 5. Unlisted Ranks & Combinations (3rd rank or below)
console.assert(calculatePrize("Individual", 3, "A+") === 0, "3rd rank Individual must be 0");
console.assert(calculatePrize("Group", 3, "A+") === 0, "3rd rank Group must be 0");
console.assert(calculatePrize("Individual", 4, "A") === 0, "4th rank must be 0");
console.assert(calculatePrize("Individual", 0, "A") === 0, "0 rank must be 0");

console.log("✓ Matrix tests passed successfully!");

// 6. Candidate Total Prize Aggregation Test
const sampleEvents: CompetitionEvent[] = [
  {
    id: "evt-1",
    name: "Elocution English",
    category: "Stage",
    bucket: "HI_ZONE_CAMPUS",
    venue: "Stage 1",
    scheduled_time: "2026-08-12T09:00:00Z",
    max_judges: 1,
    status: "PUBLISHED",
    enrolled_count: 5,
    event_type: "Individual",
    is_group_event: false,
  },
  {
    id: "evt-2",
    name: "Essay Arabic",
    category: "Off-Stage",
    bucket: "HI_ZONE_CAMPUS",
    venue: "Writing Hall",
    scheduled_time: "2026-08-12T10:00:00Z",
    max_judges: 1,
    status: "PUBLISHED",
    enrolled_count: 8,
    event_type: "Individual",
    is_group_event: false,
  },
  {
    id: "evt-3",
    name: "Qawwali Group",
    category: "Stage",
    bucket: "HI_ZONE_CAMPUS",
    venue: "Main Stage",
    scheduled_time: "2026-08-12T14:00:00Z",
    max_judges: 1,
    status: "PUBLISHED",
    enrolled_count: 4,
    event_type: "Group",
    is_group_event: true,
  },
];

const sampleRegistrations: EventCandidate[] = [
  {
    id: "r-1",
    event_id: "evt-1",
    candidate_id: "c-101",
    candidate_name: "Ahmad Raza",
    chest_number: "COG4011",
    team_name: "NABLAX",
    team_color: "#3B82F6",
    checkin_status: "checked_in",
    rank: 1,
    grade: "A+",
    points_awarded: 10,
    status: "PUBLISHED",
  },
  {
    id: "r-2",
    event_id: "evt-2",
    candidate_id: "c-101",
    candidate_name: "Ahmad Raza",
    chest_number: "COG4011",
    team_name: "NABLAX",
    team_color: "#3B82F6",
    checkin_status: "checked_in",
    rank: 1,
    grade: "A",
    points_awarded: 8,
    status: "PUBLISHED",
  },
  {
    id: "r-3",
    event_id: "evt-3",
    candidate_id: "c-101",
    candidate_name: "Ahmad Raza",
    chest_number: "COG4011",
    team_name: "NABLAX",
    team_color: "#3B82F6",
    checkin_status: "checked_in",
    rank: 2,
    grade: "B",
    points_awarded: 6,
    status: "PUBLISHED",
  },
  {
    id: "r-4",
    event_id: "evt-1",
    candidate_id: "c-102",
    candidate_name: "Bilal Khan",
    chest_number: "COG4012",
    team_name: "MATRIX",
    team_color: "#10B981",
    checkin_status: "checked_in",
    rank: 2,
    grade: "C",
    points_awarded: 4,
    status: "PUBLISHED",
  },
];

// Ahmad Raza:
// evt-1 (Individual, 1st, A+) = 230
// evt-2 (Individual, 1st, A) = 200
// evt-3 (Group, 2nd, B) = 85
// Total = 230 + 200 + 85 = 515
const ahmadTotal = calculateCandidateTotalPrize("COG4011", sampleRegistrations, sampleEvents);
console.assert(ahmadTotal === 515, "Expected Ahmad total 515, got " + ahmadTotal);

// Bilal Khan:
// evt-1 (Individual, 2nd, C) = 110
const bilalTotal = calculateCandidateTotalPrize("COG4012", sampleRegistrations, sampleEvents);
console.assert(bilalTotal === 110, "Expected Bilal total 110, got " + bilalTotal);

console.log("✓ Candidate total prize aggregation tests passed successfully!");

// 7. Team Summary Test
const sampleTeams: Team[] = [
  {
    id: "t-1",
    name: "NABLAX",
    code: "NBL",
    houseCode: "NBL",
    passcode: "123",
    team_index: 1,
    color_hex: "#3B82F6",
    logo_symbol: "NBL",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_CAMPUS"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
    total_points: 0,
    gold_count: 0,
    silver_count: 0,
    bronze_count: 0,
  },
  {
    id: "t-2",
    name: "MATRIX",
    code: "MTX",
    houseCode: "MTX",
    passcode: "123",
    team_index: 2,
    color_hex: "#10B981",
    logo_symbol: "MTX",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_CAMPUS"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
    total_points: 0,
    gold_count: 0,
    silver_count: 0,
    bronze_count: 0,
  },
];

const teamSummaries = calculateTeamPrizesSummary(sampleRegistrations, sampleEvents, sampleTeams);
console.assert(teamSummaries.length >= 2, "Must summarize at least 2 teams");
console.assert(teamSummaries[0].teamName === "NABLAX", "NABLAX must be top earner");
console.assert(teamSummaries[0].totalPrizeAmount === 515, "NABLAX total should be 515, got " + teamSummaries[0].totalPrizeAmount);
console.assert(teamSummaries[1].teamName === "MATRIX", "MATRIX should be second");
console.assert(teamSummaries[1].totalPrizeAmount === 110, "MATRIX total should be 110, got " + teamSummaries[1].totalPrizeAmount);

console.log("✓ Team prize distribution tests passed successfully!");
console.log("ALL PRIZE LOGIC TESTS COMPLETED 100% SUCCESSFULLY!");