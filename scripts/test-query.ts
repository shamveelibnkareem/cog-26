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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

import { fetchRegistrations, fetchEvents, fetchTeams } from "../src/lib/supabaseData";

async function testQuery() {
  const [regs, evts, tms] = await Promise.all([
    fetchRegistrations(),
    fetchEvents(),
    fetchTeams(),
  ]);

  const pubEvts = evts.filter(e => e.status === "PUBLISHED" || e.publication_status === "published");
  console.log("FETCHED PUB EVENTS:", pubEvts.map(e => ({ id: e.id, name: e.name, status: e.status, bucket: e.bucket })));

  const pubEventIds = new Set(pubEvts.map(e => e.id));
  const pubRegs = regs.filter(r => r.event_id && pubEventIds.has(r.event_id));
  console.log("FETCHED PUB REGS COUNT:", pubRegs.length);
  console.log("FETCHED PUB REGS:", pubRegs.map(r => ({
    name: r.candidate_name,
    team: r.team_name,
    points_awarded: r.points_awarded,
    rank: r.rank,
    grade: r.grade,
    section: r.section,
  })));
}

testQuery();
