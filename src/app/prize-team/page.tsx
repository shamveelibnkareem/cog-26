"use client";

import { useState, useEffect } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { PrizeClaim } from "@/lib/types";
import { fetchPrizeClaims, updatePrizeStatus } from "@/lib/supabaseData";
import { Gift, Award, CheckCircle2, Search, Clock, Trophy, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function PrizeTeamPortalPage() {
  const [claims, setClaims] = useState<PrizeClaim[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending" | "Achieved" | "Claimed">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const data = await fetchPrizeClaims();
      setClaims(data);
      setIsLoading(false);
    }
    loadData();
  }, []);

  const filteredClaims = claims.filter((item) => {
    const matchesFilter = statusFilter === "All" || item.status === statusFilter;
    const matchesSearch =
      item.candidate_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.chest_number && item.chest_number.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  const handleUpdateStatus = async (claimId: string, newStatus: "Achieved" | "Claimed") => {
    setClaims((prev) =>
      prev.map((item) =>
        item.id === claimId
          ? { ...item, status: newStatus, updated_at: new Date().toISOString() }
          : item
      )
    );
    await updatePrizeStatus(claimId, newStatus);
    showToast(`Prize status updated to ${newStatus}!`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const totalAchieved = claims.filter((c) => c.status === "Achieved").length;
  const totalClaimed = claims.filter((c) => c.status === "Claimed").length;
  const totalPending = claims.filter((c) => c.status === "Pending").length;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col">
        <IsolatedOfficialHeader
          portalTitle="Prize Distribution Operations"
          roleBadge="Prize Team Portal"
          badgeColor="amber"
          icon={Gift}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-[#86f5f6] animate-spin" />
            <span className="text-xs text-zinc-400 font-mono">Loading Prize Tracker...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <IsolatedOfficialHeader
        portalTitle="Prize Distribution Operations"
        roleBadge="Prize Team Portal"
        badgeColor="amber"
        icon={Gift}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold px-6 py-3 rounded-2xl flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-black" />
          {toastMessage}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-[#86f5f6]/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2">
              <Gift className="w-3.5 h-3.5 text-[#86f5f6]" /> Prize Management Desk
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Participant Prize Tracker
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Track candidate point thresholds, verify physical prize eligibility, and record medal handovers.
            </p>
          </div>
        </div>

        {/* Prize Logistics Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-zinc-950 p-5 rounded-2xl border border-[#86f5f6]/20 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-zinc-400 uppercase font-bold block">Pending Preparation</span>
              <span className="text-2xl font-black font-mono text-[#86f5f6]">{totalPending} Candidates</span>
            </div>
          </div>

          <div className="bg-zinc-950 p-5 rounded-2xl border border-[#f5f8a9]/20 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9]">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-zinc-400 uppercase font-bold block">Prize Achieved</span>
              <span className="text-2xl font-black font-mono text-[#f5f8a9]">{totalAchieved} Ready</span>
            </div>
          </div>

          <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-black border border-zinc-800 flex items-center justify-center text-white">
              <CheckCircle2 className="w-6 h-6 text-[#86f5f6]" />
            </div>
            <div>
              <span className="text-xs text-zinc-400 uppercase font-bold block">Handed Over / Claimed</span>
              <span className="text-2xl font-black font-mono text-white">{totalClaimed} Claimed</span>
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row justify-between gap-4 items-center bg-zinc-950 p-4 rounded-2xl border border-zinc-800">
          {/* Status Tabs */}
          <div className="flex overflow-x-auto w-full md:w-auto gap-2 scrollbar-none">
            {(["All", "Pending", "Achieved", "Claimed"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all",
                  statusFilter === st
                    ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                    : "bg-black text-zinc-300 border border-zinc-800 hover:border-zinc-700"
                )}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search candidate or Chest No..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-black border border-zinc-800 text-white text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-[#86f5f6]/50 font-mono"
            />
          </div>
        </div>

        {/* Candidate Prize List */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden">
          <div className="p-5 border-b border-zinc-900 flex justify-between items-center">
            <h3 className="font-bold text-white text-base">Candidate Physical Prize Roster</h3>
            <span className="text-xs text-zinc-400 font-mono">Total: {filteredClaims.length} Candidates</span>
          </div>

          <div className="divide-y divide-zinc-900">
            {filteredClaims.map((item) => {
              const isClaimed = item.status === "Claimed";
              const isAchieved = item.status === "Achieved";

              return (
                <div key={item.id} className="p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-black transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <h4 className="font-bold text-white text-lg">{item.candidate_name}</h4>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded text-white"
                        style={{ backgroundColor: item.team_color }}
                      >
                        {item.team_name}
                      </span>
                    </div>

                    <div className="text-xs text-zinc-400 flex items-center gap-3 font-mono">
                      <span>Chest No: <strong className="text-white">{item.chest_number}</strong></span>
                      <span>•</span>
                      <span>Total Pts: <strong className="text-[#86f5f6] font-bold">{item.total_points} Pts</strong></span>
                    </div>

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6]">
                        <Award className="w-3.5 h-3.5" /> Tier: {item.prize_tier}
                      </span>
                    </div>
                  </div>

                  {/* Actions & Status Badge */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full md:w-auto justify-end font-mono">
                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
                        isClaimed
                          ? "bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                          : isAchieved
                          ? "bg-[#f5f8a9]/10 text-[#f5f8a9] border border-[#f5f8a9]/30"
                          : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                      )}
                    >
                      Status: {item.status}
                    </span>

                    <div className="flex items-center gap-2">
                      {!isAchieved && !isClaimed && (
                        <button
                          onClick={() => handleUpdateStatus(item.id, "Achieved")}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-black hover:bg-zinc-900 text-white border border-zinc-800 transition-all"
                        >
                          Mark Achieved
                        </button>
                      )}

                      {!isClaimed && (
                        <button
                          onClick={() => handleUpdateStatus(item.id, "Claimed")}
                          className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105"
                        >
                          Mark Claimed
                        </button>
                      )}

                      {isClaimed && (
                        <span className="text-xs text-zinc-400 italic">
                          Handed over at {new Date(item.updated_at || Date.now()).toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
