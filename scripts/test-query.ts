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
  const { data: cands } = await supabase.from('event_candidates').select('status, checkin_status').limit(100);
  const statuses = new Set(cands?.map(c => c.status));
  const checkinStatuses = new Set(cands?.map(c => c.checkin_status));
  console.log('Unique status values:', Array.from(statuses));
  console.log('Unique checkin_status values:', Array.from(checkinStatuses));
}

testQuery();
