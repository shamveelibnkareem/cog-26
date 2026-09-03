import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Parse .env.local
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

async function cleanGhostEvents() {
  console.log("==================================================");
  console.log("  CLEANING GHOST EVENTS & PHANTOM JUDGE STATES   ");
  console.log("==================================================");

  // 1. Fetch all events to inspect current status
  const { data: allEvents, error: fetchErr } = await supabase
    .from("events")
    .select("*");

  if (fetchErr) {
    console.error("Error fetching events:", fetchErr);
    process.exit(1);
  }

  if (allEvents && allEvents.length > 0) {
    console.log("Events columns:", Object.keys(allEvents[0]));
  }

  console.log(`Total events in database: ${allEvents?.length || 0}`);

  // Identify ghost events that are SUBMITTED or LIVE (case-insensitive) or have publication_status submitted
  const ghostEvents = (allEvents || []).filter((evt) => {
    const st = (evt.status || "").toLowerCase();
    const pubSt = (evt.publication_status || "").toLowerCase();
    return (
      st === "submitted" ||
      st === "live" ||
      st === "completed" ||
      st === "pending_admin_approval" ||
      pubSt === "submitted" ||
      pubSt === "live"
    );
  });

  console.log(`Found ${ghostEvents.length} events in LIVE / SUBMITTED / COMPLETED state:`);
  ghostEvents.forEach((e, idx) => {
    console.log(`  ${idx + 1}. [${e.id}] "${e.name}" -> status: '${e.status}', publication_status: '${e.publication_status}'`);
  });

  if (ghostEvents.length === 0) {
    console.log("No ghost events found. All events are already in PENDING / DRAFT state.");
  } else {
    const ghostIds = ghostEvents.map((e) => e.id);

    // 2. Reset Events status to 'pending' and publication_status to 'draft'
    console.log("\nResetting events table status and publication_status...");
    for (const evt of ghostEvents) {
      const updatePayload: Record<string, any> = {
        status: "pending",
        publication_status: "draft",
      };

      // Check if judge_status column exists before including it
      if ("judge_status" in evt) {
        updatePayload.judge_status = {};
      }

      const { error: updErr } = await supabase
        .from("events")
        .update(updatePayload)
        .eq("id", evt.id);

      if (updErr) {
        console.error(`Failed to update event ${evt.name} (${evt.id}):`, updErr);
      } else {
        console.log(`  [OK] Reset event "${evt.name}" to status: 'pending', publication_status: 'draft'`);
      }
    }

    // Inspect event_candidates columns
    const { data: sampleCand } = await supabase.from("event_candidates").select("*").limit(1);
    const candCols = new Set(sampleCand && sampleCand.length > 0 ? Object.keys(sampleCand[0]) : []);
    console.log("event_candidates columns:", Array.from(candCols));

    // 3. Clear candidate scores/marks/ranks for these events in event_candidates
    console.log("\nResetting marks & points in event_candidates table for ghost events...");
    const candPayload: Record<string, any> = {};
    if (candCols.has("raw_judge_score")) candPayload.raw_judge_score = null;
    if (candCols.has("admin_override_score")) candPayload.admin_override_score = null;
    if (candCols.has("mark_judge_1")) candPayload.mark_judge_1 = null;
    if (candCols.has("mark_judge_2")) candPayload.mark_judge_2 = null;
    if (candCols.has("mark_judge_3")) candPayload.mark_judge_3 = null;
    if (candCols.has("marks_out_of_100")) candPayload.marks_out_of_100 = null;
    if (candCols.has("avg_score")) candPayload.avg_score = null;
    if (candCols.has("rank")) candPayload.rank = null;
    if (candCols.has("grade")) candPayload.grade = null;
    if (candCols.has("grade_points")) candPayload.grade_points = 0;
    if (candCols.has("position_points")) candPayload.position_points = 0;
    if (candCols.has("points_awarded")) candPayload.points_awarded = 0;
    if (candCols.has("total_calculated_points")) candPayload.total_calculated_points = 0;
    if (candCols.has("publication_status")) candPayload.publication_status = "draft";
    if (candCols.has("status")) candPayload.status = "pending";

    const { error: candErr } = await supabase
      .from("event_candidates")
      .update(candPayload)
      .in("event_id", ghostIds);

    if (candErr) {
      console.error("Warning: event_candidates reset encountered an issue:", candErr.message);
    } else {
      console.log("  [OK] Successfully reset candidate marks and points in event_candidates.");
    }

    // 4. Wipe dummy rows from results table (if results table exists)
    console.log("\nChecking for dummy rows in results table...");
    try {
      const { data: resData, error: resErr } = await supabase
        .from("results")
        .select("id")
        .in("event_id", ghostIds);

      if (!resErr && resData && resData.length > 0) {
        console.log(`Found ${resData.length} rows in results table. Deleting...`);
        const { error: delResErr } = await supabase
          .from("results")
          .delete()
          .in("event_id", ghostIds);

        if (delResErr) {
          console.error("Error deleting from results table:", delResErr.message);
        } else {
          console.log(`  [OK] Deleted ${resData.length} rows from results table.`);
        }
      } else if (resErr) {
        console.log(`Results table check: ${resErr.message} (table may not exist or is unused)`);
      } else {
        console.log("No rows found in results table for ghost events.");
      }
    } catch (e: any) {
      console.log("Results table check skipped:", e?.message || e);
    }

    // 5. Wipe dummy rows from scores table (if scores table exists)
    console.log("\nChecking for test rows in scores table...");
    try {
      const { data: scoreData, error: scoreErr } = await supabase
        .from("scores")
        .select("id")
        .in("event_id", ghostIds);

      if (!scoreErr && scoreData && scoreData.length > 0) {
        console.log(`Found ${scoreData.length} rows in scores table. Deleting...`);
        const { error: delScoreErr } = await supabase
          .from("scores")
          .delete()
          .in("event_id", ghostIds);

        if (delScoreErr) {
          console.error("Error deleting from scores table:", delScoreErr.message);
        } else {
          console.log(`  [OK] Deleted ${scoreData.length} rows from scores table.`);
        }
      } else {
        console.log("No test rows found in scores table.");
      }
    } catch (e: any) {
      console.log("Scores table check skipped:", e?.message || e);
    }

    // 6. Wipe dummy prize claims for ghost events
    console.log("\nChecking for test prize claims...");
    try {
      const { data: cands } = await supabase
        .from("event_candidates")
        .select("candidate_id")
        .in("event_id", ghostIds);

      if (cands && cands.length > 0) {
        const candIds = cands.map((c) => c.candidate_id).filter(Boolean);
        if (candIds.length > 0) {
          const { error: claimErr } = await supabase
            .from("prize_claims")
            .delete()
            .in("candidate_id", candIds);

          if (!claimErr) {
            console.log("  [OK] Cleaned any linked test prize claims.");
          }
        }
      }
    } catch (e: any) {
      console.log("Prize claims cleanup skipped:", e?.message || e);
    }
  }

  // 7. Verify final state
  console.log("\n==================================================");
  console.log("                FINAL VERIFICATION               ");
  console.log("==================================================");
  const { data: finalEvents } = await supabase
    .from("events")
    .select("id, name, status, publication_status");

  const remainingPendingApprovals = (finalEvents || []).filter((evt) => {
    const st = (evt.status || "").toLowerCase();
    const pubSt = (evt.publication_status || "").toLowerCase();
    return (
      st === "submitted" ||
      st === "live" ||
      st === "completed" ||
      st === "pending_admin_approval" ||
      pubSt === "submitted" ||
      pubSt === "live"
    );
  });

  console.log(`Remaining events in SUBMITTED / LIVE queue: ${remainingPendingApprovals.length}`);
  if (remainingPendingApprovals.length === 0) {
    console.log("SUCCESS: Pending Approvals queue is 100% clean and ready!");
  } else {
    remainingPendingApprovals.forEach((e) => {
      console.log(`  - "${e.name}" (${e.status} / ${e.publication_status})`);
    });
  }

  const { data: teams } = await supabase.from("teams").select("name, total_points, published_score");
  console.log("\nTeams table points status:");
  (teams || []).forEach((t) => {
    console.log(`  - ${t.name}: total_points=${t.total_points}, published_score=${t.published_score}`);
  });
}

cleanGhostEvents().catch(console.error);
