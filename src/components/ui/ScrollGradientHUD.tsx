"use client";

import React, { useState, useEffect } from "react";
import {
  type GradientDiagnostics,
  calculateGradientState,
  measureMilestoneOffsets,
} from "@/lib/scrollGradientEngine";

interface ScrollGradientHUDProps {
  diagnostics?: GradientDiagnostics | null;
}

export function ScrollGradientHUD({ diagnostics: externalDiagnostics }: ScrollGradientHUDProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [internalDiagnostics, setInternalDiagnostics] = useState<GradientDiagnostics | null>(null);

  useEffect(() => {
    setIsClient(true);
    // Auto-open if ?debug=gradient is in the URL
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("debug") === "gradient") {
        setIsOpen(true);
      }
    }
  }, []);

  // Internal diagnostics updater: only runs when HUD is open, isolated to this component
  useEffect(() => {
    if (!isOpen || process.env.NODE_ENV === "production" || externalDiagnostics) return;

    let rafId: number | null = null;
    let milestones = measureMilestoneOffsets();

    const update = () => {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const state = calculateGradientState(scrollY, milestones);
      setInternalDiagnostics(state);
    };

    update();

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        update();
        rafId = null;
      });
    };

    const onResize = () => {
      milestones = measureMilestoneOffsets();
      update();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [isOpen, externalDiagnostics]);

  const diagnostics = externalDiagnostics || internalDiagnostics;

  // Strict check: Only available in non-production environments
  if (!isClient || process.env.NODE_ENV === "production" || !diagnostics) {
    return null;
  }

  return (
    <aside
      aria-label="Gradient Diagnostics HUD"
      className="fixed bottom-4 left-4 z-[99999] font-mono text-xs select-none pointer-events-auto"
    >
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/90 border border-white/20 text-zinc-300 hover:text-white shadow-2xl backdrop-blur-md transition-all hover:scale-105"
        >
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{
              background: `linear-gradient(135deg, ${diagnostics.currentStartHex}, ${diagnostics.currentEndHex})`,
            }}
          />
          <span className="font-bold">GRADIENT DEBUG</span>
          <span className="text-zinc-500">[{diagnostics.scrollPercent}%]</span>
        </button>
      ) : (
        <div className="w-80 rounded-2xl bg-zinc-950/95 border border-white/15 p-4 shadow-2xl backdrop-blur-xl text-zinc-300 space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full"
                style={{
                  background: `linear-gradient(135deg, ${diagnostics.currentStartHex}, ${diagnostics.currentEndHex})`,
                }}
              />
              <span className="font-bold text-white text-[0.8125rem]">
                SCROLL GRADIENT HUD
              </span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-zinc-500 hover:text-white px-1.5 py-0.5 rounded text-xs"
            >
              ✕
            </button>
          </div>

          {/* Live Gradient Preview Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[0.6875rem] text-zinc-400">
              <span>{diagnostics.currentStartHex}</span>
              <span>{diagnostics.currentEndHex}</span>
            </div>
            <div
              className="w-full h-4 rounded-lg border border-white/10 shadow-inner"
              style={{
                background: `linear-gradient(135deg, ${diagnostics.currentStartHex}, ${diagnostics.currentEndHex})`,
              }}
            />
          </div>

          {/* Metric Details */}
          <div className="grid grid-cols-2 gap-2 text-[0.6875rem]">
            <div className="bg-zinc-900/80 p-2 rounded-lg border border-white/5">
              <span className="text-zinc-500 block uppercase">Scroll Y</span>
              <span className="font-bold text-white">
                {Math.round(diagnostics.scrollY)} px
              </span>
            </div>
            <div className="bg-zinc-900/80 p-2 rounded-lg border border-white/5">
              <span className="text-zinc-500 block uppercase">Progress</span>
              <span className="font-bold text-white">
                {diagnostics.scrollPercent}%
              </span>
            </div>
            <div className="bg-zinc-900/80 p-2 rounded-lg border border-white/5">
              <span className="text-zinc-500 block uppercase">Interval</span>
              <span className="font-bold text-[#8CF5F0]">
                {diagnostics.fromKeyframe.id} → {diagnostics.toKeyframe.id}
              </span>
            </div>
            <div className="bg-zinc-900/80 p-2 rounded-lg border border-white/5">
              <span className="text-zinc-500 block uppercase">Factor t</span>
              <span className="font-bold text-[#EEF7AC]">
                {diagnostics.factorT.toFixed(3)}
              </span>
            </div>
          </div>

          <div className="text-[0.6875rem] text-zinc-400 bg-black/50 p-2 rounded-lg border border-white/5">
            <div className="text-zinc-500 uppercase text-[0.625rem]">Active Trajectory</div>
            <div className="text-white font-medium truncate">
              {diagnostics.fromKeyframe.name} → {diagnostics.toKeyframe.name}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
