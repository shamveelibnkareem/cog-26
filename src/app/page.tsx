"use client";

import { useState, useEffect } from "react";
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

export default function Home() {
  // Real-time updates for bottom typewriter/terminal ticker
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
      {/* Global Navbar */}
      <Navbar />

      {/* ========================================================================= */}
      {/* 1. HERO SECTION (Full Height min-h-svh) */}
      {/* ========================================================================= */}
      <section className="relative min-h-svh flex flex-col justify-between items-center pt-8 pb-4 px-4 sm:px-6 border-b border-[#86f5f6]/20 bg-black">
        
        <div className="my-auto max-w-5xl mx-auto text-center space-y-8 relative z-10">
          {/* Status Badge */}
          <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full border border-[#86f5f6]/30 bg-zinc-950 text-[#86f5f6] text-xs font-mono tracking-widest uppercase">
            <span className="w-2.5 h-2.5 rounded-full bg-[#86f5f6] animate-ping" />
            <Sparkles className="w-4 h-4 text-[#f5f8a9]" /> Official Festival Platform 2026
          </div>

          {/* Large Event Title with Aqua Cyan & Pale Yellow Gradient */}
          <div className="space-y-4">
            <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tight leading-none uppercase">
              <span className="text-white block">ANNUAL INTER-HOUSE</span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9]">
                ART FESTIVAL 2026
              </span>
            </h1>
            <p className="text-base sm:text-xl text-zinc-400 max-w-3xl mx-auto font-light leading-relaxed">
              Experience the pinnacle of artistic expression, live scoring, house leaderboards, and digital candidate passes across all competition zones.
            </p>
          </div>

          {/* Primary CTA Buttons with Flat Cyan-to-Yellow Gradients */}
          <div className="flex flex-wrap justify-center gap-4 pt-4">
            <Link
              href="/standings"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-95 transition-all hover:scale-105"
            >
              <Trophy className="w-5 h-5 text-black" /> View Live Standings <ArrowRight className="w-4 h-4 text-black" />
            </Link>

            <Link
              href="/student"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl font-extrabold text-sm bg-zinc-950 border border-[#86f5f6]/40 text-[#86f5f6] hover:bg-zinc-900 transition-all hover:scale-105"
            >
              <User className="w-5 h-5 text-[#86f5f6]" /> Participant Login
            </Link>

            <Link
              href="/results"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl font-extrabold text-sm bg-zinc-950 border border-zinc-800 text-zinc-200 hover:border-[#86f5f6]/40 hover:text-white transition-all"
            >
              <Activity className="w-5 h-5 text-[#86f5f6]" /> Event Results
            </Link>
          </div>

          {/* Key Metrics Counter Strip */}
          <div className="pt-8 grid grid-cols-3 gap-4 max-w-2xl mx-auto">
            <div className="p-4 bg-zinc-950 border border-[#86f5f6]/20 rounded-2xl text-center">
              <span className="text-3xl sm:text-4xl font-extrabold text-[#86f5f6] font-mono block">16</span>
              <span className="text-[10px] sm:text-xs font-bold uppercase text-zinc-400 tracking-wider">House Teams</span>
            </div>
            <div className="p-4 bg-zinc-950 border border-[#f5f8a9]/20 rounded-2xl text-center">
              <span className="text-3xl sm:text-4xl font-extrabold text-[#f5f8a9] font-mono block">3</span>
              <span className="text-[10px] sm:text-xs font-bold uppercase text-zinc-400 tracking-wider">Zones (Hi/D/P)</span>
            </div>
            <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl text-center">
              <span className="text-3xl sm:text-4xl font-extrabold text-white font-mono block">710</span>
              <span className="text-[10px] sm:text-xs font-bold uppercase text-zinc-400 tracking-wider">Enrolled Candidates</span>
            </div>
          </div>
        </div>

        {/* Bottom Sleek Terminal/Typewriter Animation Notification Bar */}
        <div className="w-full max-w-5xl mx-auto mt-8 mb-2 z-10">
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
              The Art Festival 2026 brings together over 700 student artists across 16 championship houses to compete in fine arts, expressive sketching, digital design, and performing stage arts.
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
                  <Trophy className="w-4 h-4" /> Inter-House Honor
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
                <span className="text-zinc-500">Houses:</span>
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
                <span className="text-zinc-500">Houses:</span>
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
                <span className="text-zinc-500">Houses:</span>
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

        {/* Top 3 Houses Leaderboard Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* 1st Place House: Bagdad */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-[#86f5f6]/40 relative overflow-hidden space-y-6">
            <div className="absolute top-0 right-0 px-4 py-1.5 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs tracking-wider uppercase font-mono">
              1ST PLACE LEADER
            </div>
            
            <div className="pt-4">
              <span className="text-xs font-mono font-bold text-[#86f5f6] uppercase tracking-widest block">HOUSE CODE: BAG</span>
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

          {/* 2nd Place House: Khurasan */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-[#f5f8a9]/40 transition-all space-y-6">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-bold text-[#f5f8a9] uppercase tracking-widest">HOUSE CODE: KHU</span>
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

          {/* 3rd Place House: Qurthuba */}
          <div className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-[#86f5f6]/40 transition-all space-y-6">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-bold text-[#86f5f6] uppercase tracking-widest">HOUSE CODE: QUR</span>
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
