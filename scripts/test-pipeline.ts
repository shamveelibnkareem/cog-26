import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const idx = trimmed.indexOf("=");
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

async function run() {
  const {
    fetchEvents,
    fetchRegistrations,
    submitJudgeRawScores,
    unlockEventForJudging,
  } = await import("../src/lib/supabaseData");
  const { calculateEventCandidatesResults } = await import("../src/lib/pointCalculator");

  const eventId = "ffc8f3f2-be90-49cc-aa03-8391a8315fee";
  console.log("1. Fetching registrations before submit...");
  const regsBefore = await fetchRegistrations();
  const eventRegs = regsBefore.filter((r) => r.event_id === eventId);
  console.log(`Found ${eventRegs.length} candidates for Fiquest`);

  if (eventRegs.length > 0) {
    const payload = eventRegs.map((r, idx) => ({
      id: r.id,
      candidate_id: r.candidate_id,
      chest_number: r.chest_number,
      rawScore: 75 + idx * 2,
      judgePanel: 1,
    }));

    console.log("2. Submitting judge marks for Panel 1...");
    const submitOk = await submitJudgeRawScores(eventId, payload);
    console.log("Submit result:", submitOk);

    console.log("3. Fetching events to verify judge_status...");
    const eventsAfter = await fetchEvents();
    const evt = eventsAfter.find((e) => e.id === eventId);
    console.log("Event status:", evt?.status, "judge_status:", evt?.judge_status);

    console.log("4. Fetching registrations to verify marks...");
    const regsAfter = await fetchRegistrations();
    const eventRegsAfter = regsAfter.filter((r) => r.event_id === eventId);
    console.log("Candidate 0 marks:", {
      candidate_name: eventRegsAfter[0]?.candidate_name,
      mark_judge_1: eventRegsAfter[0]?.mark_judge_1,
      avg_score: eventRegsAfter[0]?.avg_score,
      raw_judge_score: eventRegsAfter[0]?.raw_judge_score,
    });

    const calculated = calculateEventCandidatesResults(eventRegsAfter, 1, false);
    console.log("Calculated results sample:", calculated[0]);

    console.log("5. Testing Admin Unlock...");
    const unlockOk = await unlockEventForJudging(eventId);
    console.log("Unlock result:", unlockOk);

    const eventsAfterUnlock = await fetchEvents();
    const evtUnlocked = eventsAfterUnlock.find((e) => e.id === eventId);
    console.log("Event after unlock status:", evtUnlocked?.status, "judge_status:", evtUnlocked?.judge_status);
  }
}

run();
