export const dynamic = "force-dynamic";

import { fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { EventScoringClient } from "./EventScoringClient";

export default async function EventScoringPage({ params }: { params: Promise<{ eventId: string }> }) {
  const resolvedParams = await params;
  const eventId = resolvedParams.eventId;

  const [evts, regs] = await Promise.all([
    fetchEvents(),
    fetchRegistrations(),
  ]);

  const foundEvt = evts.find((e) => e.id === eventId) || evts[0] || null;
  const foundCands = regs.filter((ec) => ec.event_id === eventId);

  return (
    <EventScoringClient
      eventId={eventId}
      initialEvent={foundEvt}
      initialEventCandidates={foundCands}
    />
  );
}
