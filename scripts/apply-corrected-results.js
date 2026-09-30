const fs = require("fs");
const { createClient } = require("d:/Documents/cognizium 26/node_modules/@supabase/supabase-js");

const envContent = fs.readFileSync("d:/Documents/cognizium 26/.env.local", "utf8");
const env = {};
envContent.split("\n").forEach((l) => {
  const m = l.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (m) env[m[1]] = (m[2] || "").trim().replace(/^['"]|['"]$/g, "");
});

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// We will fetch candidates and update them based on chest number or team name + exact candidate name match
// Helper to compute avg score from grade if needed (approximate) or just zero out incorrect ones.
// The primary fields to update are: rank, grade, points_awarded
const eventUpdates = {
  // 1. Volley Word (3770cb9b-1ef0-4139-ab98-4377c95d17ca)
  "3770cb9b-1ef0-4139-ab98-4377c95d17ca": {
    updates: [
      { chest: "COG40316", name: "SAFWAN", rank: 1, grade: "A", points_awarded: 8 },
      { chest: "COG4023", name: "JURAIJ", rank: 2, grade: "A", points_awarded: 7 },
      { chest: "COG4024", name: "MIHRAZ", rank: 3, grade: "A", points_awarded: 6 },
      { chest: "COG40315", name: "SHAMIL HANEEN", rank: null, grade: "A", points_awarded: 5 },
      { chest: "COG40314", name: "SAYYID MUSHFIQUE", rank: null, grade: "B", points_awarded: 3 },
      { chest: "COG4028", name: "MUHAMMED ATHIF", rank: null, grade: "B", points_awarded: 3 },
      { chest: "COG40120", name: "MUHAMMED ADHNAN", rank: null, grade: "B", points_awarded: 3 },
      { chest: "COG40114", name: "NAJAD", rank: null, grade: "B", points_awarded: 3 },
      { chest: "COG4015", name: "MIHJUH", rank: null, grade: "B", points_awarded: 3 }
    ],
    zeroOutOthers: true
  },
  // 2. Upanyasam (dfab8aa6-e5ef-4f32-9d0f-e497a3ee9789)
  "dfab8aa6-e5ef-4f32-9d0f-e497a3ee9789": {
    updates: [
      { chest: "COG40113", name: "NABEEL", rank: 1, grade: "A", points_awarded: 8 },
      { chest: "COG4035", name: "MIDLAJ", rank: 2, grade: "B", points_awarded: 5 },
      { chest: "COG4022", name: "JINSHAD", rank: 3, grade: "B", points_awarded: 4 },
      { chest: "COG40115", name: "MUHAMMAD SABIQUE", rank: null, grade: "B", points_awarded: 3 },
      { chest: "COG40317", name: "THAMEEM", rank: null, grade: "C", points_awarded: 1 },
      { chest: "COG4023", name: "JURAIJ", rank: null, grade: "C", points_awarded: 1 }
    ],
    zeroOutOthers: true
  },
  // 3. Translation (Arb-Mlm) (0e494343-20ca-48af-a513-e24f2e36ab22)
  "0e494343-20ca-48af-a513-e24f2e36ab22": {
    updates: [
      { chest: "COG40111", name: "MUHAMMED YASIR", rank: 1, grade: "A", points_awarded: 8 },
      { chest: "COG40310", name: "MUJTHABA", rank: 2, grade: "A", points_awarded: 7 },
      { chest: "COG4022", name: "JINSHAD", rank: 3, grade: "B", points_awarded: 4 },
      { chest: "COG40318", name: "YASEEN", rank: null, grade: "B", points_awarded: 3 },
      { chest: "COG4016", name: "MUHAMMED", rank: null, grade: "B", points_awarded: 3 },
      { chest: "COG4028", name: "MUHAMMED ATHIF", rank: null, grade: "B", points_awarded: 3 }
    ],
    zeroOutOthers: true
  },
  // 4. Translation (Eng-Mlm) (f8ed5037-48ca-4b18-a131-c2b6b44ed743)
  "f8ed5037-48ca-4b18-a131-c2b6b44ed743": {
    updates: [
      { chest: "COG4035", name: "MIDLAJ", rank: 1, grade: "A", points_awarded: 8 },
      { chest: "COG40217", name: "THUFAIL", rank: 2, grade: "A", points_awarded: 7 },
      { chest: "COG4014", name: "HISHAM AHMED", rank: 3, grade: "B", points_awarded: 4 },
      { chest: "COG4015", name: "MIHJUH", rank: null, grade: "C", points_awarded: 1 },
      { chest: "COG4026", name: "MISHAB", rank: null, grade: "C", points_awarded: 1 },
      { chest: "COG40315", name: "SHAMIL HANEEN", rank: null, grade: null, points_awarded: 0 }
    ],
    zeroOutOthers: true
  },
  // 5. Moulid Vista (3cfb33e4-e1ca-4032-b4a9-19138462accb)
  "3cfb33e4-e1ca-4032-b4a9-19138462accb": {
    isGroup: true,
    updates: [
      { team_name: "SCALARX", rank: 1, grade: "A", points_awarded: 17 },
      { team_name: "MATRIX", rank: 2, grade: "B", points_awarded: 11 },
      { team_name: "NABLAX", rank: 3, grade: "C", points_awarded: 7 }
    ],
    zeroOutOthers: true
  }
};

async function run() {
  console.log("Applying Database Corrections for the 5 events...");

  for (const [eventId, config] of Object.entries(eventUpdates)) {
    const { data: cands, error } = await supabase
      .from("event_candidates")
      .select("*")
      .eq("event_id", eventId);
      
    if (error) {
      console.error(`Error fetching candidates for ${eventId}:`, error);
      continue;
    }

    const updatedIds = new Set();

    for (const updateDef of config.updates) {
      let matches = [];
      if (config.isGroup) {
        matches = cands.filter(c => c.team_name?.toUpperCase() === updateDef.team_name.toUpperCase());
      } else {
        matches = cands.filter(c => c.chest_number === updateDef.chest);
      }

      for (const match of matches) {
        updatedIds.add(match.id);
        const { error: updErr } = await supabase
          .from("event_candidates")
          .update({
            rank: updateDef.rank,
            grade: updateDef.grade,
            points_awarded: updateDef.points_awarded,
            grade_points: 0,
            position_points: 0
          })
          .eq("id", match.id);
        
        if (updErr) {
          console.error(`Failed to update ${match.candidate_name}:`, updErr);
        } else {
          console.log(`Updated ${match.candidate_name || match.team_name} -> Rank: ${updateDef.rank}, Grade: ${updateDef.grade}, Pts: ${updateDef.points_awarded}`);
        }
      }
    }

    if (config.zeroOutOthers) {
      const others = cands.filter(c => !updatedIds.has(c.id));
      for (const other of others) {
        if ((other.points_awarded || 0) > 0 || other.rank || other.grade || (other.grade_points || 0) > 0 || (other.position_points || 0) > 0) {
          const { error: zeroErr } = await supabase
            .from("event_candidates")
            .update({
              rank: null,
              grade: null,
              points_awarded: 0,
              avg_score: 0,
              raw_judge_score: 0,
              grade_points: 0,
              position_points: 0
            })
            .eq("id", other.id);
          if (zeroErr) {
            console.error(`Failed to zero out ${other.candidate_name}:`, zeroErr);
          } else {
            console.log(`Zeroed out incorrectly awarded candidate: ${other.candidate_name} (${other.chest_number})`);
          }
        }
      }
    }
  }

  console.log("\nDone updating event_candidates.");
  console.log("Triggering team point recalculation logic...");
  // Instead of HTTP calling the Next.js API, we can trigger the node recalculateAndSyncTeamPoints exported from supabaseData.js if it was compiled, but it's TS.
  // We can just invoke it through Next.js dev server or call a local TS execution context. 
  // Let's print out instructions to invoke the server action via UI or run the ts-node script.
}

run();
