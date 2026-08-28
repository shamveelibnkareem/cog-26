export const dynamic = "force-dynamic";

import { fetchTeams, fetchEvents, fetchRegistrations, fetchCandidates } from "@/lib/supabaseData";
import { ZoneDeskClient } from "./ZoneDeskClient";

export default async function AdminZoneDeskPage() {
  const [teams, events, registrations, candidates] = await Promise.all([
    fetchTeams(),
    fetchEvents(),
    fetchRegistrations(),
    fetchCandidates(),
  ]);

  return (
    <ZoneDeskClient
      initialTeams={teams}
      initialEvents={events}
      initialRegistrations={registrations}
      initialCandidates={candidates}
    />
  );
}
