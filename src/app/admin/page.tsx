export const dynamic = "force-dynamic";

import {
  fetchEvents,
  fetchTeams,
  fetchCandidates,
  fetchRegistrations,
  fetchPrizeClaims,
  fetchPortalLockStatus,
} from "@/lib/supabaseData";
import { fetchStagesAction } from "@/app/actions/stageActions";
import { AdminConsoleClient } from "./AdminConsoleClient";

export default async function AdminConsolePage() {
  const [evtData, teamData, candData, regData, claimData, isLocked, stagesData] = await Promise.all([
    fetchEvents(),
    fetchTeams(),
    fetchCandidates(),
    fetchRegistrations(),
    fetchPrizeClaims(),
    fetchPortalLockStatus(),
    fetchStagesAction(),
  ]);

  return (
    <AdminConsoleClient
      initialEvents={evtData}
      initialTeams={teamData}
      initialCandidates={candData}
      initialRegistrations={regData}
      initialPrizeClaims={claimData}
      initialPortalLocked={isLocked}
      initialStages={stagesData}
    />
  );
}
