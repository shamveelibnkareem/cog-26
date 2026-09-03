import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Simple env file parser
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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
  console.log("Fetching events from Supabase...");
  const { data: events, error } = await supabase.from("events").select("id, name, max_judges");

  if (error) {
    console.error("Failed to fetch events:", error);
    process.exit(1);
  }

  console.log(`Found ${events?.length || 0} events.`);

  let updatedCount = 0;
  for (const evt of events || []) {
    if (evt.max_judges !== 1) {
      const { error: updateErr } = await supabase
        .from("events")
        .update({ max_judges: 1 })
        .eq("id", evt.id);

      if (updateErr) {
        console.error(`Failed to update event ${evt.id}:`, updateErr);
      } else {
        updatedCount++;
        console.log(`Reset event '${evt.name}' (${evt.id}) max_judges from ${evt.max_judges} to 1`);
      }
    }
  }

  console.log(`Successfully reset ${updatedCount} events in Supabase to max_judges = 1.`);
}

main().catch(console.error);
