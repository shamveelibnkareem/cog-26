export const dynamic = "force-dynamic";

import { fetchTeams, fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { ZoneDeskClient } from "./ZoneDeskClient";

export default async function AdminZoneDeskPage() {
  const [teams, events, registrations] = await Promise.all([
    fetchTeams(),
    fetchEvents(),
    fetchRegistrations(),
  ]);

  return (
    <ZoneDeskClient
      initialTeams={teams}
      initialEvents={events}
      initialRegistrations={registrations}
    />
  );
}
