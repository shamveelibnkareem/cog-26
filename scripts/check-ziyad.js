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
    supabase.from('event_candidates').select('*').ilike('candidate_name', '%ziyad%')
  ]);
  const eventMap = Object.fromEntries(events.map(e => [e.id, e]));

  const list = cands.map(c => {
    const ev = eventMap[c.event_id];
    return {
      event: ev?.name,
      team: c.team_name,
      chest: c.chest_number,
      code: c.secret_code,
      score: c.avg_score,
      rank: c.rank,
      grade: c.grade,
      pts: c.points_awarded
    };
  });

  console.table(list);
}

run();
