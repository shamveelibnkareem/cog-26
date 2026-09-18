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

import { calculateLivePreviewPointsMap } from "../src/lib/pointCalculator";

async function main() {
  console.log("Fetching events from Supabase...");
  const { data: events, error: evtErr } = await supabase.from("events").select("*");
  if (evtErr) throw evtErr;

  console.log("Fetching candidates from Supabase...");
  const { data: registrations, error: regErr } = await supabase.from("event_candidates").select("*");
  if (regErr) throw regErr;

  console.log("Fetching teams from Supabase...");
  const { data: teams, error: teamErr } = await supabase.from("teams").select("*");
  if (teamErr) throw teamErr;

  // Filter ONLY published events
  const publishedEvents = (events || []).filter((e: any) => {
    const s = (e.status || "").toLowerCase();
    const ps = (e.publication_status || "").toLowerCase();
    return s === "published" || ps === "published";
  });

  console.log(`\nFound ${events?.length || 0} total events.`);
  console.log(`Found ${publishedEvents.length} currently PUBLISHED events.`);

  // Calculate points strictly for published events
  const previewOverall = calculateLivePreviewPointsMap(publishedEvents, registrations || [], teams || [], "overall").pointMap;
  const previewHiZone = calculateLivePreviewPointsMap(publishedEvents, registrations || [], teams || [], "Hi zone").pointMap;
  const previewDZone = calculateLivePreviewPointsMap(publishedEvents, registrations || [], teams || [], "D zone").pointMap;
  const previewPZone = calculateLivePreviewPointsMap(publishedEvents, registrations || [], teams || [], "P zone").pointMap;

  console.log("\nCalculated points from published events:");
  for (const t of teams || []) {
    const key = t.name.toLowerCase();
    const idKey = t.id?.toLowerCase() || "";
    const total = previewOverall[key] ?? previewOverall[idKey] ?? 0;
    console.log(`- ${t.name} (${t.id}): ${total} Pts (was total_points=${t.total_points}, published_score=${t.published_score})`);
  }

  console.log("\nForce-syncing teams table in Supabase...");
  for (const t of teams || []) {
    const key = t.name.toLowerCase();
    const idKey = t.id?.toLowerCase() || "";
    const total = previewOverall[key] ?? previewOverall[idKey] ?? 0;
    const hiZonePoints = previewHiZone[key] ?? previewHiZone[idKey] ?? 0;
    const dZonePoints = previewDZone[key] ?? previewDZone[idKey] ?? 0;
    const pZonePoints = previewPZone[key] ?? previewPZone[idKey] ?? 0;

    const updatedZp = {
      HI_ZONE_CAMPUS: hiZonePoints,
      HI_ZONE_INTER: (t.zone_points as any)?.HI_ZONE_INTER || hiZonePoints,
      D_ZONE: dZonePoints,
      P_ZONE: pZonePoints,
    };

    const updatePayload = {
      total_points: total,
      published_score: total,
      zone_points: updatedZp,
    };

    const { error: updateErr } = await supabase
      .from("teams")
      .update(updatePayload)
      .eq("id", t.id);

    if (updateErr) {
      console.error(`Error updating team ${t.name}:`, updateErr);
    } else {
      console.log(`✓ Successfully updated ${t.name} to ${total} Pts`);
    }
  }

  // Update telemetry in system_settings
  const nowIso = new Date().toISOString();
  await supabase
    .from("system_settings")
    .upsert(
      {
        key: "last_published_telemetry",
        value: {
          published_events_count: publishedEvents.length,
          last_published_at: nowIso,
          updated_at: nowIso,
        },
      },
      { onConflict: "key" }
    );

  console.log(`\nTelemetry updated: ${publishedEvents.length} published events synced at ${nowIso}.`);
  console.log("Force-sync complete!");
}

main().catch(console.error);
