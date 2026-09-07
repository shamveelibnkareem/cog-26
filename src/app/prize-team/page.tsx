"use client";

import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { PrizePanel } from "@/components/prize/PrizePanel";
import { Gift } from "lucide-react";

export default function PrizeTeamPortalPage() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
      <IsolatedOfficialHeader
        portalTitle="Prize Distribution Operations"
        roleBadge="Prize Team Portal"
        badgeColor="amber"
        icon={Gift}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full font-sans">
        <PrizePanel showTitleHeader={true} />
      </main>
    </div>
  );
}
