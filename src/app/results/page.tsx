"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import { fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { Activity, Search, Printer, X, Image as ImageIcon, MapPin, Loader2 } from "lucide-react";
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

  const publishedEvents = events.filter((evt) => evt.status === "PUBLISHED" || evt.status === "completed");
  const publishedCandidates = candidates.filter((cand) => cand.status === "PUBLISHED" || (cand.rank && cand.rank <= 3));

  const filteredEvents = publishedEvents.filter((evt) => {
    const matchesCategory = selectedCategory === "All" || evt.category === selectedCategory;
    const matchesSearch = evt.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handlePrintPoster = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-[#86f5f6] animate-spin" />
            <span className="text-xs text-zinc-400 font-mono">Loading Results...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar />

      {/* Result Poster Modal */}
      {posterEvent && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-zinc-950 border border-[#86f5f6]/40 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 relative">
            {/* Modal Controls */}
            <div className="flex justify-between items-center pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#86f5f6]" />
                <h3 className="font-bold text-white text-base">Official Competition Result Poster</h3>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrintPoster}
                  className="px-4 py-2 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all hover:scale-105"
                >
                  <Printer className="w-4 h-4 text-black" /> Download / Print Poster
                </button>
                <button
                  onClick={() => setPosterEvent(null)}
                  className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Poster Card Printable Area */}
            <div
              id="poster-print-area"
              className="p-8 rounded-2xl border border-[#86f5f6]/30 bg-black text-center space-y-6 relative overflow-hidden"
            >
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-[#86f5f6] block font-mono">
                  OFFICIAL ART FESTIVAL 2026 POSTER
                </span>
                <h1 className="text-3xl sm:text-4xl font-black text-white uppercase mt-1 tracking-tight">
                  {posterEvent.name}
                </h1>
                <span className="text-xs text-zinc-400 mt-1 block">Category: {posterEvent.category} • Venue: {posterEvent.venue}</span>
              </div>

              {/* Winners Grid */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                {publishedCandidates.filter((ec) => ec.event_id === posterEvent.id && ec.rank !== null)
                  .sort((a, b) => (a.rank || 0) - (b.rank || 0))
                  .map((w) => (
                    <div
                      key={w.id}
                      className={cn(
                        "p-4 rounded-xl border flex flex-col justify-between items-center text-center space-y-2 bg-zinc-950",
                        w.rank === 1
                          ? "border-[#86f5f6]/60"
                          : w.rank === 2
                          ? "border-[#f5f8a9]/50"
                          : "border-zinc-800"
                      )}
                    >
                      <span className="text-xs font-black uppercase text-[#86f5f6] font-mono">
                        {w.rank === 1 ? "1st Place" : w.rank === 2 ? "2nd Place" : "3rd Place"}
                      </span>
                      <h4 className="font-bold text-white text-sm">{w.candidate_name}</h4>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded text-white" style={{ backgroundColor: w.team_color }}>
                        {w.team_name}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#86f5f6] pt-1">{w.avg_score} Pts</span>
                    </div>
                  ))}
              </div>

              <div className="pt-4 border-t border-zinc-900 flex justify-between items-center text-[10px] text-zinc-500 uppercase font-mono">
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
        <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-[#86f5f6]/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2">
              <Activity className="w-3.5 h-3.5 text-[#86f5f6]" /> Competition Results & Scorecards
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Event Scorecard Directory
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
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
                    ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                    : "bg-zinc-950 text-zinc-300 hover:text-white border border-zinc-800"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search event name or venue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 text-white text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-[#86f5f6]/50 w-full md:w-64"
            />
          </div>
        </div>

        {/* Event Scorecards List */}
        <div className="space-y-6">
          {filteredEvents.map((evt) => {
            const winners = publishedCandidates.filter((ec) => ec.event_id === evt.id && ec.rank !== null)
              .sort((a, b) => (a.rank || 0) - (b.rank || 0));

            return (
              <div key={evt.id} className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden space-y-4">
                {/* Event Header */}
                <div className="p-6 border-b border-zinc-900 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#86f5f6]">
                      {evt.category}
                    </span>
                    <h3 className="text-2xl font-bold text-white tracking-tight">{evt.name}</h3>
                    <div className="flex items-center gap-4 text-xs text-zinc-400 pt-1 font-mono">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#86f5f6]" /> {evt.venue}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {evt.status === "completed" && (
                      <button
                        onClick={() => setPosterEvent(evt)}
                        className="px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all flex items-center gap-1.5 hover:scale-105"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-black" /> View Result Poster
                      </button>
                    )}
                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono",
                        evt.status === "completed"
                          ? "bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                          : "bg-zinc-900 text-zinc-400 border border-zinc-800"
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

                      return (
                        <div
                          key={win.id}
                          className={cn(
                            "p-5 rounded-2xl border flex flex-col justify-between space-y-3 bg-black",
                            isGold
                              ? "border-[#86f5f6]/50"
                              : isSilver
                              ? "border-[#f5f8a9]/40"
                              : "border-zinc-800"
                          )}
                        >
                          <div className="flex justify-between items-center">
                            <span
                              className={cn(
                                "px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider font-mono",
                                isGold
                                  ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                                  : isSilver
                                  ? "bg-[#f5f8a9]/20 text-[#f5f8a9] border border-[#f5f8a9]/30"
                                  : "bg-zinc-900 text-zinc-300 border border-zinc-800"
                              )}
                            >
                              {win.rank === 1 ? "1st Place" : win.rank === 2 ? "2nd Place" : "3rd Place"}
                            </span>

                            <span className="text-xs font-mono font-bold text-zinc-400">
                              +{win.points_awarded} Team Pts
                            </span>
                          </div>

                          <div>
                            <h4 className="font-bold text-white text-lg">{win.candidate_name}</h4>
                            <span className="text-xs font-mono font-bold text-[#86f5f6] block mt-0.5">
                              Chest No: {win.chest_number || "COG4011"}
                            </span>
                            <div className="mt-2 flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: win.team_color }}
                              />
                              <span className="text-xs font-semibold text-zinc-200">
                                {win.team_name}
                              </span>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-zinc-900 flex justify-between items-center text-xs">
                            <span className="text-zinc-400">Average Score</span>
                            <span className="font-mono font-black text-[#86f5f6] text-lg">
                              {win.avg_score} / 100
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-8 text-center text-zinc-500 text-sm">
                    Judges are currently evaluating candidates for this event. Results will update automatically.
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
