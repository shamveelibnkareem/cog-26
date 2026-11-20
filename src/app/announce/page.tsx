export const dynamic = "force-dynamic";

import { AnnounceAuthScreen } from "@/components/announce/AnnounceAuthScreen";
import { checkAnnounceSessionAction } from "@/app/actions/announceActions";
import { AnnounceClient } from "./AnnounceClient";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Stage Announcer Console | Cognizium '26",
  description: "Official stage announcer portal for Cognizium 2026 Zarrah Horizon.",
};

export default async function AnnouncePage() {
  const isAuth = await checkAnnounceSessionAction();

  // If not authenticated via cookie, display strict password protection screen
  if (!isAuth) {
    return <AnnounceAuthScreen />;
  }

  return <AnnounceClient />;
}
