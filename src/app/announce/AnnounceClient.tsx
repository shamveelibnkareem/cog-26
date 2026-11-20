"use client";

import { useTransition } from "react";
import {
  Mic,
  Clock,
  LogOut,
  Radio,
} from "lucide-react";
import { logoutAnnounceAction } from "@/app/actions/announceActions";

export function AnnounceClient() {
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAnnounceAction();
      window.location.reload();
    });
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-[#86f5f6] selection:text-black">
      {/* Console Header Bar */}
      <header className="sticky top-0 z-40 bg-zinc-950/90 border-b border-zinc-800 backdrop-blur-md px-4 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
              <Mic className="w-5 h-5 text-[#86f5f6]" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
                <span>Stage Announcer Console</span>
                <span className="text-[0.625rem] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 uppercase font-bold">
                  Paused
                </span>
              </h1>
              <p className="text-[0.6875rem] text-zinc-400 font-mono">
                Cognizium 2026 • Official Stage Operations
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            disabled={isPending}
            className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-mono font-bold flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50 min-h-[40px]"
          >
            <LogOut className="w-4 h-4" />
            <span>{isPending ? "Signing Out..." : "Sign Out"}</span>
          </button>
        </div>
      </header>

      {/* Main Paused State Presentation */}
      <main className="flex-1 w-full flex items-center justify-center p-4 sm:p-6 md:p-8 font-sans">
        <div className="w-[92%] sm:w-full max-w-[460px] mx-auto bg-zinc-950/90 border border-zinc-800/80 rounded-2xl p-6 sm:p-8 text-center space-y-4 relative overflow-hidden shadow-2xl">
          {/* Ambient lighting */}
          <div className="absolute top-0 right-0 w-44 h-44 bg-gradient-to-bl from-amber-500/10 to-transparent rounded-bl-full pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-36 h-36 bg-gradient-to-tr from-amber-500/5 to-transparent rounded-tr-full pointer-events-none" />

          <div className="relative z-10 flex flex-col items-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-amber-400 shadow-inner">
              <Radio className="w-6 h-6 animate-pulse text-amber-400" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[0.6875rem] font-mono uppercase tracking-wider font-bold">
              <Clock className="w-3 h-3 text-amber-400" />
              <span>Announcements Paused</span>
            </div>
          </div>

          <div className="space-y-2 relative z-10">
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Official Announcements Unavailable
            </h2>

            <p className="text-sm sm:text-base text-zinc-200 font-medium leading-relaxed font-sans">
              Official result announcements are currently unavailable.
            </p>

            <p className="text-xs sm:text-sm text-zinc-400 font-mono leading-relaxed">
              Please consult festival coordinators for stage announcements.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
