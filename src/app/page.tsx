import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Sparkles, Trophy, User, ArrowRight, ShieldCheck, Activity, Radio } from "lucide-react";

export default function Home() {
  const marqueeItems = [
    "🏆 BAGDAD LEADS OVERALL CHAMPIONSHIP WITH 122 POINTS!",
    "🎨 QURTHUBA & KHURASAN IN TIGHT RACE FOR CHAMPIONSHIP TITLE",
    "⚡ DIMASHQ LEADS HI ZONE INTER CAMPUS LEADERBOARD",
    "🌿 RAYY TOPS D ZONE CAMPUS STANDINGS",
    "🎟️ STUDENT DIGITAL ENTRY PASSES READY IN STUDENT PORTAL",
  ];

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-hidden bg-slate-950 text-slate-100">
      {/* Background Glows */}
      <div className="absolute top-0 left-1/3 w-[500px] h-[500px] bg-amber-500/15 rounded-full blur-[125px] pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-[500px] h-[500px] bg-indigo-600/15 rounded-full blur-[125px] pointer-events-none" />

      {/* Main Public Navbar */}
      <Navbar />

      {/* Hero Marquee Banner */}
      <div className="w-full bg-gradient-to-r from-amber-600 via-indigo-600 to-amber-600 text-slate-950 py-2.5 overflow-hidden shadow-lg border-y border-amber-400/30">
        <div className="flex w-max animate-marquee space-x-8 text-xs font-black uppercase tracking-wider">
          {marqueeItems.concat(marqueeItems).map((text, i) => (
            <span key={i} className="flex items-center gap-3 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-slate-950 animate-ping" />
              {text}
            </span>
          ))}
        </div>
      </div>

      {/* Main Hero Container */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12 flex-1 flex flex-col justify-center items-center text-center space-y-12">
        
        {/* Badge & Headline */}
        <div className="space-y-6 max-w-4xl">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs font-bold uppercase tracking-widest backdrop-blur-md shadow-inner">
            <Radio className="w-4 h-4 text-amber-400 animate-pulse" /> Live Competition Standings & Event Results
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold font-serif tracking-tight leading-tight bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
            Annual Inter-School <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-amber-300 via-amber-100 to-indigo-300 bg-clip-text text-transparent">
              Art Festival 2026
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto font-normal">
            Welcome to the public competition hub. Check real-time house standings, view event result posters, and access student QR passes.
          </p>

          {/* Core Action Buttons */}
          <div className="pt-2 flex flex-wrap justify-center gap-4">
            <Link
              href="/standings"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-bold bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-slate-950 shadow-xl shadow-amber-500/20 transition-all hover:scale-105"
            >
              <Trophy className="w-5 h-5 text-slate-950" /> View Live Standings <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/results"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-bold border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-all"
            >
              <Activity className="w-5 h-5 text-amber-400" /> Event Results & Posters
            </Link>
            <Link
              href="/student"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-bold border border-purple-500/40 bg-purple-500/10 hover:bg-purple-500/20 text-purple-200 transition-all"
            >
              <User className="w-5 h-5 text-purple-400" /> Student Candidate Portal
            </Link>
          </div>

          {/* Quick Festival Metrics Banner */}
          <div className="pt-6 grid grid-cols-3 gap-4 max-w-2xl mx-auto">
            <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-2xl text-center backdrop-blur-md">
              <span className="text-2xl sm:text-3xl font-black text-amber-400 font-serif block">16</span>
              <span className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 tracking-wider">Championship Teams</span>
            </div>
            <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-2xl text-center backdrop-blur-md">
              <span className="text-2xl sm:text-3xl font-black text-indigo-400 font-serif block">3</span>
              <span className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 tracking-wider">Zones (Hi/D/P)</span>
            </div>
            <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-2xl text-center backdrop-blur-md">
              <span className="text-2xl sm:text-3xl font-black text-emerald-400 font-serif block">710</span>
              <span className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 tracking-wider">Enrolled Students</span>
            </div>
          </div>
        </div>

        {/* Public Access Quick Cards Grid (Only Public Routes: Standings, Results, Student Portal) */}
        <div className="w-full max-w-5xl space-y-4 text-left">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-white font-serif flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" /> Festival Public Portals
            </h2>
            <span className="text-xs text-slate-400">Click to explore</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 1. Live Standings Card */}
            <Link
              href="/standings"
              className="p-6 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/20 to-slate-900/80 backdrop-blur-md hover:border-amber-500 transition-all group flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4 group-hover:scale-110 transition-transform">
                  <Trophy className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">Public Leaderboard</span>
                <h3 className="text-xl font-bold text-white mt-1 group-hover:text-amber-300">Live House Standings</h3>
                <p className="text-xs text-slate-400 mt-2">
                  Real-time house points, gold/silver/bronze medal tallies, and overall championship standings.
                </p>
              </div>

              <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5 pt-2">
                Open Leaderboard <ArrowRight className="w-4 h-4" />
              </div>
            </Link>

            {/* 2. Public Results & Posters Card */}
            <Link
              href="/results"
              className="p-6 rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/20 to-slate-900/80 backdrop-blur-md hover:border-indigo-500 transition-all group flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4 group-hover:scale-110 transition-transform">
                  <Activity className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">Public Results</span>
                <h3 className="text-xl font-bold text-white mt-1 group-hover:text-indigo-300">Event Results & Posters</h3>
                <p className="text-xs text-slate-400 mt-2">
                  Official candidate rankings, category score breakdowns, and downloadable winner result posters.
                </p>
              </div>

              <div className="text-xs font-bold text-indigo-400 flex items-center gap-1.5 pt-2">
                Browse Event Results <ArrowRight className="w-4 h-4" />
              </div>
            </Link>

            {/* 3. Student Candidate Portal Card */}
            <Link
              href="/student"
              className="p-6 rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-950/20 to-slate-900/80 backdrop-blur-md hover:border-purple-500 transition-all group flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-4 group-hover:scale-110 transition-transform">
                  <User className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 block">Participant Portal</span>
                <h3 className="text-xl font-bold text-white mt-1 group-hover:text-purple-300">Student Candidate Dashboard</h3>
                <p className="text-xs text-slate-400 mt-2">
                  Look up your candidate registration number, view your venue QR pass, and print certificates.
                </p>
              </div>

              <div className="text-xs font-bold text-purple-400 flex items-center gap-1.5 pt-2">
                Launch Student Portal <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          </div>
        </div>
      </main>

      {/* Public Footer */}
      <footer className="relative z-10 border-t border-slate-800/80 py-6 text-center text-xs text-slate-500 bg-slate-950">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <p>© {new Date().getFullYear()} Art Festival Operations Platform. Public View.</p>
          <div className="flex items-center gap-2 text-slate-400">
            <ShieldCheck className="w-4 h-4 text-amber-400" /> Powered by Next.js App Router & Tailwind CSS
          </div>
        </div>
      </footer>
    </div>
  );
}


