export const dynamic = "force-dynamic";

import {
  fetchEvents,
  fetchTeams,
  fetchCandidates,
  fetchRegistrations,
  fetchPrizeClaims,
} from "@/lib/supabaseData";
import { AdminConsoleClient } from "./AdminConsoleClient";

export default async function AdminConsolePage() {
  const [evtData, teamData, candData, regData, claimData] = await Promise.all([
    fetchEvents(),
    fetchTeams(),
    fetchCandidates(),
    fetchRegistrations(),
    fetchPrizeClaims(),
  ]);

  return (
    <AdminConsoleClient
      initialEvents={evtData}
      initialTeams={teamData}
      initialCandidates={candData}
      initialRegistrations={regData}
      initialPrizeClaims={claimData}
    />
  );
}
