"use client";

import { Trophy, Clock } from "lucide-react";

interface LiveStandingsProps {
  showTitleHeader?: boolean;
}

const COMPETING_HOUSES = [
  { name: "NABLAX", code: "NAB", color: "#86f5f6" },
  { name: "MATRIX", code: "MTX", color: "#f5f8a9" },
  { name: "SCALARX", code: "SCL", color: "#a8f5d0" },
  { name: "NOMOPHY", code: "NOM", color: "#38bdf8" },
  { name: "LOGIPHY", code: "LOG", color: "#fb7185" },
  { name: "METRIPHY", code: "MET", color: "#c084fc" },
];

export function LiveStandings({ showTitleHeader = true }: LiveStandingsProps) {
  return (
    <div className="w-[92%] sm:w-full max-w-[500px] mx-auto bg-zinc-950/90 border border-zinc-800/80 rounded-2xl p-6 sm:p-8 text-center space-y-4 relative overflow-hidden shadow-2xl font-sans">
      {/* Subtle ambient lighting */}
      <div className="absolute top-0 right-0 w-44 h-44 bg-gradient-to-bl from-[#B4D3D9]/10 via-[#9B8EC7]/5 to-transparent rounded-bl-full pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-36 h-36 bg-gradient-to-tr from-[#B4D3D9]/5 to-transparent rounded-tr-full pointer-events-none" />

      {/* Compact Icon & Badge */}
      <div className="relative z-10 flex flex-col items-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[#B4D3D9] shadow-inner shadow-[#B4D3D9]/10">
          <Trophy className="w-6 h-6 text-[#B4D3D9]" />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B4D3D9]/10 border border-[#B4D3D9]/30 text-[#B4D3D9] text-[0.6875rem] font-mono uppercase tracking-wider font-bold">
          <Clock className="w-3 h-3 text-[#B4D3D9]" />
          <span>Inter-Campus Championship • Zarrah Horizon</span>
        </div>
      </div>

      {/* Heading & Concise Status Text */}
      <div className="space-y-2 relative z-10">
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white leading-tight">
          OFFICIAL TEAM{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#B4D3D9] to-[#9B8EC7]">
            STANDINGS
          </span>
        </h1>

        <p className="text-sm sm:text-base text-zinc-200 font-medium leading-relaxed font-sans">
          Official team standings are currently unavailable.
        </p>

        <p className="text-xs sm:text-sm text-zinc-400 font-mono leading-relaxed">
          Please contact your festival coordinator for assistance.
        </p>
      </div>

      {/* Compact Participating Houses Chips */}
      <div className="relative z-10 pt-2 border-t border-zinc-900/80">
        <span className="text-[0.625rem] font-mono uppercase font-bold text-zinc-500 tracking-wider block mb-2">
          Participating Championship Teams
        </span>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {COMPETING_HOUSES.map((house) => (
            <span
              key={house.code}
              className="px-2.5 py-1 rounded-lg bg-zinc-900/80 border border-zinc-800 text-[0.6875rem] font-mono text-zinc-300 flex items-center gap-1.5"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: house.color }}
              />
              <span className="font-semibold text-white">{house.name}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
