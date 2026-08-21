"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import {
  Shield,
  KeyRound,
  ClipboardCheck,
  QrCode,
  Gift,
  ArrowRight,
  Lock,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MOCK_USER_CREDENTIALS } from "@/lib/types";

function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams?.get("redirectTo") || "";

  const [selectedRole, setSelectedRole] = useState<
    "admin" | "judge" | "invigilator" | "prize-team"
  >("admin");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const currentRoleInfo = MOCK_USER_CREDENTIALS[selectedRole];

  const handleSelectRole = (
    role: "admin" | "judge" | "invigilator" | "prize-team"
  ) => {
    setSelectedRole(role);
    setErrorMessage("");
    setPassword("");
  };

  const handleAutoFill = (
    role: "admin" | "judge" | "invigilator" | "prize-team"
  ) => {
    setSelectedRole(role);
    setPassword(MOCK_USER_CREDENTIALS[role].password);
    setErrorMessage("");
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    let authenticatedRole: string | null = null;

    if (password.trim() === currentRoleInfo.password) {
      authenticatedRole = selectedRole;
    } else {
      const matchedRoleEntry = Object.values(MOCK_USER_CREDENTIALS).find(
        (cred) => cred.password === password.trim()
      );
      if (matchedRoleEntry) {
        authenticatedRole = matchedRoleEntry.role;
      }
    }

    if (!authenticatedRole) {
      setErrorMessage(
        `Invalid password for ${currentRoleInfo.roleName}. Use dummy password "${currentRoleInfo.password}"`
      );
      return;
    }

    const matchedCreds = MOCK_USER_CREDENTIALS[authenticatedRole];

    document.cookie = `mock_auth_role=${authenticatedRole}; path=/; max-age=86400; SameSite=Lax`;
    document.cookie = `mock_auth_authenticated=true; path=/; max-age=86400; SameSite=Lax`;

    setSuccessMessage(`Access Granted! Redirecting to ${matchedCreds.roleName}...`);

    setTimeout(() => {
      if (redirectTo && redirectTo.startsWith("/")) {
        window.location.href = redirectTo;
      } else {
        window.location.href = matchedCreds.portalPath;
      }
    }, 600);
  };

  const roleIcons: Record<
    "admin" | "judge" | "invigilator" | "prize-team",
    React.ElementType
  > = {
    admin: Shield,
    judge: ClipboardCheck,
    invigilator: QrCode,
    "prize-team": Gift,
  };

  return (
    <div className="w-full max-w-lg bg-zinc-950 p-6 sm:p-8 rounded-3xl border border-[#86f5f6]/20 space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
          Official Portal Access
        </h1>
        <p className="text-xs text-zinc-400">
          Select portal role and enter competition credentials
        </p>
      </div>

      {redirectTo && (
        <div className="p-3 bg-[#86f5f6]/10 border border-[#86f5f6]/30 rounded-2xl flex items-center gap-2.5 text-xs text-[#86f5f6]">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#86f5f6]" />
          <span>
            Authentication required to access <strong>{redirectTo}</strong>. Please sign in below.
          </span>
        </div>
      )}

      {/* Role Selector Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block font-mono">
            Select Official Portal Role
          </span>
          <span className="text-[10px] text-[#86f5f6] font-mono font-bold">
            Mock Auth System
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {(
            Object.keys(MOCK_USER_CREDENTIALS) as Array<
              keyof typeof MOCK_USER_CREDENTIALS
            >
          ).map((roleKey) => {
            const role = roleKey as "admin" | "judge" | "invigilator" | "prize-team";
            const cred = MOCK_USER_CREDENTIALS[role];
            const Icon = roleIcons[role];
            const isSelected = selectedRole === role;

            return (
              <button
                key={role}
                type="button"
                onClick={() => handleSelectRole(role)}
                className={cn(
                  "p-3 rounded-2xl border text-left transition-all relative overflow-hidden group",
                  isSelected
                    ? "border-[#86f5f6] bg-gradient-to-r from-[#86f5f6]/20 to-[#f5f8a9]/20 text-white"
                    : "border-zinc-800 bg-black hover:border-zinc-700 text-zinc-300"
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <Icon
                    className={cn(
                      "w-4 h-4",
                      isSelected ? "text-[#86f5f6]" : "text-zinc-400"
                    )}
                  />
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
                  )}
                </div>
                <span className="text-xs font-bold block text-white">
                  {cred.roleName}
                </span>
                <span className="text-[10px] text-zinc-500 line-clamp-1">
                  {cred.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Credentials Hint Banner */}
      <div className="p-3.5 bg-black rounded-2xl border border-zinc-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-400 font-semibold flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#86f5f6]" />
            Password for <strong>{currentRoleInfo.roleName}</strong>:
          </span>
          <code className="bg-[#86f5f6]/10 text-[#86f5f6] px-2 py-0.5 rounded font-mono text-xs font-bold border border-[#86f5f6]/30">
            {currentRoleInfo.password}
          </code>
        </div>
        <button
          type="button"
          onClick={() => handleAutoFill(selectedRole)}
          className="w-full text-center text-[11px] font-bold text-[#86f5f6] hover:text-white py-1 rounded bg-zinc-950 border border-zinc-800 hover:border-[#86f5f6]/30 transition-all font-mono"
        >
          Auto-Fill Demo Password ({currentRoleInfo.password})
        </button>
      </div>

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
          <label className="text-xs font-bold text-zinc-400 block mb-1 font-mono">
            Target Role Portal
          </label>
          <input
            type="text"
            readOnly
            value={`${currentRoleInfo.roleName} (${currentRoleInfo.portalPath})`}
            className="w-full bg-black border border-zinc-800 text-zinc-300 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none cursor-not-allowed font-mono"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-zinc-400 block mb-1 font-mono">
            Dummy Password
          </label>
          <input
            type="password"
            placeholder={`Enter password (e.g. ${currentRoleInfo.password})`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#86f5f6]/50 font-mono"
            required
          />
        </div>

        <button
          type="submit"
          className="w-full py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-[1.01] flex items-center justify-center gap-2"
        >
          Authenticate & Enter {currentRoleInfo.roleName} <ArrowRight className="w-4 h-4 text-black" />
        </button>
      </form>

      {/* Public Routes Links */}
      <div className="pt-3 border-t border-zinc-900 text-center space-y-2">
        <span className="text-[11px] text-zinc-500 block font-mono">
          Public pages requiring no password:
        </span>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            href="/"
            className="text-[11px] text-zinc-400 hover:text-white bg-black px-2.5 py-1 rounded-lg border border-zinc-800 font-mono"
          >
            Home (/)
          </Link>
          <Link
            href="/standings"
            className="text-[11px] text-zinc-400 hover:text-white bg-black px-2.5 py-1 rounded-lg border border-zinc-800 font-mono"
          >
            Live Standings (/standings)
          </Link>
          <Link
            href="/results"
            className="text-[11px] text-zinc-400 hover:text-white bg-black px-2.5 py-1 rounded-lg border border-zinc-800 font-mono"
          >
            Results (/results)
          </Link>
          <Link
            href="/student"
            className="text-[11px] text-[#86f5f6] hover:text-white bg-black px-2.5 py-1 rounded-lg border border-[#86f5f6]/30 font-mono font-semibold"
          >
            Student Portal (/student)
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full flex items-center justify-center">
        <Suspense
          fallback={
            <div className="text-zinc-400 text-xs animate-pulse font-mono">
              Loading portal security console...
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
