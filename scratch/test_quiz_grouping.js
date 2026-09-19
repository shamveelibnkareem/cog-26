process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const fs = require('fs');

const { fetchRegistrations, fetchCandidates, fetchEvents } = require('../src/lib/supabaseData');

async function test() {
  const events = await fetchEvents();
  const quiz = events.find(e => e.name.toLowerCase().includes('quiz'));
  console.log('Quiz event:', quiz?.id, quiz?.name, 'group_size:', quiz?.group_size);

  const regs = await fetchRegistrations();
  const quizRegs = regs.filter(r => r.event_id === quiz.id);

  console.log('Quiz registrations count:', quizRegs.length);
  quizRegs.forEach(r => {
    console.log({
      id: r.id,
      candidate_name: r.candidate_name,
      chest_number: r.chest_number,
      team_name: r.team_name,
      created_at: r.created_at,
      secret_code: r.secret_code,
      checkin_status: r.checkin_status
    });
  });

  const sortedEnrolled = [...quizRegs].sort((a, b) => {
    const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (tA !== tB) return tA - tB;
    return (a.chest_number || a.id || "").localeCompare(b.chest_number || b.id || "");
  });

  console.log('\nSorted Enrolled for NABLAX:');
  sortedEnrolled.filter(r => (r.team_name || '').toUpperCase().includes('NABLAX')).forEach(r => {
    console.log(r.candidate_name, r.chest_number, r.created_at, r.secret_code);
  });
}

test();
