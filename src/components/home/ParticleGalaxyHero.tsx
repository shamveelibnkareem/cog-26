"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Trophy, User, Activity, ArrowRight, ChevronDown } from "lucide-react";

// ============================================================================
// 1. IMAGE-SAMPLED LOGO PARTICLE SYSTEM (Logo (1).png -> 3D WebGL Points)
// ============================================================================

interface LogoParticlesProps {
  scrollProgress: number;
}

interface ParticleData {
  initialPositions: Float32Array;
  dispersedPositions: Float32Array;
  colors: Float32Array;
  count: number;
}

function sampleLogoParticles(
  image: HTMLImageElement,
  particleCount = 8500
): ParticleData {
  const naturalWidth = image.naturalWidth || image.width || 622;
  const naturalHeight = image.naturalHeight || image.height || 1024;

  const canvas = document.createElement("canvas");
  canvas.width = naturalWidth;
  canvas.height = naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  if (!ctx) {
    const empty = new Float32Array(particleCount * 3);
    return {
      initialPositions: empty,
      dispersedPositions: empty,
      colors: empty,
      count: particleCount,
    };
  }

  ctx.drawImage(image, 0, 0, naturalWidth, naturalHeight);
  const imgData = ctx.getImageData(0, 0, naturalWidth, naturalHeight);
  const data = imgData.data;

  // Collect all non-transparent pixels from the logo
  const validPixels: { x: number; y: number; r: number; g: number; b: number }[] = [];
  let minX = naturalWidth;
  let maxX = 0;
  let minY = naturalHeight;
  let maxY = 0;

  for (let y = 0; y < naturalHeight; y++) {
    for (let x = 0; x < naturalWidth; x++) {
      const idx = (y * naturalWidth + x) * 4;
      const a = data[idx + 3];
      if (a > 35) {
        validPixels.push({
          x,
          y,
          r: data[idx],
          g: data[idx + 1],
          b: data[idx + 2],
        });
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (validPixels.length === 0) {
    const empty = new Float32Array(particleCount * 3);
    return {
      initialPositions: empty,
      dispersedPositions: empty,
      colors: empty,
      count: particleCount,
    };
  }

  const boxHeight = Math.max(1, maxY - minY);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  // Responsive 3D height scale: compact on mobile, majestic on desktop
  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
  const target3DHeight = isMobile ? 5.0 : 6.3;
  const scale = target3DHeight / boxHeight;

  const initPos = new Float32Array(particleCount * 3);
  const dispPos = new Float32Array(particleCount * 3);
  const cols = new Float32Array(particleCount * 3);

  const stride = validPixels.length / particleCount;

  for (let i = 0; i < particleCount; i++) {
    const pIdx = Math.floor(i * stride) % validPixels.length;
    const p = validPixels[pIdx];

    // Sub-pixel jitter for smooth volume filling and antialiased edges
    const jitterX = (Math.random() - 0.5) * 1.5;
    const jitterY = (Math.random() - 0.5) * 1.5;
    const jitterZ = (Math.random() - 0.5) * 0.4;

    const x3d = (p.x + jitterX - centerX) * scale;
    const y3d = -(p.y + jitterY - centerY) * scale; // Invert Y: 2D canvas Y down -> 3D WebGL Y up
    const z3d = jitterZ;

    const i3 = i * 3;
    initPos[i3] = x3d;
    initPos[i3 + 1] = y3d;
    initPos[i3 + 2] = z3d;

    // Dispersed starfield targets across 3D space
    const disperseDist = 5.5 + Math.random() * 11.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 2 - 1);

    dispPos[i3] = x3d * 2.2 + Math.sin(phi) * Math.cos(theta) * disperseDist;
    dispPos[i3 + 1] = y3d * 2.2 + Math.sin(phi) * Math.sin(theta) * disperseDist * 0.85;
    dispPos[i3 + 2] = z3d + Math.cos(phi) * disperseDist * 1.3;

    // Normalized color mapping with luminescent boost for AdditiveBlending
    const rN = p.r / 255;
    const gN = p.g / 255;
    const bN = p.b / 255;

    // Distinguish between the dark indigo swooshes and the bright colorful dots
    if (bN > 0.35 && bN > gN && rN < 0.45) {
      // Indigo swoosh: enhance with celestial cyan-violet glow
      cols[i3] = Math.min(1, rN * 1.4 + 0.22);
      cols[i3 + 1] = Math.min(1, gN * 1.6 + 0.38);
      cols[i3 + 2] = Math.min(1, bN * 1.9 + 0.5);
    } else {
      // Colorful dots (magenta, gold/yellow, orange, emerald green, pink, ruby red)
      cols[i3] = Math.min(1, rN * 1.3 + 0.12);
      cols[i3 + 1] = Math.min(1, gN * 1.3 + 0.12);
      cols[i3 + 2] = Math.min(1, bN * 1.3 + 0.12);
    }
  }

  return {
    initialPositions: initPos,
    dispersedPositions: dispPos,
    colors: cols,
    count: particleCount,
  };
}

function ImageSampledLogoParticles({ scrollProgress }: LogoParticlesProps) {
  const pointsRef = useRef<THREE.Points>(null!);
  const mouseRef = useRef({ x: 0, y: 0 });
  const [particleData, setParticleData] = useState<ParticleData | null>(null);

  // Subtle interactive mouse inertia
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

  // Hidden 2D Canvas sampling on mount
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = "/Logo (1).png";

    const processImage = () => {
      const data = sampleLogoParticles(img, 8500);
      setParticleData(data);
    };

    const handleFallback = () => {
      const fallbackImg = new Image();
      fallbackImg.crossOrigin = "anonymous";
      fallbackImg.src = "/logo.png";
      fallbackImg.onload = () => {
        const data = sampleLogoParticles(fallbackImg, 8500);
        setParticleData(data);
      };
    };

    if (img.complete && img.naturalWidth > 0) {
      processImage();
    } else {
      img.onload = processImage;
      img.onerror = handleFallback;
    }
  }, []);

  // Soft circular glowing particle texture
  const circleTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.35, "rgba(255, 255, 255, 0.85)");
    gradient.addColorStop(0.7, "rgba(255, 255, 255, 0.25)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);

    return new THREE.CanvasTexture(canvas);
  }, []);

  const currentPositions = useMemo(() => {
    if (!particleData) return new Float32Array(0);
    return new Float32Array(particleData.initialPositions);
  }, [particleData]);

  // Frame update loop: logo shape at top, smooth dispersion on scroll
  useFrame(({ clock }) => {
    if (!pointsRef.current || !particleData) return;

    const t = clock.getElapsedTime();
    const positionsAttr = pointsRef.current.geometry.attributes.position;
    if (!positionsAttr) return;

    const pArray = positionsAttr.array as Float32Array;
    const progress = Math.min(1, Math.max(0, scrollProgress));

    // Smooth cubic easing for dispersion
    const easeProgress = progress * progress * (3 - 2 * progress);

    const { initialPositions, dispersedPositions, count } = particleData;

    for (let i = 0; i < count * 3; i += 3) {
      const initX = initialPositions[i];
      const initY = initialPositions[i + 1];
      const initZ = initialPositions[i + 2];

      const dispX = dispersedPositions[i];
      const dispY = dispersedPositions[i + 1];
      const dispZ = dispersedPositions[i + 2];

      // Subtle organic breathing shimmer when at the top (progress near 0)
      const shimmer = (1 - easeProgress) * Math.sin(t * 1.8 + initY * 1.5 + initX * 2.0) * 0.02;

      pArray[i] = THREE.MathUtils.lerp(initX, dispX, easeProgress) + shimmer;
      pArray[i + 1] = THREE.MathUtils.lerp(initY, dispY, easeProgress) + shimmer * 0.5;
      pArray[i + 2] = THREE.MathUtils.lerp(initZ, dispZ, easeProgress);
    }
    positionsAttr.needsUpdate = true;

    // Interactive 3D mouse inertia
    pointsRef.current.rotation.x = THREE.MathUtils.lerp(
      pointsRef.current.rotation.x,
      -mouseRef.current.y * 0.2,
      0.06
    );
    pointsRef.current.rotation.y = THREE.MathUtils.lerp(
      pointsRef.current.rotation.y,
      mouseRef.current.x * 0.22 + easeProgress * (t * 0.04 + progress * 0.7),
      0.06
    );
  });

  if (!particleData) return null;

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[currentPositions, 3]}
        />
        <bufferAttribute
          attach="attributes-color"
          args={[particleData.colors, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.038}
        sizeAttenuation={true}
        depthWrite={false}
        transparent={true}
        vertexColors={true}
        blending={THREE.AdditiveBlending}
        map={circleTexture || undefined}
      />
    </points>
  );
}

// ============================================================================
// 2. HERO COMPONENT WITH ASTRA-INSPIRED TYPOGRAPHY & OVERLAY
// ============================================================================

export default function ParticleGalaxyHero() {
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
      <div className="fixed inset-0 z-[-1] pointer-events-none w-full h-full overflow-hidden">
        {mounted ? (
          <Canvas
            camera={{ position: [0, 0, 8.5], fov: 48 }}
            gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
            className="w-full h-full"
          >
            <color attach="background" args={["#000000"]} />
            <ImageSampledLogoParticles scrollProgress={globalScrollProgress} />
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
      <section className="relative z-10 w-full min-h-[92vh] sm:min-h-screen bg-transparent overflow-hidden flex flex-col justify-between select-none border-b border-white/[0.08]">
        {/* TYPOGRAPHY & INTERACTIVE OVERLAY */}
        <div className="relative z-20 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-8 flex-1 flex flex-col justify-between pointer-events-none">
          {/* Center Stage: Astra-Style Split Headline (ZARRAH • HORIZON) */}
          <div className="my-auto py-12 sm:py-16 w-full flex flex-col items-center justify-center relative">
            <div className="w-full flex items-center justify-center gap-6 sm:gap-8 px-4">
              {/* Center-Left Word: ZARRAH */}
              <span
                style={{
                  transform: `translateX(-${splitOffset}px)`,
                  opacity: splitOpacity,
                }}
                className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl font-black tracking-tighter uppercase text-transparent bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-zinc-400 transition-transform duration-75 ease-out drop-shadow-2xl"
              >
                ZARRAH
              </span>

              {/* Center-Right Word: HORIZON */}
              <span
                style={{
                  transform: `translateX(${splitOffset}px)`,
                  opacity: splitOpacity,
                }}
                className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl font-black tracking-tighter uppercase text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9] transition-transform duration-75 ease-out drop-shadow-2xl"
              >
                HORIZON
              </span>
            </div>
          </div>

          {/* Bottom Section: Primary CTAs, Metrics & Scroll Cue */}
          <div className="w-full flex flex-col items-center gap-6 pointer-events-auto">
            
            {/* Portal Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
              <Link
                href="/standings"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-extrabold text-xs sm:text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-95 transition-all hover:scale-105 active:scale-95 shadow-lg shadow-[#86f5f6]/15 min-h-[44px]"
              >
                <Trophy className="w-4 h-4 text-black" />
                <span>View Live Standings</span>
                <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-1 transition-transform" />
              </Link>

              <Link
                href="/student"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-xs sm:text-sm bg-zinc-950/80 backdrop-blur-md border border-white/[0.15] text-white hover:border-[#86f5f6]/50 hover:bg-zinc-900 transition-all hover:scale-105 active:scale-95 min-h-[44px]"
              >
                <User className="w-4 h-4 text-[#86f5f6]" />
                <span>Student Portal</span>
              </Link>

              <Link
                href="/results"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-xs sm:text-sm bg-black/40 backdrop-blur-md border border-white/[0.1] text-zinc-300 hover:text-white hover:border-white/[0.25] transition-colors min-h-[44px]"
              >
                <Activity className="w-4 h-4 text-[#86f5f6]" />
                <span>Event Results</span>
              </Link>
            </div>

            {/* Minimalist Metrics Strip */}
            <div className="flex items-center justify-center gap-6 sm:gap-10 font-mono text-xs text-zinc-400">
              <div className="flex items-baseline gap-1.5">
                <span className="text-base sm:text-lg font-black text-[#86f5f6]">15+</span>
                <span className="text-[10px] tracking-wider uppercase text-zinc-500">TEAMS</span>
              </div>
              <span className="text-zinc-700">•</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-base sm:text-lg font-black text-[#f5f8a9]">3</span>
                <span className="text-[10px] tracking-wider uppercase text-zinc-500">ZONES</span>
              </div>
              <span className="text-zinc-700">•</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-base sm:text-lg font-black text-white">700+</span>
                <span className="text-[10px] tracking-wider uppercase text-zinc-500">CANDIDATES</span>
              </div>
            </div>

            {/* Minimalist Scroll Cue */}
            <div
              style={{ opacity: Math.max(0, 1 - heroScrollProgress * 2.5) }}
              className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500 uppercase tracking-widest pt-1 transition-opacity"
            >
              <span>Scroll to disperse</span>
              <ChevronDown className="w-3 h-3 text-[#86f5f6] animate-bounce" />
            </div>
          </div>

        </div>
      </section>
    </>
  );
}
