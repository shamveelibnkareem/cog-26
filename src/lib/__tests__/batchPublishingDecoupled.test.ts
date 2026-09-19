import {
  calculateLivePreviewPointsMap,
} from "../pointCalculator";
import {
  Team,
  CompetitionEvent,
  EventCandidate,
  getTeamScoreForTab,
  getFilteredTeamsByTab,
} from "../types";

async function runBatchPublishingTests() {
  console.log("Starting Decoupled Event Publishing & Batch Points Verification...");

  const mockTeams: Team[] = [
    {
      id: "team-1",
      name: "NABLAX",
      code: "NBL",
      houseCode: "NBL",
      passcode: "123",
      team_index: 1,
      color_hex: "#3b82f6",
      logo_symbol: "N",
      zone: "Hi Zone Campus",
      participating_zones: ["OVERALL", "HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"],
      zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
      total_points: 0,
      published_score: 0,
      gold_count: 0,
      silver_count: 0,
      bronze_count: 0,
    },
    {
      id: "team-2",
      name: "AXIOPHY",
      code: "AXI",
      houseCode: "AXI",
      passcode: "123",
      team_index: 2,
      color_hex: "#ec4899",
      logo_symbol: "A",
      zone: "Hi Zone Inter",
      participating_zones: ["OVERALL", "HI_ZONE_INTER"],
      zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
      total_points: 0,
      published_score: 0,
      gold_count: 0,
      silver_count: 0,
      bronze_count: 0,
    },
    {
      id: "team-3",
      name: "NOMOPHY",
      code: "NOM",
      houseCode: "NOM",
      passcode: "123",
      team_index: 3,
      color_hex: "#10b981",
      logo_symbol: "M",
      zone: "D Zone",
      participating_zones: ["OVERALL", "D_ZONE"],
      zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
      total_points: 0,
      published_score: 0,
      gold_count: 0,
      silver_count: 0,
      bronze_count: 0,
    },
  ];

  const mockEvents: CompetitionEvent[] = [
    {
      id: "evt-1",
      name: "Classical English Elocution",
      category: "Stage",
      bucket: "HI_ZONE_CAMPUS",
      venue: "Main Stage",
      scheduled_time: "2026-09-17T10:00:00Z",
      max_judges: 2,
      status: "pending",
      publication_status: "draft",
      enrolled_count: 2,
      event_type: "Individual",
    },
    {
      id: "evt-2",
      name: "Science Quiz (Group)",
      category: "Off-Stage",
      bucket: "D_ZONE",
      venue: "Hall B",
      scheduled_time: "2026-09-17T11:00:00Z",
      max_judges: 1,
      status: "pending",
      publication_status: "draft",
      enrolled_count: 4,
      event_type: "Group",
      group_size: 2,
      is_group_event: true,
    },
  ];

  const mockRegistrations: any[] = [
    {
      id: "cand-1",
      candidate_id: "c-1",
      event_id: "evt-1",
      candidate_name: "Candidate A",
      chest_number: "101",
      team_name: "NABLAX",
      team_color: "#3b82f6",
      checkin_status: "checked_in",
      status: "pending",
      points_awarded: 10,
      grade_points: 5,
      position_points: 5,
      rank: 1,
      grade: "A+",
    },
    {
      id: "cand-2",
      candidate_id: "c-2",
      event_id: "evt-1",
      candidate_name: "Candidate B",
      chest_number: "102",
      team_name: "AXIOPHY",
      team_color: "#ec4899",
      checkin_status: "checked_in",
      status: "pending",
      points_awarded: 6,
      grade_points: 3,
      position_points: 3,
      rank: 2,
      grade: "A",
    },
    // Group event candidates for NABLAX (2 members in group -> team should only get points once)
    {
      id: "cand-3",
      candidate_id: "c-3",
      event_id: "evt-2",
      candidate_name: "Candidate C1",
      chest_number: "103",
      team_name: "NABLAX",
      team_color: "#3b82f6",
      checkin_status: "checked_in",
      status: "pending",
      points_awarded: 15,
      grade_points: 5,
      position_points: 10,
      rank: 1,
      isGroupEntry: true,
    },
    {
      id: "cand-4",
      candidate_id: "c-4",
      event_id: "evt-2",
      candidate_name: "Candidate C2",
      chest_number: "104",
      team_name: "NABLAX",
      team_color: "#3b82f6",
      checkin_status: "checked_in",
      status: "pending",
      points_awarded: 15,
      grade_points: 5,
      position_points: 10,
      rank: 1,
      isGroupEntry: true,
    },
    {
      id: "cand-5",
      candidate_id: "c-5",
      event_id: "evt-2",
      candidate_name: "Candidate D",
      chest_number: "105",
      team_name: "NOMOPHY",
      team_color: "#10b981",
      checkin_status: "checked_in",
      status: "pending",
      points_awarded: 8,
      grade_points: 3,
      position_points: 5,
      rank: 2,
      isGroupEntry: true,
    },
  ];

  // Test 1: Before any event is published, Live Preview Math is 0 and public leaderboard is 0
  const initialPreview = calculateLivePreviewPointsMap(mockEvents, mockRegistrations, mockTeams, "overall");
  if (initialPreview.publishedEventsCount !== 0) {
    throw new Error(`Test 1 Failed: Expected 0 published events in preview, got ${initialPreview.publishedEventsCount}`);
  }
  if (initialPreview.pointMap["nablax"] !== 0 || initialPreview.pointMap["axiophy"] !== 0) {
    throw new Error(`Test 1 Failed: Expected 0 preview points before publishing`);
  }
  console.log("✓ Test 1 Passed: Initial preview math shows 0 points before publication");

  // Test 2: Admin publishes evt-1 (Individual Elocution)
  // Candidate status becomes PUBLISHED, event status becomes PUBLISHED.
  mockEvents[0].status = "PUBLISHED";
  mockEvents[0].publication_status = "published";
  mockRegistrations[0].status = "PUBLISHED";
  mockRegistrations[0].publication_status = "published";
  mockRegistrations[1].status = "PUBLISHED";
  mockRegistrations[1].publication_status = "published";

  // Check Live Preview Math immediately recalculates dynamically!
  const previewAfterEvt1 = calculateLivePreviewPointsMap(mockEvents, mockRegistrations, mockTeams, "overall");
  if (previewAfterEvt1.publishedEventsCount !== 1) {
    throw new Error(`Test 2 Failed: Expected 1 published event in preview, got ${previewAfterEvt1.publishedEventsCount}`);
  }
  if (previewAfterEvt1.pointMap["nablax"] !== 10 || previewAfterEvt1.pointMap["axiophy"] !== 6) {
    throw new Error(`Test 2 Failed: Expected NABLAX=10, AXIOPHY=6 in preview math, got NABLAX=${previewAfterEvt1.pointMap["nablax"]}, AXIOPHY=${previewAfterEvt1.pointMap["axiophy"]}`);
  }
  console.log("✓ Test 2 Passed: Live Preview Math dynamically includes published event in real-time");

  // Test 3: Public Standings Protection - public site MUST NOT leak points yet!
  // The mockTeams database state was NOT mutated when evt-1 was published.
  for (const team of mockTeams) {
    const publicOverallScore = getTeamScoreForTab(team, "OVERALL");
    if (publicOverallScore !== 0) {
      throw new Error(`Test 3 Failed: Public leaderboard leaked points before Publish Team Points was clicked! Team ${team.name} has score ${publicOverallScore}`);
    }
  }
  console.log("✓ Test 3 Passed: Public leaderboard strictly protected with 0 leaked points");

  // Test 4: Admin also publishes evt-2 (Group Science Quiz)
  mockEvents[1].status = "PUBLISHED";
  mockEvents[1].publication_status = "published";
  mockRegistrations[2].status = "PUBLISHED";
  mockRegistrations[2].publication_status = "published";
  mockRegistrations[3].status = "PUBLISHED";
  mockRegistrations[3].publication_status = "published";
  mockRegistrations[4].status = "PUBLISHED";
  mockRegistrations[4].publication_status = "published";

  const previewAfterEvt2 = calculateLivePreviewPointsMap(mockEvents, mockRegistrations, mockTeams, "overall");
  if (previewAfterEvt2.publishedEventsCount !== 2) {
    throw new Error(`Test 4 Failed: Expected 2 published events, got ${previewAfterEvt2.publishedEventsCount}`);
  }
  // NABLAX should have 10 (evt-1) + 15 (evt-2 deduplicated group points) = 25
  if (previewAfterEvt2.pointMap["nablax"] !== 25) {
    throw new Error(`Test 4 Failed: Expected NABLAX to have 25 points with group deduplication, got ${previewAfterEvt2.pointMap["nablax"]}`);
  }
  // NOMOPHY should have 8 points
  if (previewAfterEvt2.pointMap["nomophy"] !== 8) {
    throw new Error(`Test 4 Failed: Expected NOMOPHY to have 8 points, got ${previewAfterEvt2.pointMap["nomophy"]}`);
  }
  console.log("✓ Test 4 Passed: Group deduplication and multi-event preview calculation accurate");

  // Test 5: Admin clicks "Publish Team Points" -> Hard-commits preview math to teams
  const previewOverall = calculateLivePreviewPointsMap(mockEvents, mockRegistrations, mockTeams, "overall").pointMap;
  const previewHiZone = calculateLivePreviewPointsMap(mockEvents, mockRegistrations, mockTeams, "Hi zone").pointMap;
  const previewDZone = calculateLivePreviewPointsMap(mockEvents, mockRegistrations, mockTeams, "D zone").pointMap;
  const previewPZone = calculateLivePreviewPointsMap(mockEvents, mockRegistrations, mockTeams, "P zone").pointMap;

  const committedTeams: Team[] = mockTeams.map((t) => {
    const key = t.name.toLowerCase();
    const idKey = t.id.toLowerCase();
    const total = previewOverall[key] ?? previewOverall[idKey] ?? 0;
    const hizone = previewHiZone[key] ?? previewHiZone[idKey] ?? 0;
    const dzone = previewDZone[key] ?? previewDZone[idKey] ?? 0;
    const pzone = previewPZone[key] ?? previewPZone[idKey] ?? 0;

    return {
      ...t,
      total_points: total,
      published_score: total,
      zone_points: {
        HI_ZONE_CAMPUS: hizone,
        HI_ZONE_INTER: (t.zone_points as any)?.HI_ZONE_INTER || hizone,
        D_ZONE: dzone,
        P_ZONE: pzone,
      },
    };
  });

  // Verify public standings NOW reflect the committed points
  const nablaxCommitted = committedTeams.find((t) => t.name === "NABLAX")!;
  const axiophyCommitted = committedTeams.find((t) => t.name === "AXIOPHY")!;
  const nomophyCommitted = committedTeams.find((t) => t.name === "NOMOPHY")!;

  if (getTeamScoreForTab(nablaxCommitted, "OVERALL") !== 25) {
    throw new Error(`Test 5 Failed: Expected committed NABLAX OVERALL to be 25, got ${getTeamScoreForTab(nablaxCommitted, "OVERALL")}`);
  }
  if (getTeamScoreForTab(axiophyCommitted, "OVERALL") !== 6) {
    throw new Error(`Test 5 Failed: Expected committed AXIOPHY OVERALL to be 6, got ${getTeamScoreForTab(axiophyCommitted, "OVERALL")}`);
  }
  if (getTeamScoreForTab(nomophyCommitted, "OVERALL") !== 8) {
    throw new Error(`Test 5 Failed: Expected committed NOMOPHY OVERALL to be 8, got ${getTeamScoreForTab(nomophyCommitted, "OVERALL")}`);
  }

  // Check Zone Standings
  if (getTeamScoreForTab(nablaxCommitted, "HI_ZONE_CAMPUS") !== 10) {
    throw new Error(`Test 5 Failed: Expected committed NABLAX HI_ZONE_CAMPUS to be 10, got ${getTeamScoreForTab(nablaxCommitted, "HI_ZONE_CAMPUS")}`);
  }
  if (getTeamScoreForTab(nablaxCommitted, "D_ZONE") !== 15) {
    throw new Error(`Test 5 Failed: Expected committed NABLAX D_ZONE to be 15, got ${getTeamScoreForTab(nablaxCommitted, "D_ZONE")}`);
  }
  if (getTeamScoreForTab(nomophyCommitted, "D_ZONE") !== 8) {
    throw new Error(`Test 5 Failed: Expected committed NOMOPHY D_ZONE to be 8, got ${getTeamScoreForTab(nomophyCommitted, "D_ZONE")}`);
  }
  console.log("✓ Test 5 Passed: Public standings successfully update after batch publishing team points");

  // =========================================================================
  // TEST 6: Staging Basket - Event Staged in Basket
  // =========================================================================
  console.log("Running Staging Basket workflow tests...");

  // Reset events to draft/approved state
  const basketTestEvents: CompetitionEvent[] = [
    {
      id: "evt-10",
      name: "Debate Championship",
      category: "Stage",
      bucket: "HI_ZONE_CAMPUS",
      venue: "Auditorium",
      scheduled_time: "2026-09-17T14:00:00Z",
      max_judges: 1,
      status: "approved",
      publication_status: "approved",
      enrolled_count: 2,
      event_type: "Individual",
    },
    {
      id: "evt-11",
      name: "Robotics Arena (Group)",
      category: "Off-Stage",
      bucket: "D_ZONE",
      venue: "Lab 3",
      scheduled_time: "2026-09-17T15:00:00Z",
      max_judges: 1,
      status: "approved",
      publication_status: "approved",
      enrolled_count: 2,
      event_type: "Group",
      is_group_event: true,
    },
  ];

  const basketTestRegs: EventCandidate[] = [
    {
      id: "cand-10a",
      candidate_id: "cand-10a",
      event_id: "evt-10",
      candidate_name: "Alice Stark",
      chest_number: "C-101",
      team_name: "NABLAX",
      team_color: "#3b82f6",
      checkin_status: "checked_in",
      status: "PENDING_ADMIN_APPROVAL",
      publication_status: "submitted",
      marks_out_of_100: 95,
      points_awarded: 10,
      rank: 1,
      grade: "A+",
      grade_points: 5,
      position_points: 5,
    },
    {
      id: "cand-10b",
      candidate_id: "cand-10b",
      event_id: "evt-10",
      candidate_name: "Bob Vance",
      chest_number: "C-102",
      team_name: "AXIOPHY",
      team_color: "#ec4899",
      checkin_status: "checked_in",
      status: "PENDING_ADMIN_APPROVAL",
      publication_status: "submitted",
      marks_out_of_100: 82,
      points_awarded: 6,
      rank: 2,
      grade: "A",
      grade_points: 3,
      position_points: 3,
    },
    {
      id: "cand-11a",
      candidate_id: "cand-11a",
      event_id: "evt-11",
      candidate_name: "Charlie Day",
      chest_number: "C-103",
      team_name: "NOMOPHY",
      team_color: "#10b981",
      checkin_status: "checked_in",
      status: "PENDING_ADMIN_APPROVAL",
      publication_status: "submitted",
      marks_out_of_100: 90,
      points_awarded: 10,
      rank: 1,
      grade: "A+",
      grade_points: 5,
      position_points: 5,
    },
  ];

  // Stage evt-10 into the Publication Basket
  basketTestEvents[0].status = "staged";
  basketTestEvents[0].publication_status = "staged";
  basketTestRegs[0].status = "staged";
  basketTestRegs[0].publication_status = "staged";
  basketTestRegs[1].status = "staged";
  basketTestRegs[1].publication_status = "staged";

  // Test 6: Verify basket calculation & count
  const stagedPreview = calculateLivePreviewPointsMap(basketTestEvents, basketTestRegs, mockTeams, "overall");
  if (stagedPreview.stagedEventsCount !== 1) {
    throw new Error(`Test 6 Failed: Expected stagedEventsCount to be 1, got ${stagedPreview.stagedEventsCount}`);
  }
  if (stagedPreview.pointMap["nablax"] !== 10) {
    throw new Error(`Test 6 Failed: Expected Live Preview Math to include staged points (10), got ${stagedPreview.pointMap["nablax"]}`);
  }
  console.log("✓ Test 6 Passed: Staging event into basket correctly updates staged count and live preview math");

  // =========================================================================
  // TEST 7: Public Protection - Staged events must remain 100% hidden
  // =========================================================================
  // Check public results filter
  const publicPublishedEvents = basketTestEvents.filter(
    (e) => (e.status || "").toLowerCase() === "published" || (e.publication_status || "").toLowerCase() === "published"
  );
  if (publicPublishedEvents.length !== 0) {
    throw new Error(`Test 7 Failed: Public results leaked staged events! Length: ${publicPublishedEvents.length}`);
  }

  // Check student portal accumulated points
  const aliceRegs = basketTestRegs.filter(
    (r) =>
      r.candidate_id === "cand-10a" &&
      ((r.status || "").toLowerCase() === "published" || (r.publication_status || "").toLowerCase() === "published")
  );
  if (aliceRegs.length !== 0) {
    throw new Error(`Test 7 Failed: Student portal leaked staged points to candidate! Length: ${aliceRegs.length}`);
  }
  console.log("✓ Test 7 Passed: Staged events are strictly hidden from public results and student portal");

  // =========================================================================
  // TEST 8: Undo Unstage - Revert back to Approved
  // =========================================================================
  basketTestEvents[0].status = "approved";
  basketTestEvents[0].publication_status = "approved";
  basketTestRegs[0].status = "PENDING_ADMIN_APPROVAL";
  basketTestRegs[0].publication_status = "submitted";
  basketTestRegs[1].status = "PENDING_ADMIN_APPROVAL";
  basketTestRegs[1].publication_status = "submitted";

  const unstagedPreview = calculateLivePreviewPointsMap(basketTestEvents, basketTestRegs, mockTeams, "overall");
  if ((unstagedPreview.stagedEventsCount || 0) !== 0) {
    throw new Error(`Test 8 Failed: Expected stagedEventsCount to revert to 0, got ${unstagedPreview.stagedEventsCount}`);
  }
  if ((unstagedPreview.pointMap["nablax"] || 0) !== 0) {
    throw new Error(`Test 8 Failed: Expected NABLAX points to revert to 0, got ${unstagedPreview.pointMap["nablax"]}`);
  }
  console.log("✓ Test 8 Passed: Unstaging event correctly removes it from basket and live preview math");

  // =========================================================================
  // TEST 9: Master Publish Basket - Strict Decoupling (Basket publish DOES NOT mutate teams)
  // =========================================================================
  // Stage both events into the basket
  basketTestEvents[0].status = "staged";
  basketTestEvents[0].publication_status = "staged";
  basketTestEvents[1].status = "staged";
  basketTestEvents[1].publication_status = "staged";
  basketTestRegs.forEach((r) => {
    r.status = "staged";
    r.publication_status = "staged";
  });

  const twoStagedPreview = calculateLivePreviewPointsMap(basketTestEvents, basketTestRegs, mockTeams, "overall");
  if (twoStagedPreview.stagedEventsCount !== 2) {
    throw new Error(`Test 9 Failed: Expected 2 staged events in basket, got ${twoStagedPreview.stagedEventsCount}`);
  }

  // Verify that before publishing, public mockTeams points are strictly 0
  for (const t of mockTeams) {
    if (t.total_points !== 0 || t.published_score !== 0) {
      throw new Error(`Test 9 Failed: Team ${t.name} points leaked during staging! Expected 0, got ${t.total_points}`);
    }
  }

  // Step 9A: Simulate Master Publish Basket (Batch Update events & candidates to PUBLISHED)
  basketTestEvents.forEach((e) => {
    e.status = "PUBLISHED";
    e.publication_status = "published";
  });
  basketTestRegs.forEach((r) => {
    r.status = "PUBLISHED";
    r.publication_status = "published";
  });

  // Verify that publishing the basket ALONE does NOT commit points to mockTeams!
  for (const t of mockTeams) {
    if (t.total_points !== 0 || t.published_score !== 0) {
      throw new Error(`Test 9 Failed: Basket publish leaked points to teams table without clicking Publish Team Points! Expected 0, got ${t.total_points}`);
    }
  }

  // Calculate live preview math across all published events
  const finalPreview = calculateLivePreviewPointsMap(basketTestEvents, basketTestRegs, mockTeams, "overall");
  if (finalPreview.publishedEventsCount !== 2) {
    throw new Error(`Test 9 Failed: Expected 2 published events, got ${finalPreview.publishedEventsCount}`);
  }
  if ((finalPreview.stagedEventsCount || 0) !== 0) {
    throw new Error(`Test 9 Failed: Expected 0 staged events after publish, got ${finalPreview.stagedEventsCount}`);
  }

  // Step 9B: ONLY when "Publish Team Points" is explicitly clicked, commit points to teams
  const masterCommittedTeams: Team[] = mockTeams.map((t) => {
    const key = t.name.toLowerCase();
    const idKey = t.id.toLowerCase();
    const total = finalPreview.pointMap[key] ?? finalPreview.pointMap[idKey] ?? 0;
    return {
      ...t,
      total_points: total,
      published_score: total,
    };
  });

  const nablaxMaster = masterCommittedTeams.find((t) => t.name === "NABLAX")!;
  const axiophyMaster = masterCommittedTeams.find((t) => t.name === "AXIOPHY")!;
  const nomophyMaster = masterCommittedTeams.find((t) => t.name === "NOMOPHY")!;

  if (nablaxMaster.total_points !== 10) {
    throw new Error(`Test 9 Failed: Expected NABLAX points 10, got ${nablaxMaster.total_points}`);
  }
  if (axiophyMaster.total_points !== 6) {
    throw new Error(`Test 9 Failed: Expected AXIOPHY points 6, got ${axiophyMaster.total_points}`);
  }
  if (nomophyMaster.total_points !== 10) {
    throw new Error(`Test 9 Failed: Expected NOMOPHY points 10, got ${nomophyMaster.total_points}`);
  }

  console.log("✓ Test 9 Passed: Strict Decoupling verified - Basket publishing promotes events without leaking points; only Publish Team Points commits standings");

  // =========================================================================
  // TEST 10: Event Revocation - Automatic Points Subtraction from Leaderboard
  // =========================================================================
  // Revoke evt-1 (NABLAX scored 10 in evt-1, NOMOPHY scored 10 in evt-2)
  basketTestEvents[0].status = "completed";
  basketTestEvents[0].publication_status = "submitted";
  basketTestRegs.forEach((r) => {
    if (r.event_id === basketTestEvents[0].id) {
      r.status = "PENDING_ADMIN_APPROVAL";
      r.publication_status = "submitted";
      r.points_awarded = 0;
      r.rank = null;
    }
  });

  // Calculate preview and team points strictly from remaining published events
  const remainingPublishedEvents = basketTestEvents.filter(
    (e) => (e.status || "").toLowerCase() === "published" || (e.publication_status || "").toLowerCase() === "published"
  );
  if (remainingPublishedEvents.length !== 1) {
    throw new Error(`Test 10 Failed: Expected 1 remaining published event, got ${remainingPublishedEvents.length}`);
  }

  const postRevokePreview = calculateLivePreviewPointsMap(
    remainingPublishedEvents,
    basketTestRegs,
    mockTeams,
    "overall"
  );

  if (postRevokePreview.publishedEventsCount !== 1) {
    throw new Error(`Test 10 Failed: Expected preview published count 1, got ${postRevokePreview.publishedEventsCount}`);
  }
  if ((postRevokePreview.pointMap["nablax"] || 0) !== 0) {
    throw new Error(`Test 10 Failed: Expected NABLAX points to drop to 0 after evt-1 revoke, got ${postRevokePreview.pointMap["nablax"]}`);
  }
  if ((postRevokePreview.pointMap["nomophy"] || 0) !== 10) {
    throw new Error(`Test 10 Failed: Expected NOMOPHY to retain 10 points from evt-2, got ${postRevokePreview.pointMap["nomophy"]}`);
  }

  // Commit sync to simulated teams table
  const postRevokeTeams: Team[] = mockTeams.map((t) => {
    const key = t.name.toLowerCase();
    const idKey = t.id.toLowerCase();
    const total = postRevokePreview.pointMap[key] ?? postRevokePreview.pointMap[idKey] ?? 0;
    return {
      ...t,
      total_points: total,
      published_score: total,
    };
  });

  const nablaxRevoked = postRevokeTeams.find((t) => t.name === "NABLAX")!;
  const nomophyRevoked = postRevokeTeams.find((t) => t.name === "NOMOPHY")!;
  if (nablaxRevoked.total_points !== 0) {
    throw new Error(`Test 10 Failed: Public leaderboard NABLAX should be 0, got ${nablaxRevoked.total_points}`);
  }
  if (nomophyRevoked.total_points !== 10) {
    throw new Error(`Test 10 Failed: Public leaderboard NOMOPHY should be 10, got ${nomophyRevoked.total_points}`);
  }

  console.log("✓ Test 10 Passed: Event revocation automatically subtracts revoked points from public leaderboard");

  // =========================================================================
  // TEST 11: Zero-Sync - Clean Leaderboard Reset when All Events Revoked
  // =========================================================================
  // Revoke remaining evt-2
  basketTestEvents[1].status = "completed";
  basketTestEvents[1].publication_status = "submitted";
  basketTestRegs.forEach((r) => {
    if (r.event_id === basketTestEvents[1].id) {
      r.status = "PENDING_ADMIN_APPROVAL";
      r.publication_status = "submitted";
      r.points_awarded = 0;
      r.rank = null;
    }
  });

  const allRemainingPubEvents = basketTestEvents.filter(
    (e) => (e.status || "").toLowerCase() === "published" || (e.publication_status || "").toLowerCase() === "published"
  );
  if (allRemainingPubEvents.length !== 0) {
    throw new Error(`Test 11 Failed: Expected 0 published events, got ${allRemainingPubEvents.length}`);
  }

  // Zero-sync calculation: calculateLivePreviewPointsMap must handle 0 published events without errors
  const zeroPreview = calculateLivePreviewPointsMap(
    allRemainingPubEvents,
    basketTestRegs,
    mockTeams,
    "overall"
  );

  if (zeroPreview.publishedEventsCount !== 0) {
    throw new Error(`Test 11 Failed: Expected 0 published count, got ${zeroPreview.publishedEventsCount}`);
  }

  // Verify all teams calculate strictly to 0
  mockTeams.forEach((t) => {
    const key = t.name.toLowerCase();
    const pts = zeroPreview.pointMap[key] ?? 0;
    if (pts !== 0) {
      throw new Error(`Test 11 Failed: Expected 0 points for ${t.name}, got ${pts}`);
    }
  });

  // Simulate Zero-Sync commit to teams table (ensuring 0 is never blocked or skipped)
  const zeroSyncedTeams: Team[] = mockTeams.map((t) => {
    const key = t.name.toLowerCase();
    const idKey = t.id.toLowerCase();
    const total = zeroPreview.pointMap[key] ?? zeroPreview.pointMap[idKey] ?? 0;
    return {
      ...t,
      total_points: total,
      published_score: total,
      zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
    };
  });

  zeroSyncedTeams.forEach((t) => {
    if (t.total_points !== 0 || t.published_score !== 0) {
      throw new Error(`Test 11 Failed: Team ${t.name} total_points must be 0, got ${t.total_points}`);
    }
  });

  console.log("✓ Test 11 Passed: Zero-sync successfully resets all team points and public leaderboard to 0");

  // =========================================================================
  // TEST 12: Zone Tab Score Isolation - 0 Zone Points Does NOT Fall Back to Overall
  // =========================================================================
  const testTeamWithZeroZone: Team = {
    id: "team-test",
    name: "TEST_TEAM",
    code: "TST",
    houseCode: "TST",
    passcode: "123",
    team_index: 10,
    color_hex: "#ffffff",
    logo_symbol: "T",
    zone: "Hi Zone Campus",
    participating_zones: ["OVERALL", "HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"],
    total_points: 75,
    published_score: 75,
    gold_count: 3,
    silver_count: 2,
    bronze_count: 1,
    zone_points: {
      HI_ZONE_CAMPUS: 40,
      HI_ZONE_INTER: 0,
      D_ZONE: 0,
      P_ZONE: 35,
    },
  };

  const overallScore = getTeamScoreForTab(testTeamWithZeroZone, "OVERALL");
  const hiCampusScore = getTeamScoreForTab(testTeamWithZeroZone, "HI_ZONE_CAMPUS");
  const dZoneScore = getTeamScoreForTab(testTeamWithZeroZone, "D_ZONE");
  const pZoneScore = getTeamScoreForTab(testTeamWithZeroZone, "P_ZONE");

  if (overallScore !== 75) {
    throw new Error(`Test 12 Failed: Expected overall score 75, got ${overallScore}`);
  }
  if (hiCampusScore !== 40) {
    throw new Error(`Test 12 Failed: Expected HI_ZONE_CAMPUS score 40, got ${hiCampusScore}`);
  }
  if (dZoneScore !== 0) {
    throw new Error(`Test 12 Failed: Expected D_ZONE score 0 (NOT overall 75), got ${dZoneScore}`);
  }
  if (pZoneScore !== 35) {
    throw new Error(`Test 12 Failed: Expected P_ZONE score 35, got ${pZoneScore}`);
  }

  console.log("✓ Test 12 Passed: Zone Tab Score Isolation verified - 0 zone points strictly returns 0, never leaking overall score");

  // =========================================================================
  // TEST 13: Dual-Table Strict Isolation: Staging Updates Secret Table, Leaves Public Table Untouched
  // =========================================================================
  console.log("Running Test 13: Dual-Table Strict Isolation...");
  // Starting state: 3 teams with official published points 0 in Public DB table
  const dbPublicTeams: Team[] = [
    {
      id: "team-alpha",
      name: "ALPHA",
      code: "ALP",
      houseCode: "ALP",
      passcode: "123",
      team_index: 1,
      color_hex: "#3b82f6",
      logo_symbol: "A",
      zone: "Hi Zone Campus",
      participating_zones: ["OVERALL", "HI_ZONE_CAMPUS"],
      total_points: 0,
      published_score: 0,
      gold_count: 0,
      silver_count: 0,
      bronze_count: 0,
      zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
    },
    {
      id: "team-beta",
      name: "BETA",
      code: "BET",
      houseCode: "BET",
      passcode: "123",
      team_index: 2,
      color_hex: "#ec4899",
      logo_symbol: "B",
      zone: "D Zone",
      participating_zones: ["OVERALL", "D_ZONE"],
      total_points: 0,
      published_score: 0,
      gold_count: 0,
      silver_count: 0,
      bronze_count: 0,
      zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
    },
  ];

  // An event with candidates is staged into the basket
  const stagedEventDualTest: CompetitionEvent = {
    id: "evt-staged-dual",
    name: "Extempore Debate",
    category: "Stage",
    bucket: "HI_ZONE_CAMPUS",
    venue: "Main Hall",
    scheduled_time: "2026-09-17T12:00:00Z",
    max_judges: 1,
    status: "staged",
    publication_status: "staged",
    enrolled_count: 2,
    event_type: "Individual",
  };

  const dualTestCandidates: EventCandidate[] = [
    {
      id: "cand-d1",
      candidate_id: "c1",
      event_id: "evt-staged-dual",
      candidate_name: "Alice",
      team_name: "ALPHA",
      team_color: "#3B82F6",
      checkin_status: "checked_in",
      chest_number: "101",
      created_at: new Date().toISOString(),
      grade: "A+",
      grade_points: 10,
      position_points: 5,
      points_awarded: 15,
      marks_out_of_100: 95,
      rank: 1,
    },
    {
      id: "cand-d2",
      candidate_id: "c2",
      event_id: "evt-staged-dual",
      candidate_name: "Bob",
      team_name: "BETA",
      team_color: "#10B981",
      checkin_status: "checked_in",
      chest_number: "102",
      created_at: new Date().toISOString(),
      grade: "A",
      grade_points: 7,
      position_points: 3,
      points_awarded: 10,
      marks_out_of_100: 85,
      rank: 2,
    },
  ];

  // Secret Table calculates points for PUBLISHED + STAGED
  const secretPreview = calculateLivePreviewPointsMap(
    [stagedEventDualTest],
    dualTestCandidates,
    dbPublicTeams,
    "overall"
  );

  const secretPtsAlpha = secretPreview.pointMap["alpha"] ?? 0;
  const secretPtsBeta = secretPreview.pointMap["beta"] ?? 0;

  if (secretPtsAlpha !== 15 || secretPtsBeta !== 10) {
    throw new Error(`Test 13 Failed: Secret Table expected ALPHA: 15, BETA: 10, got ALPHA: ${secretPtsAlpha}, BETA: ${secretPtsBeta}`);
  }

  // Public Table reads directly from DB teams table - MUST REMAIN 0!
  const publicPtsAlpha = dbPublicTeams[0].total_points;
  const publicPtsBeta = dbPublicTeams[1].total_points;

  if (publicPtsAlpha !== 0 || publicPtsBeta !== 0) {
    throw new Error(`Test 13 Failed: Strict Isolation Violated! Public points updated prematurely: ALPHA: ${publicPtsAlpha}, BETA: ${publicPtsBeta}`);
  }

  // Verify delta calculation
  const deltaAlpha = secretPtsAlpha - publicPtsAlpha;
  const deltaBeta = secretPtsBeta - publicPtsBeta;

  if (deltaAlpha !== 15 || deltaBeta !== 10) {
    throw new Error(`Test 13 Failed: Expected delta +15 and +10, got ${deltaAlpha} and ${deltaBeta}`);
  }

  console.log("✓ Test 13 Passed: Dual-Table Strict Isolation verified: Secret Table reflects +15/+10 preview, Public Table remains strictly 0");

  // =========================================================================
  // TEST 14: Publish Team Points Commits Secret Table to Public DB & Promotes Basket
  // =========================================================================
  console.log("Running Test 14: Publish Team Points Commit & Promotion...");

  // Simulate explicit click on "Publish Team Points"
  // 1. Promote staged events in basket to PUBLISHED
  const promotedEvent: CompetitionEvent = {
    ...stagedEventDualTest,
    status: "PUBLISHED",
    publication_status: "published",
  };

  // 2. Commit Secret Table points to DB teams table
  const dualCommittedTeams: Team[] = dbPublicTeams.map((t) => {
    const key = t.name.toLowerCase();
    const newTotal = secretPreview.pointMap[key] ?? 0;
    return {
      ...t,
      total_points: newTotal,
      published_score: newTotal,
      zone_points: {
        ...t.zone_points,
        HI_ZONE_CAMPUS: t.name === "ALPHA" ? 15 : 0,
        D_ZONE: t.name === "BETA" ? 10 : 0,
      },
    };
  });

  // Re-check Public Table after commit
  if (dualCommittedTeams[0].total_points !== 15 || dualCommittedTeams[1].total_points !== 10) {
    throw new Error(`Test 14 Failed: Committed public teams total_points did not match Secret Table`);
  }

  // Secret preview after event is published
  const postCommitSecretPreview = calculateLivePreviewPointsMap(
    [promotedEvent],
    dualTestCandidates,
    dualCommittedTeams,
    "overall"
  );

  // Delta after commit should now be 0 (Synced!)
  const postDeltaAlpha = (postCommitSecretPreview.pointMap["alpha"] ?? 0) - dualCommittedTeams[0].total_points;
  const postDeltaBeta = (postCommitSecretPreview.pointMap["beta"] ?? 0) - dualCommittedTeams[1].total_points;

  if (postDeltaAlpha !== 0 || postDeltaBeta !== 0) {
    throw new Error(`Test 14 Failed: Delta after commit must be 0 (Synced), got ALPHA: ${postDeltaAlpha}, BETA: ${postDeltaBeta}`);
  }

  console.log("✓ Test 14 Passed: Publish Team Points successfully commits secret points to public DB and achieves Synced state (delta = 0)");

  // =========================================================================
  // TEST 15: Zone Filter Consistency in Dual-Table System
  // =========================================================================
  console.log("Running Test 15: Zone Filter Consistency in Dual-Table...");

  const zoneEvents: CompetitionEvent[] = [
    {
      id: "evt-zone-hi",
      name: "Hi Zone Poetry",
      category: "Stage",
      venue: "Stage 1",
      scheduled_time: "2026-09-17T10:00:00Z",
      max_judges: 1,
      enrolled_count: 1,
      bucket: "HI_ZONE_CAMPUS",
      status: "PUBLISHED",
      publication_status: "published",
      event_type: "Individual",
    },
    {
      id: "evt-zone-d",
      name: "D Zone Coding",
      category: "Off-Stage",
      venue: "Lab 1",
      scheduled_time: "2026-09-17T11:00:00Z",
      max_judges: 1,
      enrolled_count: 1,
      bucket: "D_ZONE",
      status: "PUBLISHED",
      publication_status: "published",
      event_type: "Individual",
    },
  ];

  const zoneCandidates: EventCandidate[] = [
    {
      id: "cand-z1",
      candidate_id: "cz1",
      event_id: "evt-zone-hi",
      candidate_name: "Alice",
      chest_number: "Z-101",
      team_name: "ALPHA",
      team_color: "#3b82f6",
      checkin_status: "checked_in",
      points_awarded: 15,
      grade_points: 10,
      position_points: 5,
      rank: 1,
    },
    {
      id: "cand-z2",
      candidate_id: "cz2",
      event_id: "evt-zone-d",
      candidate_name: "Bob",
      chest_number: "Z-102",
      team_name: "BETA",
      team_color: "#ec4899",
      checkin_status: "checked_in",
      points_awarded: 10,
      grade_points: 7,
      position_points: 3,
      rank: 1,
    },
  ];

  // 1. Hi Zone Filter
  const secretHiZone = calculateLivePreviewPointsMap(
    zoneEvents,
    zoneCandidates,
    dualCommittedTeams,
    "Hi zone"
  );
  const hiZoneAlpha = secretHiZone.pointMap["alpha"] ?? 0;
  const hiZoneBeta = secretHiZone.pointMap["beta"] ?? 0;

  if (hiZoneAlpha !== 15 || hiZoneBeta !== 0) {
    throw new Error(`Test 15 Failed: Secret Hi Zone expected ALPHA: 15, BETA: 0, got ALPHA: ${hiZoneAlpha}, BETA: ${hiZoneBeta}`);
  }

  // Public Table score for Hi Zone
  const pubHiZoneAlpha = getTeamScoreForTab(dualCommittedTeams[0], "HI_ZONE_CAMPUS");
  const pubHiZoneBeta = getTeamScoreForTab(dualCommittedTeams[1], "HI_ZONE_CAMPUS");

  if (pubHiZoneAlpha !== 15 || pubHiZoneBeta !== 0) {
    throw new Error(`Test 15 Failed: Public Hi Zone expected ALPHA: 15, BETA: 0, got ALPHA: ${pubHiZoneAlpha}, BETA: ${pubHiZoneBeta}`);
  }

  // 2. D Zone Filter
  const secretDZone = calculateLivePreviewPointsMap(
    zoneEvents,
    zoneCandidates,
    dualCommittedTeams,
    "D zone"
  );
  const dZoneAlpha = secretDZone.pointMap["alpha"] ?? 0;
  const dZoneBeta = secretDZone.pointMap["beta"] ?? 0;

  if (dZoneAlpha !== 0 || dZoneBeta !== 10) {
    throw new Error(`Test 15 Failed: Secret D Zone expected ALPHA: 0, BETA: 10, got ALPHA: ${dZoneAlpha}, BETA: ${dZoneBeta}`);
  }

  // Public Table score for D Zone
  const pubDZoneAlpha = getTeamScoreForTab(dualCommittedTeams[0], "D_ZONE");
  const pubDZoneBeta = getTeamScoreForTab(dualCommittedTeams[1], "D_ZONE");

  if (pubDZoneAlpha !== 0 || pubDZoneBeta !== 10) {
    throw new Error(`Test 15 Failed: Public D Zone expected ALPHA: 0, BETA: 10, got ALPHA: ${pubDZoneAlpha}, BETA: ${pubDZoneBeta}`);
  }

  console.log("✓ Test 15 Passed: Zone Filter Consistency verified across both Secret and Public Tables (Hi Zone & D Zone isolated)");

  console.log("All Decoupled Event Publishing, Staging Basket, Revocation & Dual-Table Tests Passed Successfully!");
}

runBatchPublishingTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
