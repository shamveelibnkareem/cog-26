export const dynamic = "force-dynamic";

import { fetchEvents, fetchPublishedRegistrations } from "@/lib/supabaseData";
import { ResultsClient } from "./ResultsClient";

export default async function ResultsPage() {
  const [evtData, candData] = await Promise.all([
    fetchEvents(),
    fetchPublishedRegistrations(),
  ]);

  const publishedEvents = evtData.filter(
    (evt) => evt.publication_status === "published" || evt.status === "PUBLISHED"
  );

  return <ResultsClient initialEvents={publishedEvents} initialCandidates={candData} />;
}
