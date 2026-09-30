import { recalculateAndSyncTeamPoints } from "../src/lib/supabaseData";

async function run() {
    console.log("Starting team point recalculation...");
    try {
        await recalculateAndSyncTeamPoints();
        console.log("Recalculation successful!");
    } catch (e) {
        console.error("Failed to recalculate:", e);
    }
}

run();
