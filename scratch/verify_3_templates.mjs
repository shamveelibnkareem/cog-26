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

const FEST_ID = "cfxp46bzgklw7rd";
const FESTIZE_BASE_URL = `https://api.festize.com/api/v1/fests/${FEST_ID}`;
const sampleProgramId = "5cq5cb1weirh7db";

const templates = [
  { id: "blr5e20t6ln6633", name: "Copy of Starter Result Poster" },
  { id: "nv5hpl1usp070p0", name: "Result poster" },
  { id: "lggbd6eird8hbq4", name: "Starter Result Poster" }
];

async function testTemplates() {
  console.log("=== Testing All 3 Templates for Program:", sampleProgramId, "===");

  for (const t of templates) {
    console.log(`\n--- Template: ${t.name} (${t.id}) ---`);

    // Test parameter: template
    const urlWithTemplate = `${FESTIZE_BASE_URL}/posters/${sampleProgramId}/url?template=${t.id}`;
    const resTemplate = await fetch(urlWithTemplate, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }
    });
    console.log(`GET /url?template=${t.id} -> Status:`, resTemplate.status);
    const jsonTemplate = await resTemplate.json();
    console.log("Response:", JSON.stringify(jsonTemplate, null, 2));

    // If URL returned, test fetching the poster image binary!
    if (jsonTemplate?.url) {
      const fullImageUrl = jsonTemplate.url.startsWith("http")
        ? jsonTemplate.url
        : `https://api.festize.com${jsonTemplate.url}`;

      const imgRes = await fetch(fullImageUrl, {
        headers: { Authorization: `Bearer ${apiKey}` }
      });
      console.log(`Poster Binary Fetch -> Status:`, imgRes.status, `Content-Type:`, imgRes.headers.get("content-type"), `Content-Length:`, imgRes.headers.get("content-length"));
    }

    // Also test parameter: templateId
    const urlWithTemplateId = `${FESTIZE_BASE_URL}/posters/${sampleProgramId}/url?templateId=${t.id}`;
    const resTemplateId = await fetch(urlWithTemplateId, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }
    });
    const jsonTemplateId = await resTemplateId.json();
    console.log(`GET /url?templateId=${t.id} -> templateId returned:`, jsonTemplateId?.templateId, "url:", jsonTemplateId?.url?.slice(0, 80));
  }
}

testTemplates().catch(console.error);
