"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Navbar } from "@/components/layout/Navbar";
import {
  Trophy,
  Activity,
  User,
  ArrowRight,
  Sparkles,
  MapPin,
  Flame,
  Award,
  Palette,
  Image as ImageIcon,
  ShieldCheck,
  Layers,
  TrendingUp,
  Clock,
  Compass,
  Globe,
  Binary,
} from "lucide-react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";

const GalleryLightbox = dynamic(
  () => import("@/components/ui/GalleryLightbox").then((mod) => mod.GalleryLightbox),
  { ssr: false }
);

const BeyondTheFrame = dynamic(
  () => import("@/components/video/BeyondTheFrame").then((mod) => mod.BeyondTheFrame),
  { ssr: false }
);

const MomentsInMotion = dynamic(
  () => import("@/components/video/MomentsInMotion").then((mod) => mod.MomentsInMotion),
  { ssr: false }
);

const AstrolabeRadar = dynamic(
  () => import("@/components/ui/AstrolabeRadar").then((mod) => mod.AstrolabeRadar),
  { ssr: false }
);

import ParticleGalaxyHero from "@/components/home/ParticleGalaxyHero";
import CardFan from "../../cardfan";
import LineMaskSplit from "@/components/ui/LineMaskSplit";
import { LatestResultsSection } from "@/components/home/LatestResultsSection";
import { useScrollGradient } from "@/hooks/useScrollGradient";
import { ScrollGradientHUD } from "@/components/ui/ScrollGradientHUD";

const FESTIVAL_STAGES = [
  {
    num: "01",
    name: "LOCUS 360",
    badge: "STAGE 01",
    icon: Compass,
    accentBorder: "hover:border-[var(--cognizium-gradient-start)]/50",
    badgeStyle: "bg-[var(--cognizium-gradient-start)]/10 text-[var(--cognizium-gradient-start)] border-[var(--cognizium-gradient-start)]/25",
    glowColor: "from-[var(--cognizium-gradient-start)]/5 group-hover:from-[var(--cognizium-gradient-start)]/10",
    textColor: "group-hover:text-[var(--cognizium-gradient-start)]",
    iconColor: "text-[var(--cognizium-gradient-start)]",
  },
  {
    num: "02",
    name: "VERSE SPHERE",
    badge: "STAGE 02",
    icon: Globe,
    accentBorder: "hover:border-[#f5f8a9]/50",
    badgeStyle: "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/25",
    glowColor: "from-[#f5f8a9]/5 group-hover:from-[#f5f8a9]/10",
    textColor: "group-hover:text-[#f5f8a9]",
    iconColor: "text-[#f5f8a9]",
  },
  {
    num: "03",
    name: "NEBULA POLE",
    badge: "STAGE 03",
    icon: Sparkles,
    accentBorder: "hover:border-[var(--cognizium-gradient-start)]/50",
    badgeStyle: "bg-[var(--cognizium-gradient-start)]/10 text-[var(--cognizium-gradient-start)] border-[var(--cognizium-gradient-start)]/25",
    glowColor: "from-[var(--cognizium-gradient-start)]/5 group-hover:from-[var(--cognizium-gradient-start)]/10",
    textColor: "group-hover:text-[var(--cognizium-gradient-start)]",
    iconColor: "text-[var(--cognizium-gradient-start)]",
  },
  {
    num: "04",
    name: "LEXICON 0.1",
    badge: "STAGE 04",
    icon: Binary,
    accentBorder: "hover:border-[#f5f8a9]/50",
    badgeStyle: "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/25",
    glowColor: "from-[#f5f8a9]/5 group-hover:from-[#f5f8a9]/10",
    textColor: "group-hover:text-[#f5f8a9]",
    iconColor: "text-[#f5f8a9]",
  },
];

export default function Home() {
  useScrollGradient();
  const prefersReducedMotion = useReducedMotion();
  const [showHeroText, setShowHeroText] = useState(false);
  const [showChrome, setShowChrome] = useState(false);
  const [teamCount, setTeamCount] = useState(10);
  const [eventCount, setEventCount] = useState(40);

  // Force scroll to top immediately upon page refresh/load
  useEffect(() => {
    if (typeof window !== "undefined") {
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = "manual";
      }
      window.scrollTo(0, 0);
    }
  }, []);

  // Orchestrated Sequential Loading Sequence (runs smoothly on mount without waiting for galaxy)
  useEffect(() => {
    // Step 1: Fade in large 'ZARRAH HORIZON' text smoothly (duration ~700ms)
    const t1 = setTimeout(() => {
      setShowHeroText(true);
    }, 150);

    // Step 2: Delay until text finishes entrance (~700ms), then slide up and fade in Navbar and Bottom Hero Division
    const t2 = setTimeout(() => {
      setShowChrome(true);
    }, 850);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Mobile Scroll Reveal State for Text Content
  const [textInView, setTextInView] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTextInView(true);
        }
      },
      { threshold: 0.15 }
    );

    if (textRef.current) {
      observer.observe(textRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative min-h-screen bg-black text-white selection:bg-[#B4D3D9] selection:text-black">
      {/* Navbar Staggered Slide-Down & Persistent Sticky Viewport Anchor */}
      <div
        className={cn(
          "sticky top-0 z-50 w-full transition-[opacity,transform] duration-700 ease-out",
          showChrome
            ? "opacity-100 translate-y-0 pointer-events-auto"
            : "opacity-0 -translate-y-6 pointer-events-none"
        )}
      >
        <Navbar />
      </div>

      {/* ========================================================================= */}
      {/* 1. HERO SECTION (Interactive 3D Particle Galaxy Hero - Astra Inspired) */}
      {/* ========================================================================= */}
      <div id="hero" className="scroll-mt-24 sm:scroll-mt-28">
        <ParticleGalaxyHero
          showHeroText={showHeroText}
          showChrome={showChrome}
        />
      </div>

      <div className="transition-opacity duration-700 ease-out">
        {/* ========================================================================= */}
        {/* 2. ABOUT COGNIZIUM SECTION */}
        {/* ========================================================================= */}
        <motion.section
          id="about"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          viewport={{ once: true, margin: "0px" }}
          className="relative z-10 py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 scroll-mt-24 sm:scroll-mt-28"
          aria-labelledby="about-heading"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Header Block: Main Heading */}
            {/* On mobile: row 1 (at the very top!). On desktop: row 1, col-span-6, col-start-1 (top of left column!) */}
            <div className="lg:col-span-6 lg:col-start-1 lg:row-start-1 space-y-3 sm:space-y-4">
              <LineMaskSplit
                id="about-heading"
                as="h2"
                splitMode="lines"
                className="text-3xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-white leading-tight font-sans"
                segments={[
                  { text: "WHAT IS ", className: "text-white" },
                  { text: "COGNIZIUM?", gradient: "morph" },
                ]}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                staggerAmount={0.08}
              />
            </div>

            {/* Card Fan Block */}
            {/* On mobile: row 2 (middle position, between heading and paragraph!). On desktop: col-span-6, col-start-7, row-start-1, row-span-2 (right column!) */}
            <div className="lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 flex items-center justify-center w-full py-2 sm:py-4 lg:py-0 overflow-visible">
              <CardFan />
            </div>

            {/* Paragraph Block */}
            {/* On mobile: row 3 (bottom position, below the card fan!). On desktop: row 2, col-span-6, col-start-1 (bottom of left column, under heading!) */}
            <div className="lg:col-span-6 lg:col-start-1 lg:row-start-2 space-y-6">
              <LineMaskSplit
                as="p"
                splitMode="lines"
                className="text-sm sm:text-base text-zinc-300 font-normal leading-relaxed max-w-xl"
                segments={[
                  {
                    text: "Cognizium is an annual inter-campus cultural and intellectual festival held at Jamia Sirajul Huda in Kuttiady, Kerala, where the vibrant rhythm of artistry meets the quiet brilliance of the written word. Organized by HIDA, this three-day celebration brings together more than 700 student candidates from participating campuses to compete in a rich tapestry of stage, off-stage, and academic events, ranging from fine arts, painting, and design to eloquent public speaking and literary pursuits. The 2026 edition of ",
                    className: "text-zinc-300 font-normal",
                  },
                  {
                    text: "Cognizium",
                    className: "text-white font-medium underline underline-offset-4 decoration-[var(--cognizium-gradient-start)] hover:text-[var(--cognizium-gradient-start)] transition-colors",
                    href: "https://www.cognizium.in/",
                    target: "_blank",
                    rel: "noopener noreferrer",
                  },
                  {
                    text: ', poetically themed "Zarrah Horizon — The Next Decimal," unfolds from November 20 to 22, 2026, illuminating the campus with youthful imagination, scholarly depth, and creative camaraderie.',
                    className: "text-zinc-300 font-normal",
                  },
                ]}
                transition={{ duration: 0.7, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                staggerAmount={0.06}
              />
            </div>
          </div>
        </motion.section>

        {/* ========================================================================= */}
        {/* 3. THEME SECTION */}
        {/* ========================================================================= */}
        <motion.section
          id="theme"
          initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="relative z-10 py-24 px-4 sm:px-6 max-w-7xl mx-auto border-b border-[var(--cognizium-gradient-start)]/20 transform-gpu will-change-transform bg-black/60 scroll-mt-24 sm:scroll-mt-28"
      >
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6 w-full">
            <LineMaskSplit
              as="h2"
              splitMode="lines"
              className="text-4xl sm:text-5xl font-black uppercase tracking-tight text-white leading-tight font-sans"
              segments={[
                { text: "Decimal Voices | \n", className: "text-white" },
                { text: "The Next Decimal", gradient: "morph" },
              ]}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              staggerAmount={0.08}
            />

            <LineMaskSplit
              as="p"
              splitMode="lines"
              text="The universe operates on absolute cosmic precision, not approximations. From galactic orbits to cellular differentiation, everything is controlled by microscopic measurements. Discover why the truth resides not in 'rounding off' realities, but in the epistemic curiosity to search for the next decimal."
              className="text-zinc-300 text-base sm:text-lg leading-relaxed font-light"
              transition={{ duration: 0.65, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            />

            <div className="hidden lg:block pt-2">
              <Link
                href="/concept"
                className="group relative overflow-hidden inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all hover:scale-105"
              >
                <span className="absolute top-1 right-2 text-[0.5rem] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-black/80 select-none pointer-events-none">
                  [0.004]
                </span>
                <span>Read Full Concept</span>
                <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 relative w-full">
            <div className="p-8 rounded-3xl bg-zinc-950/80 backdrop-blur-md border border-[var(--cognizium-gradient-start)]/25 space-y-6 relative overflow-hidden">
              <div className="border-b border-zinc-800 pb-4 flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[var(--cognizium-gradient-start)] uppercase tracking-widest">
                  COSMIC PRECISION
                </span>
                <span className="text-xs font-mono text-[var(--cognizium-gradient-end)] font-semibold">
                  0.000000001…
                </span>
              </div>

              <blockquote className="text-base text-zinc-200 font-sans leading-relaxed">
                &ldquo;Truth resides not in approximations, but in precision. Scroll less. Measure more. The next decimal is where the noise ends and the signal begins.&rdquo;
              </blockquote>

              <div className="pt-4 border-t border-zinc-900 flex items-center justify-between">
                <div>
                  <span className="font-extrabold text-white text-sm block">DECIMAL VOICES 2026</span>
                  <span className="text-xs text-zinc-400">Epistemic & Academic Vision</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[var(--cognizium-gradient-start)]/10 border border-[var(--cognizium-gradient-start)]/30 flex items-center justify-center text-[var(--cognizium-gradient-start)]">
                  <Sparkles className="w-5 h-5" />
                </div>
              </div>
            </div>
          </div>

          {/* Mobile-Only Concept Button at the Very Bottom of Section */}
          <div className="lg:hidden w-full pt-2">
            <Link
              href="/concept"
              className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all w-full sm:w-auto"
            >
              <span className="absolute top-1 right-2 text-[0.5rem] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-black/80 select-none pointer-events-none">
                [0.004]
              </span>
              <span>Read Full Concept</span>
              <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* 3. BROCHURE CTA SECTION */}
      {/* ========================================================================= */}
      <section id="brochure-cta" className="relative z-10 w-full bg-black/60 scroll-mt-24 sm:scroll-mt-28">
        {/* Full-bleed gradient banner — mirrors the reference layout */}
        <div className="w-full bg-gradient-to-r from-[#86f5f6] via-[#a8f5d0] to-[#f5f8a9] px-6 sm:px-12 lg:px-24 py-24 sm:py-28 lg:py-32 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 sm:gap-10">

          {/* Left: large bold title + subtitle */}
          <div className="space-y-3 sm:space-y-4 max-w-3xl">
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-black leading-tight tracking-tight uppercase">
              Discover the Official Festival Brochure
            </h2>
            <p className="text-black/75 text-base sm:text-lg md:text-xl font-medium leading-relaxed max-w-2xl">
              Explore the official Cognizium 2026 digital brochure to discover the full Decimal Voices theme.
            </p>
          </div>

          {/* Right: prominent large pill button */}
          <div className="shrink-0 pt-2 lg:pt-0">
            <Link
              href="/brochure"
              className="group relative overflow-hidden inline-flex items-center justify-center gap-3 px-8 sm:px-10 py-4 sm:py-5 rounded-full bg-black text-white font-black text-base sm:text-lg uppercase tracking-wider hover:bg-zinc-900 transition-all hover:scale-105 shadow-2xl hover:shadow-black/40 whitespace-nowrap"
            >
              <span className="absolute top-2 right-4 text-[0.5625rem] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-[#86f5f6] select-none pointer-events-none">
                [0.005]
              </span>
              <span>Read full brochure</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 4. FESTIVAL STAGES SHOWCASE */}
      {/* ========================================================================= */}
      <motion.section
        id="stages"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="relative z-10 py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 scroll-mt-24 sm:scroll-mt-28"
        aria-labelledby="stages-heading"
      >
        {/* Invisible anchor preserving backward compatibility with /#zones navigation */}
        <div id="zones" className="absolute -top-28 pointer-events-none" aria-hidden="true" />

        <div className="text-left space-y-3 max-w-3xl mb-12 sm:mb-14">
          <LineMaskSplit
            id="stages-heading"
            as="h2"
            splitMode="lines"
            className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight font-sans"
            segments={[
              { text: "Festival ", className: "text-white" },
              { text: "Stages", gradient: "morph" },
            ]}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
          <LineMaskSplit
            as="p"
            splitMode="lines"
            text="Four distinctive stages, one shared celebration of creativity, knowledge, and expression."
            className="text-zinc-400 text-sm sm:text-base font-light max-w-2xl leading-relaxed"
            transition={{ duration: 0.65, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {FESTIVAL_STAGES.map((stage, idx) => {
            const IconComponent = stage.icon;
            return (
              <motion.div
                key={stage.num}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.5, delay: 0.08 * (idx + 1), ease: "easeOut" }
                }
                viewport={{ once: true, margin: "0px" }}
                className={cn(
                  "p-6 sm:p-8 rounded-2xl sm:rounded-3xl bg-zinc-950/80 border border-white/[0.08] transition-all duration-300 space-y-6 group flex flex-col justify-between relative overflow-hidden shadow-xl hover:-translate-y-1",
                  stage.accentBorder
                )}
              >
                {/* Subtle Ambient Radial Glow */}
                <div
                  className={cn(
                    "absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl to-transparent rounded-bl-full pointer-events-none transition-colors",
                    stage.glowColor
                  )}
                  aria-hidden="true"
                />

                <div className="space-y-4 relative z-10">
                  <div className="flex justify-between items-center">
                    <span
                      className={cn(
                        "text-xs font-mono font-bold px-2.5 py-1 rounded-lg border",
                        stage.badgeStyle
                      )}
                    >
                      {stage.badge}
                    </span>
                    <div
                      className={cn(
                        "w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center group-hover:scale-105 transition-transform",
                        stage.iconColor
                      )}
                    >
                      <IconComponent className="w-5 h-5" />
                    </div>
                  </div>

                  <h3
                    className={cn(
                      "text-2xl sm:text-3xl font-black uppercase text-white tracking-tight transition-colors",
                      stage.textColor
                    )}
                  >
                    {stage.name}
                  </h3>
                </div>

                <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-400 relative z-10">
                  <span className="text-zinc-500 uppercase tracking-wider">Cognizium 2026</span>
                  <span className="flex items-center gap-1.5 font-bold uppercase tracking-widest text-[var(--cognizium-gradient-start)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--cognizium-gradient-start)] animate-pulse" />
                    Stage // {stage.num}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* 5. LATEST RESULTS SECTION */}
      {/* ========================================================================= */}
      <LatestResultsSection prefersReducedMotion={Boolean(prefersReducedMotion)} />

      {/* ========================================================================= */}
      {/* 6. CHAMPIONSHIP STANDINGS SHOWCASE */}
      {/* ========================================================================= */}
      <motion.section
        id="leaderboard"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="relative z-10 py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 scroll-mt-24 sm:scroll-mt-28"
      >
        <div className="mb-10 text-left flex flex-col items-start space-y-2">
          <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Championship <span className="text-transparent bg-clip-text bg-[image:var(--cognizium-gradient-linear)]">Standings</span>
          </h2>
          <p className="text-zinc-400 text-sm sm:text-base font-light max-w-2xl leading-relaxed">
            Inter-campus championship standings and category rankings across all festival competition zones.
          </p>
        </div>

        {/* Branded Status Card */}
        <div className="w-[92%] sm:w-full max-w-[540px] mx-auto p-6 sm:p-8 rounded-2xl bg-zinc-950/90 border border-white/[0.08] text-center space-y-4 relative overflow-hidden shadow-2xl font-sans">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[var(--cognizium-gradient-start)] shadow-inner">
            <Trophy className="w-6 h-6 text-[var(--cognizium-gradient-start)]" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <span className="text-[0.6875rem] font-mono font-bold uppercase tracking-widest text-[var(--cognizium-gradient-start)] block">
              Inter-Campus Championship • Zarrah Horizon
            </span>
            <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Official Team Standings
            </h3>
            <p className="text-sm sm:text-base text-zinc-200 font-medium leading-relaxed font-sans">
              Official team standings are currently unavailable.
            </p>
            <p className="text-xs sm:text-sm text-zinc-400 font-mono leading-relaxed">
              Please contact your festival coordinator for assistance.
            </p>
          </div>

          {/* Competing Teams Chips */}
          <div className="pt-2 border-t border-zinc-900/80">
            <span className="text-[0.625rem] uppercase font-bold text-zinc-500 block mb-2 font-mono">
              Participating Teams
            </span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {[
                { name: "NABLAX", color: "#86f5f6" },
                { name: "MATRIX", color: "#f5f8a9" },
                { name: "SCALARX", color: "#a8f5d0" },
                { name: "NOMOPHY", color: "#38bdf8" },
                { name: "LOGIPHY", color: "#fb7185" },
                { name: "METRIPHY", color: "#c084fc" },
              ].map((team) => (
                <span
                  key={team.name}
                  className="px-2.5 py-1 rounded-lg bg-black border border-white/[0.08] text-[0.6875rem] font-mono text-zinc-300 flex items-center gap-1.5"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: team.color }}
                  />
                  <span className="font-semibold text-white">{team.name}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* 5. BEYOND THE FRAME: 16:9 CINEMATIC SHOWCASE */}
      {/* ========================================================================= */}
      <BeyondTheFrame />

      {/* ========================================================================= */}
      {/* 6. MOMENTS IN MOTION: 9:16 VERTICAL REELS & SHORTS */}
      {/* ========================================================================= */}
      <MomentsInMotion />

      {/* ========================================================================= */}
      {/* 7. GALLERY & HIGHLIGHTS */}
      {/* ========================================================================= */}
      <motion.section
        id="gallery"
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="relative z-10 py-24 px-4 sm:px-6 max-w-7xl mx-auto transform-gpu will-change-transform bg-black/60 overflow-hidden sm:overflow-visible scroll-mt-24 sm:scroll-mt-28"
      >
        <div className="text-left space-y-4 max-w-3xl mb-16">
          <LineMaskSplit
            as="h2"
            splitMode="lines"
            className="text-4xl sm:text-5xl font-black uppercase text-white tracking-tight font-sans"
            segments={[
              { text: "Gallery & ", className: "text-white" },
              { text: "Highlights", gradient: "morph" },
            ]}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
          <LineMaskSplit
            as="p"
            splitMode="lines"
            text="Capturing unforgettable moments of artistic brilliance and stage performances."
            className="text-zinc-400 text-sm max-w-2xl"
            transition={{ duration: 0.65, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>

        {/* Interactive Photo Showcase Lightbox Gallery */}
        <GalleryLightbox maxDisplayCount={4} limit={8} />
      </motion.section>
    </div>

    {/* Non-intrusive Dev Diagnostic HUD */}
    <ScrollGradientHUD />
  </div>
  );
}
