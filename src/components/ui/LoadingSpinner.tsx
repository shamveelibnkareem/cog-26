import React from "react";
import { cn } from "@/lib/utils";

export type SpinnerSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface LoadingSpinnerProps {
  /** Size variant of the spinner */
  size?: SpinnerSize;
  /** Custom additional CSS classes for the SVG or outer container */
  className?: string;
  /** Primary stroke color for animated cyan arcs (defaults to Cognizium Brand Cyan #86f5f6) */
  color?: string;
  /** Background track color for subtle inactive rings (defaults to #27272a / zinc-800) */
  trackColor?: string;
  /** Optional loading label displayed with the spinner */
  label?: string;
  /** Custom classes for the label text */
  labelClassName?: string;
  /** Whether to render as a full-screen centered loader */
  fullScreen?: boolean;
}

const sizeMap: Record<SpinnerSize, { svgSize: string; strokeOuter: number; strokeInner: number }> = {
  xs: { svgSize: "w-3.5 h-3.5", strokeOuter: 4, strokeInner: 3 },
  sm: { svgSize: "w-5 h-5", strokeOuter: 3.5, strokeInner: 2.5 },
  md: { svgSize: "w-8 h-8", strokeOuter: 3.5, strokeInner: 2.5 },
  lg: { svgSize: "w-12 h-12", strokeOuter: 3.5, strokeInner: 2.2 },
  xl: { svgSize: "w-16 h-16", strokeOuter: 3.5, strokeInner: 2.2 },
};

/**
 * Premium NDC2014-inspired Geometric Tech Loading Spinner.
 * Features concentric precision arcs, counter-rotating inner orbital track,
 * cardinal alignment tick-marks, and a pulsing geometric core.
 */
export function LoadingSpinner({
  size = "md",
  className,
  color = "#86f5f6",
  trackColor = "#27272a",
  label,
  labelClassName,
  fullScreen = false,
}: LoadingSpinnerProps) {
  const currentSize = sizeMap[size] || sizeMap.md;

  // Resolve color keywords
  const resolvedColor =
    color === "cyan"
      ? "#86f5f6"
      : color === "black"
      ? "#000000"
      : color === "white"
      ? "#ffffff"
      : color;

  const resolvedTrack =
    trackColor === "zinc"
      ? "#27272a"
      : resolvedColor === "#000000"
      ? "rgba(0, 0, 0, 0.2)"
      : trackColor;

  const svgContent = (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(currentSize.svgSize, "shrink-0 select-none", className)}
      role="status"
      aria-label={label || "Loading..."}
    >
      <style>{`
        @keyframes ndc-outer-spin {
          0% {
            stroke-dasharray: 4 251.3;
            stroke-dashoffset: 0;
            transform: rotate(0deg);
          }
          50% {
            stroke-dasharray: 175 251.3;
            stroke-dashoffset: -40;
            transform: rotate(360deg);
          }
          100% {
            stroke-dasharray: 4 251.3;
            stroke-dashoffset: -251.3;
            transform: rotate(720deg);
          }
        }

        @keyframes ndc-inner-spin {
          0% {
            stroke-dasharray: 12 157.1;
            stroke-dashoffset: 0;
            transform: rotate(0deg);
          }
          50% {
            stroke-dasharray: 70 157.1;
            stroke-dashoffset: -25;
            transform: rotate(-180deg);
          }
          100% {
            stroke-dasharray: 12 157.1;
            stroke-dashoffset: -157.1;
            transform: rotate(-360deg);
          }
        }

        @keyframes ndc-core-pulse {
          0%, 100% {
            transform: scale(0.85);
            opacity: 0.65;
          }
          50% {
            transform: scale(1.25);
            opacity: 1;
          }
        }

        .ndc-outer-track {
          transform-origin: 50px 50px;
        }

        .ndc-outer-arc {
          transform-origin: 50px 50px;
          animation: ndc-outer-spin 2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }

        .ndc-inner-arc {
          transform-origin: 50px 50px;
          animation: ndc-inner-spin 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }

        .ndc-core {
          transform-origin: 50px 50px;
          animation: ndc-core-pulse 1.5s ease-in-out infinite;
        }
      `}</style>

      {/* 1. Outer Inactive Track Ring */}
      <circle
        cx="50"
        cy="50"
        r="40"
        stroke={resolvedTrack}
        strokeWidth={currentSize.strokeOuter}
        strokeOpacity="0.55"
      />

      {/* 2. Cardinal Precision Alignment Markers */}
      <line x1="50" y1="5" x2="50" y2="10" stroke={resolvedTrack} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="50" y1="90" x2="50" y2="95" stroke={resolvedTrack} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="5" y1="50" x2="10" y2="50" stroke={resolvedTrack} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="90" y1="50" x2="95" y2="50" stroke={resolvedTrack} strokeWidth="1.5" strokeLinecap="round" />

      {/* 3. Primary Animated Expanding / Contracting Outer Arc */}
      <circle
        cx="50"
        cy="50"
        r="40"
        stroke={resolvedColor}
        strokeWidth={currentSize.strokeOuter}
        strokeLinecap="round"
        className="ndc-outer-arc"
      />

      {/* 4. Concentric Inner Segmented Track */}
      <circle
        cx="50"
        cy="50"
        r="25"
        stroke={resolvedTrack}
        strokeWidth={currentSize.strokeInner}
        strokeDasharray="3 5"
        strokeOpacity="0.6"
      />

      {/* 5. Counter-Rotating Inner Dynamic Arc */}
      <circle
        cx="50"
        cy="50"
        r="25"
        stroke={resolvedColor}
        strokeWidth={currentSize.strokeInner}
        strokeLinecap="round"
        strokeOpacity="0.9"
        className="ndc-inner-arc"
      />

      {/* 6. Center Pulsing Geometric Core Node */}
      <circle
        cx="50"
        cy="50"
        r="4"
        fill={resolvedColor}
        className="ndc-core"
      />

      {/* 7. Center Micro Crosshairs */}
      <line x1="50" y1="42" x2="50" y2="44" stroke={resolvedColor} strokeWidth="1" strokeOpacity="0.75" />
      <line x1="50" y1="56" x2="50" y2="58" stroke={resolvedColor} strokeWidth="1" strokeOpacity="0.75" />
      <line x1="42" y1="50" x2="44" y2="50" stroke={resolvedColor} strokeWidth="1" strokeOpacity="0.75" />
      <line x1="56" y1="50" x2="58" y2="50" stroke={resolvedColor} strokeWidth="1" strokeOpacity="0.75" />
    </svg>
  );

  // If fullScreen mode is requested
  if (fullScreen) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 gap-5 font-sans">
        <div className="relative flex items-center justify-center">
          {svgContent}
        </div>
        {label && (
          <div className="text-center space-y-1.5 animate-pulse">
            <p className={cn("text-xs font-bold font-mono tracking-wider uppercase text-white", labelClassName)}>
              {label}
            </p>
            <p className="text-[0.6875rem] text-zinc-500 font-mono">
              Synchronizing with Cognizium 26 Inter-Campus Fest...
            </p>
          </div>
        )}
      </div>
    );
  }

  // If a label is provided with inline / block placement
  if (label) {
    return (
      <div className="flex flex-col items-center justify-center gap-3">
        {svgContent}
        <span className={cn("text-xs text-zinc-400 font-mono tracking-wide", labelClassName)}>
          {label}
        </span>
      </div>
    );
  }

  return svgContent;
}

export default LoadingSpinner;
