"use client";

export const dynamic = "force-dynamic";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Camera, Lock, ArrowRight, AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { MOCK_USER_CREDENTIALS } from "@/lib/types";

function MediaLoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams?.get("redirectTo") || "";

  const [passcode, setPasscode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const mediaCred = MOCK_USER_CREDENTIALS.media;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setIsSubmitting(true);

    if (passcode.trim() !== mediaCred.password) {
      setErrorMessage("Invalid Media Team PIN / passcode. Please check your credentials.");
      setIsSubmitting(false);
      return;
    }

    document.cookie = `mock_auth_role=media; path=/; max-age=86400; SameSite=Lax`;
    document.cookie = `mock_auth_authenticated=true; path=/; max-age=86400; SameSite=Lax`;

    setSuccessMessage("Credentials verified. Redirecting to Media Console...");

    setTimeout(() => {
      if (redirectTo && redirectTo.startsWith("/")) {
        window.location.href = redirectTo;
      } else {
        window.location.href = "/media-console";
      }
    }, 400);
  };

  return (
    <div className="w-full max-w-md bg-zinc-950 p-6 sm:p-8 rounded-3xl border border-[#86f5f6]/20 space-y-6 shadow-2xl">
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-[#86f5f6] transition-colors font-mono"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Portal Directory
      </Link>

      <div className="space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
          <Camera className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
          Media Crew Access
        </h1>
        <p className="text-xs text-zinc-400">
          Enter official Media Team PIN / passcode to manage event coverage.
        </p>
      </div>

      {redirectTo && (
        <div className="p-3 bg-[#86f5f6]/10 border border-[#86f5f6]/30 rounded-2xl flex items-center gap-2.5 text-xs text-[#86f5f6]">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#86f5f6]" />
          <span>
            Authentication required to access <strong>{redirectTo}</strong>.
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleLoginSubmit} className="space-y-4">
        <div>
          <label className="text-xs font-bold text-zinc-300 block mb-1 font-mono">
            Official Media Team PIN / Passcode
          </label>
          <input
            type="password"
            placeholder="Enter media PIN (e.g. media123)"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#86f5f6]/50 font-mono"
            required
            autoFocus
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-[1.01] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <LoadingSpinner size="sm" color="black" />
              <span>Verifying Media PIN...</span>
            </>
          ) : (
            <>
              <span>Enter Media Console</span>
              <ArrowRight className="w-4 h-4 text-black" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}

export default function MediaLoginPage() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full flex items-center justify-center">
        <Suspense
          fallback={
            <div className="text-zinc-400 text-xs animate-pulse font-mono">
              Loading media security portal...
            </div>
          }
        >
          <MediaLoginForm />
        </Suspense>
      </main>
    </div>
  );
}
