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
  Palette,
  Image as ImageIcon,
  ShieldCheck,
  Layers,
  TrendingUp,
  Clock,
} from "lucide-react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { fetchTeams, fetchRegistrations, fetchEvents } from "@/lib/supabaseData";
import { calculateTeamTotalsFromCandidates } from "@/lib/pointCalculator";

const CheckResultsModal = dynamic(
  () => import("@/components/ui/CheckResultsModal").then((mod) => mod.CheckResultsModal),
  { ssr: false }
);

const GalleryLightbox = dynamic(
  () => import("@/components/ui/GalleryLightbox").then((mod) => mod.GalleryLightbox),
  { ssr: false }
);

const AstrolabeRadar = dynamic(
  () => import("@/components/ui/AstrolabeRadar").then((mod) => mod.AstrolabeRadar),
  { ssr: false }
);

const DEFAULT_TICKER_MESSAGES = [
  "COGNIZIUM 2026: INTER-CAMPUS & REGIONAL ARTS FESTIVAL",
  "LIVE EVENT SCORING ACTIVE ACROSS ALL 3 COMPETITION ZONES",
  "OFFICIAL COMPETITION STANDINGS WILL UPDATE AS RESULTS ARE PUBLISHED",
  "STUDENT DIGITAL ENTRY QR PASSES READY IN PARTICIPANT PORTAL",
  "AWAITING OFFICIAL SCORECARD RELEASES FROM SCRUTINY COMMITTEE"
];

export default function Home() {
  const [tickerMessages, setTickerMessages] = useState<string[]>(DEFAULT_TICKER_MESSAGES);
  const [currentMsgIndex, setCurrentMsgIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [typingSpeed, setTypingSpeed] = useState(40);
  const [isResultsModalOpen, setIsResultsModalOpen] = useState(false);
  const [teamCount, setTeamCount] = useState(10);
  const [eventCount, setEventCount] = useState(40);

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
        const [teams, regs, evts] = await Promise.all([
          fetchTeams(),
          fetchRegistrations(),
          fetchEvents(),
        ]);

        if (teams && teams.length > 0) {
          setTeamCount(teams.length);
        }
        if (evts && evts.length > 0) {
          setEventCount(evts.length);
        }

        if (teams && teams.length > 0) {
          const publishedRegs = (regs || []).filter(
            (r) =>
              (r.status === "PUBLISHED" || r.publication_status === "published") &&
              (Number(r.points_awarded) || 0) > 0
          );
          const publishedEvts = (evts || []).filter(
            (e) => e.status === "PUBLISHED" || e.publication_status === "published"
          );

          const teamTotalsMap = calculateTeamTotalsFromCandidates(publishedRegs, publishedEvts);

          const processedTeams = teams.map((team) => {
            const teamRegs = publishedRegs.filter(
              (r) =>
                (r.team_name && r.team_name.trim().toLowerCase() === team.name.trim().toLowerCase()) ||
                (r.team_name && r.team_name.trim().toLowerCase() === team.code.trim().toLowerCase())
            );
            const uniqueGoldEvents = new Set(teamRegs.filter((r) => r.rank === 1).map((r) => r.event_id));
            const uniqueSilverEvents = new Set(teamRegs.filter((r) => r.rank === 2).map((r) => r.event_id));
            const goldCount = uniqueGoldEvents.size;
            const silverCount = uniqueSilverEvents.size;

            const calculatedTotal = teamTotalsMap.get(team.name)?.total;
            const finalScore =
              typeof calculatedTotal === "number" && calculatedTotal > 0
                ? calculatedTotal
                : typeof team.published_score === "number"
                ? team.published_score
                : (team.total_points || 0);

            return {
              id: team.id,
              name: team.name,
              code: team.code || team.name.substring(0, 3).toUpperCase(),
              total_points: finalScore,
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
          if (leader && leader.total_points > 0) {
            liveMsgs.push(`${leader.name.toUpperCase()} LEADS OVERALL CHAMPIONSHIP WITH ${leader.total_points} POINTS`);
          }
          if (second && third && second.total_points > 0 && third.total_points > 0) {
            liveMsgs.push(`${second.name.toUpperCase()} (${second.total_points} PTS) & ${third.name.toUpperCase()} (${third.total_points} PTS) IN TIGHT RACE FOR TOP CHAMPIONSHIP TITLE`);
          }

          const hiZoneCampusLeader = [...teams]
            .filter((t) => (t.zone_points?.HI_ZONE_CAMPUS || 0) > 0)
            .sort((a, b) => (b.zone_points?.HI_ZONE_CAMPUS || 0) - (a.zone_points?.HI_ZONE_CAMPUS || 0))[0];
          if (hiZoneCampusLeader && (hiZoneCampusLeader.zone_points?.HI_ZONE_CAMPUS || 0) > 0) {
            liveMsgs.push(`${hiZoneCampusLeader.name.toUpperCase()} LEADS HI ZONE CAMPUS LEADERBOARD WITH ${hiZoneCampusLeader.zone_points.HI_ZONE_CAMPUS} PTS`);
          }

          const dZoneLeader = [...teams]
            .filter((t) => (t.zone_points?.D_ZONE || 0) > 0)
            .sort((a, b) => (b.zone_points?.D_ZONE || 0) - (a.zone_points?.D_ZONE || 0))[0];
          if (dZoneLeader && (dZoneLeader.zone_points?.D_ZONE || 0) > 0) {
            liveMsgs.push(`${dZoneLeader.name.toUpperCase()} TOPS D ZONE CAMPUS STANDINGS WITH ${dZoneLeader.zone_points.D_ZONE} PTS`);
          }

          liveMsgs.push("STUDENT DIGITAL ENTRY QR PASSES READY IN PARTICIPANT PORTAL");
          liveMsgs.push("LIVE EVENT SCORING ACTIVE ACROSS ALL 3 COMPETITION ZONES");
          liveMsgs.push("OFFICIAL COMPETITION STANDINGS WILL UPDATE AS RESULTS ARE PUBLISHED");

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

      {/* Unified Live Updates Terminal Ticker Bar */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-1 relative z-30 animate-slide-down-ticker">
        <div className="p-2.5 sm:p-3 bg-zinc-950/90 border border-white/[0.08] rounded-xl flex items-center justify-between gap-3 font-mono text-xs shadow-sm">
          <div className="flex items-center gap-2.5 truncate">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/25 font-bold shrink-0 text-[11px]">
              <Terminal className="w-3.5 h-3.5" /> LIVE UPDATES
            </div>
            <div className="text-zinc-200 tracking-wide truncate flex items-center text-xs">
              <span className="truncate">{displayText}</span>
              <span className="inline-block w-1.5 h-3.5 bg-[#86f5f6] ml-1.5 animate-pulse shrink-0" />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. HERO SECTION (Precision Editorial Design & Responsive Astrolabe) */}
      {/* ========================================================================= */}
      <section className="relative py-8 sm:py-12 lg:py-20 px-4 sm:px-6 lg:px-8 border-b border-white/[0.08] overflow-hidden">
        {/* Subtle Background Precision Grid Pattern with Vignette */}
        <div className="absolute inset-0 bg-precision-grid bg-radial-vignette opacity-40 pointer-events-none" />

        {/* Telemetry Visuals: Rotating Astrolabe/Radar Background */}
        <AstrolabeRadar className="absolute -right-20 -top-20 sm:right-4 sm:top-1/2 sm:-translate-y-1/2 w-[520px] h-[520px] sm:w-[680px] sm:h-[680px] lg:w-[840px] lg:h-[840px] opacity-15 sm:opacity-20 text-[#86f5f6] pointer-events-none z-0" />

        <div className="max-w-7xl mx-auto w-full flex flex-col items-start relative z-10">
          
          {/* Editorial Typography, Narrative, CTAs & Metrics */}
          <div
            ref={textRef}
            className="max-w-3xl lg:max-w-4xl space-y-6 sm:space-y-7 text-left flex flex-col items-start w-full"
          >

            {/* Main Title */}
            <h1 className="text-4xl sm:text-6xl lg:text-5xl xl:text-6xl font-black tracking-tight leading-[1.05] uppercase">
              <span className="text-white block">COGNIZIUM 2026</span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9] block mt-1">
                THE NEXT DECIMAL
              </span>
            </h1>

            {/* Subtitle / Statement */}
            <p className="text-base sm:text-lg text-zinc-300 max-w-xl font-light leading-relaxed">
              Step into the ultimate arena of artistic brilliance and intellectual discipline. Organized by HIDA, Cognizium 2026 brings together 700+ visionaries across 3 dynamic zones for an inter-team cultural showdown. Where precision meets passion, every performance matters, and every decimal counts.
            </p>

            {/* Primary Action Controls */}
            <div className="flex flex-wrap items-center justify-start gap-3.5 pt-1 w-full sm:w-auto">
              <Link
                href="/standings"
                className="group relative overflow-hidden w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-extrabold text-xs sm:text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-95 transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-[#86f5f6]/10 min-h-[44px]"
              >
                <span className="absolute top-1 right-2 text-[8px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-black/80 select-none pointer-events-none">
                  [0.001]
                </span>
                <Trophy className="w-4 h-4 text-black" />
                <span>View Live Standings</span>
                <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                href="/student"
                className="group relative overflow-hidden w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-xs sm:text-sm bg-zinc-950 border border-white/[0.15] text-white hover:border-[#86f5f6]/50 hover:bg-zinc-900 transition-all hover:scale-[1.02] active:scale-[0.98] min-h-[44px]"
              >
                <span className="absolute top-1 right-2 text-[8px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-[#86f5f6] select-none pointer-events-none">
                  [0.002]
                </span>
                <User className="w-4 h-4 text-[#86f5f6]" />
                <span>Participant Portal</span>
              </Link>

              <Link
                href="/results"
                className="group relative overflow-hidden w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-xs sm:text-sm bg-transparent border border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/[0.2] transition-colors min-h-[44px]"
              >
                <span className="absolute top-1 right-2 text-[8px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-[#86f5f6] select-none pointer-events-none">
                  [0.003]
                </span>
                <Activity className="w-4 h-4 text-[#86f5f6]" />
                <span>Event Results</span>
              </Link>
            </div>

            {/* Technical Metrics Strip */}
            <div className="pt-3 grid grid-cols-3 gap-3 w-full max-w-lg">
              <div className="p-3.5 bg-zinc-950/80 border border-white/[0.08] rounded-xl">
                <span className="text-2xl sm:text-3xl font-black text-[#86f5f6] font-mono block">15+</span>
                <span className="text-[10px] font-mono font-bold uppercase text-zinc-400 tracking-wider">TEAMS</span>
              </div>
              <div className="p-3.5 bg-zinc-950/80 border border-white/[0.08] rounded-xl">
                <span className="text-2xl sm:text-3xl font-black text-[#f5f8a9] font-mono block">3</span>
                <span className="text-[10px] font-mono font-bold uppercase text-zinc-400 tracking-wider">ZONES</span>
              </div>
              <div className="p-3.5 bg-zinc-950/80 border border-white/[0.08] rounded-xl">
                <span className="text-2xl sm:text-3xl font-black text-white font-mono block">700+</span>
                <span className="text-[10px] font-mono font-bold uppercase text-zinc-400 tracking-wider">CANDIDATES</span>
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
                className="group relative overflow-hidden inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-95 transition-all hover:scale-105"
              >
                <span className="absolute top-1 right-2 text-[8px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-black/80 select-none pointer-events-none">
                  [0.004]
                </span>
                <span>Read Full Concept</span>
                <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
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
              className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-95 transition-all w-full sm:w-auto"
            >
              <span className="absolute top-1 right-2 text-[8px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-black/80 select-none pointer-events-none">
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
      <motion.section
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="w-full transform-gpu will-change-transform"
      >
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
              <span className="absolute top-2 right-4 text-[9px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-[#86f5f6] select-none pointer-events-none">
                [0.005]
              </span>
              <span>Read full brochure</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* 4. ZONES / STAGES GRID */}
      {/* ========================================================================= */}
      <motion.section
        id="zones"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08]"
      >
        <div className="text-left space-y-3 max-w-3xl mb-12 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-white/[0.08] text-xs font-mono text-[#86f5f6]">
            <span>3 CONCURRENT ARENAS</span>
            <span>•</span>
            <span className="text-zinc-400">LIVE SCORING DESKS</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Festival <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Zones & Stages</span>
          </h2>
          <p className="text-zinc-400 text-sm sm:text-base font-light max-w-2xl leading-relaxed">
            Events are conducted concurrently across 3 specialized zones with digital scoring desks and real-time adjudication.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {/* Zone 1: Hi Zone */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
            viewport={{ once: true, margin: "0px" }}
            className="p-6 sm:p-8 rounded-2xl bg-zinc-950/80 border border-white/[0.08] hover:border-[#86f5f6]/40 transition-all space-y-6 group flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/25">
                  HI ZONE
                </span>
                <span className="text-[11px] font-mono text-zinc-500 uppercase">
                  MAIN STAGE
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white group-hover:text-[#86f5f6] transition-colors">
                Hi Zone Arena
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-light">
                Main stage featuring premier fine arts, oil painting, water color impressionism, and flagship solo competitions.
              </p>
            </div>
            <div className="pt-4 border-t border-white/[0.06] space-y-2 text-xs font-mono text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Venue:</span>
                <span className="font-semibold text-white flex items-center gap-1.5 truncate max-w-[200px]">
                  <MapPin className="w-3.5 h-3.5 text-[#86f5f6] shrink-0" />
                  <span className="truncate">Main Auditorium & Studio A</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Teams:</span>
                <span className="font-semibold text-[#86f5f6] truncate max-w-[200px]">
                  NABLAX, MATRIX, SCALARX + Inter
                </span>
              </div>
            </div>
          </motion.div>

          {/* Zone 2: P Zone */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
            viewport={{ once: true, margin: "0px" }}
            className="p-6 sm:p-8 rounded-2xl bg-zinc-950/80 border border-white/[0.08] hover:border-[#f5f8a9]/40 transition-all space-y-6 group flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#f5f8a9]/10 text-[#f5f8a9] border border-[#f5f8a9]/25">
                  P ZONE
                </span>
                <span className="text-[11px] font-mono text-zinc-500 uppercase">
                  EXHIBITION HALL
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white group-hover:text-[#f5f8a9] transition-colors">
                P Zone Arena
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-light">
                Dedicated arena for charcoal portraiture, clay modeling, graphic design, and expressive sketching events.
              </p>
            </div>
            <div className="pt-4 border-t border-white/[0.06] space-y-2 text-xs font-mono text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Venue:</span>
                <span className="font-semibold text-white flex items-center gap-1.5 truncate max-w-[200px]">
                  <MapPin className="w-3.5 h-3.5 text-[#f5f8a9] shrink-0" />
                  <span className="truncate">Exhibition Hall 2 & Studio B</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Teams:</span>
                <span className="font-semibold text-[#f5f8a9] truncate max-w-[200px]">
                  NABLAX, MATRIX, SCALARX
                </span>
              </div>
            </div>
          </motion.div>

          {/* Zone 3: D Zone */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3, ease: "easeOut" }}
            viewport={{ once: true, margin: "0px" }}
            className="p-6 sm:p-8 rounded-2xl bg-zinc-950/80 border border-white/[0.08] hover:border-[#86f5f6]/40 transition-all space-y-6 group flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/25">
                  D ZONE
                </span>
                <span className="text-[11px] font-mono text-zinc-500 uppercase">
                  AMPHITHEATRE
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white group-hover:text-[#86f5f6] transition-colors">
                D Zone Arena
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-light">
                Specialized stage featuring regional teams including NOMOPHY, LOGIPHY, and METRIPHY in high-energy contests.
              </p>
            </div>
            <div className="pt-4 border-t border-white/[0.06] space-y-2 text-xs font-mono text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Venue:</span>
                <span className="font-semibold text-white flex items-center gap-1.5 truncate max-w-[200px]">
                  <MapPin className="w-3.5 h-3.5 text-[#86f5f6] shrink-0" />
                  <span className="truncate">Open Air Amphitheatre</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Teams:</span>
                <span className="font-semibold text-[#86f5f6] truncate max-w-[200px]">
                  NOMOPHY, LOGIPHY, METRIPHY, etc.
                </span>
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
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        viewport={{ once: true, margin: "0px" }}
        className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08]"
      >
        <div className="mb-10 text-left flex flex-col items-start space-y-2">
          <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Championship <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Leaderboard</span>
          </h2>
        </div>

        {/* Top 3 Teams Leaderboard Cards */}
        {(() => {
          const hasPublishedScores = topTeams.length > 0 && topTeams.some((t) => t.total_points > 0);

          if (!hasPublishedScores) {
            return (
              <div className="p-10 sm:p-14 rounded-2xl bg-zinc-950/80 border border-white/[0.08] text-center space-y-5">
                <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#86f5f6] shadow-inner">
                  <Clock className="w-8 h-8 animate-pulse text-[#86f5f6]" />
                </div>
                <div className="space-y-2 max-w-lg mx-auto">
                  <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#86f5f6] block">
                    Competition Arena Active
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Results will be published soon
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 font-light leading-relaxed">
                    Official championship standings and medal counts are awaiting final evaluation from event judges. Live scores will appear here in real-time as competition scorecards are approved.
                  </p>
                </div>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 border border-white/[0.08] text-xs text-zinc-300 font-mono">
                    <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
                    <span>Live Event Scoring Underway</span>
                  </span>
                  <Link
                    href="/results"
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-zinc-300 hover:text-white font-mono transition-colors min-h-[36px]"
                  >
                    <span>View Event Scorecard Directory</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {topTeams.map((team, idx) => {
                const rankNum = idx + 1;
                const rankLabel = rankNum === 1 ? "1ST PLACE" : rankNum === 2 ? "2ND PLACE" : "3RD PLACE";
                const isFirst = rankNum === 1;
                const isSecond = rankNum === 2;

                const accentColor = isFirst ? "#86f5f6" : isSecond ? "#f5f8a9" : "#ffffff";
                const borderClass = isFirst
                  ? "border-[#86f5f6]/50 bg-gradient-to-b from-[#86f5f6]/5 to-zinc-950/90"
                  : isSecond
                  ? "border-[#f5f8a9]/40 bg-gradient-to-b from-[#f5f8a9]/5 to-zinc-950/90"
                  : "border-white/[0.08] bg-zinc-950/90";

                return (
                  <motion.div
                    key={team.id || team.name}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.1 * rankNum, ease: "easeOut" }}
                    viewport={{ once: true, margin: "0px" }}
                    className={cn(
                      "p-6 sm:p-8 rounded-2xl border relative overflow-hidden space-y-6 transition-all hover:scale-[1.01]",
                      borderClass
                    )}
                  >
                    <div className="flex justify-between items-center font-mono">
                      <span className="text-xs font-bold uppercase tracking-widest" style={{ color: accentColor }}>
                        CODE: {team.code || team.name.slice(0, 3).toUpperCase()}
                      </span>
                      <span
                        className={cn(
                          "px-2.5 py-0.5 rounded-lg text-xs font-bold font-mono",
                          isFirst
                            ? "bg-[#86f5f6]/15 text-[#86f5f6] border border-[#86f5f6]/30"
                            : isSecond
                            ? "bg-[#f5f8a9]/15 text-[#f5f8a9] border border-[#f5f8a9]/30"
                            : "bg-zinc-800/80 text-zinc-300 border border-zinc-700"
                        )}
                      >
                        {rankLabel}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-3xl font-black text-white tracking-tight">{team.name}</h3>
                    </div>

                    <div className="py-4 border-y border-white/[0.06] flex justify-between items-center font-mono">
                      <div>
                        <span className="text-xs text-zinc-400 block uppercase font-sans font-medium">Total Points</span>
                        <span className="text-4xl font-extrabold" style={{ color: accentColor }}>
                          {team.total_points} <span className="text-xs font-sans text-zinc-400">pts</span>
                        </span>
                      </div>
                      <div className="flex gap-2 text-xs font-bold font-mono">
                        <span
                          className="px-2.5 py-1 rounded-lg border"
                          style={{
                            backgroundColor: `${accentColor}12`,
                            color: accentColor,
                            borderColor: `${accentColor}35`,
                          }}
                        >
                          {team.gold_count} Gold
                        </span>
                        <span className="px-2.5 py-1 bg-zinc-900 text-zinc-300 rounded-lg border border-zinc-800">
                          {team.silver_count} Silver
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-400 font-light leading-relaxed">
                      {rankNum === 1
                        ? "Leading overall championship standings across all competition zones."
                        : rankNum === 2
                        ? "Chasing 1st place in fine arts, off-stage, and stage categories."
                        : "Strong performance on the overall Cognizium 26 leaderboard."}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          );
        })()}

        {/* Relocated CTA Button Wrapper */}
        <div className="pt-10 sm:pt-14 mt-4 flex justify-start w-full">
          <Link
            href="/standings"
            className="group relative overflow-hidden inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs transition-all hover:scale-[1.02] shadow-sm min-h-[44px]"
          >
            <span className="absolute top-1 right-2 text-[8px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-black/80 select-none pointer-events-none">
              [0.006]
            </span>
            <span>Open Full Leaderboard</span>
            <ChevronRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
          </Link>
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
        className="group overflow-hidden fixed bottom-6 right-6 z-50 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-mono font-extrabold px-5 py-3.5 rounded-full flex items-center gap-2.5 shadow-2xl hover:scale-105 active:scale-95 transition-all text-xs sm:text-sm border border-black/20 min-h-[44px]"
        title="Check published competition results"
        aria-label="Check published competition results"
      >
        <span className="absolute top-1 right-3 text-[8px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity text-black/80 select-none pointer-events-none">
          [0.007]
        </span>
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
