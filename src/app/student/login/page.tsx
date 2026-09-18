"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Candidate } from "@/lib/types";
import { fetchCandidates } from "@/lib/supabaseData";
import {
  Lock,
  KeyRound,
  AlertCircle,
  ArrowRight,
  Camera,
  X,
} from "lucide-react";
import { extractChestNumberFromQr } from "@/lib/utils";
import { Html5Qrcode } from "html5-qrcode";

export default function StudentLoginPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [allCandidates, setAllCandidates] = useState<Candidate[]>([]);

  const [inputRegNo, setInputRegNo] = useState<string>("");
  const [loginError, setLoginError] = useState<string>("");

  // QR Scanner Modal States
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(false);
  const [scannerLoading, setScannerLoading] = useState<boolean>(false);
  const [scanModalError, setScanModalError] = useState<string>("");

  useEffect(() => {
    async function init() {
      setIsLoading(true);
      try {
        const cands = await fetchCandidates();
        setAllCandidates(cands);

        const savedSession = sessionStorage.getItem("student_auth_session");
        if (savedSession) {
          const parsed = JSON.parse(savedSession);
          const found = cands.find(
            (c) =>
              (c.chest_number && c.chest_number.toLowerCase() === parsed.chest_number?.toLowerCase()) ||
              c.id === parsed.candidate_id
          );
          if (found) {
            router.replace("/student");
            return;
          }
        }
      } catch (err) {
        console.error("Failed to load candidates for login", err);
      } finally {
        setIsLoading(false);
      }
    }
    init();
  }, [router]);

  // QR Scanner Lifecycle for Login Modal
  useEffect(() => {
    let html5QrCode: Html5Qrcode | null = null;
    let isStopped = false;

    if (isScanModalOpen) {
      setScannerLoading(true);
      setScanModalError("");

      const timer = setTimeout(() => {
        const element = document.getElementById("student-page-login-qr-reader");
        if (!element) return;

        try {
          html5QrCode = new Html5Qrcode("student-page-login-qr-reader");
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
      router.push("/student");
    } else {
      setLoginError(`No student found matching "${cleaned}". Please use a valid Chest No (e.g. COG4011).`);
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeLogin(inputRegNo);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <LoadingSpinner size="lg" label="Loading Student Login..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      {/* Perfectly Centered Login Container */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 md:p-8 w-full">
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
                {/* Scan QR Button inside input */}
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
              <div id="student-page-login-qr-reader" className="w-full h-full" />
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
