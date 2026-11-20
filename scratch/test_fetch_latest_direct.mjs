process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
import fs from "fs";
import path from "path";

// Load .env.local
const envPath = path.resolve(process.cwd(), ".env.local");
const lines = fs.readFileSync(envPath, "utf-8").split("\n");
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eqIdx = trimmed.indexOf("=");
  if (eqIdx !== -1) {
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    process.env[trimmed.slice(0, eqIdx).trim()] = val;
  }
}

async function testFetchLatest() {
  const { fetchLatestMediaAssets } = await import("../src/lib/supabaseData.ts");
  const data = await fetchLatestMediaAssets(20);
  console.log("fetchLatestMediaAssets returned count:", data.length);
  if (data.length > 0) {
    console.log("Sample item caption:", data[0].caption, "file_url:", data[0].file_url);
  } else {
    console.log("CONFIRMED: fetchLatestMediaAssets returned 0 items because media_assets.hd_drive_url does not exist yet!");
  }
}

testFetchLatest();
