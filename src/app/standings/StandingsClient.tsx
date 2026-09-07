"use client";

import { Navbar } from "@/components/layout/Navbar";
import { LiveStandings } from "@/components/standings/LiveStandings";
import { Team } from "@/lib/types";

interface StandingsClientProps {
  initialTeams: Team[];
}

export function StandingsClient({ initialTeams }: StandingsClientProps) {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex-1 w-full space-y-8">
        <LiveStandings initialTeams={initialTeams} showTitleHeader={true} />
      </main>
    </div>
  );
}
