export const dynamic = "force-dynamic";

import {
  fetchEvents,
  fetchTeams,
  fetchCandidates,
  fetchRegistrations,
  fetchPortalLockStatus,
} from "@/lib/supabaseData";
import { ExportsClient } from "./ExportsClient";

export default async function AdminExportsPage() {
  const [events, teams, candidates, registrations, isLocked] = await Promise.all([
    fetchEvents(),
    fetchTeams(),
    fetchCandidates(),
    fetchRegistrations(),
    fetchPortalLockStatus(),
  ]);

  return (
    <ExportsClient
      initialEvents={events}
      initialTeams={teams}
      initialCandidates={candidates}
      initialRegistrations={registrations}
      initialPortalLocked={isLocked}
    />
  );
}
