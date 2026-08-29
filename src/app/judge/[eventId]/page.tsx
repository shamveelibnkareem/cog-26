export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { EventScoringClient } from "./EventScoringClient";

export default async function EventScoringPage({ params }: { params: Promise<{ eventId: string }> }) {
  const resolvedParams = await params;
  const eventId = resolvedParams.eventId;

  const [evts, regs] = await Promise.all([
    fetchEvents(),
    fetchRegistrations(),
  ]);

  const foundEvt = evts.find((e) => e.id === eventId) || null;

  // Route Guard: If event does not exist or is pending (not LIVE or completed/submitted/published), redirect back to judge dashboard
  const isLive = foundEvt?.status === "live";
  const isCompletedOrSubmitted =
    foundEvt?.status === "completed" ||
    foundEvt?.status === "PENDING_ADMIN_APPROVAL" ||
    foundEvt?.status === "PUBLISHED" ||
    foundEvt?.publication_status === "submitted" ||
    foundEvt?.publication_status === "published";

  if (!foundEvt || (!isLive && !isCompletedOrSubmitted)) {
    redirect("/judge");
  }

  const foundCands = regs.filter((ec) => ec.event_id === eventId);

  return (
    <EventScoringClient
      eventId={eventId}
      initialEvent={foundEvt}
      initialEventCandidates={foundCands}
    />
  );
}
