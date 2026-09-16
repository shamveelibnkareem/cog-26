const { createClient } = require('@supabase/supabase-js');
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const url = 'https://vsoeijxwqqiilhiwsgdf.supabase.co';
const anonKey = 'sb_publishable_S8SqrnwrIgJa-EheFs6UmA_cdf1Ec8C';
const client = createClient(url, anonKey, { auth: { persistSession: false } });

async function check() {
  const { data, error } = await client
    .from('events')
    .select('id, name, category, bucket, status, event_type, publication_status, venue, max_judges')
    .eq('name', 'dummy');

  if (error) {
    console.error('Error fetching dummy event:', error);
  } else {
    console.log('Successfully fetched dummy event via public anon client:');
    console.log(JSON.stringify(data, null, 2));
  }
}

check();
