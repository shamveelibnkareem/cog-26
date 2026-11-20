"use client";

import { Navbar } from "@/components/layout/Navbar";
import { LiveStandings } from "@/components/standings/LiveStandings";

export function StandingsClient() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#B4D3D9] selection:text-black">
      <Navbar />

      <main className="flex-1 w-full flex items-center justify-center p-4 sm:p-6 md:p-8 font-sans">
        <LiveStandings showTitleHeader={true} />
      </main>
    </div>
  );
}
