"use client";

import { useState, useEffect, useMemo } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import {
  Candidate,
  CompetitionEvent,
  EventCandidate,
} from "@/lib/types";
import {
  fetchCandidates,
  fetchEvents,
  fetchRegistrations,
} from "@/lib/supabaseData";
import {
  User,
  QrCode,
  Calendar,
  Printer,
  LogOut,
  Lock,
  KeyRound,
  AlertCircle,
  ArrowRight,
  Camera,
  MapPin,
  Clock,
  X,
} from "lucide-react";
import { formatCandidateNameWithPlace, extractChestNumberFromQr } from "@/lib/utils";
import { Html5Qrcode } from "html5-qrcode";
import { QRCodeSVG } from "qrcode.react";
import { calculateCandidatePrizes } from "@/lib/prizeLogic";

export default function StudentPortalPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Supabase live states
  const [allCandidates, setAllCandidates] = useState<Candidate[]>([]);
  const [allEvents, setAllEvents] = useState<CompetitionEvent[]>([]);
  const [allEventCandidates, setAllEventCandidates] = useState<EventCandidate[]>([]);

  // Form states for login
  const [inputRegNo, setInputRegNo] = useState<string>("");
  const [loginError, setLoginError] = useState<string>("");

  // QR Scanner Modal State for Login
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(false);
  const [scannerLoading, setScannerLoading] = useState<boolean>(false);
  const [scanModalError, setScanModalError] = useState<string>("");

  // Dashboard state
  const [activeStudent, setActiveStudent] = useState<Candidate | null>(null);

  // Read authentication state & fetch Supabase data on mount
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const [cands, evts, eCands] = await Promise.all([
          fetchCandidates(),
          fetchEvents(),
          fetchRegistrations(),
        ]);
        setAllCandidates(cands);
        setAllEvents(evts);
        setAllEventCandidates(eCands);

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
            setIsAuthenticated(true);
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

  // HTML5 Camera Scanner Lifecycle Management for Login Modal
  useEffect(() => {
    let html5QrCode: Html5Qrcode | null = null;
    let isStopped = false;

    if (isScanModalOpen) {
      setScannerLoading(true);
      setScanModalError("");

      const timer = setTimeout(() => {
        const element = document.getElementById("student-dashboard-login-qr-reader");
        if (!element) return;

        try {
          html5QrCode = new Html5Qrcode("student-dashboard-login-qr-reader");
          html5QrCode
            .start(
              { facingMode: "environment" },
              { fps: 10, qrbox: { width: 220, height: 220 } },
              (decodedText) => {
                if (!isStopped) {
                  isStopped = true;
                  const extracted = extractChestNumberFromQr(decodedText);
                  setIsScanModalOpen(false);
                  setInputRegNo(extracted);
                  executeLogin(extracted);
                }
              },
              () => {}
            )
            .then(() => {
              if (!isStopped) setScannerLoading(false);
            })
            .catch((err) => {
              if (!isStopped) {
                console.warn("Camera start error:", err);
                setScannerLoading(false);
                setScanModalError("Camera access denied or unavailable. Please check browser permissions.");
              }
            });
        } catch (err) {
          if (!isStopped) {
            console.warn("Html5Qrcode init error:", err);
            setScannerLoading(false);
            setScanModalError("Failed to initialize camera scanner.");
          }
        }
      }, 300);

      return () => {
        isStopped = true;
        clearTimeout(timer);
        if (html5QrCode) {
          if (html5QrCode.isScanning) {
            html5QrCode.stop().then(() => html5QrCode?.clear()).catch(() => {});
          } else {
            try {
              html5QrCode.clear();
            } catch (_) {}
          }
        }
      };
    }
  }, [isScanModalOpen, allCandidates]);

  const executeLogin = (regNo: string) => {
    setLoginError("");
    const cleaned = extractChestNumberFromQr(regNo);
    if (!cleaned) {
      setLoginError("Please enter a valid Student Chest Number.");
      return;
    }

    const lower = cleaned.toLowerCase();
    const found = allCandidates.find(
      (c) =>
        (c.chest_number && c.chest_number.trim().toLowerCase() === lower) ||
        (c.id && c.id.trim().toLowerCase() === lower) ||
        (c.qr_hash && c.qr_hash.trim().toLowerCase() === lower)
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
      setIsAuthenticated(true);
      setInputRegNo(found.chest_number || found.id);
    } else {
      setLoginError(`No student found matching "${cleaned}". Please use a valid Chest No (e.g. COG4011).`);
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeLogin(inputRegNo);
  };

  const handleSignOut = () => {
    sessionStorage.removeItem("student_auth_session");
    setIsAuthenticated(false);
    setActiveStudent(null);
    setInputRegNo("");
    setLoginError("");
  };

  const studentEvents = useMemo(() => {
    if (!activeStudent) return [];
    return allEventCandidates.filter((ec) => ec.candidate_id === activeStudent.id);
  }, [activeStudent, allEventCandidates]);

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
      <div className="print:hidden">
        <Navbar />
      </div>

      {!isAuthenticated || !activeStudent ? (
        /* ==================== LOGIN SCREEN ==================== */
        <main className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4 sm:p-6 md:p-8 w-full">
          <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-8 md:p-10 space-y-6 shadow-2xl relative overflow-hidden my-auto">
            {/* Ambient subtle light */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-[#86f5f6]/10 to-transparent rounded-bl-full pointer-events-none" />

            {/* Header */}
            <div className="text-center space-y-2 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5 text-[#86f5f6]" /> Student Portal Login
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                Candidate Access
              </h1>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed">
                Enter your official chest number or scan your ID card to unlock your digital QR gate pass and profile.
              </p>
            </div>

            {/* Login Form */}
            <form onSubmit={handleLoginSubmit} className="space-y-5 relative z-10">
              <div className="space-y-2">
                <label
                  htmlFor="chest-no-input"
                  className="text-xs font-bold text-zinc-300 uppercase tracking-wider block font-mono"
                >
                  Candidate Chest No / ID
                </label>
                <div className="relative flex items-center">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="chest-no-input"
                    type="text"
                    required
                    placeholder="Enter chest no (e.g. COG4011)"
                    value={inputRegNo}
                    onChange={(e) => setInputRegNo(e.target.value)}
                    className="w-full min-h-[48px] bg-black border border-zinc-800 focus:border-[#86f5f6]/60 focus:ring-1 focus:ring-[#86f5f6]/40 text-white text-sm rounded-xl pl-10 pr-28 py-3 focus:outline-none transition-colors font-mono uppercase"
                  />
                  {/* Scan QR Button Inside Input */}
                  <button
                    type="button"
                    onClick={() => setIsScanModalOpen(true)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-[#86f5f6]/10 hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
                    title="Scan QR Code from ID Card"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#86f5f6]" />
                    <span>Scan QR</span>
                  </button>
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
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 flex-1 w-full space-y-8 md:space-y-10">
          {/* Header & Sign Out Bar */}
          <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative overflow-hidden print:hidden shadow-lg">
            <div className="space-y-1 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
                <User className="w-3.5 h-3.5 text-[#86f5f6]" /> Student Portal
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                Candidate Dashboard
              </h1>
            </div>

            <div className="flex items-center gap-3 relative z-10 w-full sm:w-auto justify-end">
              <button
                onClick={() => window.print()}
                className="min-h-[42px] px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 active:scale-95 font-mono"
                title="Print Digital Gate Pass"
              >
                <Printer className="w-4 h-4 text-[#86f5f6]" />
                <span>Print Pass</span>
              </button>

              <button
                onClick={handleSignOut}
                className="min-h-[42px] px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 active:scale-95 font-mono"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Grid Layout for Desktop: Side-by-Side Candidate Info (with points summary) & Digital Gate Pass */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
            {/* Left Column: Candidate Info Profile Card + Stats Summary */}
            <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800 relative overflow-hidden shadow-xl flex flex-col justify-between space-y-6 text-center">
              <div className="relative z-10 flex flex-col items-center space-y-4">
                <div className="w-20 h-20 md:w-24 md:h-24 rounded-3xl bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-3xl md:text-4xl font-black text-black shadow-lg shadow-[#86f5f6]/10">
                  {activeStudent.name.charAt(0)}
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    {formatCandidateNameWithPlace(activeStudent.name, activeStudent.place)}
                  </h2>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1 font-mono">
                    <span
                      className="px-3 py-1 rounded-xl text-xs font-bold text-white shadow-sm"
                      style={{ backgroundColor: activeStudent.team_color || "#3b82f6" }}
                    >
                      {activeStudent.team_name}
                    </span>
                    <span className="px-3 py-1 rounded-xl text-xs font-bold bg-zinc-900 border border-zinc-800 text-zinc-300">
                      {activeStudent.section || "General"}
                    </span>
                    <span className="px-3 py-1 rounded-xl text-xs font-black bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] tracking-wider">
                      {activeStudent.chest_number}
                    </span>
                  </div>
                </div>
              </div>

              {/* Points & Prize Summary Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 font-mono w-full">
                <div className="bg-black/70 p-4 rounded-2xl border border-zinc-800/80 text-center flex flex-col justify-center">
                  <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider block">
                    Points
                  </span>
                  <span className="text-2xl sm:text-3xl font-black text-[#86f5f6] leading-tight block mt-1">
                    {studentAccumulatedPoints}{" "}
                    <span className="text-xs text-zinc-500 font-sans font-normal">pts</span>
                  </span>
                </div>

                <div className="bg-black/70 p-4 rounded-2xl border border-amber-500/20 text-center flex flex-col justify-center">
                  <span className="text-[10px] text-amber-400 uppercase font-bold tracking-wider block">
                    Prize Money
                  </span>
                  <span className="text-2xl sm:text-3xl font-black text-amber-300 leading-tight block mt-1">
                    ₹ {studentTotalPrize.toLocaleString()}
                  </span>
                </div>

                <div className="bg-black/70 p-4 rounded-2xl border border-zinc-800/80 text-center flex flex-col justify-center">
                  <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider block">
                    Events
                  </span>
                  <span className="text-2xl sm:text-3xl font-black text-[#f5f8a9] leading-tight block mt-1">
                    {studentEvents.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Digital Gate Pass QR Code Card */}
            <div
              id="student-gate-pass"
              className="bg-zinc-950 p-6 md:p-8 rounded-3xl border-2 border-[#86f5f6]/30 text-center space-y-6 shadow-2xl shadow-[#86f5f6]/5 relative overflow-hidden flex flex-col justify-between items-center"
            >
              {/* Ambient subtle glow */}
              <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-[#86f5f6]/10 to-transparent rounded-bl-full pointer-events-none" />

              <div className="space-y-1 w-full">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-[11px] font-mono uppercase tracking-widest font-bold">
                  <QrCode className="w-3.5 h-3.5 text-[#86f5f6]" /> Official QR Gate Pass
                </div>
                <h3 className="text-xl font-black text-white tracking-tight pt-1">
                  COGNIZIUM 2026
                </h3>
              </div>

              {/* QR Code Container */}
              <div className="bg-white p-5 rounded-2xl mx-auto w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center border-4 border-black shadow-xl shrink-0">
                <QRCodeSVG
                  value={activeStudent.chest_number || activeStudent.qr_hash || activeStudent.id}
                  size={184}
                  level="H"
                  includeMargin={false}
                />
              </div>

              <div className="space-y-2 font-mono w-full">
                <div className="inline-block px-4 py-1.5 rounded-xl bg-black border border-zinc-800">
                  <span className="text-xs text-zinc-400">CHEST NO: </span>
                  <span className="text-base font-black text-[#86f5f6] tracking-wider">
                    {activeStudent.chest_number}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 font-sans max-w-xs mx-auto leading-relaxed">
                  Scan at venue entrance desk for instant invigilator check-in & competition verification.
                </p>
              </div>
            </div>
          </div>

          {/* Enrolled Events Schedule (Full width below the side-by-side grid) */}
          {studentEvents.length > 0 && (
            <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800 space-y-4 w-full print:hidden shadow-lg">
              <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                <h3 className="text-sm md:text-base font-bold text-white flex items-center gap-2 font-mono">
                  <Calendar className="w-4 h-4 text-[#86f5f6]" /> Enrolled Event Schedule
                </h3>
                <span className="text-xs font-mono text-zinc-400">
                  {studentEvents.length} Competitions
                </span>
              </div>

              <div className="space-y-3">
                {studentEvents.map((se) => {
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
                    <div
                      key={se.id}
                      className="p-4 bg-black rounded-2xl border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs hover:border-zinc-700 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white text-sm font-sans">{eventInfo.name}</h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                            {se.checkin_status || "PENDING"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-zinc-400 text-[11px]">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-zinc-500" />
                            {eventInfo.venue || "Venue"}
                          </span>
                          {eventInfo.scheduled_time && (
                            <span className="flex items-center gap-1 text-zinc-500">
                              <Clock className="w-3 h-3 text-zinc-600" />
                              {new Date(eventInfo.scheduled_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                        </div>
                      </div>

                      {isOfficiallyPublished && se.rank && (
                        <div className="flex items-center gap-2 self-start sm:self-auto">
                          <span className="font-bold text-[#f5f8a9] bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 px-2 py-1 rounded-lg">
                            #{se.rank} ({se.avg_score || 0} pts)
                          </span>
                          {prizeItem && (
                            <span className="px-2 py-1 rounded-lg bg-amber-400/15 text-amber-300 border border-amber-400/30 font-bold">
                              ₹ {prizeItem.prizeAmount}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      )}

      {/* Lightweight QR Scanner Modal for Login */}
      {isScanModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl relative overflow-hidden font-mono">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#86f5f6]" />
                <h3 className="text-sm font-bold text-white">Scan Candidate ID Card</h3>
              </div>
              <button
                onClick={() => setIsScanModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-full aspect-square relative rounded-2xl overflow-hidden border-2 border-dashed border-[#86f5f6]/50 bg-black flex items-center justify-center">
              <div id="student-dashboard-login-qr-reader" className="w-full h-full" />
              {scannerLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 space-y-2">
                  <LoadingSpinner size="md" label="Accessing camera..." />
                </div>
              )}
            </div>

            {scanModalError ? (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{scanModalError}</span>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-400 text-center font-sans">
                Align the QR code from your ID badge within the box. It will automatically detect your chest number and sign you in.
              </p>
            )}

            <button
              onClick={() => setIsScanModalOpen(false)}
              className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
