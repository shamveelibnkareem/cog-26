import { calculateIndividualStandings } from "../pointCalculator";

console.log("Starting Fest Titles Calculation & Tie-Breaker Verification...");

// 1. Basic Stage vs Off-Stage Awarding Test
const events1 = [
  { id: "e1", name: "Speech", category: "Stage", event_type: "Individual" },
  { id: "e2", name: "Song", category: "Stage", event_type: "Individual" },
  { id: "e3", name: "Essay", category: "Off-Stage", event_type: "Individual" },
  { id: "e4", name: "Poem", category: "Off-Stage", event_type: "Individual" },
];

const registrations1 = [
  // Candidate A: 10 stage pts, 0 offstage pts
  {
    event_id: "e1",
    candidate_id: "cand-a",
    candidate_name: "Alice (Stage Queen)",
    team_name: "NABLAX",
    points_awarded: 10,
    rank: 1,
    status: "PUBLISHED",
  },
  // Candidate B: 3 stage pts, 12 offstage pts (Total: 15 pts, Rank #1 overall, but lower stage pts than Alice)
  {
    event_id: "e2",
    candidate_id: "cand-b",
    candidate_name: "Bob (OffStage King)",
    team_name: "MATRIX",
    points_awarded: 3,
    rank: 3,
    status: "PUBLISHED",
  },
  {
    event_id: "e3",
    candidate_id: "cand-b",
    candidate_name: "Bob (OffStage King)",
    team_name: "MATRIX",
    points_awarded: 12,
    rank: 1,
    status: "PUBLISHED",
  },
  // Candidate C: 5 stage pts, 5 offstage pts (Total: 10)
  {
    event_id: "e1",
    candidate_id: "cand-c",
    candidate_name: "Charlie (All-Rounder)",
    team_name: "SCALARX",
    points_awarded: 5,
    rank: 2,
    status: "PUBLISHED",
  },
  {
    event_id: "e4",
    candidate_id: "cand-c",
    candidate_name: "Charlie (All-Rounder)",
    team_name: "SCALARX",
    points_awarded: 5,
    rank: 2,
    status: "PUBLISHED",
  },
];

const results1 = calculateIndividualStandings(registrations1, events1);

// Bob should be #1 overall (15 pts), but Bob must receive 'Pen of the Fest', NOT Star of the Fest!
const bob = results1.find((c) => c.candidate_id === "cand-b")!;
if (bob.badge?.text !== "Pen of the Fest") {
  throw new Error(`Test 1 Failed: Bob should receive 'Pen of the Fest', got ${bob.badge?.text}`);
}

// Alice has 10 stage pts (highest stage), so Alice must receive 'Star of the Fest'!
const alice = results1.find((c) => c.candidate_id === "cand-a")!;
if (alice.badge?.text !== "Star of the Fest") {
  throw new Error(`Test 1 Failed: Alice should receive 'Star of the Fest', got ${alice.badge?.text}`);
}

// Charlie is 3rd and has neither highest stage nor highest off-stage, so no badge
const charlie = results1.find((c) => c.candidate_id === "cand-c")!;
if (charlie.badge) {
  throw new Error(`Test 1 Failed: Charlie should have no badge, got ${charlie.badge?.text}`);
}
console.log("✓ Test 1 Passed: Separate category aggregation accurately assigns Star of the Fest & Pen of the Fest");

// 2. Tie-Breaker Test: Equal Stage Points, broken by Number of 1st Prizes
const events2 = [
  { id: "e1", name: "Stage Event 1", category: "Stage" },
  { id: "e2", name: "Stage Event 2", category: "Stage" },
];

const registrations2 = [
  // Candidate X: 10 stage points (1st prize in e1)
  {
    event_id: "e1",
    candidate_id: "cand-x",
    candidate_name: "Xavier",
    team_name: "NABLAX",
    points_awarded: 10,
    rank: 1,
    status: "PUBLISHED",
  },
  // Candidate Y: 10 stage points (5 pts in e1 + 5 pts in e2, two 2nd prizes, zero 1st prizes)
  {
    event_id: "e1",
    candidate_id: "cand-y",
    candidate_name: "Yasmine",
    team_name: "MATRIX",
    points_awarded: 5,
    rank: 2,
    status: "PUBLISHED",
  },
  {
    event_id: "e2",
    candidate_id: "cand-y",
    candidate_name: "Yasmine",
    team_name: "MATRIX",
    points_awarded: 5,
    rank: 2,
    status: "PUBLISHED",
  },
];

const results2 = calculateIndividualStandings(registrations2, events2);
const xavier = results2.find((c) => c.candidate_id === "cand-x")!;
const yasmine = results2.find((c) => c.candidate_id === "cand-y")!;

if (xavier.badge?.text !== "Star of the Fest") {
  throw new Error(`Test 2 Failed: Xavier should win tie-breaker due to 1st prize, got ${xavier.badge?.text}`);
}
if (yasmine.badge) {
  throw new Error(`Test 2 Failed: Yasmine lost tie-breaker and should have no badge, got ${yasmine.badge?.text}`);
}
console.log("✓ Test 2 Passed: 1st prize tie-breaker correctly awards Star of the Fest");

// 3. True Tie Test: Both candidates have identical Stage points and identical 1st prizes -> Shared Title
const registrations3 = [
  {
    event_id: "e1",
    candidate_id: "cand-m",
    candidate_name: "Candidate M",
    team_name: "NABLAX",
    points_awarded: 10,
    rank: 1,
    status: "PUBLISHED",
  },
  {
    event_id: "e2",
    candidate_id: "cand-n",
    candidate_name: "Candidate N",
    team_name: "MATRIX",
    points_awarded: 10,
    rank: 1,
    status: "PUBLISHED",
  },
];

const results3 = calculateIndividualStandings(registrations3, events2);
const candM = results3.find((c) => c.candidate_id === "cand-m")!;
const candN = results3.find((c) => c.candidate_id === "cand-n")!;

if (candM.badge?.text !== "Star of the Fest (Shared)" || candN.badge?.text !== "Star of the Fest (Shared)") {
  throw new Error(`Test 3 Failed: True tie should award 'Star of the Fest (Shared)', got M:${candM.badge?.text} N:${candN.badge?.text}`);
}
console.log("✓ Test 3 Passed: Identical points and 1st prizes gracefully share Star of the Fest");

// 4. Dual Winner Test: A single candidate with highest Stage AND highest Off-Stage points
const registrations4 = [
  {
    event_id: "e1", // Stage
    candidate_id: "cand-hero",
    candidate_name: "Super Performer",
    team_name: "NABLAX",
    points_awarded: 10,
    rank: 1,
    status: "PUBLISHED",
  },
  {
    event_id: "e3", // Off-Stage
    candidate_id: "cand-hero",
    candidate_name: "Super Performer",
    team_name: "NABLAX",
    points_awarded: 10,
    rank: 1,
    status: "PUBLISHED",
  },
];

const results4 = calculateIndividualStandings(registrations4, events1);
const hero = results4.find((c) => c.candidate_id === "cand-hero")!;
if (hero.badge?.text !== "Star & Pen of the Fest") {
  throw new Error(`Test 4 Failed: Hero should receive 'Star & Pen of the Fest', got ${hero.badge?.text}`);
}
console.log("✓ Test 4 Passed: Dual championship correctly awards Star & Pen of the Fest");

console.log("ALL FEST TITLES TESTS PASSED SUCCESSFULLY!");