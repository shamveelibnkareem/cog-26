import type { Metadata } from "next";
import { fetchTeams } from "@/lib/supabaseData";
import { StandingsClient } from "./StandingsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Leaderboard | Cognizium 2026",
  description: "Official real-time championship leaderboard for Cognizium 2026",
};

export default async function StandingsPage() {
  const teams = await fetchTeams();

  return <StandingsClient initialTeams={teams} />;
}
