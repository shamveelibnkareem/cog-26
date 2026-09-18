"use client";

import { useState, useEffect, useMemo } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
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
  Camera,
  CheckCircle2,
  Sparkles,
  MapPin,
  Clock,
  ExternalLink,
  Coins,
} from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";
import { Html5Qrcode } from "html5-qrcode";
import { QRCodeSVG } from "qrcode.react";
import {
  calculateCandidatePrizes,
  calculateCandidateTotalPrize,
} from "@/lib/prizeLogic";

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
      setLoginError(`No student found matching "${trimmed}". Please use a valid Chest No (e.g. COG4011).`);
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

  // Accumulated points strictly from published Individual competitions (Rulebook: Group points go to Team only)
  const studentAccumulatedPoints = useMemo(() => {
    if (!activeStudent) return 0;
    const eventMap = new Map(allEvents.map((e) => [e.id, e]));

    const candRegs = allEventCandidates.filter((r) => {
      const matchesStudent =
        r.candidate_id === activeStudent.id ||
        (r.chest_number &&
          activeStudent.chest_number &&
          r.chest_number.trim().toLowerCase() === activeStudent.chest_number.trim().toLowerCase());
      if (!matchesStudent) return false;

      const evt = eventMap.get(r.event_id);
      const isCandPub =
        (r.status || "").toLowerCase() === "published" ||
        (r.publication_status || "").toLowerCase() === "published";
      const isEvtPub =
        !evt ||
        (evt.status || "").toLowerCase() === "published" ||
        (evt.publication_status || "").toLowerCase() === "published";

      return isCandPub && isEvtPub;
    });

    if (candRegs.length > 0) {
      return candRegs.reduce((sum, r) => {
        const evt = eventMap.get(r.event_id);
        const isGroup =
          evt?.event_type === "Group" ||
          evt?.is_group_event === true ||
          (typeof evt?.group_size === "number" && evt.group_size > 1) ||
          (r as any).event_type === "Group" ||
          (r as any).is_group_event === true ||
          (r as any).isGroupEntry === true;
        if (isGroup) return sum;
        return sum + (r.points_awarded || 0);
      }, 0);
    }

    return activeStudent.total_points || 0;
  }, [activeStudent, allEventCandidates, allEvents]);

  // Accumulated prize money (INR) strictly from published results based on the official payout matrix
  const studentPrizeBreakdown = useMemo(() => {
    if (!activeStudent) return [];
    return calculateCandidatePrizes(
      activeStudent.chest_number || activeStudent.id,
      allEventCandidates,
      allEvents
    );
  }, [activeStudent, allEventCandidates, allEvents]);

  const studentTotalPrize = useMemo(() => {
    return studentPrizeBreakdown.reduce((sum, item) => sum + item.prizeAmount, 0);
  }, [studentPrizeBreakdown]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <LoadingSpinner size="lg" label="Loading Student Portal..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      {!isAuthenticated || !activeStudent ? (
        /* ==================== LOGIN SCREEN ==================== */
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16 md:py-24 flex-1 w-full flex flex-col justify-center items-center">
          <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-8 sm:p-10 space-y-6 shadow-2xl relative overflow-hidden">
            {/* Ambient subtle light */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-[#86f5f6]/10 to-transparent rounded-bl-full pointer-events-none" />

            {/* Header */}
            <div className="text-center space-y-2 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5 text-[#86f5f6]" /> Student Portal Login
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                Candidate Access
              </h1>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed">
                Enter your official chest number to unlock your digital QR gate pass, verified scorecards, and certificates.
              </p>
            </div>

            {/* Login Form */}
            <form onSubmit={handleLoginSubmit} className="space-y-4 relative z-10">
              <div className="space-y-2">
                <label
                  htmlFor="chest-no-input"
                  className="text-xs font-bold text-zinc-300 uppercase tracking-wider block font-mono"
                >
                  Candidate Chest No / ID
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="chest-no-input"
                    type="text"
                    required
                    placeholder="e.g. COG4011"
                    value={inputRegNo}
                    onChange={(e) => setInputRegNo(e.target.value)}
                    className="w-full min-h-[48px] bg-black border border-zinc-800 focus:border-[#86f5f6]/60 focus:ring-1 focus:ring-[#86f5f6]/40 text-white text-sm rounded-xl pl-10 pr-4 py-3 focus:outline-none transition-colors font-mono"
                  />
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 font-mono">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] py-3 px-4 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-sm rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-[#86f5f6]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]"
              >
                <span>Sign In to Student Portal</span>
                <ArrowRight className="w-4 h-4 text-black" />
              </button>
            </form>
          </div>
        </main>
      ) : (
        /* ==================== PROTECTED DASHBOARD ==================== */
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12 flex-1 w-full space-y-8">
          {/* Header & Sign Out Bar */}
          <div className="bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#86f5f6]/5 to-transparent rounded-bl-full pointer-events-none" />
            <div className="space-y-2 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
                <User className="w-3.5 h-3.5 text-[#86f5f6]" /> Student Candidate Dashboard
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                My Festival Portal
              </h1>
              <p className="text-sm text-zinc-400 font-mono">
                Candidate entry credentials, live event timetable, digital certificates, and overall team points.
              </p>
            </div>

            {/* Student Actions, Prize Badge & Sign Out */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto relative z-10">
              {/* Dynamic Visually Distinct Prize Money Badge at Top Right Corner */}
              <div
                className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-amber-500/20 border border-amber-400/40 shadow-lg shadow-amber-500/5 backdrop-blur-sm shrink-0"
                title="Official Accumulated Prize Money"
              >
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black font-black text-sm shadow-md shrink-0">
                  <Coins className="w-4 h-4 text-black" />
                </div>
                <div className="text-left font-mono">
                  <span className="text-[10px] uppercase font-bold text-amber-300 block tracking-wider leading-none">
                    Total Prize
                  </span>
                  <span className="text-lg sm:text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-100 to-white leading-tight">
                    ₹ {studentTotalPrize.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Lookup candidate..."
                    value={searchRegNo}
                    onChange={(e) => setSearchRegNo(e.target.value)}
                    className="w-full min-h-[44px] bg-black border border-zinc-800 text-white text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-[#86f5f6]/60 font-mono transition-colors"
                  />
                </div>
                <button
                  onClick={handleSearch}
                  className="min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs rounded-xl transition-all hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]"
                >
                  Lookup
                </button>
              </div>

              {/* Sign Out Button */}
              <button
                onClick={handleSignOut}
                className="min-h-[44px] px-4 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 font-mono"
                title="Sign out of student portal session"
              >
                <LogOut className="w-4 h-4 text-rose-400" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Candidate Info Profile Card */}
          <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-2xl font-black text-black shrink-0 shadow-lg">
                {activeStudent.name.charAt(0)}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-bold text-white tracking-tight">{activeStudent.name}</h2>
                  <span
                    className="px-2.5 py-0.5 rounded-lg text-xs font-bold text-white font-mono"
                    style={{ backgroundColor: activeStudent.team_color || "#3b82f6" }}
                  >
                    {activeStudent.team_name}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 font-mono">
                  CHEST NO: <strong className="text-[#86f5f6] font-bold">{activeStudent.chest_number}</strong> • ZONE: <strong className="text-zinc-200">{activeStudent.section || "General"}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-black p-4 rounded-xl border border-zinc-800 w-full md:w-auto justify-around font-mono">
              <div className="text-center px-3">
                <span className="text-[10px] text-zinc-500 uppercase font-bold block">Accumulated Points</span>
                <span className="text-2xl sm:text-3xl font-black text-[#86f5f6]">
                  {studentAccumulatedPoints}{" "}
                  <span className="text-xs text-zinc-500 font-sans">pts</span>
                </span>
              </div>
              <div className="w-px h-8 bg-zinc-800" />
              <div className="text-center px-3">
                <span className="text-[10px] text-amber-400 uppercase font-bold block">Prize Money</span>
                <span className="text-2xl sm:text-3xl font-black text-amber-300">
                  ₹ {studentTotalPrize.toLocaleString()}
                </span>
              </div>
              <div className="w-px h-8 bg-zinc-800" />
              <div className="text-center px-3">
                <span className="text-[10px] text-zinc-500 uppercase font-bold block">Certificates</span>
                <span className="text-2xl sm:text-3xl font-black text-[#f5f8a9]">
                  {studentCertificates.length}
                </span>
              </div>
            </div>
          </div>

          {/* Dashboard Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Enrolled Events Schedule, QR Pass & Camera Scanner (Left Column) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Digital Candidate QR Entry Pass Card */}
              <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 text-center space-y-4 shadow-xl relative overflow-hidden">
                {/* Precision Border Watermark */}
                <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-[#86f5f6]" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      Digital Candidate Gate Pass
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                    {activeStudent.chest_number || "COG4011"}
                  </span>
                </div>

                <div className="bg-white p-4 rounded-2xl mx-auto w-48 h-48 flex items-center justify-center border-2 border-zinc-700 shadow-inner">
                  <QRCodeSVG
                    value={activeStudent.chest_number || activeStudent.qr_hash}
                    size={160}
                    level="H"
                    includeMargin={false}
                  />
                </div>

                <div className="space-y-1 font-mono">
                  <span className="text-xs text-zinc-400 block">
                    CHEST NO: <strong className="text-white font-bold">{activeStudent.chest_number}</strong>
                  </span>
                  <p className="text-[11px] text-zinc-400 pt-1 font-sans">
                    Present this auto-generated pass at entry hall gates for fast check-in.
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
                      "min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold font-mono transition-all border flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]",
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
                    <p className="text-xs text-zinc-400 font-mono">
                      Click <strong className="text-[#86f5f6]">Start Camera Scanner</strong> to scan candidate passes or venue tokens.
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
                <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#86f5f6]" /> Enrolled Event Schedule
                  </h3>
                  <span className="text-[10px] font-mono text-zinc-500 uppercase">
                    {studentEvents.length} Enrolled
                  </span>
                </div>

                <div className="space-y-3">
                  {studentEvents.length === 0 ? (
                    <p className="text-xs text-zinc-500 font-mono italic p-4 text-center">
                      No events enrolled for this candidate.
                    </p>
                  ) : (
                    studentEvents.map((se) => {
                      const eventInfo = allEvents.find((e) => e.id === se.event_id) || {
                        name: "Competition Event",
                        venue: "Main Hall",
                        scheduled_time: new Date().toISOString(),
                      };
                      const isEvtPublished =
                        ((eventInfo as any).status || "").toLowerCase() === "published" ||
                        ((eventInfo as any).publication_status || "").toLowerCase() === "published";
                      const isCandPublished =
                        (se.status || "").toLowerCase() === "published" ||
                        (se.publication_status || "").toLowerCase() === "published";
                      const isOfficiallyPublished = isEvtPublished && isCandPublished;
                      const prizeItem = studentPrizeBreakdown.find((p) => p.eventId === se.event_id);

                      return (
                        <div key={se.id} className="p-4 bg-black rounded-xl border border-zinc-800 space-y-2 font-mono">
                          <div className="flex justify-between items-start gap-2">
                            <h4 className="font-bold text-white text-sm font-sans">{eventInfo.name}</h4>
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 shrink-0">
                              {se.checkin_status || "PENDING"}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 flex justify-between items-center pt-1">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-zinc-600" />
                              {eventInfo.venue}
                            </span>
                            {isOfficiallyPublished && se.rank ? (
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[#f5f8a9]">
                                  Placed #{se.rank} ({se.avg_score || 0} pts)
                                </span>
                                {prizeItem && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 border border-amber-400/30 text-[10px] font-bold">
                                    ₹ {prizeItem.prizeAmount} Won
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-zinc-500">
                                {eventInfo.scheduled_time
                                  ? new Date(eventInfo.scheduled_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                  : "TBD"}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Tabbed Generator Console (Right Column) */}
            <div className="lg:col-span-7 bg-zinc-950 p-6 md:p-8 rounded-2xl border border-zinc-800 space-y-6">
              {/* Nav Tabs */}
              <div className="flex justify-between items-center pb-4 border-b border-zinc-900 gap-3 flex-wrap" role="tablist">
                <div className="flex gap-2">
                  <button
                    role="tab"
                    aria-selected={activeTab === "certificates"}
                    onClick={() => setActiveTab("certificates")}
                    className={cn(
                      "min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]",
                      activeTab === "certificates"
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black shadow-md"
                        : "bg-black text-zinc-400 hover:text-white border border-zinc-800"
                    )}
                  >
                    <Award className="w-4 h-4" />
                    <span>Certificates</span>
                  </button>
                  <button
                    role="tab"
                    aria-selected={activeTab === "posters"}
                    onClick={() => setActiveTab("posters")}
                    className={cn(
                      "min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]",
                      activeTab === "posters"
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black shadow-md"
                        : "bg-black text-zinc-400 hover:text-white border border-zinc-800"
                    )}
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>Result Posters</span>
                  </button>
                  <button
                    role="tab"
                    aria-selected={activeTab === "standings"}
                    onClick={() => setActiveTab("standings")}
                    className={cn(
                      "min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]",
                      activeTab === "standings"
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black shadow-md"
                        : "bg-black text-zinc-400 hover:text-white border border-zinc-800"
                    )}
                  >
                    <Trophy className="w-4 h-4" />
                    <span>Team Points</span>
                  </button>
                </div>

                {(activeTab === "certificates" || activeTab === "posters") && (
                  <button
                    onClick={handlePrintDocument}
                    className="min-h-[44px] inline-flex items-center gap-2 text-xs font-extrabold px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]"
                  >
                    <Printer className="w-4 h-4 text-black" />
                    <span>Print / Save PDF</span>
                  </button>
                )}
              </div>

              {/* TAB 1: CERTIFICATES */}
              {activeTab === "certificates" && (
                <div>
                  {selectedCert ? (
                    <div
                      id="certificate-print-area"
                      className="p-8 sm:p-10 rounded-2xl border border-zinc-800 bg-black text-center space-y-6 relative overflow-hidden shadow-2xl"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 border-b border-zinc-900 pb-3">
                        <span className="text-[#86f5f6] font-bold">COGNIZIUM 2026</span>
                        <span>DOC_ID: {selectedCert.certificate_number}</span>
                        <span>OFFICIAL VERIFIED ACCREDITATION</span>
                      </div>

                      <div className="space-y-2">
                        <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#86f5f6] block">
                          Annual Inter-School Art Festival 2026
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black font-serif text-white tracking-wide uppercase">
                          Certificate of Excellence
                        </h2>
                        <span className="w-24 h-0.5 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] mx-auto block" />
                      </div>

                      <p className="text-sm text-zinc-300 italic font-serif">
                        This is proudly presented to
                      </p>

                      <div className="py-2">
                        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                          {selectedCert.candidate_name}
                        </h1>
                        <p className="text-xs font-semibold text-zinc-400 mt-2 font-mono">
                          representing <strong className="text-white">{selectedCert.team_name}</strong> (CHEST NO: {selectedCert.chest_number})
                        </p>
                      </div>

                      <div className="py-3 px-6 bg-zinc-950 border border-zinc-800 rounded-xl max-w-md mx-auto space-y-1">
                        <p className="text-xs text-zinc-400 font-mono">
                          for securing <strong className="text-[#86f5f6] font-bold uppercase">{selectedCert.certificate_type.replace('_', ' ')}</strong> in
                        </p>
                        <h3 className="text-lg sm:text-xl font-bold text-white font-sans">
                          {selectedCert.event_name}
                        </h3>
                      </div>

                      <div className="pt-6 border-t border-zinc-900 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-zinc-400 font-mono">
                        <div className="text-left">
                          <span className="block text-[10px] uppercase font-bold text-zinc-500">Verification ID</span>
                          <span className="font-bold text-white">{selectedCert.certificate_number}</span>
                        </div>
                        <div className="w-14 h-14 rounded-xl border border-[#86f5f6]/40 bg-[#86f5f6]/10 flex items-center justify-center text-[#86f5f6] font-black text-xs">
                          SEAL
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] uppercase font-bold text-zinc-500">Issue Date</span>
                          <span className="text-zinc-300">
                            {selectedCert.issued_at ? new Date(selectedCert.issued_at).toLocaleDateString() : "2026-03-01"}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-12 text-center text-zinc-500 text-sm font-mono border border-dashed border-zinc-900 rounded-2xl">
                      No certificate issued yet for this candidate.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: RESULT POSTERS */}
              {activeTab === "posters" && selectedPosterEvent && (
                <div className="p-8 sm:p-10 rounded-2xl border border-zinc-800 bg-black text-center space-y-6 relative overflow-hidden shadow-2xl">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 border-b border-zinc-900 pb-3">
                    <span className="text-[#86f5f6] font-bold">COGNIZIUM 2026</span>
                    <span>RESULT POSTER</span>
                  </div>

                  <div>
                    <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#86f5f6] block">
                      FESTIVAL WINNERS RESULT POSTER
                    </span>
                    <h1 className="text-3xl sm:text-4xl font-black text-white uppercase mt-1 tracking-tight">
                      {selectedPosterEvent.name}
                    </h1>
                    <span className="text-xs text-zinc-400 mt-1 block font-mono">
                      Category: {selectedPosterEvent.category}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    {allEventCandidates
                      .filter((ec) => ec.event_id === selectedPosterEvent.id && ec.rank !== null)
                      .sort((a, b) => (a.rank || 0) - (b.rank || 0))
                      .slice(0, 3)
                      .map((w) => (
                        <div
                          key={w.id}
                          className={cn(
                            "p-4 rounded-xl border flex flex-col justify-between items-center text-center space-y-1.5 bg-zinc-950 font-mono",
                            w.rank === 1
                              ? "border-[#86f5f6]/60 bg-[#86f5f6]/5"
                              : w.rank === 2
                              ? "border-[#f5f8a9]/50 bg-[#f5f8a9]/5"
                              : "border-zinc-800"
                          )}
                        >
                          <span
                            className={cn(
                              "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded",
                              w.rank === 1
                                ? "bg-[#86f5f6] text-black"
                                : w.rank === 2
                                ? "bg-[#f5f8a9] text-black"
                                : "bg-zinc-800 text-zinc-300"
                            )}
                          >
                            #{w.rank} Place
                          </span>
                          <h4 className="font-bold text-white text-sm font-sans">
                            {formatCandidateNameWithPlace(w.candidate_name, w.place)}
                          </h4>
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded text-white"
                            style={{ backgroundColor: w.team_color }}
                          >
                            {w.team_name}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* TAB 3: TEAM POINT TABLE PREVIEW */}
              {activeTab === "standings" && (
                <div className="space-y-4 font-mono">
                  <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                    <h4 className="text-sm font-bold text-white">Current Championship Team Points</h4>
                    <span className="text-xs text-zinc-500">Live Team Leaderboard</span>
                  </div>
                  <div className="space-y-3">
                    {allTeams.map((t, idx) => (
                      <div
                        key={t.id}
                        className="p-4 bg-black rounded-xl border border-zinc-800 flex justify-between items-center gap-4"
                      >
                        <div className="flex items-center space-x-3">
                          <span className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-300">
                            #{idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h5 className="font-bold text-white text-sm font-sans">{t.name}</h5>
                              <span className="text-xs text-[#86f5f6] font-bold">[{t.houseCode || t.code}]</span>
                            </div>
                            <span className="text-[11px] text-zinc-400">
                              Gold: {t.gold_count || 0} • Silver: {t.silver_count || 0}
                            </span>
                          </div>
                        </div>
                        <span
                          className="text-xl font-bold text-[#86f5f6]"
                          style={{ color: t.color_hex || undefined }}
                        >
                          {t.total_points || 0} pts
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
