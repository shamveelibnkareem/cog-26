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
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4 selection:bg-zinc-800 selection:text-white font-sans">
      <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 p-6 sm:p-8 rounded-2xl space-y-6 shadow-2xl relative">
        {/* Header Icon & Title */}
        <div className="space-y-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-white shadow-md">
            <Mic className="w-6 h-6 text-zinc-200" />
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px] font-mono font-bold tracking-widest uppercase">
              <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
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
            className="p-3.5 bg-zinc-900 border border-rose-800/80 rounded-xl text-xs text-rose-300 flex items-start gap-3 animate-slide-up font-mono"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Success Feedback */}
        {successMessage && (
          <div
            role="status"
            className="p-3.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs text-zinc-200 flex items-start gap-3 animate-slide-up font-mono"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
            <span>{successMessage}</span>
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
                className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-10 pr-12 py-3 text-sm font-mono placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500 transition-colors"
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
            className="w-full py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-white text-black transition-all hover:bg-zinc-200 active:scale-[0.99] flex items-center justify-center gap-2 shadow-md disabled:opacity-50 disabled:pointer-events-none"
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
          <Link href="/results" className="hover:text-white transition-colors flex items-center gap-1">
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
