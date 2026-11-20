import type { Metadata } from "next";
import { StandingsClient } from "./StandingsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Team Standings | Cognizium 2026",
  description: "Official championship team standings and leaderboard for Cognizium 2026 Zarrah Horizon.",
};

export default function StandingsPage() {
  return <StandingsClient />;
}
