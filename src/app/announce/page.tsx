export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { AnnounceAuthScreen } from "@/components/announce/AnnounceAuthScreen";
import { AnnounceClient } from "./AnnounceClient";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Stage Announcer Console | Cognizium '26",
  description: "Official stage announcer portal for reading out published competition results and winners.",
};

export default async function AnnouncePage() {
  const cookieStore = await cookies();
  const isAuth = cookieStore.get("cog_announce_session")?.value === "authenticated";

  // If not authenticated via cookie, display strict password protection screen
  if (!isAuth) {
    return <AnnounceAuthScreen />;
  }

  // Fetch all events and candidate registrations
  const [allEvents, allCandidates] = await Promise.all([
    fetchEvents(),
    fetchRegistrations(),
  ]);

  // Filter strictly to events where status = 'PUBLISHED'
  const publishedEvents = allEvents.filter(
    (e) =>
      e.status?.toUpperCase() === "PUBLISHED" ||
      e.publication_status?.toLowerCase() === "published"
  );

  return (
    <AnnounceClient
      initialEvents={publishedEvents}
      initialCandidates={allCandidates}
    />
  );
}
