"use client";

import { Navbar } from "@/components/layout/Navbar";
import { LiveStandings } from "@/components/standings/LiveStandings";

export function StandingsClient() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8 md:py-12 font-sans space-y-8">
        <LiveStandings showTitleHeader={true} />
      </main>
    </div>
  );
}
