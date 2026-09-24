const path = require('path');
const fs = require('fs');

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const envPath = path.resolve(__dirname, '../.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const canonicalTeams = [
  { name: 'NABLAX', participating_zones: ['HI_ZONE_CAMPUS', 'D_ZONE', 'P_ZONE'] },
  { name: 'MATRIX', participating_zones: ['HI_ZONE_CAMPUS', 'D_ZONE', 'P_ZONE'] },
  { name: 'SCALARX', participating_zones: ['HI_ZONE_CAMPUS', 'D_ZONE', 'P_ZONE'] },
  { name: 'DECIPHY', participating_zones: ['HI_ZONE_INTER'] },
  { name: 'AXIOPHY', participating_zones: ['HI_ZONE_INTER'] },
  { name: 'RADIPHY', participating_zones: ['HI_ZONE_INTER'] },
  { name: 'NOMOPHY', participating_zones: ['D_ZONE'] },
  { name: 'LOGIPHY', participating_zones: ['D_ZONE'] },
  { name: 'METRIPHY', participating_zones: ['D_ZONE'] },
];

async function fix() {
  console.log("Updating team participating_zones in database...");
  for (const t of canonicalTeams) {
    const { error } = await supabase
      .from('teams')
      .update({ participating_zones: t.participating_zones })
      .ilike('name', t.name);
    if (error) {
      console.error(`Error updating ${t.name}:`, error);
    } else {
      console.log(`✓ Updated ${t.name} ->`, t.participating_zones);
    }
  }
}

fix();
