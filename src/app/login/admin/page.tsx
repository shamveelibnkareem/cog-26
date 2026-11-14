"use client";

export const dynamic = "force-dynamic";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Shield, Lock, ArrowRight, AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { createClient } from "@/lib/supabase/client";
import { setAdminSessionAction } from "@/app/actions/authActions";

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams?.get("redirectTo") || "";

  const [adminId, setAdminId] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setIsSubmitting(true);

    const cleanAdminId = adminId.trim().toLowerCase();
    if (!cleanAdminId || !adminPin) {
      setErrorMessage("Please enter both your Admin ID and PIN Code.");
      setIsSubmitting(false);
      return;
    }

    // Silent email mapping for Supabase Auth
    const dummyEmail = `${cleanAdminId}@cog26.com`;
    const supabase = createClient();

    const { error } = await supabase.auth.signInWithPassword({
      email: dummyEmail,
      password: adminPin,
    });

    if (error) {
      setErrorMessage(error.message || "Invalid Admin ID or PIN code.");
      setIsSubmitting(false);
      return;
    }

    // Issue the signed admin role session cookie (server-verified; requires the
    // Supabase Auth user to have app_metadata.role === "admin").
    await setAdminSessionAction();

    setSuccessMessage("Authentication successful. Redirecting to Admin Portal...");

    setTimeout(() => {
      if (redirectTo && redirectTo.startsWith("/")) {
        window.location.href = redirectTo;
      } else {
        window.location.href = "/admin";
      }
    }, 400);
  };

  return (
    <div className="w-full max-w-md bg-zinc-950 p-6 sm:p-8 rounded-3xl border border-[#86f5f6]/20 space-y-6 shadow-2xl">
      {/* Back Link */}
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-[#86f5f6] transition-colors font-mono"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Portal Directory
      </Link>

      {/* Header */}
      <div className="space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6]">
          <Shield className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
          Admin Portal Authentication
        </h1>
        <p className="text-xs text-zinc-400">
          Enter your official Director credentials to access festival operations.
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

      {/* Error & Success Messages */}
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

      {/* Login Form */}
      <form onSubmit={handleLoginSubmit} className="space-y-4">
        <div>
          <label className="text-xs font-bold text-zinc-300 block mb-1 font-mono">
            Admin ID
          </label>
          <input
            type="text"
            placeholder="Enter Admin ID"
            value={adminId}
            onChange={(e) => setAdminId(e.target.value)}
            className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#86f5f6]/50 font-mono"
            required
            autoFocus
          />
        </div>

        <div>
          <label className="text-xs font-bold text-zinc-300 block mb-1 font-mono">
            PIN Code
          </label>
          <input
            type="password"
            placeholder="Enter PIN Code"
            value={adminPin}
            onChange={(e) => setAdminPin(e.target.value)}
            className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#86f5f6]/50 font-mono"
            required
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-[1.01] flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <LoadingSpinner size="sm" color="black" />
              <span>Authenticating...</span>
            </>
          ) : (
            <>
              <span>Sign In to Admin Console</span>
              <ArrowRight className="w-4 h-4 text-black" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full flex items-center justify-center">
        <Suspense
          fallback={
            <div className="text-zinc-400 text-xs animate-pulse font-mono">
              Loading security portal...
            </div>
          }
        >
          <AdminLoginForm />
        </Suspense>
      </main>
    </div>
  );
}
