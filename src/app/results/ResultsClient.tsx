"use client";

import { Navbar } from "@/components/layout/Navbar";
import { Activity, Clock } from "lucide-react";

export function ResultsClient() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#B4D3D9] selection:text-black">
      <Navbar />

      <main className="flex-1 w-full flex items-center justify-center p-4 sm:p-6 md:p-8 font-sans">
        {/* Compact Status Card */}
        <div className="w-[92%] sm:w-full max-w-[460px] mx-auto bg-zinc-950/90 border border-zinc-800/80 rounded-2xl p-6 sm:p-8 text-center space-y-4 relative overflow-hidden shadow-2xl">
          {/* Subtle ambient lighting */}
          <div className="absolute top-0 right-0 w-44 h-44 bg-gradient-to-bl from-[#B4D3D9]/10 via-[#9B8EC7]/5 to-transparent rounded-bl-full pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-36 h-36 bg-gradient-to-tr from-[#B4D3D9]/5 to-transparent rounded-tr-full pointer-events-none" />

          {/* Compact Icon & Badge */}
          <div className="relative z-10 flex flex-col items-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[#B4D3D9] shadow-inner shadow-[#B4D3D9]/10">
              <Clock className="w-6 h-6 text-[#B4D3D9]" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B4D3D9]/10 border border-[#B4D3D9]/30 text-[#B4D3D9] text-[0.6875rem] font-mono uppercase tracking-wider font-bold">
              <Activity className="w-3 h-3 text-[#B4D3D9]" />
              <span>Cognizium 2026 • Official Competition Portal</span>
            </div>
          </div>

          {/* Heading & Concise Status Text */}
          <div className="space-y-2 relative z-10">
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white leading-tight">
              OFFICIAL{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#B4D3D9] to-[#9B8EC7]">
                RESULTS
              </span>
            </h1>

            <p className="text-sm sm:text-base text-zinc-200 font-medium leading-relaxed font-sans">
              Official results are currently unavailable.
            </p>

            <p className="text-xs sm:text-sm text-zinc-400 font-mono leading-relaxed">
              Please contact your festival coordinator for assistance.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
