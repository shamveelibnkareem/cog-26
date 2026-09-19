process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { createClient } = require('d:/Documents/cognizium 26/node_modules/@supabase/supabase-js');
const fs = require('fs');

const env = fs.readFileSync('d:/Documents/cognizium 26/.env.local', 'utf-8');
let u = '', k = '';
env.split('\n').forEach(l => {
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) u = l.split('=')[1].trim().replace(/['"]/g, '');
  if (l.startsWith('SUPABASE_SERVICE_ROLE_KEY=')) k = l.split('=')[1].trim().replace(/['"]/g, '');
});

const client = createClient(u, k);

async function run() {
  const { data: evts } = await client.from('events').select('*').ilike('name', '%quiz%');
  const quiz = evts[0];
  console.log('Quiz event:', quiz);

  const { data: enrolledForEvent } = await client.from('event_candidates').select('*').eq('event_id', quiz.id);
  const { data: allCandidates } = await client.from('candidates').select('*');

  console.log('Raw enrolledForEvent:', enrolledForEvent.map(c => ({ name: c.candidate_name, team: c.team_name, created_at: c.created_at, secret_code: c.secret_code })));

  // Current invigilator grouping logic:
  const isGroupEvent = true;
  const groupSize = 2;
  const isRosterEffectivelyFinalized = false;

  const sortedEnrolled = [...enrolledForEvent].sort((a, b) => {
    const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (tA !== tB) return tA - tB;
    return (a.chest_number || a.id || "").localeCompare(b.chest_number || b.id || "");
  });

  const teamMemberCounters = {};

  const groupsMap = sortedEnrolled.reduce((acc, ec) => {
    const cand = allCandidates.find((c) => c.id === ec.candidate_id);
    const team = (cand?.team_name || ec.team_name || "Independent").trim();

    const currentCount = teamMemberCounters[team] || 0;
    const subGroupIndex = Math.floor(currentCount / groupSize) + 1;
    teamMemberCounters[team] = currentCount + 1;

    const createdBy = ec.created_by || cand?.created_by;
    const compositeKey = createdBy
      ? `${team}_${createdBy}_group_${subGroupIndex}`
      : `${team}_group_${subGroupIndex}`;

    if (!acc[compositeKey]) {
      acc[compositeKey] = {
        key: compositeKey,
        teamName: team,
        subGroupIndex,
        teamColor: cand?.team_color,
        members: [],
      };
    }

    const isCheckedIn = ec.checkin_status === "checked_in";
    const isAbsent =
      ec.checkin_status === "absent" ||
      ec.status === "ABSENT" ||
      (isRosterEffectivelyFinalized && !isCheckedIn);

    acc[compositeKey].members.push({
      registration: ec,
      candidate: cand,
      name: cand?.name || ec.candidate_name || "Unknown",
      chestNumber: cand?.chest_number || ec.chest_number || "N/A",
      isCheckedIn,
      isAbsent,
      secretCode: ec.secret_code,
      checkedInAt: ec.checked_in_at,
    });
    return acc;
  }, {});

  console.log('\nResulting groups:');
  Object.values(groupsMap).forEach(g => {
    console.log(`\nGroup key: ${g.key} - Team: ${g.teamName} - SubGroupIndex: ${g.subGroupIndex}`);
    console.log('Members:', g.members.map(m => `${m.name} (${m.chestNumber}) [code: ${m.secretCode}]`));
  });
}

run();
