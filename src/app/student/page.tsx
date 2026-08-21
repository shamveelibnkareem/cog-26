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
  Printer,
  Trophy,
  Image as ImageIcon,
  LogOut,
  Lock,
  KeyRound,
  AlertCircle,
  ArrowRight,
  Loader2,
  Camera,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Html5Qrcode } from "html5-qrcode";
import { QRCodeSVG } from "qrcode.react";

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

  // QR Scanner state inside student portal
  const [scannerActive, setScannerActive] = useState(false);
  const [scannedResult, setScannedResult] = useState("");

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

  // HTML5 Camera Scanner Lifecycle Management
  useEffect(() => {
    let html5QrCode: Html5Qrcode | null = null;
    let isStopped = false;

    if (scannerActive) {
      const timer = setTimeout(() => {
        const element = document.getElementById("student-qr-reader");
        if (!element) return;

        try {
          html5QrCode = new Html5Qrcode("student-qr-reader");
          html5QrCode
            .start(
              { facingMode: "environment" },
              { fps: 10, qrbox: { width: 220, height: 220 } },
              (decodedText) => {
                if (!isStopped) {
                  setScannedResult(decodedText);
                  setScannerActive(false);
                }
              },
              () => {}
            )
            .catch((err) => {
              console.warn("Student camera scanner start error:", err);
            });
        } catch (err) {
          console.warn("Student Html5Qrcode init error:", err);
        }
      }, 300);

      return () => {
        isStopped = true;
        clearTimeout(timer);
        if (html5QrCode) {
          if (html5QrCode.isScanning) {
            html5QrCode.stop().then(() => html5QrCode?.clear()).catch(() => {});
          } else {
            try { html5QrCode.clear(); } catch (_) {}
          }
        }
      };
    }
  }, [scannerActive]);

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
      setLoginError(`No student found matching "${trimmed}". Please use a valid Chest No.`);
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
      <div className="min-h-screen bg-black text-white flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-[#86f5f6] animate-spin" />
            <span className="text-xs text-zinc-400 font-mono">Loading Student Portal...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar />

      {!isAuthenticated || !activeStudent ? (
        /* ==================== LOGIN SCREEN ==================== */
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full flex flex-col justify-center items-center">
          <div className="w-full max-w-md bg-zinc-950 border border-[#86f5f6]/20 rounded-3xl p-8 space-y-6">
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5 text-[#86f5f6]" /> Student Portal Login
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                Candidate Access
              </h1>
              <p className="text-xs text-zinc-400">
                Enter your Chest Number to view your digital QR entry pass, results, schedule, and certificates.
              </p>
            </div>

            {/* Login Form */}
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block font-mono">
                  Student Chest No / ID
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. COG4011"
                    value={inputRegNo}
                    onChange={(e) => setInputRegNo(e.target.value)}
                    className="w-full bg-black border border-zinc-800 focus:border-[#86f5f6]/50 text-white text-sm rounded-xl pl-10 pr-4 py-3 focus:outline-none transition-colors font-mono"
                  />
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 px-4 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-sm rounded-xl transition-all hover:scale-105 flex items-center justify-center gap-2"
              >
                Sign In to Student Portal <ArrowRight className="w-4 h-4 text-black" />
              </button>
            </form>
          </div>
        </main>
      ) : (
        /* ==================== PROTECTED DASHBOARD ==================== */
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
          {/* Header & Sign Out Bar */}
          <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-[#86f5f6]/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2">
                <User className="w-3.5 h-3.5 text-[#86f5f6]" /> Student Candidate Dashboard
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                My Festival Portal
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Check your digital QR entry pass, personal scores, certificates, result posters, and team standings.
              </p>
            </div>

            {/* Student Actions & Sign Out */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
              <div className="flex gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Lookup candidate..."
                    value={searchRegNo}
                    onChange={(e) => setSearchRegNo(e.target.value)}
                    className="w-full bg-black border border-zinc-800 text-white text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-[#86f5f6]/50 font-mono"
                  />
                </div>
                <button
                  onClick={handleSearch}
                  className="px-4 py-2.5 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs rounded-xl transition-all hover:scale-105"
                >
                  Lookup
                </button>
              </div>

              {/* Sign Out Button */}
              <button
                onClick={handleSignOut}
                className="px-4 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
                title="Sign out of student portal session"
              >
                <LogOut className="w-4 h-4 text-rose-400" /> Sign Out
              </button>
            </div>
          </div>

          {/* Candidate Info Profile Card */}
          <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-2xl font-black text-black">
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
                <p className="text-xs text-zinc-400 mt-1">
                  Chest No: <strong className="text-white font-mono">{activeStudent.chest_number}</strong> • Grade: <strong className="text-zinc-200">{activeStudent.class_grade}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-black p-4 rounded-xl border border-zinc-800 w-full md:w-auto justify-around">
              <div className="text-center">
                <span className="text-xs text-zinc-400 uppercase font-bold block">Accumulated Points</span>
                <span className="text-3xl font-black font-mono text-[#86f5f6]">{activeStudent.total_points} <span className="text-xs text-zinc-400 font-sans">pts</span></span>
              </div>
              <div className="w-px h-8 bg-zinc-800" />
              <div className="text-center">
                <span className="text-xs text-zinc-400 uppercase font-bold block">Certificates</span>
                <span className="text-3xl font-black font-mono text-[#f5f8a9]">{studentCertificates.length}</span>
              </div>
            </div>
          </div>

          {/* Dashboard Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Enrolled Events Schedule, QR Pass & Camera Scanner (Left Column) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Digital Candidate QR Entry Pass Card */}
              <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 text-center space-y-4 shadow-xl">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                  <span className="text-xs font-bold text-[#86f5f6] uppercase tracking-wider font-mono">
                    Digital Candidate Gate Pass
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                    {activeStudent.chest_number || "COG4011"}
                  </span>
                </div>

                <div className="bg-white p-4 rounded-2xl mx-auto w-48 h-48 flex items-center justify-center border-2 border-[#86f5f6]/40 shadow-inner">
                  <QRCodeSVG
                    value={activeStudent.chest_number || activeStudent.qr_hash}
                    size={160}
                    level="H"
                    includeMargin={false}
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-mono text-zinc-400 block">
                    CHEST NO: <strong className="text-white font-bold">{activeStudent.chest_number}</strong>
                  </span>
                  <p className="text-[11px] text-zinc-400">
                    Present this auto-generated QR pass at entry hall gates for instant volunteer check-in.
                  </p>
                </div>
              </div>

              {/* Interactive QR Code Scanner Section */}
              <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 font-mono">
                    <Camera className="w-4 h-4 text-[#86f5f6]" /> QR Code Scanner
                  </h3>
                  <button
                    onClick={() => setScannerActive((prev) => !prev)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold font-mono transition-all border flex items-center gap-1.5",
                      scannerActive
                        ? "bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20"
                        : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30 hover:bg-[#86f5f6]/20"
                    )}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{scannerActive ? "Stop Camera" : "Start Camera Scanner"}</span>
                  </button>
                </div>

                {scannerActive ? (
                  <div className="w-full aspect-square max-w-[260px] mx-auto relative rounded-xl overflow-hidden border-2 border-dashed border-[#86f5f6]/50 bg-black flex items-center justify-center">
                    <div id="student-qr-reader" className="w-full h-full" />
                  </div>
                ) : (
                  <div className="p-6 bg-black rounded-xl border border-zinc-900 text-center space-y-2">
                    <QrCode className="w-10 h-10 text-zinc-600 mx-auto" />
                    <p className="text-xs text-zinc-400">
                      Click <strong className="text-[#86f5f6]">Start Camera Scanner</strong> above to scan pass codes using device webcam.
                    </p>
                  </div>
                )}

                {scannedResult && (
                  <div className="p-3 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-xs text-[#86f5f6] font-mono flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-[#86f5f6] shrink-0" />
                    <span>Scanned Code: <strong className="text-white">{scannedResult}</strong></span>
                  </div>
                )}
              </div>

              {/* My Schedule & Personal Results */}
              <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 space-y-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#86f5f6]" /> Enrolled Competition Schedule
                </h3>

                <div className="space-y-3">
                  {studentEvents.map((se) => {
                    const eventInfo = allEvents.find((e) => e.id === se.event_id) || { name: "Competition Event", venue: "Main Hall", scheduled_time: new Date().toISOString() };

                    return (
                      <div key={se.id} className="p-4 bg-black rounded-xl border border-zinc-800 space-y-2">
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold text-white text-sm">{eventInfo.name}</h4>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                            {se.checkin_status}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-400 flex justify-between">
                          <span>Venue: {eventInfo.venue}</span>
                          {se.rank ? (
                            <span className="font-mono font-bold text-[#f5f8a9]">Placed #{se.rank} ({se.avg_score} pts)</span>
                          ) : (
                            <span className="font-mono">{new Date(eventInfo.scheduled_time).toLocaleTimeString()}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Tabbed Generator Console (Right Column) */}
            <div className="lg:col-span-7 bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 space-y-6">
              {/* Nav Tabs */}
              <div className="flex justify-between items-center pb-4 border-b border-zinc-900 gap-2 flex-wrap">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveTab("certificates")}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                      activeTab === "certificates"
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                        : "bg-black text-zinc-400 hover:text-white border border-zinc-800"
                    )}
                  >
                    <Award className="w-4 h-4" /> Certificates
                  </button>
                  <button
                    onClick={() => setActiveTab("posters")}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                      activeTab === "posters"
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                        : "bg-black text-zinc-400 hover:text-white border border-zinc-800"
                    )}
                  >
                    <ImageIcon className="w-4 h-4" /> Result Posters
                  </button>
                  <button
                    onClick={() => setActiveTab("standings")}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                      activeTab === "standings"
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                        : "bg-black text-zinc-400 hover:text-white border border-zinc-800"
                    )}
                  >
                    <Trophy className="w-4 h-4" /> Team Point Table
                  </button>
                </div>

                {(activeTab === "certificates" || activeTab === "posters") && (
                  <button
                    onClick={handlePrintDocument}
                    className="inline-flex items-center gap-2 text-xs font-extrabold px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105"
                  >
                    <Printer className="w-4 h-4 text-black" /> Print / Save PDF
                  </button>
                )}
              </div>

              {/* TAB 1: CERTIFICATES */}
              {activeTab === "certificates" && (
                <div>
                  {selectedCert ? (
                    <div
                      id="certificate-print-area"
                      className="p-8 rounded-2xl border border-[#86f5f6]/30 bg-black text-center space-y-6 relative overflow-hidden"
                    >
                      <div className="space-y-2">
                        <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#86f5f6] block">
                          Annual Inter-School Art Festival 2026
                        </span>
                        <h2 className="text-3xl font-bold font-serif text-white tracking-wide uppercase">
                          Certificate of Excellence
                        </h2>
                        <span className="w-24 h-0.5 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] mx-auto block" />
                      </div>

                      <p className="text-sm text-zinc-300 italic font-serif">
                        This is proudly presented to
                      </p>

                      <div className="py-2">
                        <h1 className="text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                          {selectedCert.candidate_name}
                        </h1>
                        <p className="text-xs font-semibold text-zinc-400 mt-2">
                          representing <strong className="text-white">{selectedCert.team_name}</strong> (Chest No: {selectedCert.chest_number})
                        </p>
                      </div>

                      <div className="py-2 bg-zinc-950 border border-zinc-800 rounded-xl max-w-md mx-auto">
                        <p className="text-sm text-zinc-200">
                          for securing <strong className="text-[#86f5f6] font-bold uppercase">{selectedCert.certificate_type.replace('_', ' ')}</strong> in
                        </p>
                        <h3 className="text-xl font-bold text-white mt-1">
                          {selectedCert.event_name}
                        </h3>
                      </div>

                      <div className="pt-6 border-t border-zinc-900 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-zinc-400">
                        <div className="text-left">
                          <span className="block text-[10px] uppercase font-bold text-zinc-500 font-mono">Verification ID</span>
                          <span className="font-mono font-bold text-white">{selectedCert.certificate_number}</span>
                        </div>
                        <div className="w-14 h-14 rounded-full border border-[#86f5f6]/40 bg-[#86f5f6]/10 flex items-center justify-center text-[#86f5f6] font-mono font-black text-xs">
                          SEAL
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] uppercase font-bold text-zinc-500 font-mono">Issue Date</span>
                          <span className="text-zinc-300 font-mono">{new Date(selectedCert.issued_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-12 text-center text-zinc-500 text-sm">
                      No certificate issued yet for this student.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: RESULT POSTERS */}
              {activeTab === "posters" && selectedPosterEvent && (
                <div className="p-8 rounded-2xl border border-[#86f5f6]/30 bg-black text-center space-y-6 relative overflow-hidden">
                  <div>
                    <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#86f5f6] block">
                      FESTIVAL WINNERS RESULT POSTER
                    </span>
                    <h1 className="text-3xl font-black text-white uppercase mt-1">
                      {selectedPosterEvent.name}
                    </h1>
                    <span className="text-xs text-zinc-400 mt-1 block">Category: {selectedPosterEvent.category}</span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-2">
                    {allEventCandidates.filter((ec) => ec.event_id === selectedPosterEvent.id && ec.rank !== null)
                      .sort((a, b) => (a.rank || 0) - (b.rank || 0))
                      .map((w) => (
                        <div
                          key={w.id}
                          className={cn(
                            "p-4 rounded-xl border flex flex-col justify-between items-center text-center space-y-1.5 bg-zinc-950",
                            w.rank === 1 ? "border-[#86f5f6]/60" : w.rank === 2 ? "border-[#f5f8a9]/50" : "border-zinc-800"
                          )}
                        >
                          <span className="text-xs font-mono font-bold text-[#86f5f6]">#{w.rank} Place</span>
                          <h4 className="font-bold text-white text-sm">{w.candidate_name}</h4>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded text-white" style={{ backgroundColor: w.team_color }}>
                            {w.team_name}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* TAB 3: TEAM POINT TABLE PREVIEW */}
              {activeTab === "standings" && (
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-white">Current Championship Team Points</h4>
                  <div className="space-y-3">
                    {allTeams.map((t, idx) => (
                      <div key={t.id} className="p-4 bg-black rounded-xl border border-zinc-800 flex justify-between items-center">
                        <div className="flex items-center space-x-3">
                          <span className="w-7 h-7 rounded bg-zinc-900 flex items-center justify-center text-xs font-mono font-bold text-zinc-300">
                            #{idx + 1}
                          </span>
                          <span className="text-[#86f5f6] font-mono font-bold">{t.houseCode}</span>
                          <div>
                            <h5 className="font-bold text-white text-sm">{t.name}</h5>
                            <span className="text-[10px] text-zinc-400 font-mono">Gold: {t.gold_count} • Silver: {t.silver_count}</span>
                          </div>
                        </div>
                        <span className="text-xl font-mono font-bold text-[#86f5f6]" style={{ color: t.color_hex }}>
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
