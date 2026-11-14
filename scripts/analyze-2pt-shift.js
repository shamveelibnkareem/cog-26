const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const envPath = path.resolve('.env.local');
const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
for (const line of lines) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
}

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const [{ data: events }, { data: cands }] = await Promise.all([
    supabase.from('events').select('*'),
    supabase.from('event_candidates').select('*')
  ]);
  const pubEvents = events.filter(e => (e.status === 'PUBLISHED' || e.publication_status === 'published') && e.status !== 'staged' && e.publication_status !== 'staged');
  const pubEventIds = new Set(pubEvents.map(e => e.id));
  const eventMap = Object.fromEntries(pubEvents.map(e => [e.id, e]));

  console.log("=== EXAMINING ALL WAYS A 2-POINT SHIFT OCCURS ===");

  // Check 1: A candidate with 2 points on MATRIX credited to NABLAX
  const matrix2PtCands = cands.filter(c => pubEventIds.has(c.event_id) && c.team_name?.toUpperCase() === 'MATRIX' && c.points_awarded === 2);
  console.log("\n1. Matrix candidates with exactly 2 points:");
  matrix2PtCands.forEach(c => {
    console.log(`   - "${c.candidate_name}" in "${eventMap[c.event_id]?.name}" (${c.chest_number})`);
  });

  // Check 2: A 2-point difference in rank position between Matrix and Nablax
  // e.g. Rank 2 (5 pts) vs Rank 3 (3 pts) or Rank 3 (4 pts) vs Rank 3 (2 pts)
  console.log("\n2. Events where Matrix points - 2 = something and Nablax points + 2 = something:");
  // Let's inspect events where Matrix scored points and Nablax scored points
  for (const ev of pubEvents) {
    const evCands = cands.filter(c => c.event_id === ev.id && c.points_awarded > 0);
    const mtx = evCands.filter(c => c.team_name?.toUpperCase() === 'MATRIX');
    const nbl = evCands.filter(c => c.team_name?.toUpperCase() === 'NABLAX');
    const mPts = mtx.reduce((s, c) => s + c.points_awarded, 0);
    const nPts = nbl.reduce((s, c) => s + c.points_awarded, 0);

    // If mPts >= 2
    if (mPts >= 2 && (mPts - nPts === 2 || nPts - mPts === 2 || mtx.some(c => c.points_awarded === 2))) {
      console.log(`   Event "${ev.name}": Matrix has ${mPts} pts, Nablax has ${nPts} pts`);
    }
  }
}

run();
