"use client";

import { useState } from "react";
import { Mic, Lock, Eye, EyeOff, ArrowRight, AlertCircle, CheckCircle2, Trophy, Volume2 } from "lucide-react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { verifyAnnouncePasswordAction } from "@/app/actions/announceActions";
import Link from "next/link";

interface AnnounceAuthScreenProps {
  onSuccess?: () => void;
}

export function AnnounceAuthScreen({ onSuccess }: AnnounceAuthScreenProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setIsSubmitting(true);

    try {
      const res = await verifyAnnouncePasswordAction(password);

      if (!res.success) {
        setErrorMessage(res.error || "Invalid stage announcer password.");
        setIsSubmitting(false);
        return;
      }

      // Also set client-side cookie fallback for immediate synchronization
      document.cookie = `cog_announce_session=authenticated; path=/; max-age=604800; SameSite=Lax`;

      setSuccessMessage("Credentials verified. Initializing Stage Announcer Console...");

      setTimeout(() => {
        if (onSuccess) {
          onSuccess();
        } else {
          window.location.reload();
        }
      }, 400);
    } catch (err: any) {
      setErrorMessage(err?.message || "An error occurred during authentication.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4 selection:bg-[#86f5f6] selection:text-black font-sans">
      <div className="w-full max-w-md bg-zinc-950 border-2 border-zinc-800 hover:border-[#86f5f6]/40 transition-colors p-6 sm:p-8 rounded-3xl space-y-6 shadow-2xl relative overflow-hidden">
        {/* Glow effect */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#86f5f6]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-[#f5f8a9]/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header Icon & Title */}
        <div className="space-y-3 text-center">
          <div className="w-16 h-16 rounded-2xl bg-zinc-900 border-2 border-[#86f5f6]/40 flex items-center justify-center mx-auto text-[#86f5f6] shadow-lg shadow-[#86f5f6]/5">
            <Mic className="w-8 h-8 animate-pulse" />
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-[11px] font-mono font-black tracking-widest uppercase">
              <Volume2 className="w-3.5 h-3.5" />
              <span>Stage Announcer Desk</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-2">
              Results Announcer Portal
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 font-mono">
              Enter official announcer passcode to access published competition scorecards for stage readout.
            </p>
          </div>
        </div>

        {/* Error Feedback */}
        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 bg-rose-950/40 border border-rose-600/50 rounded-2xl text-xs text-rose-300 flex items-start gap-3 animate-slide-up"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span className="font-mono">{errorMessage}</span>
          </div>
        )}

        {/* Success Feedback */}
        {successMessage && (
          <div
            role="status"
            className="p-3.5 bg-emerald-950/40 border border-emerald-600/50 rounded-2xl text-xs text-emerald-300 flex items-start gap-3 animate-slide-up"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
            <span className="font-mono">{successMessage}</span>
          </div>
        )}

        {/* Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-300 block font-mono uppercase tracking-wider">
              Stage Announcer Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                autoFocus
                required
                className="w-full bg-black border-2 border-zinc-800 text-white rounded-xl pl-10 pr-12 py-3 text-sm font-mono placeholder:text-zinc-600 focus:outline-none focus:border-[#86f5f6] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !password}
            className="w-full py-3.5 px-4 rounded-xl font-black text-sm uppercase tracking-wider bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 shadow-lg shadow-[#86f5f6]/10 disabled:opacity-50 disabled:pointer-events-none"
          >
            {isSubmitting ? (
              <>
                <LoadingSpinner size="sm" color="black" />
                <span>Verifying Access...</span>
              </>
            ) : (
              <>
                <span>Access Stage Console</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Footer Navigation */}
        <div className="pt-4 border-t border-zinc-900 flex items-center justify-between text-xs font-mono text-zinc-500">
          <Link href="/results" className="hover:text-[#86f5f6] transition-colors flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5" />
            <span>Public Results</span>
          </Link>
          <Link href="/" className="hover:text-white transition-colors">
            Festival Home
          </Link>
        </div>
      </div>
    </div>
  );
}
