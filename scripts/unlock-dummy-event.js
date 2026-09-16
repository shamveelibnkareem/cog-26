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
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('[FATAL] Missing Supabase URL or Service Role Key');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  console.log('=== Unlocking & Resetting "dummy" Event ===');

  // 1. Locate the 'dummy' event
  const { data: eventsList, error: eventErr } = await supabase
    .from('events')
    .select('*')
    .ilike('name', 'dummy');

  if (eventErr || !eventsList || eventsList.length === 0) {
    console.error('Could not find event "dummy":', eventErr);
    process.exit(1);
  }

  const dummyEvent = eventsList[0];
  const eventId = dummyEvent.id;
  console.log(`Found "dummy" event with ID: ${eventId}`);

  // 2. Reset status on events table to 'pending'
  const { error: evtUpdateErr } = await supabase
    .from('events')
    .update({ status: 'pending' })
    .eq('id', eventId);

  if (evtUpdateErr) {
    console.warn('Warning updating events table:', evtUpdateErr);
  } else {
    console.log('Reset status on events table to "pending".');
  }

  // 3. Clear attendance lock and score records in system_settings
  const settingKeysToDelete = [
    `attendance_finalized_${eventId}`,
    `attendance_locked_${eventId}`,
    `judge_scores_${eventId}`,
    `locked_judges_${eventId}`,
    `judge_status_${eventId}`,
  ];

  for (const key of settingKeysToDelete) {
    const { error: delErr } = await supabase
      .from('system_settings')
      .delete()
      .eq('setting_key', key);

    if (delErr) {
      console.warn(`Could not delete ${key}:`, delErr);
    } else {
      console.log(`Deleted system_settings key: ${key}`);
    }
  }

  // 4. Reset all candidates linked to the 'dummy' event
  const resetCandidatePayload = {
    status: 'pending',
    checkin_status: 'pending',
    checked_in_at: null,
    secret_code: null,
    raw_judge_score: null,
    marks_out_of_100: null,
    avg_score: null,
    points_awarded: 0,
    grade: null,
    grade_points: 0,
    position_points: 0,
    total_calculated_points: 0,
    rank: null,
    admin_override_score: null,
  };

  const { data: updatedCands, error: candsUpdateErr } = await supabase
    .from('event_candidates')
    .update(resetCandidatePayload)
    .eq('event_id', eventId)
    .select('id, candidate_name, chest_number, team_name, status, checkin_status, secret_code, checked_in_at');

  if (candsUpdateErr) {
    console.error('Error resetting event_candidates:', candsUpdateErr);
    process.exit(1);
  } else {
    console.log(`Successfully reset ${updatedCands?.length || 0} candidate(s) for "dummy" event:`);
    console.log(JSON.stringify(updatedCands, null, 2));
  }

  // 5. Broadcast real-time unlock message across all panels
  try {
    const invigilatorChannel = supabase.channel(`invigilator-sync-${eventId}`);
    await invigilatorChannel.send({
      type: 'broadcast',
      event: 'attendance_finalized',
      payload: {
        eventId,
        finalized: false,
        finalized_at: null,
        absent_candidate_ids: [],
      },
    });
    supabase.removeChannel(invigilatorChannel);

    const judgeChannel = supabase.channel(`judge-attendance-sync-${eventId}`);
    await judgeChannel.send({
      type: 'broadcast',
      event: 'attendance_finalized',
      payload: {
        eventId,
        finalized: false,
        finalized_at: null,
        absent_candidate_ids: [],
      },
    });
    supabase.removeChannel(judgeChannel);
    console.log('Dispatched real-time unlock broadcasts on invigilator and judge channels.');
  } catch (bcErr) {
    console.warn('Non-fatal broadcast warning:', bcErr);
  }

  console.log('\n[SUCCESS] "dummy" competition is now completely unlocked and ready for QR/Manual check-in testing!');
}

main().catch(console.error);
