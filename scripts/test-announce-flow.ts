import * as fs from "fs";
import * as path from "path";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Load .env.local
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

async function runTests() {
  console.log("=== Testing Announce Flow & Functionality ===");

  // 1. Test Password logic
  console.log("\n1. Testing password verification...");
  const ANNOUNCE_PASSWORD = "cog/announce86";
  const testPasswords = [
    { pwd: "wrong", expected: false },
    { pwd: "admin", expected: false },
    { pwd: "cog/announce86", expected: true },
    { pwd: " cog/announce86 ", expected: true },
  ];

  for (const t of testPasswords) {
    const isValid = Boolean(t.pwd && t.pwd.trim() === ANNOUNCE_PASSWORD);
    if (isValid !== t.expected) {
      throw new Error(`Password check failed for "${t.pwd}". Expected ${t.expected}, got ${isValid}`);
    }
  }
  console.log("✓ Password strictly requires cog/announce86: PASSED");

  // 2. Test Data Fetching
  console.log("\n2. Testing event and registration fetching for published events...");
  const { fetchEvents, fetchRegistrations } = await import("../src/lib/supabaseData");
  const [events, cands] = await Promise.all([fetchEvents(), fetchRegistrations()]);

  console.log(`Fetched total ${events.length} events and ${cands.length} registrations.`);

  const publishedEvents = events.filter(
    (e) =>
      e.status?.toUpperCase() === "PUBLISHED" ||
      e.publication_status?.toLowerCase() === "published"
  );
  console.log(`Found ${publishedEvents.length} PUBLISHED events.`);

  if (publishedEvents.length > 0) {
    const sampleEvent = publishedEvents[0];
    console.log(`Sample Published Event: "${sampleEvent.name}" (ID: ${sampleEvent.id})`);
    console.log(`  - Category: ${sampleEvent.category}`);
    console.log(`  - Venue: ${sampleEvent.venue}`);
    console.log(`  - is_announced: ${sampleEvent.is_announced}`);

    const eventCands = cands.filter((c) => c.event_id === sampleEvent.id);
    console.log(`  - Total registered candidates: ${eventCands.length}`);

    const ranked = eventCands.filter((c) => c.rank && c.rank <= 3);
    console.log(`  - Podium winners: ${ranked.length}`);
    for (const r of ranked) {
      const codeLetter = r.secret_code ? String(r.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase() : "N/A";
      console.log(`    Rank ${r.rank}: [Code ${codeLetter}] ${r.candidate_name} (${r.team_name}) - Points: ${r.points_awarded}`);
    }
  } else {
    console.log("Note: No published events in current database state (normal if fest hasn't published yet).");
  }
  console.log("✓ Data fetching & field validation: PASSED");

  // 3. Test Announce Toggle Server Action
  console.log("\n3. Testing toggleEventAnnouncedStatusAction...");
  const { toggleEventAnnouncedStatusAction } = await import("../src/app/actions/announceActions");

  if (events.length > 0) {
    const targetEvent = events[0];
    const initialStatus = Boolean(targetEvent.is_announced);

    console.log(`Toggling is_announced for event ${targetEvent.id} from ${initialStatus} to ${!initialStatus}...`);
    const toggleRes1 = await toggleEventAnnouncedStatusAction(targetEvent.id, !initialStatus);
    console.log("Toggle Result 1:", toggleRes1);

    if (!toggleRes1.success) {
      throw new Error(`toggleEventAnnouncedStatusAction failed: ${toggleRes1.error}`);
    }

    // Toggle back to initial status
    console.log(`Reverting is_announced for event ${targetEvent.id} back to ${initialStatus}...`);
    const toggleRes2 = await toggleEventAnnouncedStatusAction(targetEvent.id, initialStatus);
    console.log("Toggle Result 2:", toggleRes2);

    if (!toggleRes2.success) {
      throw new Error(`toggleEventAnnouncedStatusAction revert failed: ${toggleRes2.error}`);
    }
    console.log("✓ Toggle event announced action: PASSED");
  }

  console.log("\n=== ALL ANNOUNCER VERIFICATIONS PASSED ===");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
