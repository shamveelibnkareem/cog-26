const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Read environment variables from .env.local
const envPath = path.resolve(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('[FATAL] Missing Supabase URL or Service Role Key in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  console.log('=== Scaffolding "dummy" Test Competition ===');

  // 1. Inspect existing events to check available columns
  const { data: sampleList, error: sampleErr } = await supabase
    .from('events')
    .select('*')
    .limit(1);

  if (sampleErr) {
    console.error('Error querying events table:', sampleErr);
    process.exit(1);
  }

  const sampleEvent = sampleList && sampleList.length > 0 ? sampleList[0] : {};
  console.log('Detected existing table columns:', Object.keys(sampleEvent));

  const hasParticipatingZones = 'participating_zones' in sampleEvent;
  const hasIsGroupEvent = 'is_group_event' in sampleEvent;
  const hasGroupSize = 'group_size' in sampleEvent;
  const hasPublicationStatus = 'publication_status' in sampleEvent;

  // 2. Check if 'dummy' already exists
  const { data: existing, error: existErr } = await supabase
    .from('events')
    .select('*')
    .ilike('name', 'dummy');

  if (existErr) {
    console.error('Error checking existing event:', existErr);
    process.exit(1);
  }

  const eventPayload = {
    name: 'dummy',
    category: 'Stage',
    bucket: 'HI_ZONE_CAMPUS',
    venue: 'Main Stage',
    scheduled_time: new Date().toISOString(),
    max_judges: 1,
    status: 'live',
    event_type: 'Individual',
    max_per_team: 2,
    enrolled_count: 0,
  };

  if (hasParticipatingZones) {
    eventPayload.participating_zones = ['HI_ZONE_CAMPUS'];
  }
  if (hasIsGroupEvent) {
    eventPayload.is_group_event = false;
  }
  if (hasGroupSize) {
    eventPayload.group_size = 1;
  }
  if (hasPublicationStatus) {
    eventPayload.publication_status = 'submitted';
  }

  let resultEvent = null;

  if (existing && existing.length > 0) {
    const existingId = existing[0].id;
    console.log(`Found existing event 'dummy' with ID: ${existingId}. Updating...`);
    const { data: updated, error: updateErr } = await supabase
      .from('events')
      .update(eventPayload)
      .eq('id', existingId)
      .select('*')
      .single();

    if (updateErr) {
      console.error('Error updating event:', updateErr);
      process.exit(1);
    }
    resultEvent = updated;
    console.log('Successfully updated event "dummy"!');
  } else {
    console.log('Inserting new event "dummy"...');
    const { data: inserted, error: insertErr } = await supabase
      .from('events')
      .insert([eventPayload])
      .select('*')
      .single();

    if (insertErr) {
      console.error('Error inserting event:', insertErr);
      process.exit(1);
    }
    resultEvent = inserted;
    console.log('Successfully inserted event "dummy"!');
  }

  console.log('\n--- Event Record Details ---');
  console.log('ID:', resultEvent.id);
  console.log('Name:', resultEvent.name);
  console.log('Category:', resultEvent.category);
  console.log('Bucket / Zone:', resultEvent.bucket);
  console.log('Event Type:', resultEvent.event_type);
  console.log('Status:', resultEvent.status);
  console.log('Publication Status:', resultEvent.publication_status);
  console.log('Venue:', resultEvent.venue);
  console.log('Max Judges:', resultEvent.max_judges);
  console.log('Participating Zones:', resultEvent.participating_zones || ['HI_ZONE_CAMPUS']);

  // Also check if any candidates from NABLAX, MATRIX, or SCALARX should be enrolled for immediate test scoring
  const { data: campusCands } = await supabase
    .from('candidates')
    .select('id, name, chest_number, team_name, team_color')
    .limit(5);

  console.log('\nAvailable sample candidates for test registration:', campusCands?.map(c => `${c.name} [${c.chest_number}] (${c.team_name})`));
  console.log('\n[SUCCESS] Competition "dummy" is now available across Admin, Invigilator, and Results publishing workflows.');
}

main().catch(console.error);
