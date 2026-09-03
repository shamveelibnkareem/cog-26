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

async function testPipeline() {
  const { submitJudgeRawScoresAction } = await import("../src/app/actions/judgeActions");
  const { unlockEventServerAction } = await import("../src/app/actions/adminActions");
  const { fetchEvents, fetchRegistrations } = await import("../src/lib/supabaseData");
  const { calculateEventCandidatesResults } = await import("../src/lib/pointCalculator");

  const eventId = "ffc8f3f2-be90-49cc-aa03-8391a8315fee";

  console.log("1. Fetching current candidates for Fiquest...");
  const regs = await fetchRegistrations();
  const fiquestRegs = regs.filter((r) => r.event_id === eventId);
  console.log(`Found ${fiquestRegs.length} candidates.`);

  const payload = fiquestRegs.map((r, idx) => ({
    id: r.id,
    candidate_id: r.candidate_id,
    chest_number: r.chest_number,
    rawScore: 82 + idx,
    judgePanel: 1,
  }));

  console.log("2. Submitting scores via Server Action (Judge 1)...");
  const subRes = await submitJudgeRawScoresAction(eventId, payload);
  console.log("Submission Action Result:", subRes);

  console.log("3. Fetching events to verify Judge 1 status...");
  const eventsAfter = await fetchEvents();
  const evt = eventsAfter.find((e) => e.id === eventId);
  console.log("Event status:", evt?.status, "judge_status:", evt?.judge_status);

  console.log("4. Fetching registrations to verify candidate marks...");
  const regsAfter = await fetchRegistrations();
  const fiquestRegsAfter = regsAfter.filter((r) => r.event_id === eventId);
  console.log("Candidate 0 details:", {
    name: fiquestRegsAfter[0]?.candidate_name,
    mark_judge_1: fiquestRegsAfter[0]?.mark_judge_1,
    avg_score: fiquestRegsAfter[0]?.avg_score,
    raw_judge_score: fiquestRegsAfter[0]?.raw_judge_score,
  });

  const calculated = calculateEventCandidatesResults(fiquestRegsAfter, 1, false);
  console.log("Calculated top candidate:", {
    name: calculated[0]?.candidate_name,
    marks: calculated[0]?.marks,
    grade: calculated[0]?.grade,
    totalPoints: calculated[0]?.totalPoints,
  });

  console.log("5. Testing Unlock via Server Action...");
  const unlockRes = await unlockEventServerAction(eventId);
  console.log("Unlock Action Result:", unlockRes);

  const eventsAfterUnlock = await fetchEvents();
  const evtUnlocked = eventsAfterUnlock.find((e) => e.id === eventId);
  console.log("Event after unlock status:", evtUnlocked?.status, "judge_status:", evtUnlocked?.judge_status);
}

testPipeline();
