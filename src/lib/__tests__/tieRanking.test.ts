import { calculateEventCandidatesResults } from "../pointCalculator";

export function runTieRankingTests() {
  console.log("Running Tie-Aware Ranking & Point Allocation tests...\n");

  // =========================================================================
  // Test 1: Tie for 1st Place (95, 95, 80, 70)
  // =========================================================================
  const test1Candidates = [
    { id: "c1", candidate_name: "Alice", marks_out_of_100: 95 },
    { id: "c2", candidate_name: "Bob", marks_out_of_100: 95 },
    { id: "c3", candidate_name: "Charlie", marks_out_of_100: 80 },
    { id: "c4", candidate_name: "David", marks_out_of_100: 70 },
  ];

  const res1 = calculateEventCandidatesResults(test1Candidates, 1, false);
  console.log("Test 1 (Tie for 1st):", res1.map(r => ({ name: r.candidate_name, marks: r.marks, rank: r.rank, posPts: r.positionPoints, totPts: r.totalPoints })));

  if (res1[0].rank !== 1 || res1[1].rank !== 1) {
    throw new Error("Test 1 Failed: Both Alice and Bob must have rank = 1");
  }
  if (res1[0].positionPoints !== 3 || res1[1].positionPoints !== 3) {
    throw new Error("Test 1 Failed: Both Alice and Bob must receive full 1st place position points (3)");
  }
  if (res1[2].rank !== 2 || res1[2].positionPoints !== 2) {
    throw new Error("Test 1 Failed: Charlie must have rank = 2 and 2 position points");
  }
  if (res1[3].rank !== 3 || res1[3].positionPoints !== 1) {
    throw new Error("Test 1 Failed: David must have rank = 3 and 1 position point");
  }

  // =========================================================================
  // Test 2: Tie for 2nd Place (90, 85, 85, 80)
  // =========================================================================
  const test2Candidates = [
    { id: "c1", candidate_name: "Alice", marks_out_of_100: 90 },
    { id: "c2", candidate_name: "Bob", marks_out_of_100: 85 },
    { id: "c3", candidate_name: "Charlie", marks_out_of_100: 85 },
    { id: "c4", candidate_name: "David", marks_out_of_100: 80 },
  ];

  const res2 = calculateEventCandidatesResults(test2Candidates, 1, false);
  console.log("Test 2 (Tie for 2nd):", res2.map(r => ({ name: r.candidate_name, marks: r.marks, rank: r.rank, posPts: r.positionPoints, totPts: r.totalPoints })));

  if (res2[0].rank !== 1 || res2[0].positionPoints !== 3) {
    throw new Error("Test 2 Failed: Alice must have rank = 1 and 3 position points");
  }
  if (res2[1].rank !== 2 || res2[2].rank !== 2) {
    throw new Error("Test 2 Failed: Both Bob and Charlie must have rank = 2");
  }
  if (res2[1].positionPoints !== 2 || res2[2].positionPoints !== 2) {
    throw new Error("Test 2 Failed: Both Bob and Charlie must receive full 2nd place position points (2)");
  }
  if (res2[3].rank !== 3 || res2[3].positionPoints !== 1) {
    throw new Error("Test 2 Failed: David must have rank = 3 and 1 position point");
  }

  // =========================================================================
  // Test 3: Tie for 3rd Place (90, 85, 80, 80, 70)
  // =========================================================================
  const test3Candidates = [
    { id: "c1", candidate_name: "Alice", marks_out_of_100: 90 },
    { id: "c2", candidate_name: "Bob", marks_out_of_100: 85 },
    { id: "c3", candidate_name: "Charlie", marks_out_of_100: 80 },
    { id: "c4", candidate_name: "David", marks_out_of_100: 80 },
    { id: "c5", candidate_name: "Eve", marks_out_of_100: 70 },
  ];

  const res3 = calculateEventCandidatesResults(test3Candidates, 1, false);
  console.log("Test 3 (Tie for 3rd & Cutoff):", res3.map(r => ({ name: r.candidate_name, marks: r.marks, rank: r.rank, posPts: r.positionPoints, totPts: r.totalPoints })));

  if (res3[0].rank !== 1 || res3[1].rank !== 2) {
    throw new Error("Test 3 Failed: Top 2 ranks incorrect");
  }
  if (res3[2].rank !== 3 || res3[3].rank !== 3) {
    throw new Error("Test 3 Failed: Both Charlie and David must have rank = 3");
  }
  if (res3[2].positionPoints !== 1 || res3[3].positionPoints !== 1) {
    throw new Error("Test 3 Failed: Both Charlie and David must receive full 3rd place position points (1)");
  }
  if (res3[4].rank !== null || res3[4].positionPoints !== 0) {
    throw new Error("Test 3 Failed: Eve must have rank = null and 0 position points");
  }

  // =========================================================================
  // Test 4: Real-world scenario from "Feature writing" (70, 60, 55, 55, 50, 50, 35, 30, 25)
  // =========================================================================
  const test4Candidates = [
    { id: "c1", candidate_name: "ABOOBAKER SIDHEEQ", marks_out_of_100: 70 },
    { id: "c2", candidate_name: "MUAD", marks_out_of_100: 60 },
    { id: "c3", candidate_name: "MUHAMMED MINHAJ", marks_out_of_100: 55 },
    { id: "c4", candidate_name: "AHMED FATHIH", marks_out_of_100: 55 },
    { id: "c5", candidate_name: "MUHAMMED SALEEM", marks_out_of_100: 50 },
    { id: "c6", candidate_name: "THAMEEM", marks_out_of_100: 50 },
  ];

  const res4 = calculateEventCandidatesResults(test4Candidates, 1, false);
  console.log("Test 4 (Feature writing match):", res4.map(r => ({ name: r.candidate_name, marks: r.marks, rank: r.rank, posPts: r.positionPoints, totPts: r.totalPoints })));

  const sidheeq = res4.find(r => r.candidate_name === "ABOOBAKER SIDHEEQ");
  const muad = res4.find(r => r.candidate_name === "MUAD");
  const minhaj = res4.find(r => r.candidate_name === "MUHAMMED MINHAJ");
  const fathih = res4.find(r => r.candidate_name === "AHMED FATHIH");
  const saleem = res4.find(r => r.candidate_name === "MUHAMMED SALEEM");

  if (sidheeq?.rank !== 1 || sidheeq?.positionPoints !== 3) throw new Error("Sidheeq must be rank 1 with 3 pts");
  if (muad?.rank !== 2 || muad?.positionPoints !== 2) throw new Error("Muad must be rank 2 with 2 pts");
  if (minhaj?.rank !== 3 || minhaj?.positionPoints !== 1) throw new Error("Minhaj must be rank 3 with 1 pt");
  if (fathih?.rank !== 3 || fathih?.positionPoints !== 1) throw new Error("Fathih must be rank 3 with 1 pt");
  if (minhaj?.totalPoints !== 2 || fathih?.totalPoints !== 2) throw new Error("Both Minhaj and Fathih must get total 2 pts (Grade C 1pt + Pos 1pt)");
  if (saleem?.rank !== null || saleem?.positionPoints !== 0) throw new Error("Saleem must be rank null with 0 pos pts");

  // =========================================================================
  // Test 5: Absent Candidate and 0 Mark Candidates
  // =========================================================================
  const test5Candidates = [
    { id: "c1", candidate_name: "Alice", marks_out_of_100: 90 },
    { id: "c2", candidate_name: "ZeroMark", marks_out_of_100: 0 },
    { id: "c3", candidate_name: "Absentee", marks_out_of_100: 90, status: "ABSENT" },
  ];

  const res5 = calculateEventCandidatesResults(test5Candidates, 1, false);
  const zeroCand = res5.find(r => r.candidate_name === "ZeroMark");
  const absentCand = res5.find(r => r.candidate_name === "Absentee");

  if (zeroCand?.rank !== null || zeroCand?.positionPoints !== 0 || zeroCand?.totalPoints !== 0) {
    throw new Error("Test 5 Failed: 0 mark candidate must not receive rank or points");
  }
  if (absentCand?.rank !== null || absentCand?.positionPoints !== 0 || absentCand?.totalPoints !== 0) {
    throw new Error("Test 5 Failed: Absent candidate must not receive rank or points");
  }

  console.log("\nAll Tie-Aware Ranking & Point Allocation tests passed successfully!\n");
}

runTieRankingTests();
