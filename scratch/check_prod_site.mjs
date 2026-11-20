process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

async function checkProd() {
  const res = await fetch("https://www.cognizium.in/gallery");
  console.log("Status:", res.status);
  const text = await res.text();
  console.log("HTML length:", text.length);

  // Search for supabase project IDs
  const supabaseMatches = text.match(/https:\/\/[a-z0-9]+\.supabase\.co/g);
  console.log("Supabase URLs in HTML:", Array.from(new Set(supabaseMatches || [])));

  // Search for festival_media image URLs
  const imgMatches = text.match(/https:\/\/[^"'\s]+\/festival_media\/[^"'\s]+/g);
  console.log("Festival media image URLs found:", Array.from(new Set(imgMatches || [])));
}

checkProd();
