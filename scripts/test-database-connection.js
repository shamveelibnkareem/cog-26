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
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('================ SUPABASE CONNECTIVITY AUDIT ================');
console.log('Supabase URL:', supabaseUrl);
console.log('Anon Key Present:', Boolean(anonKey));
console.log('Service Role Key Present:', Boolean(serviceRoleKey));

if (!supabaseUrl || !anonKey) {
  console.error('[FATAL] Missing Supabase URL or Anon Key!');
  process.exit(1);
}

const anonClient = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false }
});

const adminClient = serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false }
}) : null;

const tables = [
  'events',
  'teams',
  'candidates',
  'event_candidates',
  'prize_claims',
  'system_settings',
  'profiles'
];

async function runAudit() {
  console.log('\n--- 1. TESTING TABLE READ ACCESS (ANON CLIENT) ---');
  for (const table of tables) {
    try {
      const { data, count, error } = await anonClient
        .from(table)
        .select('*', { count: 'exact', head: false })
        .limit(3);

      if (error) {
        console.log(`❌ [${table}]: Error ->`, error.message, `(Code: ${error.code || 'N/A'})`);
      } else {
        const total = typeof count === 'number' ? count : (data ? data.length : 0);
        console.log(`✅ [${table}]: Connected successfully! (Total rows: ${total}, Sample size: ${data ? data.length : 0})`);
      }
    } catch (err) {
      console.log(`❌ [${table}]: Exception ->`, err.message);
    }
  }

  if (adminClient) {
    console.log('\n--- 2. TESTING SERVICE ROLE ADMIN ACCESS ---');
    for (const table of tables) {
      try {
        const { count, error } = await adminClient
          .from(table)
          .select('*', { count: 'exact', head: true });

        if (error) {
          console.log(`❌ [${table}]: Admin Error ->`, error.message);
        } else {
          console.log(`✅ [${table}]: Admin Access OK (Total rows: ${count})`);
        }
      } catch (err) {
        console.log(`❌ [${table}]: Admin Exception ->`, err.message);
      }
    }

    console.log('\n--- 3. TESTING READ/WRITE INTEGRITY CYCLE (system_settings) ---');
    try {
      const testKey = '__diagnostic_health_check__';
      const testValue = JSON.stringify({ timestamp: new Date().toISOString(), status: 'healthy' });

      // Upsert
      const { error: upsertErr } = await adminClient
        .from('system_settings')
        .upsert({
          setting_key: testKey,
          setting_value: testValue,
          updated_at: new Date().toISOString()
        });

      if (upsertErr) {
        console.log('❌ Upsert test failed:', upsertErr.message);
      } else {
        console.log('✅ Upsert test passed (wrote test record)');

        // Read back
        const { data: readBack, error: readErr } = await anonClient
          .from('system_settings')
          .select('*')
          .eq('setting_key', testKey)
          .maybeSingle();

        if (readErr || !readBack) {
          console.log('❌ Read back test failed:', readErr ? readErr.message : 'Record not found');
        } else {
          console.log('✅ Read back test passed (Anon client read test record)');
        }

        // Clean up
        const { error: deleteErr } = await adminClient
          .from('system_settings')
          .delete()
          .eq('setting_key', testKey);

        if (deleteErr) {
          console.log('⚠️ Cleanup warning:', deleteErr.message);
        } else {
          console.log('✅ Cleanup test passed (test record deleted safely)');
        }
      }
    } catch (cycleErr) {
      console.log('❌ Write/Read cycle exception:', cycleErr.message);
    }
  }

  console.log('\n--- 4. TESTING REALTIME WEBSOCKET SUBSCRIPTION ---');
  await new Promise((resolve) => {
    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        console.log('⚠️ Realtime subscription timed out after 5000ms (WebSocket might be restricted or slow)');
        resolve();
      }
    }, 5000);

    try {
      const channel = anonClient.channel('diagnostic_test_channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'system_settings' }, () => {})
        .subscribe((status) => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeout);
            if (status === 'SUBSCRIBED') {
              console.log('✅ Realtime WebSocket connected and SUBSCRIBED successfully!');
            } else {
              console.log(`ℹ️ Realtime channel status: ${status}`);
            }
            anonClient.removeChannel(channel).then(() => resolve());
          }
        });
    } catch (wsErr) {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        console.log('❌ Realtime exception:', wsErr.message);
        resolve();
      }
    }
  });

  console.log('\n================ AUDIT COMPLETED ================');
  process.exit(0);
}

runAudit();
