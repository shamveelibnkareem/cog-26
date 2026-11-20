async function checkRoutes() {
  const routes = ["/gallery", "/media", "/"];
  for (const r of routes) {
    try {
      console.log(`Checking http://localhost:3005${r} ...`);
      const res = await fetch(`http://localhost:3005${r}`);
      console.log(`Status for ${r}: ${res.status}`);
      const text = await res.text();
      console.log(`Length for ${r}: ${text.length}`);
      if (res.status === 200) {
        console.log(`✓ ${r} returned 200 OK!`);
      } else {
        console.error(`✗ ${r} returned status ${res.status}`);
      }
    } catch (err) {
      console.error(`Error requesting ${r}:`, err.message);
    }
  }
}

checkRoutes();
