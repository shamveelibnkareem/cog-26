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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl!, supabaseKey!);

interface HiZoneUpdateSpec {
  dbName: string;
  userLabel: string;
  category: "Stage" | "Off-Stage";
  eventType: "Individual" | "Group";
  isGroup: boolean;
  maxPerTeam: number;
  groupSize: number;
  participantCount: number;
}

const HIZONE_UPDATES: HiZoneUpdateSpec[] = [
  // STAGE EVENTS
  { dbName: "Qira'ath", userLabel: "Qira'at", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Swarf test", userLabel: "Sarf Test", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Fiquest", userLabel: "Fiquest", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Hifzul Muthoon", userLabel: "Hifz ul Muthoon", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Speech Malayalam", userLabel: "Elocution Malayalam", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "English Speech", userLabel: "Elocution English", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Arabic Speech", userLabel: "Elocution Arabic", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Podcast", userLabel: "Podcast", category: "Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 2, participantCount: 2 },
  { dbName: "Mappilappatu", userLabel: "Mappilappattu", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Madh Song", userLabel: "Madh Ganam", category: "Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Group Song", userLabel: "Group Song", category: "Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 4, participantCount: 4 },
  { dbName: "Qawwali", userLabel: "Qawwali", category: "Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 4, participantCount: 4 },
  { dbName: "Quiz", userLabel: "Quiz", category: "Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 2, participantCount: 2 },
  { dbName: "Moulid Vista", userLabel: "Moulid Vista", category: "Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 3, participantCount: 3 },

  // OFF-STAGE EVENTS
  { dbName: "Upanyasam", userLabel: "Essay", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Article", userLabel: "Article", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Maqala", userLabel: "Maqala", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Transalation(Arb to Mlm)", userLabel: "Translation (Ar-Ml)", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Transalation (Eng to Mlm)", userLabel: "Translation (En-Ml)", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Poem writing(Malayalam)", userLabel: "Poem Writing Ml", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Story writing (Malayalam)", userLabel: "Story Writing Ml", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Inthibaq", userLabel: "Inthibaq", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Slogan writing", userLabel: "Slogan Writing", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Pic thought", userLabel: "Pic Thought (Ml)", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Social tweet(Malayalam)", userLabel: "Social Tweet (Ml)", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Calligraphy", userLabel: "Calligraphy", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Spot Magazine", userLabel: "Spot Magazine", category: "Off-Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 5, participantCount: 5 },
  { dbName: "Hivar", userLabel: "Hiwar", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Pencil drawing", userLabel: "Pencil Drawing", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Book Test", userLabel: "Book Test", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Poster Designing", userLabel: "Poster Designing", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Feature writing", userLabel: "Feature Writing", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Collage", userLabel: "Collage", category: "Off-Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 3, participantCount: 3 },
  { dbName: "Volley Word", userLabel: "Volley Word", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 3, groupSize: 1, participantCount: 1 },
  { dbName: "Ad creation", userLabel: "Ad Creation", category: "Off-Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 3, participantCount: 3 },
  { dbName: "E Poster", userLabel: "E-Poster", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Reel making", userLabel: "Reel Making", category: "Off-Stage", eventType: "Group", isGroup: true, maxPerTeam: 1, groupSize: 2, participantCount: 2 },
  { dbName: "Eco Quest (English)", userLabel: "Echo Quest En", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Poem review(English)", userLabel: "Poem Review En", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 },
  { dbName: "Imla'", userLabel: "Imlad", category: "Off-Stage", eventType: "Individual", isGroup: false, maxPerTeam: 2, groupSize: 1, participantCount: 1 }
];

async function updateParticipantCounts() {
  console.log("==================================================================");
  console.log("  UPDATING HI ZONE PARTICIPANT LIMITS & EVENT TYPES IN SUPABASE   ");
  console.log("==================================================================");

  const { data: currentEvents, error: fetchErr } = await supabase.from("events").select("*");
  if (fetchErr || !currentEvents) {
    console.error("Failed to fetch events:", fetchErr);
    process.exit(1);
  }

  const eventMap = new Map(currentEvents.map(e => [e.name.toLowerCase().trim(), e]));
  let updatedCount = 0;
  let errorCount = 0;

  for (const item of HIZONE_UPDATES) {
    const existing = eventMap.get(item.dbName.toLowerCase().trim());
    if (!existing) {
      console.error(`Event not found in DB: "${item.dbName}" (${item.userLabel})`);
      errorCount++;
      continue;
    }

    const payload = {
      event_type: item.eventType,
      is_group_event: item.isGroup,
      max_per_team: item.maxPerTeam,
      group_size: item.groupSize,
      participant_count: item.participantCount
    };

    const { data, error } = await supabase
      .from("events")
      .update(payload)
      .eq("id", existing.id)
      .select();

    if (error) {
      console.error(`Failed to update "${item.dbName}":`, error);
      errorCount++;
    } else {
      updatedCount++;
      console.log(`[UPDATED] ${item.userLabel.padEnd(22)} (DB: ${item.dbName.padEnd(26)}) -> Type: ${item.eventType.padEnd(10)} | Max/Team: ${item.maxPerTeam} | GroupSize: ${item.groupSize} | PartCount: ${item.participantCount}`);
    }
  }

  console.log("------------------------------------------------------------------");
  console.log(`Update Summary: ${updatedCount} succeeded, ${errorCount} failed out of ${HIZONE_UPDATES.length} total.`);

  // Verify all 40 events
  const { data: verifiedEvents, error: verifyErr } = await supabase.from("events").select("*");
  if (!verifyErr && verifiedEvents) {
    const vMap = new Map(verifiedEvents.map(e => [e.name.toLowerCase().trim(), e]));
    let allValid = true;
    for (const item of HIZONE_UPDATES) {
      const v = vMap.get(item.dbName.toLowerCase().trim());
      if (!v) {
        console.error(`Verification missing: ${item.dbName}`);
        allValid = false;
        continue;
      }
      if (
        v.event_type !== item.eventType ||
        v.is_group_event !== item.isGroup ||
        v.max_per_team !== item.maxPerTeam ||
        v.group_size !== item.groupSize ||
        v.participant_count !== item.participantCount
      ) {
        console.error(`Verification mismatch for ${item.dbName}:`, v);
        allValid = false;
      }
    }
    if (allValid) {
      console.log("All 40 Hi Zone events verified successfully in Supabase!");
    } else {
      console.error("Some events failed verification.");
    }
  }
}

updateParticipantCounts();
