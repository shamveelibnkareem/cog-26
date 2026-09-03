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
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const adminSupabase = createClient(supabaseUrl, serviceRoleKey);

async function testServiceRoleUpsert() {
  const eventId = "ffc8f3f2-be90-49cc-aa03-8391a8315fee";
  const { data, error } = await adminSupabase.from("system_settings").upsert({
    setting_key: `judge_status_${eventId}`,
    setting_value: JSON.stringify({ "1": { status: "submitted", updated_at: new Date().toISOString() } }),
    updated_at: new Date().toISOString(),
  });
  console.log("Service role upsert result:", data, error);

  // Now verify reading with anon key
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const anonClient = createClient(supabaseUrl, anonKey);
  const { data: readData, error: readErr } = await anonClient
    .from("system_settings")
    .select("*")
    .eq("setting_key", `judge_status_${eventId}`);

  console.log("Anon client reading judge_status:", readData, readErr);
}

testServiceRoleUpsert();
