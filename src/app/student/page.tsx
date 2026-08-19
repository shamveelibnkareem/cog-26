"use client";

import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import {
  Candidate,
  Certificate,
  CompetitionEvent,
  Team,
  EventCandidate,
} from "@/lib/types";
import {
  fetchCandidates,
  fetchCertificates,
  fetchEvents,
  fetchTeams,
  fetchRegistrations,
} from "@/lib/supabaseData";
import {
  User,
  Award,
  QrCode,
  Search,
  Calendar,
  ShieldCheck,
  Printer,
  Trophy,
  Image as ImageIcon,
  LogOut,
  Lock,
  KeyRound,
  AlertCircle,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function StudentPortalPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Supabase live states
  const [allCandidates, setAllCandidates] = useState<Candidate[]>([]);
  const [allCertificates, setAllCertificates] = useState<Certificate[]>([]);
  const [allEvents, setAllEvents] = useState<CompetitionEvent[]>([]);
  const [allTeams, setAllTeams] = useState<Team[]>([]);
  const [allEventCandidates, setAllEventCandidates] = useState<EventCandidate[]>([]);

  // Form states for login
  const [inputRegNo, setInputRegNo] = useState<string>("");
  const [loginError, setLoginError] = useState<string>("");

  // Dashboard states
  const [activeStudent, setActiveStudent] = useState<Candidate | null>(null);
  const [searchRegNo, setSearchRegNo] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"certificates" | "posters" | "standings">("certificates");
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);
  const [selectedPosterEvent, setSelectedPosterEvent] = useState<CompetitionEvent | null>(null);

  // Read authentication state & fetch Supabase data on mount
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const [cands, certs, evts, tms, eCands] = await Promise.all([
          fetchCandidates(),
          fetchCertificates(),
          fetchEvents(),
          fetchTeams(),
          fetchRegistrations(),
        ]);
        setAllCandidates(cands);
        setAllCertificates(certs);
        setAllEvents(evts);
        setAllTeams(tms);
        setAllEventCandidates(eCands);
        if (evts.length > 0) setSelectedPosterEvent(evts[0]);

        const savedSession = sessionStorage.getItem("student_auth_session");
        if (savedSession) {
          const parsed = JSON.parse(savedSession);
          const found = cands.find(
            (c) =>
              (c.chest_number && c.chest_number.toLowerCase() === parsed.chest_number?.toLowerCase()) ||
              c.id === parsed.candidate_id
          );
          if (found) {
            setActiveStudent(found);
            setSearchRegNo(found.chest_number);
            setIsAuthenticated(true);
            const firstCert = certs.find((c) => c.candidate_id === found.id) || null;
            setSelectedCert(firstCert);
          } else {
            sessionStorage.removeItem("student_auth_session");
          }
        }
      } catch (err) {
        console.error("Failed to load student portal data", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeLogin(inputRegNo);
  };

  const executeLogin = (regNo: string) => {
    setLoginError("");
    const trimmed = regNo.trim();
    if (!trimmed) {
      setLoginError("Please enter a valid Student Chest Number.");
      return;
    }

    const found = allCandidates.find(
      (c) => c.chest_number && c.chest_number.toLowerCase() === trimmed.toLowerCase()
    );

    if (found) {
      const sessionData = {
        chest_number: found.chest_number,
        candidate_id: found.id,
        candidate_name: found.name,
        login_at: new Date().toISOString(),
      };
      sessionStorage.setItem("student_auth_session", JSON.stringify(sessionData));
      setActiveStudent(found);
      setSearchRegNo(found.chest_number);
      setIsAuthenticated(true);
      const firstCert = allCertificates.find((c) => c.candidate_id === found.id) || null;
      setSelectedCert(firstCert);
    } else {
      setLoginError(
        `No student found matching "${trimmed}". Please use a valid Chest No like COG4011 or select a demo profile below.`
      );
    }
  };

  const handleSignOut = () => {
    sessionStorage.removeItem("student_auth_session");
    setIsAuthenticated(false);
    setActiveStudent(null);
    setInputRegNo("");
    setLoginError("");
  };

  const handleSearch = () => {
    if (!activeStudent) return;
    const found = allCandidates.find(
      (c) => c.chest_number && c.chest_number.toLowerCase() === searchRegNo.trim().toLowerCase()
    );
    if (found) {
      setActiveStudent(found);
      const firstCert = allCertificates.find((c) => c.candidate_id === found.id) || null;
      setSelectedCert(firstCert);
    }
  };

  const handlePrintDocument = () => {
    window.print();
  };

  const studentCertificates = activeStudent
    ? allCertificates.filter((c) => c.candidate_id === activeStudent.id)
    : [];

  const studentEvents = activeStudent
    ? allEventCandidates.filter((ec) => ec.candidate_id === activeStudent.id)
    : [];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
            <span className="text-xs text-slate-400 font-mono">Loading Supabase Student Portal...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      {!isAuthenticated || !activeStudent ? (
        /* ==================== LOGIN SCREEN ==================== */
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full flex flex-col justify-center items-center">
          <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-3xl p-8 backdrop-blur-xl shadow-2xl space-y-6">
            
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5 text-amber-400" /> Student Portal Login
              </div>
              <h1 className="text-3xl font-extrabold font-serif text-white tracking-tight">
                Candidate Access
              </h1>
              <p className="text-xs text-slate-400">
                Enter your Chest Number to view your digital QR entry pass, results, schedule, and certificates.
              </p>
            </div>

            {/* Login Form */}
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                  Student Chest No / ID
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. COG4011"
                    value={inputRegNo}
                    onChange={(e) => setInputRegNo(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-white text-sm rounded-xl pl-10 pr-4 py-3 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-slate-950 font-bold text-sm rounded-xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
              >
                Sign In to Student Portal <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Quick Demo Selectors */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider block text-center">
                Demo Student Profiles (Click to Auto-fill & Login):
              </span>
              <div className="grid grid-cols-1 gap-2">
                {allCandidates.slice(0, 5)
                  .filter(Boolean)
                  .map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => {
                        const targetNo = cand.chest_number;
                        setInputRegNo(targetNo);
                        executeLogin(targetNo);
                      }}
                      className="p-3 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 rounded-xl flex justify-between items-center text-left transition-all text-xs group"
                    >
                      <div>
                        <span className="font-bold text-white group-hover:text-amber-300 transition-colors block">
                          {cand.name}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {cand.chest_number} • {cand.team_name}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-1 rounded bg-slate-800 text-slate-300 group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors">
                        Login
                      </span>
                    </button>
                  ))}
              </div>
            </div>

            {/* Security Session Notice */}
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong>Session Security:</strong> Session stored in <code className="text-amber-300">sessionStorage</code>. Closing the tab or browser automatically signs you out.
              </span>
            </div>
          </div>
        </main>
      ) : (
        /* ==================== PROTECTED DASHBOARD ==================== */
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
          {/* Header & Sign Out Bar */}
          <div className="bg-gradient-to-r from-purple-950/60 via-slate-900 to-slate-900/90 p-6 md:p-8 rounded-2xl border border-purple-900/40 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-bold uppercase tracking-wider mb-2">
                <User className="w-3.5 h-3.5 text-purple-400" /> Student Candidate Dashboard
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold font-serif bg-gradient-to-r from-white via-purple-100 to-purple-300 bg-clip-text text-transparent">
                My Festival Portal
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Check your digital QR entry pass, personal scores, certificates, result posters, and house standings.
              </p>
            </div>

            {/* Student Actions & Sign Out */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
              <div className="flex gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Lookup candidate..."
                    value={searchRegNo}
                    onChange={(e) => setSearchRegNo(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-purple-500"
                  />
                </div>
                <button
                  onClick={handleSearch}
                  className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-purple-500/20"
                >
                  Lookup
                </button>
              </div>

              {/* Sign Out Button */}
              <button
                onClick={handleSignOut}
                className="px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-md"
                title="Sign out of student portal session"
              >
                <LogOut className="w-4 h-4 text-red-400" /> Sign Out
              </button>
            </div>
          </div>

          {/* Candidate Info Profile Card */}
          <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-purple-600 flex items-center justify-center text-2xl font-bold font-serif text-white shadow-xl shadow-purple-500/20">
                {activeStudent.name.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-bold text-white">{activeStudent.name}</h2>
                  <span
                    className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: activeStudent.team_color }}
                  >
                    {activeStudent.team_name}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Chest No: <strong className="text-slate-200 font-mono">{activeStudent.chest_number}</strong> • Grade: <strong className="text-slate-200">{activeStudent.class_grade}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-slate-950 p-4 rounded-xl border border-slate-800 w-full md:w-auto justify-around">
              <div className="text-center">
                <span className="text-xs text-slate-400 uppercase font-bold block">Accumulated Points</span>
                <span className="text-3xl font-black font-serif text-amber-400">{activeStudent.total_points} <span className="text-xs text-slate-400 font-sans">pts</span></span>
              </div>
              <div className="w-px h-8 bg-slate-800" />
              <div className="text-center">
                <span className="text-xs text-slate-400 uppercase font-bold block">Certificates</span>
                <span className="text-3xl font-black font-serif text-purple-400">{studentCertificates.length}</span>
              </div>
            </div>
          </div>

          {/* Dashboard Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Enrolled Events Schedule & QR Pass (Left Column) */}
            <div className="lg:col-span-5 space-y-6">
              {/* QR Venue Pass Card */}
              <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 text-center space-y-4">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                  Digital Candidate QR Entry Pass
                </span>
                <div className="w-44 h-44 bg-white p-4 rounded-2xl mx-auto flex items-center justify-center border-4 border-amber-500/40 shadow-xl">
                  <QrCode className="w-36 h-36 text-slate-950" />
                </div>
                <span className="text-xs font-mono text-slate-400 block">
                  HASH: {activeStudent.qr_hash}
                </span>
                <p className="text-xs text-slate-400">
                  Present this QR code at hall gates for volunteer check-in verification.
                </p>
              </div>

              {/* My Schedule & Personal Results */}
              <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 space-y-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-indigo-400" /> Enrolled Competition Schedule
                </h3>

                <div className="space-y-3">
                  {studentEvents.map((se) => {
                    const eventInfo = allEvents.find((e) => e.id === se.event_id) || { name: "Competition Event", venue: "Main Hall", scheduled_time: new Date().toISOString() };

                    return (
                      <div key={se.id} className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-2">
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold text-white text-sm">{eventInfo.name}</h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-300">
                            {se.checkin_status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 flex justify-between">
                          <span>Venue: {eventInfo.venue}</span>
                          {se.rank ? (
                            <span className="font-bold text-amber-400">Placed #{se.rank} ({se.avg_score} pts)</span>
                          ) : (
                            <span>{new Date(eventInfo.scheduled_time).toLocaleTimeString()}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Tabbed Generator Console (Right Column) */}
            <div className="lg:col-span-7 bg-slate-900/80 p-6 md:p-8 rounded-2xl border border-slate-800 backdrop-blur-md space-y-6">
              {/* Nav Tabs */}
              <div className="flex justify-between items-center pb-4 border-b border-slate-800 gap-2 flex-wrap">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveTab("certificates")}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                      activeTab === "certificates"
                        ? "bg-purple-600 text-white shadow-md"
                        : "bg-slate-950 text-slate-400 hover:text-white"
                    )}
                  >
                    <Award className="w-4 h-4" /> Certificates
                  </button>
                  <button
                    onClick={() => setActiveTab("posters")}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                      activeTab === "posters"
                        ? "bg-amber-500 text-slate-950 shadow-md"
                        : "bg-slate-950 text-slate-400 hover:text-white"
                    )}
                  >
                    <ImageIcon className="w-4 h-4" /> Result Posters
                  </button>
                  <button
                    onClick={() => setActiveTab("standings")}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                      activeTab === "standings"
                        ? "bg-indigo-600 text-white shadow-md"
                        : "bg-slate-950 text-slate-400 hover:text-white"
                    )}
                  >
                    <Trophy className="w-4 h-4" /> House Point Table
                  </button>
                </div>

                {(activeTab === "certificates" || activeTab === "posters") && (
                  <button
                    onClick={handlePrintDocument}
                    className="inline-flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-all shadow-md"
                  >
                    <Printer className="w-4 h-4" /> Print / Save PDF
                  </button>
                )}
              </div>

              {/* TAB 1: CERTIFICATES */}
              {activeTab === "certificates" && (
                <div>
                  {selectedCert ? (
                    <div
                      id="certificate-print-area"
                      className="p-8 rounded-2xl border-4 border-amber-500/40 bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-center space-y-6 relative overflow-hidden shadow-2xl"
                    >
                      <div className="absolute top-2 left-2 text-amber-500/20 text-3xl font-serif">❖</div>
                      <div className="absolute top-2 right-2 text-amber-500/20 text-3xl font-serif">❖</div>

                      <div className="space-y-2">
                        <span className="text-xs font-bold uppercase tracking-widest text-amber-400 block">
                          Annual Inter-School Art Festival 2026
                        </span>
                        <h2 className="text-3xl font-bold font-serif text-white tracking-wide uppercase">
                          Certificate of Excellence
                        </h2>
                        <span className="w-24 h-0.5 bg-amber-500 mx-auto block" />
                      </div>

                      <p className="text-sm text-slate-300 italic font-serif">
                        This is proudly presented to
                      </p>

                      <div className="py-2">
                        <h1 className="text-4xl font-extrabold font-serif bg-gradient-to-r from-amber-200 via-white to-amber-400 bg-clip-text text-transparent underline decoration-amber-500/40 underline-offset-8">
                          {selectedCert.candidate_name}
                        </h1>
                        <p className="text-xs font-semibold text-slate-400 mt-2">
                          representing <strong className="text-amber-300">{selectedCert.team_name}</strong> (Chest No: {selectedCert.chest_number})
                        </p>
                      </div>

                      <div className="py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl max-w-md mx-auto">
                        <p className="text-sm text-slate-200">
                          for securing <strong className="text-amber-400 font-bold uppercase">{selectedCert.certificate_type.replace('_', ' ')}</strong> in
                        </p>
                        <h3 className="text-xl font-bold text-white mt-1 font-serif">
                          {selectedCert.event_name}
                        </h3>
                      </div>

                      <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-400">
                        <div className="text-left">
                          <span className="block text-[10px] uppercase font-bold text-slate-500">Verification ID</span>
                          <span className="font-mono font-bold text-slate-300">{selectedCert.certificate_number}</span>
                        </div>
                        <div className="w-14 h-14 rounded-full border-2 border-amber-500/60 bg-amber-500/10 flex items-center justify-center text-amber-400 font-serif font-black text-xs">
                          SEAL
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] uppercase font-bold text-slate-500">Issue Date</span>
                          <span className="text-slate-300">{new Date(selectedCert.issued_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-12 text-center text-slate-500 text-sm">
                      No certificate issued yet for this student.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: RESULT POSTERS */}
              {activeTab === "posters" && selectedPosterEvent && (
                <div className="p-8 rounded-2xl border-4 border-amber-500/40 bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-center space-y-6 relative overflow-hidden shadow-2xl">
                  <div>
                    <span className="text-xs font-black uppercase tracking-widest text-amber-400 block">
                      FESTIVAL WINNERS RESULT POSTER
                    </span>
                    <h1 className="text-3xl font-black font-serif text-white uppercase mt-1">
                      {selectedPosterEvent.name}
                    </h1>
                    <span className="text-xs text-slate-400 mt-1 block">Category: {selectedPosterEvent.category}</span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-2">
                    {allEventCandidates.filter((ec) => ec.event_id === selectedPosterEvent.id && ec.rank !== null)
                      .sort((a, b) => (a.rank || 0) - (b.rank || 0))
                      .map((w) => (
                        <div
                          key={w.id}
                          className={cn(
                            "p-4 rounded-xl border flex flex-col justify-between items-center text-center space-y-1.5",
                            w.rank === 1 ? "bg-amber-500/20 border-amber-400" : w.rank === 2 ? "bg-slate-400/20 border-slate-300" : "bg-amber-800/20 border-amber-700"
                          )}
                        >
                          <span className="text-xs font-bold text-amber-300">#{w.rank} Place</span>
                          <h4 className="font-bold text-white text-sm">{w.candidate_name}</h4>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded text-white" style={{ backgroundColor: w.team_color }}>
                            {w.team_name}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* TAB 3: HOUSE POINT TABLE PREVIEW */}
              {activeTab === "standings" && (
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-white">Current Championship House Points</h4>
                  <div className="space-y-3">
                    {allTeams.map((t, idx) => (
                      <div key={t.id} className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center">
                        <div className="flex items-center space-x-3">
                          <span className="w-7 h-7 rounded bg-slate-900 flex items-center justify-center text-xs font-bold text-slate-300">
                            #{idx + 1}
                          </span>
                          <span className="text-xl">{t.logo_symbol}</span>
                          <div>
                            <h5 className="font-bold text-white text-sm">{t.name}</h5>
                            <span className="text-[10px] text-slate-400">Gold: {t.gold_count} • Silver: {t.silver_count}</span>
                          </div>
                        </div>
                        <span className="text-xl font-black font-serif text-amber-400" style={{ color: t.color_hex }}>
                          {t.total_points} pts
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
