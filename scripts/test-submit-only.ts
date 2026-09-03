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

async function testSubmitOnly() {
  const {
    fetchEvents,
    fetchRegistrations,
    submitJudgeRawScores,
  } = await import("../src/lib/supabaseData");

  const eventId = "ffc8f3f2-be90-49cc-aa03-8391a8315fee";
  const regs = await fetchRegistrations();
  const eventRegs = regs.filter((r) => r.event_id === eventId);
  console.log(`Submitting for ${eventRegs.length} candidates...`);

  const payload = eventRegs.map((r, idx) => ({
    id: r.id,
    candidate_id: r.candidate_id,
    chest_number: r.chest_number,
    rawScore: 80 + idx,
    judgePanel: 1,
  }));

  const res = await submitJudgeRawScores(eventId, payload);
  console.log("Submit result:", res);

  const evts = await fetchEvents();
  const evt = evts.find((e) => e.id === eventId);
  console.log("Event status:", evt?.status, "judge_status:", evt?.judge_status);

  const regsAfter = await fetchRegistrations();
  const afterCand = regsAfter.find((r) => r.event_id === eventId);
  console.log("After cand marks:", {
    raw_judge_score: afterCand?.raw_judge_score,
    avg_score: afterCand?.avg_score,
    mark_judge_1: afterCand?.mark_judge_1,
  });
}

testSubmitOnly();
