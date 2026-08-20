"use client";

import { useState, useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent, EventCandidate, Candidate } from "@/lib/types";
import {
  fetchEvents,
  fetchRegistrations,
  fetchCandidates,
  updateEventStatus,
  verifyAndCheckinCandidate,
  subscribeToRegistrations,
  CheckinVerificationResult,
} from "@/lib/supabaseData";
import {
  QrCode,
  Camera,
  CheckCircle2,
  UserCheck,
  ShieldCheck,
  AlertCircle,
  Search,
  Sparkles,
  Radio,
  Clock,
  Loader2,
  SwitchCamera,
  Volume2,
  VolumeX,
  X,
  UserX,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ToastNotification {
  type: "success" | "error" | "warning";
  title: string;
  message: string;
  candidateName?: string;
  chestNumber?: string;
  teamName?: string;
  teamColor?: string;
}

export default function QrCheckinPage() {
  // Master data
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [candidateList, setCandidateList] = useState<EventCandidate[]>([]);
  const [allCandidates, setAllCandidates] = useState<Candidate[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // UI state
  const [activeTab, setActiveTab] = useState<"camera" | "manual">("camera");
  const [manualInput, setManualInput] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Scanner state
  const [isScannerRunning, setIsScannerRunning] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [cameraList, setCameraList] = useState<{ id: string; label: string }[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [cameraError, setCameraError] = useState<string>("");

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const lastScannedHashRef = useRef<{ hash: string; timestamp: number } | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Audio elements for feedback sound
  const playSound = (type: "success" | "error") => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === "success") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1); // A5
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.3);
      } else {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(300, audioCtx.currentTime);
        osc.frequency.setValueAtTime(180, audioCtx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.4);
      }
    } catch (e) {
      // AudioContext unavailable or blocked
    }
  };

  // Show Toast notification with auto-dismiss
  const showToast = (notif: ToastNotification) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(notif);
    playSound(notif.type === "success" ? "success" : "error");
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Load initial data
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const [evts, regs, cands] = await Promise.all([
        fetchEvents(),
        fetchRegistrations(),
        fetchCandidates(),
      ]);
      setEvents(evts);
      setCandidateList(regs);
      setAllCandidates(cands);
      if (evts.length > 0) setSelectedEventId(evts[0].id);
      setIsLoading(false);
    }
    loadData();
  }, []);

  // Supabase Real-time updates subscription
  useEffect(() => {
    const unsubscribe = subscribeToRegistrations(
      (newReg) => {
        setCandidateList((prev) => [newReg, ...prev.filter((item) => item.id !== newReg.id)]);
      },
      (deletedId) => {
        setCandidateList((prev) => prev.filter((item) => item.id !== deletedId));
      },
      (updatedReg) => {
        setCandidateList((prev) =>
          prev.map((item) => (item.id === updatedReg.id ? updatedReg : item))
        );
      }
    );
    return () => unsubscribe();
  }, []);

  // Clean up scanner on component unmount
  useEffect(() => {
    return () => {
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        html5QrCodeRef.current
          .stop()
          .catch((err) => console.error("Error stopping scanner on unmount:", err));
      }
    };
  }, []);

  const currentEvent = events.find((e) => e.id === selectedEventId) || events[0];
  const enrolledForEvent = candidateList.filter((ec) => ec.event_id === selectedEventId);
  const checkedInCount = enrolledForEvent.filter((c) => c.checkin_status === "checked_in").length;

  const filteredCandidates = enrolledForEvent.filter((ec) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      ec.candidate_name.toLowerCase().includes(q) ||
      ec.chest_number.toLowerCase().includes(q) ||
      ec.team_name.toLowerCase().includes(q)
    );
  });

  // Start Camera Scanner using html5-qrcode
  const startCameraScanner = async () => {
    setCameraError("");
    try {
      // Get available cameras
      const devices = await Html5Qrcode.getCameras();
      if (!devices || devices.length === 0) {
        setCameraError("No camera devices found on this phone/laptop.");
        return;
      }

      setCameraList(devices);
      const chosenCamId = selectedCameraId || devices[0].id;
      if (!selectedCameraId) setSelectedCameraId(chosenCamId);

      const html5QrCode = new Html5Qrcode("html5qr-code-full-region");
      html5QrCodeRef.current = html5QrCode;

      const config = {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
      };

      await html5QrCode.start(
        chosenCamId,
        config,
        (decodedText) => {
          handleScannedQrCode(decodedText);
        },
        (errorMessage) => {
          // Ignore parse errors on frame stream
        }
      );

      setIsScannerRunning(true);
    } catch (err: any) {
      console.error("Camera access error:", err);
      let msg = "Could not access camera. Please grant camera permissions in your browser.";
      if (err?.message || typeof err === "string") {
        const errStr = String(err?.message || err);
        if (errStr.includes("Permission denied") || errStr.includes("NotAllowedError")) {
          msg = "Camera permission denied. Please allow camera access in browser settings and retry.";
        } else if (errStr.includes("NotFoundError")) {
          msg = "No video input camera found on this device.";
        }
      }
      setCameraError(msg);
      setIsScannerRunning(false);
    }
  };

  // Stop Camera Scanner
  const stopCameraScanner = async () => {
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop();
          await html5QrCodeRef.current.clear();
        }
      } catch (err) {
        console.error("Error stopping html5-qrcode scanner:", err);
      } finally {
        html5QrCodeRef.current = null;
        setIsScannerRunning(false);
      }
    }
  };

  // Switch camera device
  const handleSwitchCamera = async (newCameraId: string) => {
    setSelectedCameraId(newCameraId);
    if (isScannerRunning) {
      await stopCameraScanner();
      setTimeout(async () => {
        try {
          const html5QrCode = new Html5Qrcode("html5qr-code-full-region");
          html5QrCodeRef.current = html5QrCode;
          await html5QrCode.start(
            newCameraId,
            { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
            (decodedText) => handleScannedQrCode(decodedText),
            () => {}
          );
          setIsScannerRunning(true);
        } catch (err) {
          console.error("Error switching camera:", err);
        }
      }, 300);
    }
  };

  // Handle scanned QR code text
  const handleScannedQrCode = async (scannedCode: string) => {
    const cleanCode = scannedCode.trim();
    if (!cleanCode) return;

    // Prevent duplicate scans within 2.5 seconds
    const now = Date.now();
    if (
      lastScannedHashRef.current &&
      lastScannedHashRef.current.hash === cleanCode &&
      now - lastScannedHashRef.current.timestamp < 2500
    ) {
      return;
    }
    lastScannedHashRef.current = { hash: cleanCode, timestamp: now };

    await executeVerification(cleanCode);
  };

  // Verification Logic (Supabase + Fallback)
  const executeVerification = async (qrHash: string) => {
    setIsVerifying(true);

    try {
      const result: CheckinVerificationResult = await verifyAndCheckinCandidate(
        qrHash,
        selectedEventId
      );

      if (result.success) {
        // Update local state roster
        if (result.registration) {
          setCandidateList((prev) =>
            prev.map((item) =>
              item.candidate_id === result.registration?.candidate_id &&
              item.event_id === selectedEventId
                ? {
                    ...item,
                    checkin_status: "checked_in",
                    checked_in_at: result.registration.checked_in_at,
                  }
                : item
            )
          );
        }

        showToast({
          type: "success",
          title: "Attendance Verified & Checked In!",
          message: result.message,
          candidateName: result.candidate?.name,
          chestNumber: result.candidate?.chest_number,
          teamName: result.candidate?.team_name,
          teamColor: result.candidate?.team_color,
        });
      } else {
        showToast({
          type: result.code === "ALREADY_CHECKED_IN" ? "warning" : "error",
          title:
            result.code === "ALREADY_CHECKED_IN"
              ? "Already Checked In!"
              : result.code === "NOT_REGISTERED"
              ? "Not Registered For Hall Event"
              : "Invalid QR Pass",
          message: result.message,
          candidateName: result.candidate?.name,
          chestNumber: result.candidate?.chest_number,
          teamName: result.candidate?.team_name,
          teamColor: result.candidate?.team_color,
        });
      }
    } catch (err: any) {
      console.error("Verification execution error:", err);
      showToast({
        type: "error",
        title: "Verification Failed",
        message: err?.message || "An unexpected error occurred during QR verification.",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  // Handle Manual Input Submit
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    executeVerification(manualInput.trim());
    setManualInput("");
  };

  // Direct manual check-in override from roster table
  const handleDirectCheckin = async (candidateId: string, chestNumber: string) => {
    await executeVerification(chestNumber || candidateId);
  };

  // Toggle Event status (pending -> live -> completed)
  const handleToggleEventStatus = async () => {
    if (!currentEvent) return;
    const nextStatus =
      currentEvent.status === "pending"
        ? "live"
        : currentEvent.status === "live"
        ? "completed"
        : "pending";

    setEvents((prev) =>
      prev.map((e) => (e.id === selectedEventId ? { ...e, status: nextStatus } : e))
    );
    await updateEventStatus(selectedEventId, nextStatus);
    showToast({
      type: "success",
      title: "Hall Status Updated",
      message: `Event status changed to ${nextStatus.toUpperCase()}`,
    });
  };

  if (isLoading || !currentEvent) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <IsolatedOfficialHeader
          portalTitle="Venue Invigilator & QR Pass Desk"
          roleBadge="QR Checkin Portal"
          badgeColor="emerald"
          icon={QrCode}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
            <span className="text-xs text-slate-400 font-mono">Initializing QR Check-in Portal...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <IsolatedOfficialHeader
        portalTitle="Venue Invigilator & QR Pass Desk"
        roleBadge="QR Checkin Portal"
        badgeColor="emerald"
        icon={QrCode}
      />

      {/* Prominent Toast / Alert UI Banner */}
      {toast && (
        <div className="fixed top-20 right-4 sm:right-6 z-50 max-w-md w-full animate-slide-up">
          <div
            className={cn(
              "p-4 rounded-2xl shadow-2xl border backdrop-blur-xl flex items-start gap-3.5 relative overflow-hidden",
              toast.type === "success" && "bg-emerald-950/90 border-emerald-500/50 text-emerald-100",
              toast.type === "warning" && "bg-amber-950/90 border-amber-500/50 text-amber-100",
              toast.type === "error" && "bg-rose-950/90 border-rose-500/50 text-rose-100"
            )}
          >
            {/* Background accent glow */}
            <div
              className={cn(
                "absolute -right-8 -bottom-8 w-24 h-24 rounded-full blur-2xl pointer-events-none opacity-40",
                toast.type === "success" && "bg-emerald-500",
                toast.type === "warning" && "bg-amber-500",
                toast.type === "error" && "bg-rose-500"
              )}
            />

            <div className="mt-0.5 shrink-0">
              {toast.type === "success" && <CheckCircle2 className="w-6 h-6 text-emerald-400" />}
              {toast.type === "warning" && <AlertTriangle className="w-6 h-6 text-amber-400" />}
              {toast.type === "error" && <AlertCircle className="w-6 h-6 text-rose-400" />}
            </div>

            <div className="flex-1 space-y-1 z-10">
              <h4 className="font-bold text-sm leading-tight flex items-center gap-2">
                {toast.title}
                {toast.chestNumber && (
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700 text-slate-200">
                    {toast.chestNumber}
                  </span>
                )}
              </h4>
              <p className="text-xs opacity-90 leading-normal">{toast.message}</p>

              {toast.candidateName && (
                <div className="pt-1 flex items-center gap-2">
                  <span className="font-bold text-xs text-white bg-slate-900/60 px-2.5 py-1 rounded-lg border border-slate-800">
                    {toast.candidateName}
                  </span>
                  {toast.teamName && (
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded text-white"
                      style={{ backgroundColor: toast.teamColor || "#3B82F6" }}
                    >
                      {toast.teamName}
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/50 transition-all shrink-0 z-10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex-1 w-full space-y-6">
        {/* Portal Overview Header */}
        <div className="bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900/90 p-6 md:p-8 rounded-2xl border border-emerald-900/40 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
              <QrCode className="w-3.5 h-3.5 text-emerald-400" /> Module 02: QR Check-in & Hardware API
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold font-serif bg-gradient-to-r from-white via-emerald-100 to-emerald-300 bg-clip-text text-transparent">
              Venue Candidate Verification Portal
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Connect camera hardware to scan student QR passes, verify Supabase event registration, and confirm hall gate attendance.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-slate-950/80 p-3.5 sm:p-4 rounded-xl border border-slate-800 w-full md:w-auto justify-between md:justify-start">
            <div className="text-left pr-4 border-r border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold block tracking-wider">Hall Enrolled</span>
              <span className="text-xl font-black text-white">{enrolledForEvent.length}</span>
            </div>
            <div className="text-left pl-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold block tracking-wider">Checked In</span>
              <span className="text-xl font-black text-emerald-400">
                {checkedInCount} <span className="text-xs text-slate-500 font-normal">/ {enrolledForEvent.length}</span>
              </span>
            </div>
            <button
              onClick={() => setSoundEnabled((prev) => !prev)}
              className={cn(
                "p-2 rounded-xl border text-xs font-bold transition-all ml-2",
                soundEnabled
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                  : "bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300"
              )}
              title={soundEnabled ? "Mute Check-in Sound" : "Enable Check-in Sound"}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Hall & Event Controls Bar */}
        <div className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1.5 w-full md:w-auto flex-1 max-w-md">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-400" /> Selected Competition Event & Venue
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold w-full focus:outline-none focus:border-emerald-500 transition-all cursor-pointer"
            >
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name} — ({evt.venue})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 border-slate-800 pt-3 md:pt-0">
            <div className="text-left">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Event Status
              </span>
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Radio className={cn("w-3.5 h-3.5", currentEvent.status === "live" ? "text-emerald-400 animate-pulse" : "text-amber-400")} />
                {currentEvent.status.toUpperCase()}
              </span>
            </div>

            <button
              onClick={handleToggleEventStatus}
              className="px-3.5 py-2 rounded-xl font-bold text-xs bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-800 hover:border-emerald-500/50 transition-all"
            >
              Set {currentEvent.status === "pending" ? "Live" : currentEvent.status === "live" ? "Completed" : "Pending"}
            </button>
          </div>
        </div>

        {/* Scanner Console & Roster Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Scanner Console (Left Column) */}
          <div className="lg:col-span-5 bg-slate-900/80 p-5 sm:p-6 rounded-2xl border border-slate-800 backdrop-blur-md space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <Camera className="w-5 h-5 text-emerald-400" /> QR Code Hardware Scanner
              </h3>

              <div className="flex gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  onClick={() => setActiveTab("camera")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                    activeTab === "camera"
                      ? "bg-emerald-500 text-slate-950 shadow"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  Camera
                </button>
                <button
                  onClick={() => setActiveTab("manual")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                    activeTab === "manual"
                      ? "bg-emerald-500 text-slate-950 shadow"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  Manual
                </button>
              </div>
            </div>

            {/* Camera Viewfinder Section */}
            {activeTab === "camera" && (
              <div className="space-y-4">
                {/* Camera error message */}
                {cameraError && (
                  <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{cameraError}</span>
                  </div>
                )}

                {/* Viewfinder Container */}
                <div className="relative aspect-square max-w-sm mx-auto bg-slate-950 rounded-2xl border-2 border-dashed border-slate-800 overflow-hidden flex flex-col items-center justify-center p-2">
                  {/* html5-qrcode element container */}
                  <div
                    id="html5qr-code-full-region"
                    className="w-full h-full rounded-xl overflow-hidden"
                  />

                  {/* Overlay when camera is inactive */}
                  {!isScannerRunning && (
                    <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center p-6 text-center space-y-3 z-10">
                      <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                        <Camera className="w-8 h-8" />
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-sm">Camera Hardware Off</h4>
                        <p className="text-xs text-slate-400 mt-1 max-w-xs">
                          Click below to start camera scanner on your mobile phone or laptop.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Verification Spinner Overlay */}
                  {isVerifying && (
                    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-20 flex flex-col items-center justify-center gap-2 text-emerald-400 font-bold text-xs">
                      <Loader2 className="w-8 h-8 animate-spin" />
                      <span>Verifying Supabase Pass...</span>
                    </div>
                  )}
                </div>

                {/* Camera Controls */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={isScannerRunning ? stopCameraScanner : startCameraScanner}
                      disabled={isVerifying}
                      className={cn(
                        "flex-1 py-3 px-4 rounded-xl font-bold text-xs transition-all shadow-md flex items-center justify-center gap-2",
                        isScannerRunning
                          ? "bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20"
                          : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                      )}
                    >
                      {isScannerRunning ? (
                        <>
                          <Camera className="w-4 h-4" /> Stop Camera Scanner
                        </>
                      ) : (
                        <>
                          <Camera className="w-4 h-4" /> Start Camera Webcam Scanner
                        </>
                      )}
                    </button>
                  </div>

                  {/* Camera Device Switch Dropdown */}
                  {cameraList.length > 1 && (
                    <div className="flex items-center gap-2 bg-slate-950 p-2 rounded-xl border border-slate-800 text-xs">
                      <SwitchCamera className="w-4 h-4 text-emerald-400 shrink-0" />
                      <select
                        value={selectedCameraId}
                        onChange={(e) => handleSwitchCamera(e.target.value)}
                        className="bg-transparent text-slate-200 text-xs focus:outline-none w-full cursor-pointer"
                      >
                        {cameraList.map((cam) => (
                          <option key={cam.id} value={cam.id} className="bg-slate-900">
                            {cam.label || `Camera ${cam.id.slice(0, 5)}...`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Manual QR Input Form */}
            {activeTab === "manual" && (
              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                    Enter Candidate QR Hash or Chest Number
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="e.g. COG4011 or qr_hash_cand-1"
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 text-white text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500 font-mono tracking-wide"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isVerifying || !manualInput.trim()}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2"
                >
                  {isVerifying ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  Verify Gate Pass & Check In
                </button>
              </form>
            )}

            {/* Quick Demo Scan Buttons */}
            <div className="pt-4 border-t border-slate-800 space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Simulate Quick Demo Scans:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() =>
                    handleScannedQrCode(
                      enrolledForEvent[0]?.chest_number || allCandidates[0]?.chest_number || "COG4011"
                    )
                  }
                  disabled={isVerifying}
                  className="p-2.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 rounded-xl text-left text-xs transition-all"
                >
                  <span className="font-bold text-emerald-400 block text-[11px]">Valid Student Pass</span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {enrolledForEvent[0]?.chest_number || "COG4011"}
                  </span>
                </button>
                <button
                  onClick={() => handleScannedQrCode("INVALID-PASS-999")}
                  disabled={isVerifying}
                  className="p-2.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-rose-500/40 rounded-xl text-left text-xs transition-all"
                >
                  <span className="font-bold text-rose-400 block text-[11px]">Invalid QR Hash</span>
                  <span className="text-[10px] text-slate-400 font-mono">INVALID-PASS-999</span>
                </button>
              </div>
            </div>
          </div>

          {/* Enrolled Candidates Roster Table (Right Column) */}
          <div className="lg:col-span-7 bg-slate-900/80 p-5 sm:p-6 rounded-2xl border border-slate-800 backdrop-blur-md space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800 pb-4 gap-3">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-400" /> Hall Candidate Roster
                </h3>
                <span className="text-xs text-slate-400 mt-0.5 block">
                  Real-time Supabase attendance tracking
                </span>
              </div>

              {/* Roster search filter */}
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search candidate or chest #..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-xs text-white rounded-xl pl-8 pr-3 py-2 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Candidates List */}
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {filteredCandidates.length === 0 ? (
                <div className="text-center py-12 text-slate-500 space-y-2">
                  <UserX className="w-8 h-8 mx-auto text-slate-600" />
                  <p className="text-xs">No candidates matching filter enrolled for this hall event.</p>
                </div>
              ) : (
                filteredCandidates.map((ec) => {
                  const cand = allCandidates.find((c) => c.id === ec.candidate_id);
                  const isCheckedIn = ec.checkin_status === "checked_in";

                  return (
                    <div
                      key={ec.id}
                      className={cn(
                        "p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3",
                        isCheckedIn
                          ? "bg-emerald-950/20 border-emerald-500/40"
                          : "bg-slate-950/60 border-slate-800 hover:border-slate-700"
                      )}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-white text-sm">
                            {cand?.name || ec.candidate_name}
                          </h4>
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold text-white shadow-sm"
                            style={{ backgroundColor: cand?.team_color || ec.team_color || "#3B82F6" }}
                          >
                            {cand?.team_name || ec.team_name}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                          <span>
                            Chest No: <strong className="text-slate-200 font-mono">{cand?.chest_number || ec.chest_number}</strong>
                          </span>
                          {isCheckedIn && (
                            <span className="text-emerald-400 font-semibold text-[11px] flex items-center gap-1">
                              • Checked in {ec.checked_in_at ? new Date(ec.checked_in_at).toLocaleTimeString() : ""}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isCheckedIn ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Verified
                          </span>
                        ) : (
                          <button
                            onClick={() => handleDirectCheckin(ec.candidate_id, ec.chest_number)}
                            disabled={isVerifying}
                            className="text-xs font-bold px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 transition-all hover:scale-105 shadow-sm"
                          >
                            Check In
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
