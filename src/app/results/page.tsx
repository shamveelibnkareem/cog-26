"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { Activity, Trophy, Medal, Search, Sparkles, Filter, CheckCircle2, ArrowRight, Download, Printer, X, Image as ImageIcon, MapPin, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ResultsPage() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [candidates, setCandidates] = useState<EventCandidate[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [posterEvent, setPosterEvent] = useState<CompetitionEvent | null>(null);

  const categories = ["All", "Fine Arts", "Digital Media", "Sculpture & Craft", "Sketching"];

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const [evtData, candData] = await Promise.all([
        fetchEvents(),
        fetchRegistrations(),
      ]);
      setEvents(evtData);
      setCandidates(candData);
      setIsLoading(false);
    }
    loadData();
  }, []);

  const filteredEvents = events.filter((evt) => {
    const matchesCategory = selectedCategory === "All" || evt.category === selectedCategory;
    const matchesSearch = evt.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handlePrintPoster = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
            <span className="text-xs text-slate-400 font-mono">Loading Competition Results...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      {/* Result Poster Modal */}
      {posterEvent && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-amber-500/50 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 relative shadow-2xl">
            {/* Modal Controls */}
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-white text-base">Official Competition Result Poster</h3>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrintPoster}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-md"
                >
                  <Printer className="w-4 h-4" /> Download / Print Poster
                </button>
                <button
                  onClick={() => setPosterEvent(null)}
                  className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Poster Card Printable Area */}
            <div
              id="poster-print-area"
              className="p-8 rounded-2xl border-4 border-amber-500/40 bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-center space-y-6 relative overflow-hidden"
            >
              {/* Corner Watermarks */}
              <div className="absolute top-3 left-3 text-amber-500/20 text-2xl font-serif">❖</div>
              <div className="absolute top-3 right-3 text-amber-500/20 text-2xl font-serif">❖</div>

              <div>
                <span className="text-xs font-black uppercase tracking-widest text-amber-400 block">
                  OFFICIAL ART FESTIVAL 2026 POSTER
                </span>
                <h1 className="text-3xl sm:text-4xl font-black font-serif text-white uppercase mt-1 tracking-tight">
                  {posterEvent.name}
                </h1>
                <span className="text-xs text-slate-400 mt-1 block">Category: {posterEvent.category} • Venue: {posterEvent.venue}</span>
              </div>

              {/* Winners Grid */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                {candidates.filter((ec) => ec.event_id === posterEvent.id && ec.rank !== null)
                  .sort((a, b) => (a.rank || 0) - (b.rank || 0))
                  .map((w) => (
                    <div
                      key={w.id}
                      className={cn(
                        "p-4 rounded-xl border flex flex-col justify-between items-center text-center space-y-2",
                        w.rank === 1
                          ? "bg-amber-500/20 border-amber-400/60"
                          : w.rank === 2
                          ? "bg-slate-400/20 border-slate-300/50"
                          : "bg-amber-800/20 border-amber-700/50"
                      )}
                    >
                      <span className="text-xs font-black uppercase text-amber-300">
                        {w.rank === 1 ? "1st Place" : w.rank === 2 ? "2nd Place" : "3rd Place"}
                      </span>
                      <h4 className="font-bold text-white text-sm">{w.candidate_name}</h4>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded text-white" style={{ backgroundColor: w.team_color }}>
                        {w.team_name}
                      </span>
                      <span className="text-xs font-mono font-bold text-amber-400 pt-1">{w.avg_score} Pts</span>
                    </div>
                  ))}
              </div>

              <div className="pt-4 border-t border-slate-800 flex justify-between items-center text-[10px] text-slate-500 uppercase font-mono">
                <span>Verified by Festival Director</span>
                <span>CERTIFIED RESULT POSTER</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Events List & Scorecards */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header Title Section */}
        <div className="bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-900/90 p-6 md:p-8 rounded-2xl border border-amber-900/40 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
              <Activity className="w-3.5 h-3.5 text-amber-400" /> Competition Results & Scorecards
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold font-serif bg-gradient-to-r from-white via-amber-100 to-amber-300 bg-clip-text text-transparent">
              Event Scorecard Directory
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Official judge score breakdowns, candidate ranks, and downloadable winner result posters.
            </p>
          </div>
        </div>

        {/* Category Filters & Search Bar */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap",
                  selectedCategory === cat
                    ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20"
                    : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search event name or venue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900 border border-slate-800 text-white text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-amber-500 w-full md:w-64"
            />
          </div>
        </div>

        {/* Event Scorecards List */}
        <div className="space-y-6">
          {filteredEvents.map((evt) => {
            const winners = candidates.filter((ec) => ec.event_id === evt.id && ec.rank !== null)
              .sort((a, b) => (a.rank || 0) - (b.rank || 0));

            return (
              <div key={evt.id} className="bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md overflow-hidden space-y-4">
                {/* Event Header */}
                <div className="p-6 border-b border-slate-800/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      {evt.category}
                    </span>
                    <h3 className="text-2xl font-bold text-white font-serif">{evt.name}</h3>
                    <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-400" /> {evt.venue}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {evt.status === "completed" && (
                      <button
                        onClick={() => setPosterEvent(evt)}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-all flex items-center gap-1.5 shadow-md shadow-indigo-500/20"
                      >
                        <ImageIcon className="w-3.5 h-3.5" /> View Result Poster
                      </button>
                    )}
                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
                        evt.status === "completed"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                      )}
                    >
                      {evt.status === "completed" ? "Official Results Declared" : "Judging in Progress"}
                    </span>
                  </div>
                </div>

                {/* Winner Podium */}
                {winners.length > 0 ? (
                  <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                    {winners.map((win) => {
                      const isGold = win.rank === 1;
                      const isSilver = win.rank === 2;
                      const isBronze = win.rank === 3;

                      return (
                        <div
                          key={win.id}
                          className={cn(
                            "p-5 rounded-2xl border flex flex-col justify-between space-y-3 relative overflow-hidden",
                            isGold
                              ? "bg-gradient-to-b from-amber-500/15 via-slate-950 to-slate-950 border-amber-500/50"
                              : isSilver
                              ? "bg-gradient-to-b from-slate-400/15 via-slate-950 to-slate-950 border-slate-400/40"
                              : "bg-gradient-to-b from-amber-700/15 via-slate-950 to-slate-950 border-amber-700/40"
                          )}
                        >
                          <div className="flex justify-between items-center">
                            <span
                              className={cn(
                                "px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider border",
                                isGold
                                  ? "bg-amber-400 text-slate-950 border-amber-300"
                                  : isSilver
                                  ? "bg-slate-300 text-slate-950 border-slate-200"
                                  : "bg-amber-700 text-amber-100 border-amber-600"
                              )}
                            >
                              {win.rank === 1 ? "1st Place" : win.rank === 2 ? "2nd Place" : "3rd Place"}
                            </span>

                            <span className="text-xs font-bold text-slate-400">
                              +{win.points_awarded} House Pts
                            </span>
                          </div>

                          <div>
                            <h4 className="font-bold text-white text-lg">{win.candidate_name}</h4>
                            <span className="text-xs font-mono font-bold text-amber-300 block mt-0.5">
                              Chest No: {win.chest_number || "COG4011"}
                            </span>
                            <div className="mt-2 flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: win.team_color }}
                              />
                              <span className="text-xs font-semibold text-slate-200">
                                {win.team_name}
                              </span>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-800 flex justify-between items-center text-xs">
                            <span className="text-slate-400">Average Judge Score</span>
                            <span className="font-serif font-black text-amber-400 text-lg">
                              {win.avg_score} / 100
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-8 text-center text-slate-500 text-sm">
                    Judges are currently evaluating candidates for this event. Live standings will update automatically.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

