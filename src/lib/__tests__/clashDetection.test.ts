import {
  detectClashes,
  checkIntervalOverlap,
  parseDateToTimestamp,
  parseScheduleCSV,
  normalizeEventName,
  shiftEventTime,
  getClashesForEvent,
  getParallelEvents,
  groupEventsIntoParallelSlots,
} from "../clashDetection";
import { CompetitionEvent, EventCandidate } from "../types";

function runTests() {
  console.log("Running Clash Detection Engine Automated Unit Tests...");

  // Test 1: Interval Overlap
  const t1 = checkIntervalOverlap(
    new Date("2026-08-12T09:00:00Z").getTime(),
    new Date("2026-08-12T10:00:00Z").getTime(),
    new Date("2026-08-12T09:30:00Z").getTime(),
    new Date("2026-08-12T10:30:00Z").getTime()
  );
  if (!t1.overlaps || t1.overlapMinutes !== 30) {
    throw new Error(`Test 1 Failed: Expected overlap of 30 mins, got ${t1.overlapMinutes}`);
  }

  // Test 2: Non-overlapping Intervals
  const t2 = checkIntervalOverlap(
    new Date("2026-08-12T09:00:00Z").getTime(),
    new Date("2026-08-12T10:00:00Z").getTime(),
    new Date("2026-08-12T10:00:00Z").getTime(),
    new Date("2026-08-12T11:00:00Z").getTime()
  );
  if (t2.overlaps) {
    throw new Error("Test 2 Failed: Boundary-adjacent intervals must not overlap");
  }

  // Test 3: Candidate Clash Detection
  const mockEvents: CompetitionEvent[] = [
    {
      id: "evt-1",
      name: "Qira'ath",
      category: "Stage",
      bucket: "HI_ZONE_CAMPUS",
      venue: "Main Stage",
      venue_name: "Main Stage",
      scheduled_time: "2026-08-12T09:00:00Z",
      start_time: "2026-08-12T09:00:00Z",
      end_time: "2026-08-12T10:30:00Z",
      max_judges: 1,
      status: "live",
      enrolled_count: 2,
    },
    {
      id: "evt-2",
      name: "Podcast",
      category: "Stage",
      bucket: "HI_ZONE_CAMPUS",
      venue: "Media Room",
      venue_name: "Media Room",
      scheduled_time: "2026-08-12T10:00:00Z",
      start_time: "2026-08-12T10:00:00Z",
      end_time: "2026-08-12T11:00:00Z",
      max_judges: 1,
      status: "pending",
      enrolled_count: 2,
    },
    {
      id: "evt-3",
      name: "Book Test",
      category: "Off-Stage",
      bucket: "HI_ZONE_CAMPUS",
      venue: "Hall A",
      venue_name: "Hall A",
      scheduled_time: "2026-08-12T14:00:00Z",
      start_time: "2026-08-12T14:00:00Z",
      end_time: "2026-08-12T15:00:00Z",
      max_judges: 1,
      status: "pending",
      enrolled_count: 1,
    },
  ];

  const mockRegistrations: EventCandidate[] = [
    // Candidate A enrolled in Evt 1 and Evt 2 (Clash! Evt 1 ends at 10:30, Evt 2 starts at 10:00)
    {
      id: "reg-1",
      event_id: "evt-1",
      candidate_id: "cand-1",
      candidate_name: "Ahmed",
      chest_number: "COG101",
      team_name: "NABLAX",
      team_color: "#3B82F6",
      checkin_status: "checked_in",
      points_awarded: 0,
      status: "pending",
      publication_status: "draft",
    },
    {
      id: "reg-2",
      event_id: "evt-2",
      candidate_id: "cand-1",
      candidate_name: "Ahmed",
      chest_number: "COG101",
      team_name: "NABLAX",
      team_color: "#3B82F6",
      checkin_status: "checked_in",
      points_awarded: 0,
      status: "pending",
      publication_status: "draft",
    },
    // Candidate B enrolled in Evt 1 and Evt 3 (No clash! Evt 3 is at 14:00)
    {
      id: "reg-3",
      event_id: "evt-1",
      candidate_id: "cand-2",
      candidate_name: "Bilal",
      chest_number: "COG102",
      team_name: "MATRIX",
      team_color: "#10B981",
      checkin_status: "checked_in",
      points_awarded: 0,
      status: "pending",
      publication_status: "draft",
    },
    {
      id: "reg-4",
      event_id: "evt-3",
      candidate_id: "cand-2",
      candidate_name: "Bilal",
      chest_number: "COG102",
      team_name: "MATRIX",
      team_color: "#10B981",
      checkin_status: "checked_in",
      points_awarded: 0,
      status: "pending",
      publication_status: "draft",
    },
  ];

  const clashResult = detectClashes(mockEvents, mockRegistrations);
  if (clashResult.candidateClashes.length !== 1) {
    throw new Error(`Test 3 Failed: Expected 1 candidate clash, got ${clashResult.candidateClashes.length}`);
  }
  const clash = clashResult.candidateClashes[0];
  if (clash.candidateName !== "Ahmed" || clash.overlapDurationMinutes !== 30) {
    throw new Error(`Test 3 Failed: Unexpected clash details ${JSON.stringify(clash)}`);
  }
  if (clashResult.clashingCandidateCount !== 1) {
    throw new Error(`Test 3 Failed: Expected clashingCandidateCount=1, got ${clashResult.clashingCandidateCount}`);
  }

  // Test 4: Venue Clash Detection
  const venueEvents: CompetitionEvent[] = [
    {
      id: "v-1",
      name: "Speech A",
      category: "Stage",
      bucket: "HI_ZONE_CAMPUS",
      venue: "Auditorium",
      venue_name: "Auditorium",
      scheduled_time: "2026-08-12T09:00:00Z",
      start_time: "2026-08-12T09:00:00Z",
      end_time: "2026-08-12T10:00:00Z",
      max_judges: 1,
      status: "pending",
      enrolled_count: 0,
    },
    {
      id: "v-2",
      name: "Speech B",
      category: "Stage",
      bucket: "HI_ZONE_CAMPUS",
      venue: "Auditorium",
      venue_name: "Auditorium",
      scheduled_time: "2026-08-12T09:30:00Z",
      start_time: "2026-08-12T09:30:00Z",
      end_time: "2026-08-12T10:30:00Z",
      max_judges: 1,
      status: "pending",
      enrolled_count: 0,
    },
  ];

  const venueClashResult = detectClashes(venueEvents, []);
  if (venueClashResult.venueClashes.length !== 1) {
    throw new Error(`Test 4 Failed: Expected 1 venue clash, got ${venueClashResult.venueClashes.length}`);
  }
  if (venueClashResult.venueClashes[0].overlapDurationMinutes !== 30) {
    throw new Error(`Test 4 Failed: Expected 30 min venue overlap, got ${venueClashResult.venueClashes[0].overlapDurationMinutes}`);
  }

  // Test 5: CSV Parsing & Fuzzy Matching
  const csvContent = `Event Name,Start Time,End Time,Venue
"qira'ath",2026-08-12 09:00,2026-08-12 10:30,Main Stage
"Podcast (Hi-Zone)",2026-08-12 10:00,2026-08-12 11:30,Media Studio
"Unknown Event 999",2026-08-12 12:00,2026-08-12 13:00,Hall B
`;

  const parsed = parseScheduleCSV(csvContent, mockEvents);
  if (parsed.matchedCount !== 2) {
    throw new Error(`Test 5 Failed: Expected 2 matched events, got ${parsed.matchedCount}`);
  }
  if (parsed.unmatchedCount !== 1) {
    throw new Error(`Test 5 Failed: Expected 1 unmatched event, got ${parsed.unmatchedCount}`);
  }
  if (parsed.validRowsToApply.length !== 2) {
    throw new Error(`Test 5 Failed: Expected 2 rows ready to apply, got ${parsed.validRowsToApply.length}`);
  }

  // Test 6: Normalization test
  if (normalizeEventName("Transalation(Arb to Mlm)") !== "transalation arb to mlm") {
    throw new Error(`Test 6 Failed: Normalization mismatch`);
  }

  // Test 7: Timing Shift (+15m, +30m, +60m)
  const shiftEvt: CompetitionEvent = {
    id: "evt-shift",
    name: "Shift Test",
    category: "Stage",
    bucket: "HI_ZONE_CAMPUS",
    scheduled_time: "2026-08-12T09:00:00Z",
    start_time: "2026-08-12T09:00:00Z",
    end_time: "2026-08-12T09:45:00Z",
    venue: "Main Stage",
    max_judges: 1,
    status: "pending",
    enrolled_count: 0,
  };
  const shifted15 = shiftEventTime(shiftEvt, 15);
  if (!shifted15 || shifted15.start_time !== "2026-08-12T09:15:00.000Z" || shifted15.end_time !== "2026-08-12T10:00:00.000Z") {
    throw new Error(`Test 7 Failed: Expected +15m shift, got ${JSON.stringify(shifted15)}`);
  }
  const shifted60 = shiftEventTime(shiftEvt, 60);
  if (!shifted60 || shifted60.start_time !== "2026-08-12T10:00:00.000Z") {
    throw new Error(`Test 7 Failed: Expected +60m shift, got ${JSON.stringify(shifted60)}`);
  }

  // Test 8: getClashesForEvent
  const filteredClashes = getClashesForEvent("evt-1", clashResult.candidateClashes);
  if (filteredClashes.length !== 1) {
    throw new Error(`Test 8 Failed: Expected 1 clash for evt-1, got ${filteredClashes.length}`);
  }

  // Test 9: Parallel Events Detection
  const parallelToEvt1 = getParallelEvents(mockEvents[0], mockEvents);
  if (parallelToEvt1.length !== 1 || parallelToEvt1[0].id !== "evt-2") {
    throw new Error(`Test 9 Failed: Expected evt-2 to run parallel to evt-1, got ${parallelToEvt1.map(e => e.id)}`);
  }

  // Test 10: Parallel Slots Grouping
  const slots = groupEventsIntoParallelSlots(mockEvents);
  if (slots.length < 2) {
    throw new Error(`Test 10 Failed: Expected at least 2 time blocks (morning and afternoon), got ${slots.length}`);
  }

  console.log("All Clash Detection Engine tests passed successfully!");
}

runTests();
