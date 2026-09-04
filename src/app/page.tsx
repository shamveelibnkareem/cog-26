"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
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
  ChevronRight,
  Terminal,
  Layers,
  Palette,
  Image as ImageIcon
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CheckResultsModal } from "@/components/ui/CheckResultsModal";
import { GalleryLightbox } from "@/components/ui/GalleryLightbox";
import { fetchTeams, fetchRegistrations } from "@/lib/supabaseData";

const DEFAULT_TICKER_MESSAGES = [
  "NABLAX LEADS OVERALL CHAMPIONSHIP WITH 122 POINTS",
  "SCALARX & MATRIX IN TIGHT RACE FOR TOP CHAMPIONSHIP TITLE",
  "DECIPHY LEADS HI ZONE INTER CAMPUS LEADERBOARD WITH 84 PTS",
  "NOMOPHY TOPS D ZONE CAMPUS STANDINGS WITH 68 PTS",
  "STUDENT DIGITAL ENTRY QR PASSES READY IN PARTICIPANT PORTAL",
  "LIVE EVENT SCORING ACTIVE ACROSS ALL 3 COMPETITION ZONES"
];

export default function Home() {
  const [tickerMessages, setTickerMessages] = useState<string[]>(DEFAULT_TICKER_MESSAGES);
  const [currentMsgIndex, setCurrentMsgIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [typingSpeed, setTypingSpeed] = useState(40);
  const [isResultsModalOpen, setIsResultsModalOpen] = useState(false);

  // Mobile Scroll Reveal State for Text Content
  const [textInView, setTextInView] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);

  // Top 3 Leaderboard Teams State from Supabase
  const [topTeams, setTopTeams] = useState<
    Array<{
      id: string;
      name: string;
      code: string;
      total_points: number;
      gold_count: number;
      silver_count: number;
      color_hex: string;
    }>
  >([]);

  // Dynamic Data Connection: Fetch latest standings from Supabase
  useEffect(() => {
    async function loadLiveStandingsData() {
      try {
        const [teams, regs] = await Promise.all([
          fetchTeams(),
          fetchRegistrations(),
        ]);

        if (teams && teams.length > 0) {
          const processedTeams = teams.map((team) => {
            const teamRegs = (regs || []).filter(
              (r) =>
                (r.team_name && r.team_name.trim().toLowerCase() === team.name.trim().toLowerCase()) ||
                (r.team_name && r.team_name.trim().toLowerCase() === team.code.trim().toLowerCase())
            );
            const uniqueGoldEvents = new Set(teamRegs.filter((r) => r.rank === 1).map((r) => r.event_id));
            const uniqueSilverEvents = new Set(teamRegs.filter((r) => r.rank === 2).map((r) => r.event_id));
            const goldCount = uniqueGoldEvents.size;
            const silverCount = uniqueSilverEvents.size;

            return {
              id: team.id,
              name: team.name,
              code: team.code || team.name.substring(0, 3).toUpperCase(),
              total_points: typeof team.published_score === "number" ? team.published_score : (team.total_points || 0),
              gold_count: Math.max(team.gold_count || 0, goldCount),
              silver_count: Math.max(team.silver_count || 0, silverCount),
              color_hex: team.color_hex || "#86f5f6",
            };
          });

          const sorted = [...processedTeams].sort((a, b) => b.total_points - a.total_points);
          setTopTeams(sorted.slice(0, 3));

          const leader = sorted[0];
          const second = sorted[1];
          const third = sorted[2];

          const liveMsgs: string[] = [];
          if (leader) {
            liveMsgs.push(`${leader.name.toUpperCase()} LEADS OVERALL CHAMPIONSHIP WITH ${leader.total_points} POINTS`);
          }
          if (second && third) {
            liveMsgs.push(`${second.name.toUpperCase()} (${second.total_points} PTS) & ${third.name.toUpperCase()} (${third.total_points} PTS) IN TIGHT RACE FOR TOP CHAMPIONSHIP TITLE`);
          }

          const hiZoneCampusLeader = [...teams]
            .filter((t) => t.zone_points?.HI_ZONE_CAMPUS)
            .sort((a, b) => (b.zone_points?.HI_ZONE_CAMPUS || 0) - (a.zone_points?.HI_ZONE_CAMPUS || 0))[0];
          if (hiZoneCampusLeader) {
            liveMsgs.push(`${hiZoneCampusLeader.name.toUpperCase()} LEADS HI ZONE CAMPUS LEADERBOARD WITH ${hiZoneCampusLeader.zone_points.HI_ZONE_CAMPUS} PTS`);
          }

          const dZoneLeader = [...teams]
            .filter((t) => t.zone_points?.D_ZONE)
            .sort((a, b) => (b.zone_points?.D_ZONE || 0) - (a.zone_points?.D_ZONE || 0))[0];
          if (dZoneLeader) {
            liveMsgs.push(`${dZoneLeader.name.toUpperCase()} TOPS D ZONE CAMPUS STANDINGS WITH ${dZoneLeader.zone_points.D_ZONE} PTS`);
          }

          liveMsgs.push("STUDENT DIGITAL ENTRY QR PASSES READY IN PARTICIPANT PORTAL");
          liveMsgs.push("LIVE EVENT SCORING ACTIVE ACROSS ALL 3 COMPETITION ZONES");

          if (liveMsgs.length > 0) {
            setTickerMessages(liveMsgs);
          }
        }
      } catch (e) {
        console.error("Failed to fetch dynamic ticker data from Supabase:", e);
      }
    }
    loadLiveStandingsData();
  }, []);

  // Typewriter Terminal Animation Loop
  useEffect(() => {
    if (!tickerMessages || tickerMessages.length === 0) return;

    const fullText = tickerMessages[currentMsgIndex % tickerMessages.length] || "";

    const timer = setTimeout(() => {
      if (!isDeleting) {
        setDisplayText(fullText.substring(0, displayText.length + 1));
        if (displayText.length + 1 === fullText.length) {
          setTypingSpeed(2500);
          setIsDeleting(true);
        } else {
          setTypingSpeed(40);
        }
      } else {
        setDisplayText(fullText.substring(0, displayText.length - 1));
        if (displayText.length === 0) {
          setIsDeleting(false);
          setCurrentMsgIndex((prev) => (prev + 1) % tickerMessages.length);
          setTypingSpeed(500);
        } else {
          setTypingSpeed(20);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [displayText, isDeleting, currentMsgIndex, typingSpeed, tickerMessages]);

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
    <div className="relative min-h-screen bg-black text-white selection:bg-[#86f5f6] selection:text-black">
      {/* Navbar Slide-Down */}
      <div className="animate-slide-down-navbar">
        <Navbar />
      </div>

      {/* Desktop-Only Live Updates Terminal Ticker Bar (Top below Navbar) */}
      <div className="hidden lg:block w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-12 pt-3 pb-1 relative z-30 animate-slide-down-ticker">
        <div className="p-3 bg-zinc-950 border border-[#86f5f6]/20 rounded-xl flex items-center gap-3 font-mono text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 font-bold shrink-0">
            <Terminal className="w-3.5 h-3.5" /> LIVE UPDATES
          </div>
          <div className="text-[#86f5f6] tracking-wide truncate flex items-center">
            <span>{displayText}</span>
            <span className="inline-block w-2 h-4 bg-[#86f5f6] ml-1.5 animate-pulse shrink-0" />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. HERO SECTION (Clean Native Scroll, No Viewport Trapping) */}
      {/* ========================================================================= */}
      <section className="relative py-12 lg:py-16 px-4 sm:px-6 md:px-12 border-b border-[#86f5f6]/20 bg-black">
        
        <div className="max-w-7xl mx-auto w-full my-auto flex flex-col lg:grid lg:grid-cols-2 gap-8 lg:gap-8 items-center relative z-10 py-4 lg:py-2">
          
          {/* 1. GRAPHIC COLUMN (Hidden on Mobile/Tablet, Displayed ONLY on Desktop lg:block) */}
          <div className="hidden lg:block w-full lg:min-h-0 order-2">
            {/* Inner Graphic Container (Locks Coordinate System for Compact Card Clustering) */}
            <div className="relative w-full max-w-md h-[400px] lg:max-w-none lg:h-[400px] lg:max-h-[58vh] scale-90 lg:origin-center flex flex-col items-center justify-center py-0 animate-fade-in-graphic">
              {/* Background Geometric Radial Dot Pattern */}
              <div className="absolute inset-0 bg-[radial-gradient(#86f5f6_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />

              {/* Outer Floating Abstract Frame 1 (Cyan Border) */}
              <div className="absolute w-[320px] h-[320px] rounded-3xl border border-[#86f5f6]/20 bg-zinc-950/40 backdrop-blur-sm animate-float-down" />

              {/* Inner Floating Abstract Circle (Yellow Border) */}
              <div className="absolute w-[270px] h-[270px] rounded-full border border-dashed border-[#f5f8a9]/30 bg-black/60 animate-float-up" />

              {/* Floating Theme Card 1 (Top Right): Data Precision */}
              <motion.div
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.05, ease: "easeOut" }}
                className="absolute top-2 right-2 p-4 rounded-2xl bg-zinc-950 border border-[#86f5f6]/30 space-y-2 animate-float-down z-20 w-60 transform-gpu will-change-transform"
              >
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider">
                  <span>DATA PRECISION</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] font-mono font-bold text-xs">
                    <Palette className="w-4 h-4 text-[#86f5f6]" />
                  </div>
                  <div>
                    <span className="font-bold text-white text-xs block">Data Precision</span>
                    <span className="text-[10px] text-zinc-400 font-mono">Extract the nuances of truth</span>
                  </div>
                </div>
              </motion.div>

              {/* Floating Theme Card 2 (Bottom Left): Intellectual Discipline */}
              <motion.div
                initial={{ opacity: 0, x: -40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.05, ease: "easeOut" }}
                className="absolute bottom-4 left-2 p-4 rounded-2xl bg-zinc-950 border border-[#f5f8a9]/30 space-y-2 animate-float-up z-20 w-60 transform-gpu will-change-transform"
              >
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#f5f8a9] uppercase tracking-wider">
                  <span>INTELLECTUAL DISCIPLINE</span>
                  <Flame className="w-3.5 h-3.5 text-[#f5f8a9]" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9] font-mono font-bold text-xs">
                    <ImageIcon className="w-4 h-4 text-[#f5f8a9]" />
                  </div>
                  <div>
                    <span className="font-bold text-white text-xs block">Intellectual Discipline</span>
                    <span className="text-[10px] text-zinc-400 font-mono">Philosophically precise inquiry</span>
                  </div>
                </div>
              </motion.div>

              {/* Center Motif Art Badge: Cosmic Precision */}
              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0, ease: "easeOut" }}
                className="relative z-30 p-6 rounded-3xl bg-zinc-950 border border-[#86f5f6]/30 text-center space-y-3 max-w-xs animate-float-drift transform-gpu will-change-transform"
              >
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-black font-black text-xl mx-auto">
                  <Palette className="w-7 h-7 text-black" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-widest block">
                    THE NEXT DECIMAL
                  </span>
                  <h3 className="text-lg font-extrabold text-white mt-0.5">Cosmic Precision</h3>
                  <span className="text-[10px] text-zinc-400 block mt-1 font-mono uppercase tracking-wider">
                    EPISTEMIC CURIOSITY • MICRO-RESPONSIBILITIES
                  </span>
                </div>
              </motion.div>
            </div>
          </div>

          {/* 2. MOBILE-ONLY LIVE UPDATES TICKER BAR */}
          <div className="order-2 lg:hidden w-full pt-2 pb-4 z-30 animate-slide-down-ticker">
            <div className="p-3 bg-zinc-950 border border-[#86f5f6]/20 rounded-xl flex items-center gap-3 font-mono text-xs">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 font-bold shrink-0">
                <Terminal className="w-3.5 h-3.5" /> LIVE UPDATES
              </div>
              <div className="text-[#86f5f6] tracking-wide truncate flex items-center">
                <span>{displayText}</span>
                <span className="inline-block w-2 h-4 bg-[#86f5f6] ml-1.5 animate-pulse shrink-0" />
              </div>
            </div>
          </div>

          {/* 3. TEXT COLUMN (Order-1 across all screen sizes, full width on mobile) */}
          <div
            ref={textRef}
            className="order-1 space-y-6 lg:space-y-4 text-left flex flex-col items-start pt-2 lg:pt-0 w-full"
          >
            {/* Main Title */}
            <h1
              className={cn(
                "text-4xl sm:text-6xl lg:text-5xl xl:text-6xl font-black tracking-tight leading-none uppercase transition-all duration-700 ease-out lg:animate-slide-in-left-title",
                textInView
                  ? "opacity-100 translate-y-0 lg:translate-x-0"
                  : "opacity-0 translate-y-10 lg:translate-y-0 lg:-translate-x-12"
              )}
            >
              <span className="text-white block">COGNIZIUM 2026</span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9]">
                THE NEXT DECIMAL
              </span>
            </h1>

            {/* Subtitle */}
            <p
              className={cn(
                "text-base sm:text-lg lg:text-sm xl:text-base text-zinc-400 max-w-xl font-light leading-relaxed transition-all duration-700 ease-out lg:animate-slide-in-left-subtitle",
                textInView
                  ? "opacity-100 translate-y-0 lg:translate-x-0"
                  : "opacity-0 translate-y-10 lg:translate-y-0 lg:-translate-x-12"
              )}
            >
              Step into the ultimate arena of artistic brilliance and intellectual discipline. Organized by HIDA, Cognizium 2026 brings together 700+ visionaries across 3 dynamic zones for a fierce inter-team cultural showdown. Where precision meets passion, every performance matters, and every decimal counts.
            </p>

            {/* Primary CTA Buttons (Left Slide-In Stagger 3 on Desktop) */}
            <div
              className={cn(
                "flex flex-wrap justify-start gap-4 lg:gap-3 pt-2 lg:pt-1 transition-all duration-700 ease-out lg:animate-slide-in-left-buttons",
                textInView
                  ? "opacity-100 translate-y-0 lg:translate-x-0"
                  : "opacity-0 translate-y-10 lg:translate-y-0 lg:-translate-x-12"
              )}
            >
              <Link
                href="/standings"
                className="inline-flex items-center gap-2 px-7 lg:px-6 py-3.5 lg:py-3 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-95 transition-all hover:scale-105"
              >
                <Trophy className="w-4 h-4 text-black" /> View Live Standings <ArrowRight className="w-4 h-4 text-black" />
              </Link>

              <Link
                href="/student"
                className="inline-flex items-center gap-2 px-7 lg:px-6 py-3.5 lg:py-3 rounded-xl font-extrabold text-sm bg-zinc-950 border border-[#86f5f6]/40 text-[#86f5f6] hover:bg-zinc-900 transition-all hover:scale-105 font-mono"
              >
                <User className="w-4 h-4 text-[#86f5f6]" /> Participant Login
              </Link>

              <Link
                href="/results"
                className="inline-flex items-center gap-2 px-7 lg:px-6 py-3.5 lg:py-3 rounded-xl font-extrabold text-sm bg-zinc-950 border border-zinc-800 text-zinc-200 hover:border-[#86f5f6]/40 hover:text-white transition-all font-mono"
              >
                <Activity className="w-4 h-4 text-[#86f5f6]" /> Event Results
              </Link>
            </div>

            {/* Key Metrics Counter Strip (Left Slide-In Stagger 4 on Desktop) */}
            <div
              className={cn(
                "pt-4 lg:pt-2 grid grid-cols-3 gap-4 lg:gap-3 max-w-md w-full text-left transition-all duration-700 ease-out lg:animate-slide-in-left-stats",
                textInView
                  ? "opacity-100 translate-y-0 lg:translate-x-0"
                  : "opacity-0 translate-y-10 lg:translate-y-0 lg:-translate-x-12"
              )}
            >
              <div className="p-3.5 lg:p-3 bg-zinc-950 border border-[#86f5f6]/20 rounded-2xl text-left">
                <span className="text-2xl sm:text-3xl lg:text-2xl xl:text-3xl font-extrabold text-[#86f5f6] font-mono block">15+</span>
                <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider">TEAMS</span>
              </div>
              <div className="p-3.5 lg:p-3 bg-zinc-950 border border-[#f5f8a9]/20 rounded-2xl text-left">
                <span className="text-2xl sm:text-3xl lg:text-2xl xl:text-3xl font-extrabold text-[#f5f8a9] font-mono block">3</span>
                <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider">ZONES</span>
              </div>
              <div className="p-3.5 lg:p-3 bg-zinc-950 border border-zinc-800 rounded-2xl text-left">
                <span className="text-2xl sm:text-3xl lg:text-2xl xl:text-3xl font-extrabold text-white font-mono block">700+</span>
                <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider">CANDIDATES</span>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2. THEME SECTION */}
      {/* ========================================================================= */}
      <motion.section
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="py-24 px-4 sm:px-6 max-w-7xl mx-auto border-b border-[#86f5f6]/20 transform-gpu will-change-transform"
      >
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6 w-full">
            <div className="inline-block px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono font-bold uppercase tracking-widest">
              FESTIVAL CONCEPT & THEME
            </div>

            <h2 className="text-4xl sm:text-5xl font-black uppercase tracking-tight text-white leading-tight">
              Decimal Voices | <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                The Next Decimal
              </span>
            </h2>

            <p className="text-zinc-300 text-base sm:text-lg leading-relaxed font-light">
              The universe operates on absolute cosmic precision, not approximations. From galactic orbits to cellular differentiation, everything is controlled by microscopic measurements. Discover why the truth resides not in &apos;rounding off&apos; realities, but in the epistemic curiosity to search for the next decimal.
            </p>

            <div className="hidden lg:block pt-2">
              <Link
                href="/concept"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-95 transition-all hover:scale-105"
              >
                Read Full Concept <ArrowRight className="w-4 h-4 text-black" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 relative w-full">
            <div className="p-8 rounded-3xl bg-zinc-950 border border-[#86f5f6]/20 space-y-6 relative overflow-hidden">
              <div className="border-b border-zinc-800 pb-4 flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[#86f5f6] uppercase tracking-widest">
                  COSMIC PRECISION
                </span>
                <span className="text-xs font-mono text-[#f5f8a9] font-semibold">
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
                <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
                  <Sparkles className="w-5 h-5" />
                </div>
              </div>
            </div>
          </div>

          {/* Mobile-Only Concept Button at the Very Bottom of Section */}
          <div className="lg:hidden w-full pt-2">
            <Link
              href="/concept"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-95 transition-all w-full sm:w-auto"
            >
              Read Full Concept <ArrowRight className="w-4 h-4 text-black" />
            </Link>
          </div>
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* 3. BROCHURE CTA SECTION */}
      {/* ========================================================================= */}
      <motion.section
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="w-full transform-gpu will-change-transform"
      >
        {/* Full-bleed gradient banner — mirrors the reference layout */}
        <div className="w-full bg-gradient-to-r from-[#86f5f6] via-[#a8f5d0] to-[#f5f8a9] px-6 sm:px-12 lg:px-24 py-24 sm:py-28 lg:py-32 flex flex-col sm:flex-row items-center justify-between gap-8">

          {/* Left: bold title + subtitle */}
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-black text-black leading-snug">
              Discover the Official Festival Brochure
            </h2>
            <p className="text-black/60 text-sm font-medium leading-relaxed">
              Download the official Cognizium 2026 brochure to explore events, zones, schedules &amp; the full Decimal Voices theme.
            </p>
          </div>

          {/* Right: pill button */}
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link
              href="/brochure"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-black text-white font-extrabold text-sm uppercase tracking-wide hover:bg-zinc-900 transition-all hover:scale-105 whitespace-nowrap"
            >
              <Layers className="w-4 h-4" />
              View Flipbook
            </Link>
            <a
              href="/brochure.pdf"
              download
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white/20 border border-black/20 text-black font-extrabold text-sm uppercase tracking-wide hover:bg-white/30 transition-all hover:scale-105 whitespace-nowrap"
            >
              <ArrowRight className="w-4 h-4" />
              Download PDF
            </a>
          </div>
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* 4. ZONES / STAGES GRID */}
      {/* ========================================================================= */}
      <motion.section
        id="zones"
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="py-24 px-4 sm:px-6 max-w-7xl mx-auto border-b border-[#86f5f6]/20 transform-gpu will-change-transform"
      >
        <div className="text-left space-y-4 max-w-3xl mb-16">
          <h2 className="text-4xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Festival <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Zones & Stages</span>
          </h2>
          <p className="text-zinc-400 text-sm">
            Events are conducted concurrently across 3 specialized zones with live scoring desks.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Zone 1: Hi Zone */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
            viewport={{ once: true, margin: "0px" }}
            className="p-8 rounded-2xl bg-zinc-950 border border-[#86f5f6]/20 hover:border-[#86f5f6]/50 transition-all space-y-6 group flex flex-col justify-between transform-gpu will-change-transform"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
                  <Trophy className="w-6 h-6" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-white group-hover:text-[#86f5f6]">Hi Zone Arena</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Main stage featuring premier fine arts, oil painting, water color impressionism, and flagship solo competitions.
              </p>
            </div>
            <div className="pt-4 border-t border-zinc-900 space-y-2 text-xs text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Venue:</span>
                <span className="font-semibold text-white flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#86f5f6]" /> Main Auditorium & Studio A</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Teams:</span>
                <span className="font-semibold text-[#86f5f6]">NABLAX, MATRIX, SCALARX + Inter</span>
              </div>
            </div>
          </motion.div>

          {/* Zone 2: P Zone */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
            viewport={{ once: true, margin: "0px" }}
            className="p-8 rounded-2xl bg-zinc-950 border border-[#f5f8a9]/20 hover:border-[#f5f8a9]/50 transition-all space-y-6 group flex flex-col justify-between transform-gpu will-change-transform"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div className="w-12 h-12 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9]">
                  <Sparkles className="w-6 h-6" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-white group-hover:text-[#f5f8a9]">P Zone Arena</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Dedicated arena for charcoal portraiture, clay modeling, graphic design, and expressive sketching events.
              </p>
            </div>
            <div className="pt-4 border-t border-zinc-900 space-y-2 text-xs text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Venue:</span>
                <span className="font-semibold text-white flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#f5f8a9]" /> Exhibition Hall 2 & Studio B</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Teams:</span>
                <span className="font-semibold text-[#f5f8a9]">NABLAX, MATRIX, SCALARX</span>
              </div>
            </div>
          </motion.div>

          {/* Zone 3: D Zone */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: "easeOut" }}
            viewport={{ once: true, margin: "0px" }}
            className="p-8 rounded-2xl bg-zinc-950 border border-[#86f5f6]/20 hover:border-[#86f5f6]/50 transition-all space-y-6 group flex flex-col justify-between transform-gpu will-change-transform"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
                  <Award className="w-6 h-6" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-white group-hover:text-[#86f5f6]">D Zone Arena</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Specialized stage featuring regional house teams including NOMOPHY, LOGIPHY, and METRIPHY in high-energy contests.
              </p>
            </div>
            <div className="pt-4 border-t border-zinc-900 space-y-2 text-xs text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Venue:</span>
                <span className="font-semibold text-white flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#86f5f6]" /> Open Air Amphitheatre</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Teams:</span>
                <span className="font-semibold text-[#86f5f6]">NOMOPHY, LOGIPHY, METRIPHY, etc.</span>
              </div>
            </div>
          </motion.div>
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* 4. LIVE LEADERBOARD PREVIEW */}
      {/* ========================================================================= */}
      <motion.section
        id="leaderboard"
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="py-24 px-4 sm:px-6 max-w-7xl mx-auto border-b border-[#86f5f6]/20 transform-gpu will-change-transform"
      >
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
          <div>
            <h2 className="text-4xl sm:text-5xl font-black uppercase text-white tracking-tight">
              Championship <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Leaderboard</span>
            </h2>
          </div>

          <Link
            href="/standings"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs transition-all hover:scale-105"
          >
            Open Full Leaderboard <ChevronRight className="w-4 h-4 text-black" />
          </Link>
        </div>

        {/* Top 3 Teams Leaderboard Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {topTeams.length === 0 ? (
            // Fallback Empty State if database has no scores yet
            [1, 2, 3].map((placeNum) => (
              <div
                key={placeNum}
                className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-6"
              >
                <div className="flex justify-between items-center font-mono">
                  <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">
                    TEAM CODE: ---
                  </span>
                  <span className="text-xs font-bold text-zinc-500">
                    {placeNum === 1 ? "1ST PLACE" : placeNum === 2 ? "2ND PLACE" : "3RD PLACE"}
                  </span>
                </div>

                <div>
                  <h3 className="text-3xl font-black text-zinc-600">---</h3>
                </div>

                <div className="py-4 border-y border-zinc-900 flex justify-between items-center font-mono">
                  <div>
                    <span className="text-xs text-zinc-500 block uppercase font-sans">Total Points</span>
                    <span className="text-4xl font-extrabold text-zinc-600">
                      0 <span className="text-xs font-sans text-zinc-500">pts</span>
                    </span>
                  </div>
                  <div className="flex gap-2 text-xs font-bold text-zinc-500">
                    <span className="px-2 py-1 bg-zinc-900 rounded border border-zinc-800">0 Gold</span>
                    <span className="px-2 py-1 bg-zinc-900 rounded border border-zinc-800">0 Silver</span>
                  </div>
                </div>

                <p className="text-xs text-zinc-500">
                  Official competition standings will update as live results are published.
                </p>
              </div>
            ))
          ) : (
            topTeams.map((team, idx) => {
              const rankNum = idx + 1;
              const rankLabel = rankNum === 1 ? "1ST PLACE" : rankNum === 2 ? "2ND PLACE" : "3RD PLACE";
              const isFirst = rankNum === 1;
              const isSecond = rankNum === 2;

              const accentColor = isFirst ? "#86f5f6" : isSecond ? "#f5f8a9" : "#ffffff";
              const borderClass = isFirst
                ? "border-[#86f5f6]/40"
                : isSecond
                ? "border-zinc-800 hover:border-[#f5f8a9]/40"
                : "border-zinc-800 hover:border-[#86f5f6]/40";

              return (
                <motion.div
                  key={team.id || team.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.1 * rankNum, ease: "easeOut" }}
                  viewport={{ once: true, margin: "0px" }}
                  className={cn(
                    "p-8 rounded-2xl bg-zinc-950 border relative overflow-hidden space-y-6 transition-all transform-gpu will-change-transform",
                    borderClass
                  )}
                >
                  <div className="flex justify-between items-center font-mono">
                    <span className="text-xs font-bold uppercase tracking-widest" style={{ color: accentColor }}>
                      TEAM CODE: {team.code || team.name.slice(0, 3).toUpperCase()}
                    </span>
                    <span className="text-xs font-bold text-zinc-400">{rankLabel}</span>
                  </div>

                  <div>
                    <h3 className="text-3xl font-black text-white">{team.name}</h3>
                  </div>

                  <div className="py-4 border-y border-zinc-900 flex justify-between items-center font-mono">
                    <div>
                      <span className="text-xs text-zinc-400 block uppercase font-sans">Total Points</span>
                      <span className="text-4xl font-extrabold" style={{ color: accentColor }}>
                        {team.total_points} <span className="text-xs font-sans text-zinc-400">pts</span>
                      </span>
                    </div>
                    <div className="flex gap-2 text-xs font-bold text-zinc-300">
                      <span
                        className="px-2 py-1 rounded border"
                        style={{
                          backgroundColor: `${accentColor}15`,
                          color: accentColor,
                          borderColor: `${accentColor}40`,
                        }}
                      >
                        {team.gold_count} Gold
                      </span>
                      <span className="px-2 py-1 bg-zinc-900 text-zinc-300 rounded border border-zinc-800">
                        {team.silver_count} Silver
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-400">
                    {rankNum === 1
                      ? "Leading overall championship standings across all competition zones."
                      : rankNum === 2
                      ? "Chasing 1st place in fine arts, off-stage, and stage categories."
                      : "Strong performance on the overall Cognizium 26 leaderboard."}
                  </p>
                </motion.div>
              );
            })
          )}
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* 5. GALLERY & HIGHLIGHTS */}
      {/* ========================================================================= */}
      <motion.section
        id="gallery"
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="py-24 px-4 sm:px-6 max-w-7xl mx-auto transform-gpu will-change-transform"
      >
        <div className="text-left space-y-4 max-w-3xl mb-16">
          <h2 className="text-4xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Gallery & <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Highlights</span>
          </h2>
          <p className="text-zinc-400 text-sm">
            Capturing unforgettable moments of artistic brilliance and stage performances.
          </p>
        </div>

        {/* Interactive Photo Showcase Lightbox Gallery */}
        <GalleryLightbox />
      </motion.section>

      {/* Floating Action Button (FAB) for Public Results Checking */}
      <button
        onClick={() => setIsResultsModalOpen(true)}
        className="fixed bottom-6 right-6 z-50 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-mono font-extrabold px-5 py-3.5 rounded-full flex items-center gap-2.5 shadow-2xl hover:scale-105 transition-all text-xs sm:text-sm border border-black/20"
        title="Check published competition results"
      >
        <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-black shrink-0" />
        <span>Check your results</span>
      </button>

      {/* Results Checking Modal */}
      <CheckResultsModal
        isOpen={isResultsModalOpen}
        onClose={() => setIsResultsModalOpen(false)}
      />
    </div>
  );
}
