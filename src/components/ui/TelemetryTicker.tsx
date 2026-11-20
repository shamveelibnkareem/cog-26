"use client";

import React from "react";

export function TelemetryTicker() {
  const telemetrySegments = [
    "[SYS.ACTIVE]",
    "GPS: 11.667° N, 75.753° E",
    "CALIBRATION: 10⁻⁹",
    "INTER-CAMPUS FEST SYNCED",
    "DECIMAL_VOICES_2026",
    "FREQ: 1420.405 MHz",
    "LATENCY: < 1.2ms",
    "PRECISION: CONTINUOUS",
    "NEXT_DECIMAL_INITIATIVE",
    "STAGES: HI-ZONE • P-ZONE • D-ZONE",
    "HIDA CULTURAL ARENA",
  ];

  const renderContent = () => (
    <div className="flex items-center gap-6 shrink-0 pr-6">
      {telemetrySegments.map((segment, idx) => (
        <React.Fragment key={idx}>
          <span className="flex items-center gap-2">
            {segment.startsWith("[SYS") ? (
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#B4D3D9] animate-pulse" />
            ) : (
              <span className="text-zinc-600 text-[0.625rem]">•</span>
            )}
            <span
              className={
                segment.startsWith("[SYS")
                  ? "text-[#B4D3D9] font-bold"
                  : segment.includes("10⁻⁹")
                  ? "text-[#9B8EC7] font-bold"
                  : "text-[#B4D3D9]/80"
              }
            >
              {segment}
            </span>
          </span>
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <div className="w-full bg-zinc-950/80 border-b border-zinc-800/50 backdrop-blur-sm overflow-hidden py-1.5 relative z-40 select-none">
      {/* Subtle edge gradient fade masks */}
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-12 sm:w-20 bg-gradient-to-r from-black via-black/80 to-transparent z-10" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 sm:w-20 bg-gradient-to-l from-black via-black/80 to-transparent z-10" />

      {/* Seamless looping marquee */}
      <div className="animate-marquee flex items-center whitespace-nowrap text-xs font-mono tracking-wider cursor-default">
        {renderContent()}
        <div aria-hidden="true" className="flex items-center">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
