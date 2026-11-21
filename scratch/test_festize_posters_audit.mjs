process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
import fs from "fs";
import path from "path";

// Load .env.local securely
const envPath = path.resolve(process.cwd(), ".env.local");
const lines = fs.readFileSync(envPath, "utf-8").split("\n");
let apiKey = "";

for (const line of lines) {
  const trimmed = line.trim();
  if (trimmed.startsWith("FESTIZE_API_KEY=")) {
    apiKey = trimmed.slice("FESTIZE_API_KEY=".length).trim();
    if (
      (apiKey.startsWith('"') && apiKey.endsWith('"')) ||
      (apiKey.startsWith("'") && apiKey.endsWith("'"))
    ) {
      apiKey = apiKey.slice(1, -1);
    }
  }
}

if (!apiKey) {
  console.error("FESTIZE_API_KEY not found in .env.local");
  process.exit(1);
}

const FEST_ID = "cfxp46bzgklw7rd";
const FESTIZE_BASE_URL = `https://api.festize.com/api/v1/fests/${FEST_ID}`;
const sampleProgramId = "5cq5cb1weirh7db";

async function safeFetch(url, desc) {
  console.log(`\n=== Testing: ${desc} ===`);
  console.log(`Endpoint: ${url}`);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    });

    console.log(`HTTP Status: ${res.status} ${res.statusText}`);
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      console.log(`Response JSON:`, JSON.stringify(json, null, 2));
    } catch {
      console.log(`Non-JSON (length ${text.length}):`, text.slice(0, 300));
    }
  } catch (err) {
    console.error(`Fetch error:`, err.message);
  }
}

async function runDeepAudit() {
  console.log("Running Deep Festize Multi-Template Poster Audit...");

  // 1. Fest root endpoint
  await safeFetch(`${FESTIZE_BASE_URL}`, "GET Fest Root /fests/:id");

  // 2. Passing the known templateId back to /url?template=...
  await safeFetch(`${FESTIZE_BASE_URL}/posters/${sampleProgramId}/url?template=blr5e20t6ln6633`, "GET /url?template=blr5e20t6ln6633");
  await safeFetch(`${FESTIZE_BASE_URL}/posters/${sampleProgramId}/url?templateId=blr5e20t6ln6633`, "GET /url?templateId=blr5e20t6ln6633");

  // 3. Testing candidate template discovery endpoints
  const candidateEndpoints = [
    "/poster-templates",
    "/poster_templates",
    "/posters/templates",
    "/templates/posters",
    "/results/posters",
    "/settings",
    "/meta",
    "/info",
    `/posters/${sampleProgramId}/templates`,
    `/posters/${sampleProgramId}`,
    `/results/${sampleProgramId}`,
    `/results/${sampleProgramId}/poster`,
    `/results/${sampleProgramId}/posters`,
  ];

  for (const ep of candidateEndpoints) {
    await safeFetch(`${FESTIZE_BASE_URL}${ep}`, `GET ${ep}`);
  }
}

runDeepAudit().catch(console.error);
