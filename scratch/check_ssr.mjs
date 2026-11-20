async function main() {
  const res = await fetch("http://localhost:3000/");
  const html = await res.text();
  console.log("Status:", res.status);
  console.log("HTML length:", html.length);
  console.log("Includes 'latest-results':", html.includes("latest-results"));
  console.log("Includes 'leaderboard':", html.includes("leaderboard"));
  console.log("Includes 'FESTIVAL UPDATES':", html.includes("FESTIVAL UPDATES"));
  console.log("Includes 'Latest Results':", html.includes("Latest Results"));
  console.log("Includes 'Explore Full Results':", html.includes("Explore Full Results"));
  console.log("Includes 'href=\"/result\"':", html.includes('href="/result"'));
  
  // Find position of latest-results relative to leaderboard
  const idxLR = html.indexOf("latest-results");
  const idxLB = html.indexOf("leaderboard");
  console.log("Position latest-results:", idxLR, "Position leaderboard:", idxLB, "Is before:", idxLR < idxLB);
}
main();
