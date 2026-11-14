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

  const evMap = {};
  for (const c of cands) {
    if (!pubEventIds.has(c.event_id)) continue;
    if (!evMap[c.event_id]) {
      const ev = eventById[c.event_id];
      evMap[c.event_id] = { name: ev.name, type: ev.event_type, isGroup: ev.is_group_event, MATRIX: [], NABLAX: [], SCALARX: [] };
    }
    const t = c.team_name?.toUpperCase();
    if (evMap[c.event_id][t]) {
      evMap[c.event_id][t].push(c);
    }
  }

  console.log("=== ALL EVENTS WITH RANK 3 OR 2 PTS INVOLVING MATRIX OR NABLAX ===");
  for (const [id, ev] of Object.entries(evMap)) {
    const mActive = ev.MATRIX.filter(c => c.points_awarded > 0 || c.rank || c.grade);
    const nActive = ev.NABLAX.filter(c => c.points_awarded > 0 || c.rank || c.grade);
    const sActive = ev.SCALARX.filter(c => c.points_awarded > 0 || c.rank || c.grade);

    const hasRank3Or2 = [...mActive, ...nActive].some(c => c.rank === 3 || c.points_awarded === 2);
    if (hasRank3Or2) {
      console.log(`\nEvent: "${ev.name}" (${ev.type}, Group=${ev.isGroup})`);
      console.log('  MATRIX:', mActive.map(c => `${c.candidate_name}: pts=${c.points_awarded}, rk=${c.rank}, gr=${c.grade}, sc=${c.avg_score}`).join(' | ') || 'None');
      console.log('  NABLAX:', nActive.map(c => `${c.candidate_name}: pts=${c.points_awarded}, rk=${c.rank}, gr=${c.grade}, sc=${c.avg_score}`).join(' | ') || 'None');
      console.log('  SCALARX:', sActive.map(c => `${c.candidate_name}: pts=${c.points_awarded}, rk=${c.rank}, gr=${c.grade}, sc=${c.avg_score}`).join(' | ') || 'None');
    }
  }
}

run();
