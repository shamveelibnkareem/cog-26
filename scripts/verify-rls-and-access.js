const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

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
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('================ RLS & WORKFLOW VERIFICATION ================');
console.log('Supabase URL:', supabaseUrl);
console.log('Anon Key Present:', Boolean(anonKey));
console.log('Service Role Key Present:', Boolean(serviceRoleKey));

if (!supabaseUrl || !anonKey || !serviceRoleKey) {
  console.error('[FATAL] Missing Supabase URL or Keys!');
  process.exit(1);
}

const anonClient = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false }
});

const serviceRoleClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false }
});

async function runVerification() {
  let allPassed = true;

  console.log('\n--- 1. Testing Reads (Anon Client) ---');
  // 1a. Candidates Read
  const { data: candsAnon, error: candsAnonErr } = await anonClient
    .from('candidates')
    .select('id, name, chest_number')
    .limit(2);
  if (candsAnonErr) {
    console.log('❌ anonClient read candidates failed:', candsAnonErr.message);
    allPassed = false;
  } else {
    console.log(`✅ anonClient read candidates succeeded (${candsAnon.length} sample rows read)`);
  }

  // 1b. Event Candidates Read
  const { data: ecAnon, error: ecAnonErr } = await anonClient
    .from('event_candidates')
    .select('id, candidate_id, event_id, secret_code')
    .limit(2);
  if (ecAnonErr) {
    console.log('❌ anonClient read event_candidates failed:', ecAnonErr.message);
    allPassed = false;
  } else {
    console.log(`✅ anonClient read event_candidates succeeded (${ecAnon.length} sample rows read)`);
  }

  console.log('\n--- 2. Testing Service Role Reads ---');
  const { count: candsAdminCount, error: candsAdminErr } = await serviceRoleClient
    .from('candidates')
    .select('*', { count: 'exact', head: true });
  if (candsAdminErr) {
    console.log('❌ serviceRole read candidates failed:', candsAdminErr.message);
    allPassed = false;
  } else {
    console.log(`✅ serviceRole read candidates succeeded (total rows: ${candsAdminCount})`);
  }

  const { count: ecAdminCount, error: ecAdminErr } = await serviceRoleClient
    .from('event_candidates')
    .select('*', { count: 'exact', head: true });
  if (ecAdminErr) {
    console.log('❌ serviceRole read event_candidates failed:', ecAdminErr.message);
    allPassed = false;
  } else {
    console.log(`✅ serviceRole read event_candidates succeeded (total rows: ${ecAdminCount})`);
  }

  console.log('\n--- 3. Testing Non-Destructive Mutations (Candidates) ---');
  const testCandId = '00000000-0000-4000-8000-000000000999';
  const testChest = 'TEST999';

  // 3a. Insert via Anon Client
  const { error: candAnonInsertErr } = await anonClient
    .from('candidates')
    .insert([{
      id: testCandId,
      name: 'RLS Verification Candidate',
      chest_number: testChest,
      team_name: 'TEST_TEAM',
      class_grade: 'Test Class'
    }]);

  if (candAnonInsertErr) {
    console.log('❌ anonClient insert candidate error:', candAnonInsertErr.message);
    allPassed = false;
  } else {
    console.log('✅ anonClient insert candidate succeeded');

    // 3b. Update via Anon Client
    const { error: candAnonUpdateErr } = await anonClient
      .from('candidates')
      .update({ class_grade: 'Updated Class' })
      .eq('id', testCandId);

    if (candAnonUpdateErr) {
      console.log('❌ anonClient update candidate error:', candAnonUpdateErr.message);
      allPassed = false;
    } else {
      console.log('✅ anonClient update candidate succeeded');
    }

    // 3c. Delete via Anon Client
    const { error: candAnonDeleteErr } = await anonClient
      .from('candidates')
      .delete()
      .eq('id', testCandId);

    if (candAnonDeleteErr) {
      console.log('❌ anonClient delete candidate error:', candAnonDeleteErr.message);
      allPassed = false;
    } else {
      console.log('✅ anonClient delete candidate succeeded');
    }
  }

  console.log('\n--- 4. Testing Non-Destructive Mutations (Event Candidates) ---');
  const testEcId = '00000000-0000-4000-8000-000000000888';
  // Pick an existing event_id
  const { data: sampleEvents } = await anonClient.from('events').select('id').limit(1);
  const sampleEventId = sampleEvents && sampleEvents[0] ? sampleEvents[0].id : null;

  if (sampleEventId) {
    // 4a. Insert via Anon Client
    const { error: ecAnonInsertErr } = await anonClient
      .from('event_candidates')
      .insert([{
        id: testEcId,
        event_id: sampleEventId,
        candidate_name: 'RLS EC Verification',
        chest_number: 'TEST888',
        team_name: 'TEST_TEAM',
        checkin_status: 'pending'
      }]);

    if (ecAnonInsertErr) {
      console.log('❌ anonClient insert event_candidate error:', ecAnonInsertErr.message);
      allPassed = false;
    } else {
      console.log('✅ anonClient insert event_candidate succeeded');

      // 4b. Update via Anon Client
      const { error: ecAnonUpdateErr } = await anonClient
        .from('event_candidates')
        .update({ checkin_status: 'pending' })
        .eq('id', testEcId);

      if (ecAnonUpdateErr) {
        console.log('❌ anonClient update event_candidate error:', ecAnonUpdateErr.message);
        allPassed = false;
      } else {
        console.log('✅ anonClient update event_candidate succeeded');
      }

      // 4c. Delete via Anon Client
      const { error: ecAnonDeleteErr } = await anonClient
        .from('event_candidates')
        .delete()
        .eq('id', testEcId);

      if (ecAnonDeleteErr) {
        console.log('❌ anonClient delete event_candidate error:', ecAnonDeleteErr.message);
        allPassed = false;
      } else {
        console.log('✅ anonClient delete event_candidate succeeded');
      }
    }
  }

  console.log('\n================ SUMMARY ================');
  if (allPassed) {
    console.log('🎉 ALL ACCESS TESTS COMPLETED SUCCESSFULLY!');
  } else {
    console.log('⚠️ Some tests failed. Please review errors above.');
  }
}

runVerification();
