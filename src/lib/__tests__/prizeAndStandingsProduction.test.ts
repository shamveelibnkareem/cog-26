/**
 * Production Readiness Test Suite: Prize Panel, Live Standings, and Supabase Data Flow
 */

import {
  calculateIndividualStandings,
  calculateTeamTotalsFromCandidates,
  getGradePoints,
  getPositionPoints,
  calculateEventCandidatesResults,
} from "../pointCalculator";
import { getFilteredTeamsByTab, getTeamScoreForTab, Team } from "../types";
import { fetchTeams } from "../supabaseData";

async function runProductionReadinessTests() {
  console.log("Starting Prize Panel & Live Standings Production Readiness Verification...");

  // Test 1: calculateIndividualStandings on empty registrations returns []
  const emptyIndividual = calculateIndividualStandings([], []);
  if (!Array.isArray(emptyIndividual) || emptyIndividual.length !== 0) {
    throw new Error(`Test 1 Failed: Expected empty array, got ${JSON.stringify(emptyIndividual)}`);
  }
  console.log("✓ Test 1 Passed: Empty state returns empty array gracefully without error");

  // Test 2: calculateIndividualStandings ignores unpublished registrations
  const draftRegs = [
    {
      id: "r-draft-1",
      event_id: "evt-1",
      candidate_id: "c-1",
      candidate_name: "Candidate One",
      team_name: "NABLAX",
      points_awarded: 0,
      status: "pending",
      publication_status: "draft",
    },
    {
      id: "r-draft-2",
      event_id: "evt-1",
      candidate_id: "c-2",
      candidate_name: "Candidate Two",
      team_name: "MATRIX",
      points_awarded: 0,
      status: "DRAFT",
    },
  ];
  const testEvents = [
    { id: "evt-1", name: "Elocution", event_type: "Individual", is_group_event: false, venue: "Main Stage", category: "Stage" },
    { id: "evt-2", name: "Group Song", event_type: "Group", is_group_event: true, venue: "Main Stage", group_size: 4, category: "Stage" },
    { id: "evt-3", name: "Essay Writing", event_type: "Individual", is_group_event: false, venue: "Classroom 1", category: "Off-Stage" },
  ];

  const draftStandings = calculateIndividualStandings(draftRegs, testEvents);
  if (draftStandings.length !== 0) {
    throw new Error(`Test 2 Failed: Draft registrations should not appear in individual standings, got ${draftStandings.length}`);
  }
  console.log("✓ Test 2 Passed: Draft/unpublished registrations properly excluded from standings");

  // Test 3: Published Individual events correctly aggregate points and assign honors
  const publishedRegs = [
    {
      id: "r-pub-1",
      event_id: "evt-1", // Stage Event
      candidate_id: "c-star",
      candidate_name: "Star Candidate",
      team_name: "NABLAX",
      points_awarded: 10,
      rank: 1,
      status: "PUBLISHED",
      publication_status: "published",
      section: "Hizone",
    },
    {
      id: "r-pub-2",
      event_id: "evt-1", // Stage Event
      candidate_id: "c-second",
      candidate_name: "Second Candidate",
      team_name: "MATRIX",
      points_awarded: 7,
      rank: 2,
      status: "PUBLISHED",
      publication_status: "published",
      section: "Hizone",
    },
    {
      id: "r-pub-3",
      event_id: "evt-2", // Group Event!
      candidate_id: "c-star",
      candidate_name: "Star Candidate",
      team_name: "NABLAX",
      points_awarded: 15,
      status: "PUBLISHED",
      publication_status: "published",
      section: "Hizone",
      isGroupEntry: true,
      group_size: 4,
    },
    {
      id: "r-pub-4",
      event_id: "evt-3", // Off-Stage Event
      candidate_id: "c-writer",
      candidate_name: "Writer Candidate",
      team_name: "SCALARX",
      points_awarded: 10,
      rank: 1,
      status: "PUBLISHED",
      publication_status: "published",
      section: "Hizone",
    },
  ];

  const honors = calculateIndividualStandings(publishedRegs, testEvents);

  if (honors.length !== 3) {
    throw new Error(`Test 3 Failed: Expected 3 individual performers, got ${honors.length}`);
  }

  const starPerformer = honors.find((h) => h.name === "Star Candidate");
  if (!starPerformer || starPerformer.total !== 10 || starPerformer.stage !== 10) {
    throw new Error(`Test 3 Failed: Star Candidate should have 10 stage pts, got ${starPerformer?.stage}`);
  }
  if (!starPerformer.badge || starPerformer.badge.text !== "Star of the Fest") {
    throw new Error(`Test 3 Failed: Top stage performer must receive 'Star of the Fest', got ${starPerformer.badge?.text}`);
  }

  const writerPerformer = honors.find((h) => h.name === "Writer Candidate");
  if (!writerPerformer || writerPerformer.total !== 10 || writerPerformer.offstage !== 10) {
    throw new Error(`Test 3 Failed: Writer Candidate should have 10 offstage pts, got ${writerPerformer?.offstage}`);
  }
  if (!writerPerformer.badge || writerPerformer.badge.text !== "Pen of the Fest") {
    throw new Error(`Test 3 Failed: Top offstage performer must receive 'Pen of the Fest', got ${writerPerformer.badge?.text}`);
  }

  console.log("✓ Test 3 Passed: Individual standings accurately aggregate individual events & assign Star of the Fest and Pen of the Fest");

  // Test 4: Team totals from candidate results properly include group events for team total
  const teamTotals = calculateTeamTotalsFromCandidates(publishedRegs, testEvents);
  const nablaxTotal = teamTotals.get("NABLAX")?.total || 0;
  const matrixTotal = teamTotals.get("MATRIX")?.total || 0;

  // NABLAX = 10 (Individual) + 15 (Group) = 25
  if (nablaxTotal !== 25) {
    throw new Error(`Test 4 Failed: NABLAX team total should be 25 pts, got ${nablaxTotal}`);
  }
  // MATRIX = 7 (Individual) = 7
  if (matrixTotal !== 7) {
    throw new Error(`Test 4 Failed: MATRIX team total should be 7 pts, got ${matrixTotal}`);
  }
  console.log("✓ Test 4 Passed: Team totals accurately compute group and individual points");

  // Test 5: Tab filtering and score retrieval for LiveStandings
  const sampleTeams: Team[] = [
    {
      houseCode: "NBL",
      passcode: "123",
      team_index: 1,
      color_hex: "#3B82F6",
      logo_symbol: "N",
      gold_count: 0,
      silver_count: 0,
      bronze_count: 0,
      id: "team-nablax",
      name: "NABLAX",
      code: "NBL",
      total_points: 25,
      published_score: 25,
      zone: "HI_ZONE",
      participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"],
      zone_points: { HI_ZONE_CAMPUS: 25, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
    },
    {
      houseCode: "DEC",
      passcode: "123",
      team_index: 2,
      color_hex: "#EC4899",
      logo_symbol: "D",
      gold_count: 0,
      silver_count: 0,
      bronze_count: 0,
      id: "team-deciphy",
      name: "DECIPHY",
      code: "DEC",
      total_points: 0,
      published_score: 0,
      zone: "HI_ZONE",
      participating_zones: ["HI_ZONE_INTER"],
      zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
    },
  ];

  const overallTeams = getFilteredTeamsByTab(sampleTeams, "OVERALL");
  if (overallTeams.length === 0 || overallTeams[0].name !== "NABLAX") {
    throw new Error(`Test 5 Failed: OVERALL tab should include NABLAX`);
  }

  const nablaxScore = getTeamScoreForTab(sampleTeams[0], "OVERALL");
  if (nablaxScore !== 25) {
    throw new Error(`Test 5 Failed: Expected 25, got ${nablaxScore}`);
  }

  const deciphyScore = getTeamScoreForTab(sampleTeams[1], "OVERALL");
  if (deciphyScore !== 0) {
    throw new Error(`Test 5 Failed: Expected 0, got ${deciphyScore}`);
  }
  console.log("✓ Test 5 Passed: Zone tab filtering and score retrieval accurate");

  const dbTeams = await fetchTeams();
  console.log("Database teams count:", dbTeams.length);

  const campusTeams = getFilteredTeamsByTab(dbTeams, "HI_ZONE_CAMPUS");
  if (campusTeams.length !== 3 || !campusTeams.every(t => ["NABLAX", "MATRIX", "SCALARX"].includes(t.name))) {
    throw new Error(`Test 5 Failed: HI_ZONE_CAMPUS must have strictly 3 teams (NABLAX, MATRIX, SCALARX), got: ${campusTeams.map(t => t.name).join(", ")}`);
  }

  const interTeams = getFilteredTeamsByTab(dbTeams, "HI_ZONE_INTER");
  if (interTeams.length !== 3 || !interTeams.every(t => ["DECIPHY", "AXIOPHY", "RADIPHY"].includes(t.name))) {
    throw new Error(`Test 5 Failed: HI_ZONE_INTER must have strictly 3 teams (DECIPHY, AXIOPHY, RADIPHY), got: ${interTeams.map(t => t.name).join(", ")}`);
  }

  const dZoneTeams = getFilteredTeamsByTab(dbTeams, "D_ZONE");
  if (dZoneTeams.length !== 6 || !dZoneTeams.every(t => ["NABLAX", "MATRIX", "SCALARX", "NOMOPHY", "LOGIPHY", "METRIPHY"].includes(t.name))) {
    throw new Error(`Test 5 Failed: D_ZONE must have strictly 6 teams, got: ${dZoneTeams.map(t => t.name).join(", ")}`);
  }

  const pZoneTeams = getFilteredTeamsByTab(dbTeams, "P_ZONE");
  if (pZoneTeams.length !== 3 || !pZoneTeams.every(t => ["NABLAX", "MATRIX", "SCALARX"].includes(t.name))) {
    throw new Error(`Test 5 Failed: P_ZONE must have strictly 3 teams (NABLAX, MATRIX, SCALARX), got: ${pZoneTeams.map(t => t.name).join(", ")}`);
  }

  const allOverallTeams = getFilteredTeamsByTab(dbTeams, "OVERALL");
  if (allOverallTeams.length !== 9) {
    throw new Error(`Test 5 Failed: OVERALL must have all 9 teams, got: ${allOverallTeams.length}`);
  }

  console.log("✓ Test 5 (All Zone Tabs Verified): HI_ZONE_CAMPUS (3), HI_ZONE_INTER (3), D_ZONE (6), P_ZONE (3), OVERALL (9)");

  console.log("All Prize Panel & Live Standings Production Readiness Tests Passed Successfully!");
}

runProductionReadinessTests();
