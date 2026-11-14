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
  const eventById = Object.fromEntries(pubEvents.map(e => [e.id, e]));

  const twoPtCands = cands.filter(c => pubEventIds.has(c.event_id) && c.points_awarded === 2);
  console.log('ALL CANDIDATES WITH EXACTLY 2 POINTS:');
  twoPtCands.forEach(c => {
    const ev = eventById[c.event_id];
    console.log(`Event: "${ev.name}" | Cand: ${c.candidate_name} | Team: ${c.team_name} | Chest: ${c.chest_number} | Rank: ${c.rank} | Grade: ${c.grade}`);
  });
}

run();
