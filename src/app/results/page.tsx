export const dynamic = "force-dynamic";

import { fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { ResultsClient } from "./ResultsClient";

export default async function ResultsPage() {
  const [evtData, candData] = await Promise.all([
    fetchEvents(),
    fetchRegistrations(),
  ]);

  return <ResultsClient initialEvents={evtData} initialCandidates={candData} />;
}
