"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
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
  ShieldCheck,
  Terminal,
  Layers,
  Palette,
  Image as ImageIcon
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function Home() {
  // Real-time updates for typewriter/terminal ticker
  const updateMessages = [
    "BAGDAD LEADS OVERALL CHAMPIONSHIP WITH 122 POINTS",
    "QURTHUBA & KHURASAN IN TIGHT RACE FOR TOP CHAMPIONSHIP TITLE",
    "DIMASHQ LEADS HI ZONE INTER CAMPUS LEADERBOARD WITH 84 PTS",
    "RAYY TOPS D ZONE CAMPUS STANDINGS WITH 68 PTS",
    "STUDENT DIGITAL ENTRY QR PASSES READY IN PARTICIPANT PORTAL",
    "LIVE EVENT SCORING ACTIVE ACROSS ALL 3 COMPETITION ZONES"
  ];

  const [currentMsgIndex, setCurrentMsgIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [typingSpeed, setTypingSpeed] = useState(60);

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

  useEffect(() => {
    const fullText = updateMessages[currentMsgIndex];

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
          setCurrentMsgIndex((prev) => (prev + 1) % updateMessages.length);
          setTypingSpeed(500);
        } else {
          setTypingSpeed(20);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [displayText, isDeleting, currentMsgIndex, typingSpeed, updateMessages]);

  return (
    <div className="relative min-h-screen bg-black text-white selection:bg-[#86f5f6] selection:text-black overflow-x-hidden">
      {/* 250ms Delayed Navbar Slide-Down */}
      <div className="animate-slide-down-navbar">
        <Navbar />
      </div>

      {/* Desktop-Only Live Updates Terminal Ticker Bar (Top below Navbar) */}
      <div className="hidden lg:block w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-12 pt-3 pb-1 relative z-30 animate-slide-down-ticker">
        <div className="p-3 bg-zinc-950 border border-[#86f5f6]/20 rounded-xl flex items-center gap-3 font-mono text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 font-bold shrink-0">
            <Terminal className="w-3.5 h-3.5" /> LIVE UPDATES
          </div>
          <div className="text-[#86f5f6] tracking-wide truncate">
            <span>{displayText}</span>
            <span className="inline-block w-2 h-4 bg-[#86f5f6] ml-1 animate-pulse" />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. HERO SECTION (Splash Screen on Mobile / Split Layout on Desktop) */}
      {/* ========================================================================= */}
      <section className="relative min-h-svh lg:min-h-[calc(100vh-80px)] flex flex-col justify-between pt-2 lg:pt-0 pb-16 lg:pb-6 px-4 sm:px-6 md:px-12 border-b border-[#86f5f6]/20 bg-black overflow-hidden">
        
        <div className="max-w-7xl mx-auto w-full my-auto flex flex-col lg:grid lg:grid-cols-2 gap-8 lg:gap-8 items-center relative z-10 py-4 lg:py-2">
          
          {/* 1. GRAPHIC COLUMN (Outer Full-Height Splash Wrapper on Mobile, Order-1 on Mobile, Order-2 on Desktop) */}
          <div className="w-full min-h-[85svh] flex flex-col items-center justify-center lg:min-h-0 lg:block order-1 lg:order-2">
            {/* Inner Graphic Container (Locks Coordinate System for Compact Card Clustering) */}
            <div className="relative w-full max-w-md h-[400px] lg:max-w-none lg:h-[400px] lg:max-h-[58vh] scale-[0.75] sm:scale-90 lg:scale-90 lg:origin-center flex flex-col items-center justify-center py-2 lg:py-0 animate-fade-in-graphic">
              {/* Background Geometric Radial Dot Pattern */}
              <div className="absolute inset-0 bg-[radial-gradient(#86f5f6_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />

              {/* Outer Floating Abstract Frame 1 (Cyan Border) */}
              <div className="absolute w-[240px] h-[240px] sm:w-[360px] sm:h-[360px] lg:w-[320px] lg:h-[320px] rounded-3xl border border-[#86f5f6]/20 bg-zinc-950/40 backdrop-blur-sm animate-float-down" />

              {/* Inner Floating Abstract Circle (Yellow Border) */}
              <div className="absolute w-[200px] h-[200px] sm:w-[300px] sm:h-[300px] lg:w-[270px] lg:h-[270px] rounded-full border border-dashed border-[#f5f8a9]/30 bg-black/60 animate-float-up" />

              {/* Floating Theme Card 1 (Top Right): Creative Horizons */}
              <div className="absolute top-10 right-2 sm:right-6 translate-y-3 lg:top-2 lg:right-2 lg:translate-y-0 p-4 rounded-2xl bg-zinc-950 border border-[#86f5f6]/30 space-y-2 animate-float-down z-20 w-56 sm:w-60">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider">
                  <span>CREATIVE HORIZONS</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] font-mono font-bold text-xs">
                    <Palette className="w-4 h-4 text-[#86f5f6]" />
                  </div>
                  <div>
                    <span className="font-bold text-white text-xs block">Visual Arts 2026</span>
                    <span className="text-[10px] text-zinc-400 font-mono">Oil, Charcoal & Craft</span>
                  </div>
                </div>
              </div>

              {/* Floating Theme Card 2 (Bottom Left): Festival Aesthetic */}
              <div className="absolute bottom-10 left-2 sm:left-4 -translate-y-3 lg:bottom-4 lg:left-2 lg:translate-y-0 p-4 rounded-2xl bg-zinc-950 border border-[#f5f8a9]/30 space-y-2 animate-float-up z-20 w-56 sm:w-60">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#f5f8a9] uppercase tracking-wider">
                  <span>FESTIVAL AESTHETIC</span>
                  <Flame className="w-3.5 h-3.5 text-[#f5f8a9]" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9] font-mono font-bold text-xs">
                    <ImageIcon className="w-4 h-4 text-[#f5f8a9]" />
                  </div>
                  <div>
                    <span className="font-bold text-white text-xs block">Contemporary Stage</span>
                    <span className="text-[10px] text-zinc-400 font-mono">Expression & Harmony</span>
                  </div>
                </div>
              </div>

              {/* Center Motif Art Badge */}
              <div className="relative z-30 p-5 sm:p-7 lg:p-6 rounded-3xl bg-zinc-950 border border-[#86f5f6]/30 text-center space-y-2 sm:space-y-3 lg:space-y-3 max-w-[260px] sm:max-w-xs lg:max-w-xs animate-float-drift translate-y-0 lg:translate-y-0">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-black font-black text-xl mx-auto">
                  <Palette className="w-7 h-7 text-black" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-widest block">
                    ART & PHILOSOPHY
                  </span>
                  <h3 className="text-lg font-extrabold text-white mt-0.5">Harmonies of Expression</h3>
                  <span className="text-[10px] text-zinc-400 block mt-1 font-mono uppercase tracking-wider">
                    FINE ARTS • SKETCHING • STAGE
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. MOBILE-ONLY LIVE UPDATES TICKER BAR (Order-2 directly below Splash Graphic on Mobile) */}
          <div className="order-2 lg:hidden w-full pt-2 pb-6 z-30 animate-slide-down-ticker">
            <div className="p-3 bg-zinc-950 border border-[#86f5f6]/20 rounded-xl flex items-center gap-3 font-mono text-xs">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 font-bold shrink-0">
                <Terminal className="w-3.5 h-3.5" /> LIVE UPDATES
              </div>
              <div className="text-[#86f5f6] tracking-wide truncate">
                <span>{displayText}</span>
                <span className="inline-block w-2 h-4 bg-[#86f5f6] ml-1 animate-pulse" />
              </div>
            </div>
          </div>

          {/* 3. TEXT COLUMN (Order-3 on Mobile centered & pushed below fold, Order-1 on Desktop left-aligned) */}
          <div
            ref={textRef}
            className="order-3 lg:order-1 space-y-6 lg:space-y-4 text-center lg:text-left flex flex-col items-center lg:items-start pt-6 lg:pt-0 mt-12 lg:mt-0"
          >
            {/* Main Title (Left Slide-In on Desktop, Vertical Scroll-Reveal on Mobile) */}
            <h1
              className={cn(
                "text-4xl sm:text-6xl lg:text-5xl xl:text-6xl font-black tracking-tight leading-none uppercase transition-all duration-700 ease-out lg:animate-slide-in-left-title",
                textInView
                  ? "opacity-100 translate-y-0 lg:translate-x-0"
                  : "opacity-0 translate-y-10 lg:translate-y-0 lg:-translate-x-12"
              )}
            >
              <span className="text-white block">ANNUAL INTER-TEAM</span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9]">
                ART FESTIVAL 2026
              </span>
            </h1>

            {/* Subtitle (Left Slide-In Stagger 2 on Desktop) */}
            <p
              className={cn(
                "text-base sm:text-lg lg:text-sm xl:text-base text-zinc-400 max-w-xl font-light leading-relaxed mx-auto lg:mx-0 transition-all duration-700 ease-out lg:animate-slide-in-left-subtitle",
                textInView
                  ? "opacity-100 translate-y-0 lg:translate-x-0"
                  : "opacity-0 translate-y-10 lg:translate-y-0 lg:-translate-x-12"
              )}
            >
              Experience the pinnacle of artistic expression, live scoring, team leaderboards, and digital candidate passes across all competition zones.
            </p>

            {/* Primary CTA Buttons (Left Slide-In Stagger 3 on Desktop) */}
            <div
              className={cn(
                "flex flex-wrap justify-center lg:justify-start gap-4 lg:gap-3 pt-2 lg:pt-1 transition-all duration-700 ease-out lg:animate-slide-in-left-buttons",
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
                "pt-4 lg:pt-2 grid grid-cols-3 gap-4 lg:gap-3 max-w-md w-full mx-auto lg:mx-0 text-center lg:text-left transition-all duration-700 ease-out lg:animate-slide-in-left-stats",
                textInView
                  ? "opacity-100 translate-y-0 lg:translate-x-0"
                  : "opacity-0 translate-y-10 lg:translate-y-0 lg:-translate-x-12"
              )}
            >
              <div className="p-3.5 lg:p-3 bg-zinc-950 border border-[#86f5f6]/20 rounded-2xl text-center lg:text-left">
                <span className="text-2xl sm:text-3xl lg:text-2xl xl:text-3xl font-extrabold text-[#86f5f6] font-mono block">15+</span>
                <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider">TEAMS</span>
              </div>
              <div className="p-3.5 lg:p-3 bg-zinc-950 border border-[#f5f8a9]/20 rounded-2xl text-center lg:text-left">
                <span className="text-2xl sm:text-3xl lg:text-2xl xl:text-3xl font-extrabold text-[#f5f8a9] font-mono block">3</span>
                <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider">ZONES</span>
              </div>
              <div className="p-3.5 lg:p-3 bg-zinc-950 border border-zinc-800 rounded-2xl text-center lg:text-left">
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
      <section className="py-24 px-4 sm:px-6 max-w-7xl mx-auto border-b border-[#86f5f6]/20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#f5f8a9]/30 bg-zinc-950 text-[#f5f8a9] text-xs font-mono uppercase tracking-widest">
              <Palette className="w-3.5 h-3.5" /> Festival Theme & Philosophy
            </div>

            <h2 className="text-4xl sm:text-5xl font-black uppercase tracking-tight text-white leading-tight">
              Harmonies of <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                Artistic Expression
              </span>
            </h2>

            <p className="text-zinc-300 text-base leading-relaxed font-light">
              The Art Festival 2026 brings together over 700 student artists across 16 championship teams to compete in fine arts, expressive sketching, digital design, and performing stage arts.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 bg-zinc-950 border border-[#86f5f6]/20 rounded-xl space-y-2">
                <span className="text-[#86f5f6] font-bold text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4" /> Creative Innovation
                </span>
                <p className="text-xs text-zinc-400">
                  Encouraging unique perspectives and contemporary mediums alongside classical traditions.
                </p>
              </div>

              <div className="p-4 bg-zinc-950 border border-[#f5f8a9]/20 rounded-xl space-y-2">
                <span className="text-[#f5f8a9] font-bold text-sm flex items-center gap-2">
                  <Trophy className="w-4 h-4" /> Inter-Team Honor
                </span>
                <p className="text-xs text-zinc-400">
                  Aggregating points across Hi Zone, P Zone, and D Zone into a unified Overall Championship.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="p-8 rounded-3xl bg-zinc-950 border border-[#86f5f6]/20 space-y-6 relative overflow-hidden">
              <div className="flex justify-between items-center border-b border-zinc-800 pb-4">
                <span className="text-xs font-mono font-bold text-[#86f5f6] uppercase tracking-widest">
                  CURATED CULTURAL VISION
                </span>
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#f5f8a9]/20 text-[#f5f8a9] border border-[#f5f8a9]/30">
                  2026 EDITION
                </span>
              </div>

              <blockquote className="text-lg italic text-zinc-200 font-serif leading-relaxed">
                &ldquo;Art is not what you see, but what you make others see. This festival provides a sleek, modern stage for every young creator to shine.&rdquo;
              </blockquote>

              <div className="pt-4 border-t border-zinc-900 flex items-center justify-between">
                <div>
                  <span className="font-extrabold text-white text-sm block">COGNIZIUM FESTIVAL COMMITTEE</span>
                  <span className="text-xs text-zinc-400">Official Operations Board</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
                  <Flame className="w-5 h-5" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 3. ZONES / STAGES GRID */}
      {/* ========================================================================= */}
      <section className="py-24 px-4 sm:px-6 max-w-7xl mx-auto border-b border-[#86f5f6]/20">
        <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#86f5f6]/30 bg-zinc-950 text-[#86f5f6] text-xs font-mono uppercase tracking-widest">
            <Layers className="w-3.5 h-3.5" /> Competition Arena
          </div>
          <h2 className="text-4xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Festival <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Zones & Stages</span>
          </h2>
          <p className="text-zinc-400 text-sm">
            Events are conducted concurrently across 3 specialized zones with live scoring desks.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Zone 1: Hi Zone */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-[#86f5f6]/20 hover:border-[#86f5f6]/50 transition-all space-y-6 group flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
                  <Trophy className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                  CAMPUS & INTER
                </span>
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
                <span className="font-semibold text-[#86f5f6]">Bagdad, Khurasan, Qurthuba + Inter</span>
              </div>
            </div>
          </div>

          {/* Zone 2: P Zone */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-[#f5f8a9]/20 hover:border-[#f5f8a9]/50 transition-all space-y-6 group flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div className="w-12 h-12 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9]">
                  <Sparkles className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-[#f5f8a9]/10 text-[#f5f8a9] border border-[#f5f8a9]/30">
                  PRIMARY ZONE
                </span>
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
                <span className="font-semibold text-[#f5f8a9]">Bagdad, Khurasan, Qurthuba</span>
              </div>
            </div>
          </div>

          {/* Zone 3: D Zone */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-[#86f5f6]/20 hover:border-[#86f5f6]/50 transition-all space-y-6 group flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
                  <Award className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                  DISTRICT ZONE
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white group-hover:text-[#86f5f6]">D Zone Arena</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Specialized stage featuring regional house teams including Rayy, Fustat, and Samarqand in high-energy contests.
              </p>
            </div>
            <div className="pt-4 border-t border-zinc-900 space-y-2 text-xs text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Venue:</span>
                <span className="font-semibold text-white flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#86f5f6]" /> Open Air Amphitheatre</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Teams:</span>
                <span className="font-semibold text-[#86f5f6]">Rayy, Fustat, Samarqand, etc.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 4. LIVE LEADERBOARD PREVIEW */}
      {/* ========================================================================= */}
      <section className="py-24 px-4 sm:px-6 max-w-7xl mx-auto border-b border-[#86f5f6]/20">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#f5f8a9]/30 bg-zinc-950 text-[#f5f8a9] text-xs font-mono uppercase tracking-widest mb-3">
              <Trophy className="w-3.5 h-3.5" /> Overall Championship Standing
            </div>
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
          {/* 1st Place Team: Bagdad */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-[#86f5f6]/40 relative overflow-hidden space-y-6">
            <div className="absolute top-0 right-0 px-4 py-1.5 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs tracking-wider uppercase font-mono">
              1ST PLACE LEADER
            </div>
            
            <div className="pt-4">
              <span className="text-xs font-mono font-bold text-[#86f5f6] uppercase tracking-widest block">TEAM CODE: BAG</span>
              <h3 className="text-3xl font-black text-white mt-1">Bagdad</h3>
            </div>

            <div className="py-4 border-y border-zinc-800 flex justify-between items-center">
              <div>
                <span className="text-xs text-zinc-400 block uppercase">Total Points</span>
                <span className="text-4xl font-extrabold font-mono text-[#86f5f6]">122 <span className="text-xs font-sans text-zinc-400">pts</span></span>
              </div>
              <div className="flex gap-2 text-xs font-mono font-bold text-zinc-300">
                <span className="px-2 py-1 bg-[#86f5f6]/10 text-[#86f5f6] rounded border border-[#86f5f6]/30">4 Gold</span>
                <span className="px-2 py-1 bg-zinc-900 text-zinc-300 rounded border border-zinc-800">2 Silver</span>
              </div>
            </div>

            <p className="text-xs text-zinc-400">
              Aggregated across Hi Zone Campus, P Zone, and D Zone competitions.
            </p>
          </div>

          {/* 2nd Place Team: Khurasan */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-[#f5f8a9]/40 transition-all space-y-6">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-bold text-[#f5f8a9] uppercase tracking-widest">TEAM CODE: KHU</span>
              <span className="text-xs font-bold text-zinc-400">2ND PLACE</span>
            </div>

            <div>
              <h3 className="text-3xl font-black text-white">Khurasan</h3>
            </div>

            <div className="py-4 border-y border-zinc-900 flex justify-between items-center">
              <div>
                <span className="text-xs text-zinc-400 block uppercase">Total Points</span>
                <span className="text-4xl font-extrabold font-mono text-[#f5f8a9]">108 <span className="text-xs font-sans text-zinc-400">pts</span></span>
              </div>
              <div className="flex gap-2 text-xs font-mono font-bold text-zinc-300">
                <span className="px-2 py-1 bg-[#f5f8a9]/10 text-[#f5f8a9] rounded border border-[#f5f8a9]/30">3 Gold</span>
                <span className="px-2 py-1 bg-zinc-900 text-zinc-300 rounded border border-zinc-800">3 Silver</span>
              </div>
            </div>

            <p className="text-xs text-zinc-400">
              Chasing 1st place in fine arts and clay modeling categories.
            </p>
          </div>

          {/* 3rd Place Team: Qurthuba */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-[#86f5f6]/40 transition-all space-y-6">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-bold text-[#86f5f6] uppercase tracking-widest">TEAM CODE: QUR</span>
              <span className="text-xs font-bold text-zinc-400">3RD PLACE</span>
            </div>

            <div>
              <h3 className="text-3xl font-black text-white">Qurthuba</h3>
            </div>

            <div className="py-4 border-y border-zinc-900 flex justify-between items-center">
              <div>
                <span className="text-xs text-zinc-400 block uppercase">Total Points</span>
                <span className="text-4xl font-extrabold font-mono text-white">95 <span className="text-xs font-sans text-zinc-400">pts</span></span>
              </div>
              <div className="flex gap-2 text-xs font-mono font-bold text-zinc-300">
                <span className="px-2 py-1 bg-[#86f5f6]/10 text-[#86f5f6] rounded border border-[#86f5f6]/30">2 Gold</span>
                <span className="px-2 py-1 bg-zinc-900 text-zinc-300 rounded border border-zinc-800">4 Silver</span>
              </div>
            </div>

            <p className="text-xs text-zinc-400">
              Strong performance in portrait sketch and digital medium events.
            </p>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 5. GALLERY & HIGHLIGHTS */}
      {/* ========================================================================= */}
      <section className="py-24 px-4 sm:px-6 max-w-7xl mx-auto border-b border-[#86f5f6]/20">
        <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#86f5f6]/30 bg-zinc-950 text-[#86f5f6] text-xs font-mono uppercase tracking-widest">
            <ImageIcon className="w-3.5 h-3.5" /> Festival Media
          </div>
          <h2 className="text-4xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Gallery & <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Highlights</span>
          </h2>
          <p className="text-zinc-400 text-sm">
            Capturing unforgettable moments of artistic brilliance and stage performances.
          </p>
        </div>

        {/* Gallery Grid Placeholders with Clean Gradient Overlays */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Card 1 */}
          <div className="group relative h-64 rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 hover:border-[#86f5f6]/40 transition-all flex flex-col justify-end p-6">
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />
            <div className="relative z-20 space-y-1">
              <span className="text-[10px] font-mono text-[#86f5f6] uppercase tracking-wider block">FINE ARTS STUDIO</span>
              <h4 className="font-bold text-white text-base">Oil Painting Showcase</h4>
            </div>
          </div>

          {/* Card 2 */}
          <div className="group relative h-64 rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 hover:border-[#f5f8a9]/40 transition-all flex flex-col justify-end p-6">
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />
            <div className="relative z-20 space-y-1">
              <span className="text-[10px] font-mono text-[#f5f8a9] uppercase tracking-wider block">EXPRESSIVE SKETCHING</span>
              <h4 className="font-bold text-white text-base">Charcoal Portraiture</h4>
            </div>
          </div>

          {/* Card 3 */}
          <div className="group relative h-64 rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 hover:border-[#86f5f6]/40 transition-all flex flex-col justify-end p-6">
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />
            <div className="relative z-20 space-y-1">
              <span className="text-[10px] font-mono text-[#86f5f6] uppercase tracking-wider block">OPEN AMPHITHEATRE</span>
              <h4 className="font-bold text-white text-base">D Zone Stage Competitions</h4>
            </div>
          </div>

          {/* Card 4 */}
          <div className="group relative h-64 rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 hover:border-[#f5f8a9]/40 transition-all flex flex-col justify-end p-6">
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />
            <div className="relative z-20 space-y-1">
              <span className="text-[10px] font-mono text-[#f5f8a9] uppercase tracking-wider block">AWARD CEREMONY</span>
              <h4 className="font-bold text-white text-base">Trophy & Prize Distribution</h4>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 6. FOOTER (Clean Black #000000 Based) */}
      {/* ========================================================================= */}
      <footer className="bg-black border-t border-[#86f5f6]/20 py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="space-y-2 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-black font-extrabold text-xs">
                A
              </div>
              <span className="text-lg font-bold text-white font-serif">ArtFest Arena 2026</span>
            </div>
            <p className="text-xs text-zinc-500 max-w-sm">
              Official Art Festival Competition & Operations Platform. Real-time scoring, live standings, and participant QR entry passes.
            </p>
          </div>

          {/* Quick Nav Links */}
          <div className="flex flex-wrap justify-center gap-6 text-xs font-mono text-zinc-400">
            <Link href="/" className="hover:text-[#86f5f6] transition-colors">
              HOME
            </Link>
            <Link href="/standings" className="hover:text-[#86f5f6] transition-colors">
              LIVE STANDINGS
            </Link>
            <Link href="/results" className="hover:text-[#86f5f6] transition-colors">
              EVENT RESULTS
            </Link>
            <Link href="/student" className="hover:text-[#f5f8a9] transition-colors">
              STUDENT PORTAL
            </Link>
            <Link href="/login" className="hover:text-zinc-200 transition-colors">
              OFFICIALS LOGIN
            </Link>
          </div>

          <div className="text-center md:text-right space-y-1">
            <p className="text-xs text-zinc-500 font-mono">
              © {new Date().getFullYear()} Art Festival Platform. All rights reserved.
            </p>
            <div className="inline-flex items-center gap-1.5 text-[10px] text-[#86f5f6] font-mono">
              <ShieldCheck className="w-3.5 h-3.5" /> Flat High-Contrast Dark Theme
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
