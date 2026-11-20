process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

async function checkProdJs() {
  const res = await fetch("https://www.cognizium.in/gallery");
  const html = await res.text();
  const scriptMatches = html.match(/\/static\/chunks\/[^"'\s]+\.js/g) || [];
  console.log(`Found ${scriptMatches.length} script chunks.`);

  for (const s of scriptMatches.slice(0, 15)) {
    try {
      const sRes = await fetch("https://www.cognizium.in/_next" + s);
      const sText = await sRes.text();
      const m = sText.match(/https:\/\/[a-z0-9]+\.supabase\.co/g);
      if (m) {
        console.log(`Chunk ${s} references:`, Array.from(new Set(m)));
      }
    } catch (e) {
      console.log(`Error reading ${s}:`, e.message);
    }
  }
}

checkProdJs();
