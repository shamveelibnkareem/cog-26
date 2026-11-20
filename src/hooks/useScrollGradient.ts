"use client";

import { useEffect, useRef, useState } from "react";
import {
  calculateGradientState,
  applyGradientCssVariables,
  measureMilestoneOffsets,
  GRADIENT_KEYFRAMES,
  type GradientDiagnostics,
} from "@/lib/scrollGradientEngine";

export function useScrollGradient(options?: {
  enableDiagnostics?: boolean;
}) {
  const [diagnostics, setDiagnostics] = useState<GradientDiagnostics | null>(null);
  const milestonesRef = useRef<number[]>([0, 800, 1600, 2400, 3200, 4000, 4800, 5600]);
  const rafIdRef = useRef<number | null>(null);
  const isReducedMotionRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Reduced Motion Check
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    isReducedMotionRef.current = mediaQuery.matches;

    const handleMotionChange = (e: MediaQueryListEvent) => {
      isReducedMotionRef.current = e.matches;
      if (e.matches) {
        // Lock to Approved G1 in reduced motion
        const g1 = GRADIENT_KEYFRAMES[0];
        applyGradientCssVariables(g1.startHex, g1.endHex, g1.startRgb, g1.endRgb);
      }
    };
    mediaQuery.addEventListener("change", handleMotionChange);

    if (isReducedMotionRef.current) {
      const g1 = GRADIENT_KEYFRAMES[0];
      applyGradientCssVariables(g1.startHex, g1.endHex, g1.startRgb, g1.endRgb);
      return () => mediaQuery.removeEventListener("change", handleMotionChange);
    }

    // 2. Measure & Cache Milestones
    const updateMilestones = () => {
      milestonesRef.current = measureMilestoneOffsets();
    };
    updateMilestones();

    // 3. Frame Update Core
    const performUpdate = () => {
      if (isReducedMotionRef.current) return;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const state = calculateGradientState(scrollY, milestonesRef.current);

      applyGradientCssVariables(
        state.currentStartHex,
        state.currentEndHex
      );

      if (options?.enableDiagnostics) {
        setDiagnostics(state);
      }
    };

    // 4. Passive Scroll Handler with Single RAF Scheduler
    const onScroll = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        performUpdate();
        rafIdRef.current = null;
      });
    };

    // Initial immediate evaluation (handles scroll restoration & refresh)
    performUpdate();

    // Resize listener with debounced re-measurement
    let resizeTimer: number | null = null;
    const onResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        updateMilestones();
        performUpdate();
      }, 60);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    // Font readiness can shift layout; recalculate geometry once webfonts settle
    document.fonts?.ready.then(() => {
      updateMilestones();
      performUpdate();
    });

    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }
      mediaQuery.removeEventListener("change", handleMotionChange);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [options?.enableDiagnostics]);

  return { diagnostics };
}
