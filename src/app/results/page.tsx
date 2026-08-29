export const dynamic = "force-dynamic";

import { fetchPublishedEvents, fetchPublishedRegistrations } from "@/lib/supabaseData";
import { ResultsClient } from "./ResultsClient";

export default async function ResultsPage() {
  const [evtData, candData] = await Promise.all([
    fetchPublishedEvents(),
    fetchPublishedRegistrations(),
  ]);

  const publishedEvents = evtData.filter(
    (evt) => evt.status === "PUBLISHED" || evt.publication_status === "published"
  );

  return <ResultsClient initialEvents={publishedEvents} initialCandidates={candData} />;
}
