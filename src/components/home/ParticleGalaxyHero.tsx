"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Trophy, User, Activity, ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// ============================================================================
// 1. 3D GALAXY PARTICLE SYSTEM (WebGL Three.js)
// ============================================================================

interface GalaxyParticlesProps {
  scrollProgress: number;
  onLoaded?: () => void;
}

function GalaxyParticles({ scrollProgress, onLoaded }: GalaxyParticlesProps) {
  const pointsRef = useRef<THREE.Points>(null!);
  const mouseRef = useRef({ x: 0, y: 0 });
  const loadedTriggered = useRef(false);

  // Mouse move listener for subtle 3D tilt inertia
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: -(e.clientY / window.innerHeight) * 2 + 1,
      };
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Generate galaxy spiral positions and dispersed starfield targets
  const { initialPositions, dispersedPositions, colors } = useMemo(() => {
    const particleCount = 6500;
    const branches = 3;
    const maxRadius = 6.5;
    const spin = 1.2;
    const randomnessPower = 3;
    const randomness = 0.55;

    const initPos = new Float32Array(particleCount * 3);
    const dispPos = new Float32Array(particleCount * 3);
    const cols = new Float32Array(particleCount * 3);

    const insideColor = new THREE.Color("#ffffff");
    const midColor = new THREE.Color("#86f5f6");
    const accentColor = new THREE.Color("#f5f8a9");
    const outsideColor = new THREE.Color("#1e293b");

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;

      // Logarithmic Spiral Distribution
      const radius = Math.pow(Math.random(), 1.8) * maxRadius + 0.15;
      const branchAngle = ((i % branches) * 2 * Math.PI) / branches;
      const spinAngle = radius * spin;

      // Randomness spread
      const randomX =
        Math.pow(Math.random(), randomnessPower) *
        (Math.random() < 0.5 ? 1 : -1) *
        randomness *
        radius;
      const randomY =
        Math.pow(Math.random(), randomnessPower) *
        (Math.random() < 0.5 ? 1 : -1) *
        (randomness * 0.6) *
        radius;
      const randomZ =
        Math.pow(Math.random(), randomnessPower) *
        (Math.random() < 0.5 ? 1 : -1) *
        randomness *
        radius;

      // Galaxy Spiral Positions (Compact Core)
      const gx = Math.cos(branchAngle + spinAngle) * radius + randomX;
      const gy = (Math.random() - 0.5) * 0.35 + randomY;
      const gz = Math.sin(branchAngle + spinAngle) * radius + randomZ;

      initPos[i3] = gx;
      initPos[i3 + 1] = gy;
      initPos[i3 + 2] = gz;

      // Dispersed Starfield Positions (Expanded outwards in all 3 directions)
      const disperseFactor = 2.4 + Math.random() * 2.2;
      const sphericalAngleTheta = Math.random() * Math.PI * 2;
      const sphericalAnglePhi = Math.acos(Math.random() * 2 - 1);
      const disperseDist = 4.5 + Math.random() * 9.0;

      dispPos[i3] = gx * disperseFactor + Math.sin(sphericalAnglePhi) * Math.cos(sphericalAngleTheta) * disperseDist;
      dispPos[i3 + 1] = gy * 2.5 + Math.sin(sphericalAnglePhi) * Math.sin(sphericalAngleTheta) * disperseDist * 0.7;
      dispPos[i3 + 2] = gz * disperseFactor + Math.cos(sphericalAnglePhi) * disperseDist;

      // Color Gradient Mapping based on radius
      const mixedColor = insideColor.clone();
      const radiusRatio = radius / maxRadius;

      if (radiusRatio < 0.2) {
        mixedColor.lerp(accentColor, radiusRatio * 5);
      } else if (radiusRatio < 0.6) {
        mixedColor.lerp(midColor, (radiusRatio - 0.2) * 2.5);
      } else {
        mixedColor.lerp(outsideColor, (radiusRatio - 0.6) * 2.5);
      }

      cols[i3] = mixedColor.r;
      cols[i3 + 1] = mixedColor.g;
      cols[i3 + 2] = mixedColor.b;
    }

    return {
      initialPositions: initPos,
      dispersedPositions: dispPos,
      colors: cols,
    };
  }, []);

  // Geometry attributes
  const currentPositions = useMemo(() => new Float32Array(initialPositions), [initialPositions]);

  // Frame update loop: interpolate positions according to scroll progress and orbit rotation
  useFrame(({ clock }) => {
    if (!pointsRef.current) return;

    if (!loadedTriggered.current) {
      loadedTriggered.current = true;
      if (onLoaded) {
        requestAnimationFrame(() => {
          onLoaded();
        });
      }
    }

    const t = clock.getElapsedTime();
    const positionsAttr = pointsRef.current.geometry.attributes.position;
    if (!positionsAttr) return;

    const pArray = positionsAttr.array as Float32Array;
    const progress = Math.min(1, Math.max(0, scrollProgress));

    // Smooth cubic easing for dispersion
    const easeProgress = progress * progress * (3 - 2 * progress);

    for (let i = 0; i < currentPositions.length; i += 3) {
      const initX = initialPositions[i];
      const initY = initialPositions[i + 1];
      const initZ = initialPositions[i + 2];

      const dispX = dispersedPositions[i];
      const dispY = dispersedPositions[i + 1];
      const dispZ = dispersedPositions[i + 2];

      // Swirling wobble
      const wobble = Math.sin(t * 0.8 + initX * 0.5) * 0.05;

      pArray[i] = THREE.MathUtils.lerp(initX, dispX, easeProgress) + wobble;
      pArray[i + 1] = THREE.MathUtils.lerp(initY, dispY, easeProgress) + wobble * 0.5;
      pArray[i + 2] = THREE.MathUtils.lerp(initZ, dispZ, easeProgress);
    }
    positionsAttr.needsUpdate = true;

    // Slow orbital rotation + scroll spin
    pointsRef.current.rotation.y = t * 0.04 + progress * 0.8;

    // Interactive mouse inertia
    pointsRef.current.rotation.x = THREE.MathUtils.lerp(
      pointsRef.current.rotation.x,
      0.25 - mouseRef.current.y * 0.15,
      0.05
    );
    pointsRef.current.rotation.z = THREE.MathUtils.lerp(
      pointsRef.current.rotation.z,
      mouseRef.current.x * 0.1,
      0.05
    );
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[currentPositions, 3]}
        />
        <bufferAttribute
          attach="attributes-color"
          args={[colors, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.038}
        sizeAttenuation={true}
        depthWrite={false}
        transparent={true}
        vertexColors={true}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

// ============================================================================
// 2. HERO COMPONENT WITH ASTRA-INSPIRED TYPOGRAPHY & OVERLAY
// ============================================================================

interface ParticleGalaxyHeroProps {
  onLoaded?: () => void;
  is3DLoaded?: boolean;
  showHeroText?: boolean;
  showChrome?: boolean;
}

export default function ParticleGalaxyHero({
  onLoaded,
  is3DLoaded = true,
  showHeroText = true,
  showChrome = true,
}: ParticleGalaxyHeroProps) {
  const [mounted, setMounted] = useState(false);
  const [globalScrollProgress, setGlobalScrollProgress] = useState(0);
  const [heroScrollProgress, setHeroScrollProgress] = useState(0);

  useEffect(() => {
    setMounted(true);

    const handleScroll = () => {
      const scrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
      const maxScroll = Math.max(1, scrollHeight - window.innerHeight);
      const currentScroll = window.scrollY;

      // Global scroll progress across full document for 3D starfield dispersion
      const globalProgress = Math.min(1, Math.max(0, currentScroll / maxScroll));
      setGlobalScrollProgress(globalProgress);

      // Hero scroll progress for headline split and fade-out
      const heroHeight = window.innerHeight || 800;
      const heroProgress = Math.min(1, Math.max(0, currentScroll / (heroHeight * 0.8)));
      setHeroScrollProgress(heroProgress);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  // Split typography transforms (based on hero scroll progress)
  const splitOffset = heroScrollProgress * 120;
  const splitOpacity = Math.max(0, 1 - heroScrollProgress * 1.5);

  return (
    <>
      {/* ===================================================================== */}
      {/* GLOBAL FIXED 3D WEBGL GALAXY CANVAS BACKGROUND */}
      {/* ===================================================================== */}
      <div
        className={cn(
          "fixed inset-0 z-0 pointer-events-none w-full h-full overflow-hidden transition-opacity duration-700 ease-out",
          mounted ? "opacity-100" : "opacity-0"
        )}
      >
        {mounted ? (
          <Canvas
            camera={{ position: [0, 3.2, 8.5], fov: 48 }}
            gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
            className="w-full h-full"
          >
            <color attach="background" args={["#000000"]} />
            <GalaxyParticles scrollProgress={globalScrollProgress} onLoaded={onLoaded} />
          </Canvas>
        ) : (
          <div className="w-full h-full bg-black" />
        )}

        {/* Subtle Cosmic Vignette Overlays for Depth */}
        <div className="absolute inset-0 bg-radial-vignette pointer-events-none opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80 pointer-events-none" />
      </div>

      {/* ===================================================================== */}
      {/* HERO CONTENT SECTION */}
      {/* ===================================================================== */}
      <section className="relative z-10 w-full bg-transparent select-none">
        {/* 1. INITIAL 100vh VIEWPORT (Galaxy + Main Title + Scroll Cue Just Above the Fold) */}
        <div className="relative z-20 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-6 h-[100dvh] sm:h-screen flex flex-col justify-between pointer-events-none overflow-hidden">

          {/* Center Stage: Astra-Style Split Headline (ZARRAH • HORIZON) */}
          <div className="my-auto py-12 sm:py-16 w-full flex flex-col items-center justify-center relative">
            <div className="hero-container w-full flex flex-col md:flex-row items-center justify-center md:justify-between gap-1 sm:gap-2 md:gap-10 px-2 sm:px-8 md:px-16 lg:px-24 translate-y-[15vh] md:translate-y-0">
              {/* Center-Left Word: ZARRAH */}
              <div
                className={cn(
                  "w-full md:w-auto flex justify-center md:justify-start text-center md:text-left transform-gpu will-change-[transform,opacity] transition-[transform,opacity] duration-700 ease-out",
                  showHeroText
                    ? "opacity-100 translate-x-0"
                    : "opacity-0 -translate-x-6 md:-translate-x-12"
                )}
              >
                <span
                  style={{
                    transform: `translateX(-${splitOffset}px)`,
                    opacity: splitOpacity,
                  }}
                  className="text-6xl sm:text-7xl md:text-[8vw] lg:text-8xl xl:text-9xl font-black tracking-tighter uppercase text-transparent bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-zinc-400 transition-transform duration-75 ease-out drop-shadow-2xl inline-block text-center md:text-left leading-none transform-gpu will-change-transform"
                >
                  ZARRAH
                </span>
              </div>

              {/* Center-Right Word: HORIZON */}
              <div
                className={cn(
                  "w-full md:w-auto flex justify-center md:justify-end text-center md:text-right transform-gpu will-change-[transform,opacity] transition-[transform,opacity] duration-700 ease-out",
                  showHeroText
                    ? "opacity-100 translate-x-0"
                    : "opacity-0 translate-x-6 md:translate-x-12"
                )}
              >
                <span
                  style={{
                    transform: `translateX(${splitOffset}px)`,
                    opacity: splitOpacity,
                  }}
                  className="text-6xl sm:text-7xl md:text-[8vw] lg:text-8xl xl:text-9xl font-black tracking-tighter uppercase text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9] transition-transform duration-75 ease-out drop-shadow-2xl inline-block text-center md:text-right leading-none transform-gpu will-change-transform"
                >
                  HORIZON
                </span>
              </div>
            </div>
          </div>

          {/* Minimalist Scroll Cue: Vertically shifted upwards (-40px) via transform without affecting sibling margin:auto flow */}
          <div
            style={{ opacity: Math.max(0, 1 - heroScrollProgress * 2.5) }}
            className={cn(
              "w-full flex items-center justify-center gap-1.5 text-[0.625rem] font-mono text-zinc-500 uppercase tracking-widest pb-4 transform-gpu will-change-[transform,opacity] transition-[transform,opacity] duration-700 ease-out",
              showChrome
                ? "opacity-100 -translate-y-[40px]"
                : "opacity-0 -translate-y-[24px] pointer-events-none"
            )}
          >
            <span>Scroll to discover</span>
            <ChevronDown className="w-3 h-3 text-[#86f5f6] animate-bounce" />
          </div>
        </div>

        {/* 2. PUSHED COMPLETELY BELOW THE FOLD: Action Buttons & Metrics Strip */}
        {/* USER: Adjust the mt-[30vh] value below to move this section up or down */}
        <div className="relative z-20 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-8 sm:pb-16 pointer-events-none mt-2 sm:mt-[5vh]">
          <div
            className={cn(
              "w-full max-w-2xl mx-auto flex flex-col items-center gap-3.5 sm:gap-5 p-4 sm:p-6 rounded-xl bg-white/[0.02] border border-white/10 transform-gpu will-change-[transform,opacity] transition-[transform,opacity] duration-700 ease-out pointer-events-auto",
              showChrome
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-4 pointer-events-none"
            )}
          >
            {/* Portal Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 w-full">
              <Link
                href="/standings"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl font-extrabold text-xs sm:text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black shadow-lg shadow-[#86f5f6]/20 hover:shadow-[#86f5f6]/35 transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] min-h-[42px]"
              >
                <Trophy className="w-4 h-4 text-black shrink-0" />
                <span>View Live Leaderboard</span>
                <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-1 transition-transform" />
              </Link>

              <Link
                href="/student"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm bg-black/50 hover:bg-zinc-900/90 border border-white/[0.12] hover:border-[#86f5f6]/70 text-zinc-200 hover:text-white transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] hover:shadow-[0_0_20px_rgba(134,245,246,0.18)] min-h-[42px]"
              >
                <User className="w-4 h-4 text-[#86f5f6] group-hover:scale-110 transition-transform" />
                <span>Student Portal</span>
              </Link>

              <Link
                href="/results"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl font-semibold text-xs sm:text-sm bg-black/50 hover:bg-zinc-900/90 border border-white/[0.12] hover:border-[#f5f8a9]/70 text-zinc-300 hover:text-white transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] hover:shadow-[0_0_20px_rgba(245,248,169,0.18)] min-h-[42px]"
              >
                <Activity className="w-4 h-4 text-[#f5f8a9] group-hover:scale-110 transition-transform" />
                <span>Event Results</span>
              </Link>
            </div>

            {/* Minimalist Metrics Strip */}
            <div className="flex items-center justify-center gap-3.5 sm:gap-8 pt-1.5 sm:pt-2.5 border-t border-white/[0.06] w-full font-mono text-xs text-zinc-400">
              <div className="flex items-center gap-1.5 cursor-default">
                <span className="text-sm sm:text-base font-black text-[#86f5f6]">15+</span>
                <span className="text-[0.625rem] tracking-wider uppercase text-zinc-400 font-medium">TEAMS</span>
              </div>
              <span className="text-zinc-700">•</span>
              <div className="flex items-center gap-1.5 cursor-default">
                <span className="text-sm sm:text-base font-black text-[#f5f8a9]">3</span>
                <span className="text-[0.625rem] tracking-wider uppercase text-zinc-400 font-medium">ZONES</span>
              </div>
              <span className="text-zinc-700">•</span>
              <div className="flex items-center gap-1.5 cursor-default">
                <span className="text-sm sm:text-base font-black text-white">700+</span>
                <span className="text-[0.625rem] tracking-wider uppercase text-zinc-400 font-medium">CANDIDATES</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
