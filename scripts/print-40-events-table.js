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
  const [{ data: events }, { data: cands }, { data: teams }] = await Promise.all([
    supabase.from('events').select('*'),
    supabase.from('event_candidates').select('*'),
    supabase.from('teams').select('*')
  ]);

  const { calculateLivePreviewPointsMap } = await import('../src/lib/pointCalculator');

  const pubEvents = events.filter(e => (e.status === 'PUBLISHED' || e.publication_status === 'published') && e.status !== 'staged' && e.publication_status !== 'staged');

  console.log('| # | Event Name | Type | SCALARX | NABLAX | MATRIX |');
  console.log('|---|---|---|---|---|---|');

  let totS = 0, totN = 0, totM = 0;
  pubEvents.forEach((ev, i) => {
    const res = calculateLivePreviewPointsMap([ev], cands || [], teams || [], 'overall').pointMap;
    const s = res['scalarx'] || 0;
    const n = res['nablax'] || 0;
    const m = res['matrix'] || 0;
    totS += s; totN += n; totM += m;
    console.log(`| ${i+1} | ${ev.name} | ${ev.event_type} | ${s} | ${n} | ${m} |`);
  });

  console.log(`| TOTAL | | | **${totS}** | **${totN}** | **${totM}** |`);
}

run();
