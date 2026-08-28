export const dynamic = "force-dynamic";

import { fetchTeams } from "@/lib/supabaseData";
import { StandingsClient } from "./StandingsClient";

export default async function StandingsPage() {
  const teams = await fetchTeams();

  return <StandingsClient initialTeams={teams} />;
}
