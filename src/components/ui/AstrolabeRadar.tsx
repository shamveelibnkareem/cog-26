"use client";

import React from "react";

interface AstrolabeRadarProps {
  className?: string;
}

export function AstrolabeRadar({ className = "" }: AstrolabeRadarProps) {
  // Generate radial tick marks for the outer ring (every 10 degrees)
  const outerTicks = Array.from({ length: 36 }, (_, i) => {
    const deg = i * 10;
    const isMajor = deg % 30 === 0;
    const isCardinal = deg % 90 === 0;
    return { deg, isMajor, isCardinal };
  });

  return (
    <div
      className={`pointer-events-none select-none overflow-visible flex items-center justify-center ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 800 800"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full text-[#86f5f6]"
      >
        <defs>
          {/* Subtle center radial gradient for radar scan depth */}
          <radialGradient id="astrolabe-glow" cx="400" cy="400" r="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#86f5f6" stopOpacity="0.06" />
            <stop offset="40%" stopColor="#86f5f6" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#86f5f6" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Central depth background */}
        <circle cx="400" cy="400" r="380" fill="url(#astrolabe-glow)" />

        {/* STATIC FOUNDATION: Stationary guide axes and crosshairs */}
        <g stroke="currentColor" strokeOpacity="0.35" strokeWidth="0.8">
          <line x1="400" y1="20" x2="400" y2="780" strokeDasharray="4 6" />
          <line x1="20" y1="400" x2="780" y2="400" strokeDasharray="4 6" />
          <line x1="130" y1="130" x2="670" y2="670" strokeDasharray="2 10" strokeOpacity="0.2" />
          <line x1="130" y1="670" x2="670" y2="130" strokeDasharray="2 10" strokeOpacity="0.2" />
        </g>

        {/* 1. OUTER RING (Clockwise ultra-slow spin: 60s) */}
        <g
          className="origin-center animate-spin-slow"
          style={{ transformOrigin: "400px 400px" }}
        >
          {/* Main outer boundary dashed ring */}
          <circle
            cx="400"
            cy="400"
            r="370"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="6 8"
            strokeOpacity="0.6"
          />
          <circle
            cx="400"
            cy="400"
            r="355"
            stroke="currentColor"
            strokeWidth="0.8"
            strokeDasharray="2 12"
            strokeOpacity="0.4"
          />

          {/* Radial degree ticks */}
          {outerTicks.map(({ deg, isMajor, isCardinal }) => (
            <line
              key={deg}
              x1="400"
              y1={isCardinal ? "20" : isMajor ? "30" : "36"}
              x2="400"
              y2="45"
              stroke="currentColor"
              strokeWidth={isCardinal ? "1.8" : isMajor ? "1.2" : "0.6"}
              strokeOpacity={isCardinal ? "0.8" : isMajor ? "0.5" : "0.25"}
              transform={`rotate(${deg} 400 400)`}
            />
          ))}

          {/* Scientific coordinate text markings on outer ring */}
          <text
            x="400"
            y="26"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.75"
            fontSize="9"
            fontFamily="monospace"
            letterSpacing="2"
          >
            000° // APEX
          </text>
          <text
            x="775"
            y="403"
            textAnchor="end"
            fill="currentColor"
            fillOpacity="0.75"
            fontSize="9"
            fontFamily="monospace"
            letterSpacing="2"
          >
            090° // EAST
          </text>
          <text
            x="400"
            y="778"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.75"
            fontSize="9"
            fontFamily="monospace"
            letterSpacing="2"
          >
            180° // NADIR
          </text>
          <text
            x="25"
            y="403"
            textAnchor="start"
            fill="currentColor"
            fillOpacity="0.75"
            fontSize="9"
            fontFamily="monospace"
            letterSpacing="2"
          >
            270° // WEST
          </text>
        </g>

        {/* 2. MIDDLE RING (Counter-clockwise reverse spin: 45s) */}
        <g
          className="origin-center animate-spin-reverse-slow"
          style={{ transformOrigin: "400px 400px" }}
        >
          {/* Middle primary dashed circle */}
          <circle
            cx="400"
            cy="400"
            r="260"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray="14 10 4 10"
            strokeOpacity="0.7"
          />
          <circle
            cx="400"
            cy="400"
            r="230"
            stroke="currentColor"
            strokeWidth="0.8"
            strokeDasharray="3 7"
            strokeOpacity="0.35"
          />

          {/* Diagonal target quadrants */}
          <circle
            cx="400"
            cy="400"
            r="190"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="40 50"
            strokeOpacity="0.45"
          />

          {/* Technical telemetry labels on middle ring */}
          <text
            x="400"
            y="155"
            textAnchor="middle"
            fill="#f5f8a9"
            fillOpacity="0.7"
            fontSize="8"
            fontFamily="monospace"
            letterSpacing="3"
          >
            [CALIBRATION: 10⁻⁹]
          </text>
          <text
            x="400"
            y="650"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.6"
            fontSize="8"
            fontFamily="monospace"
            letterSpacing="3"
          >
            COGNIZIUM // CONTINUOUS_METRIC
          </text>
        </g>

        {/* 3. INNER CORE RING (Clockwise spin: 30s) */}
        <g
          className="origin-center animate-[spin_30s_linear_infinite]"
          style={{ transformOrigin: "400px 400px" }}
        >
          {/* Inner dashed ring */}
          <circle
            cx="400"
            cy="400"
            r="120"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="6 6"
            strokeOpacity="0.8"
          />
          <circle
            cx="400"
            cy="400"
            r="80"
            stroke="currentColor"
            strokeWidth="0.8"
            strokeDasharray="2 6"
            strokeOpacity="0.5"
          />

          {/* Reticle corner tick marks */}
          <path
            d="M 380 340 L 400 340 M 420 340 L 400 340"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeOpacity="0.8"
          />
          <path
            d="M 380 460 L 400 460 M 420 460 L 400 460"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeOpacity="0.8"
          />
          <path
            d="M 340 380 L 340 400 M 340 420 L 340 400"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeOpacity="0.8"
          />
          <path
            d="M 460 380 L 460 400 M 460 420 L 460 400"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeOpacity="0.8"
          />
        </g>

        {/* 4. STATIONARY RETICLE CENTER */}
        <g stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.8">
          {/* Center precision crosshair */}
          <line x1="390" y1="400" x2="410" y2="400" />
          <line x1="400" y1="390" x2="400" y2="410" />
          <circle cx="400" cy="400" r="15" strokeDasharray="2 3" strokeOpacity="0.6" />
          <circle cx="400" cy="400" r="3" fill="currentColor" fillOpacity="0.9" />
        </g>
      </svg>
    </div>
  );
}
