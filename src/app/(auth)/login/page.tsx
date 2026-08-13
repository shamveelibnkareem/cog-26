"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import {
  Trophy,
  Shield,
  KeyRound,
  User,
  ClipboardCheck,
  QrCode,
  Gift,
  ArrowRight,
  Lock,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MOCK_USER_CREDENTIALS, MockUserCredential } from "@/lib/mockData";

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

    // Check if entered password matches the selected role OR any valid mock user role
    let authenticatedRole: string | null = null;

    if (password.trim() === currentRoleInfo.password) {
      authenticatedRole = selectedRole;
    } else {
      // Fallback: check if the password matches another role's password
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

    // Set mock authentication cookies
    document.cookie = `mock_auth_role=${authenticatedRole}; path=/; max-age=86400; SameSite=Lax`;
    document.cookie = `mock_auth_authenticated=true; path=/; max-age=86400; SameSite=Lax`;

    setSuccessMessage(`Access Granted! Redirecting to ${matchedCreds.roleName}...`);

    setTimeout(() => {
      // Priority: redirect to original destination if specified, otherwise portal default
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
    <div className="w-full max-w-lg bg-slate-900/90 p-6 sm:p-8 rounded-3xl border border-slate-800 backdrop-blur-xl shadow-2xl space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold font-serif text-white">
          Official Portal Access
        </h1>
        <p className="text-xs text-slate-400">
          Select portal role and enter competition dummy credentials
        </p>
      </div>

      {redirectTo && (
        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center gap-2.5 text-xs text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>
            Authentication required to access <strong>{redirectTo}</strong>. Please sign in below.
          </span>
        </div>
      )}

      {/* Role Selector Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Select Official Portal Role
          </span>
          <span className="text-[10px] text-amber-400 font-medium">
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
                    ? "border-amber-500 bg-amber-500/10 text-white shadow-lg shadow-amber-500/10"
                    : "border-slate-800 bg-slate-950/70 hover:border-slate-700 text-slate-300"
                )}
              >

                <div className="flex items-center justify-between mb-1">
                  <Icon
                    className={cn(
                      "w-4 h-4",
                      isSelected ? "text-amber-400" : "text-slate-400"
                    )}
                  />
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  )}
                </div>
                <span className="text-xs font-bold block text-white">
                  {cred.roleName}
                </span>
                <span className="text-[10px] text-slate-500 line-clamp-1">
                  {cred.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Credentials Hint Banner */}
      <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400 font-semibold flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-amber-400" />
            Password for <strong>{currentRoleInfo.roleName}</strong>:
          </span>
          <code className="bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-mono text-xs font-bold border border-amber-500/30">
            {currentRoleInfo.password}
          </code>
        </div>
        <button
          type="button"
          onClick={() => handleAutoFill(selectedRole)}
          className="w-full text-center text-[11px] font-bold text-amber-400 hover:text-amber-300 py-1 rounded bg-slate-900 border border-slate-800/80 hover:border-amber-500/30 transition-all"
        >
          ⚡ Auto-Fill Demo Password ({currentRoleInfo.password})
        </button>
      </div>

      {/* Error & Success Messages */}
      {errorMessage && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-2xl text-xs text-red-300 flex items-center gap-2 animate-shake">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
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
          <label className="text-xs font-bold text-slate-400 block mb-1">
            Target Role Portal
          </label>
          <input
            type="text"
            readOnly
            value={`${currentRoleInfo.roleName} (${currentRoleInfo.portalPath})`}
            className="w-full bg-slate-950/80 border border-slate-800 text-slate-300 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none cursor-not-allowed"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-400 block mb-1">
            Dummy Password
          </label>
          <input
            type="password"
            placeholder={`Enter password (e.g. ${currentRoleInfo.password})`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500 font-mono"
            required
          />
        </div>

        <button
          type="submit"
          className="w-full py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-slate-950 shadow-xl shadow-amber-500/20 transition-all hover:scale-[1.01] flex items-center justify-center gap-2"
        >
          Authenticate & Enter {currentRoleInfo.roleName} <ArrowRight className="w-4 h-4 text-slate-950" />
        </button>
      </form>

      {/* Public Routes Links */}
      <div className="pt-3 border-t border-slate-800/80 text-center space-y-2">
        <span className="text-[11px] text-slate-500 block">
          Public pages requiring no password:
        </span>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            href="/"
            className="text-[11px] text-slate-400 hover:text-white bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800"
          >
            Home (/)
          </Link>
          <Link
            href="/standings"
            className="text-[11px] text-slate-400 hover:text-white bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800"
          >
            Live Standings (/standings)
          </Link>
          <Link
            href="/results"
            className="text-[11px] text-slate-400 hover:text-white bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800"
          >
            Results (/results)
          </Link>
          <Link
            href="/student"
            className="text-[11px] text-amber-400 hover:text-amber-300 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 font-semibold"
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full flex items-center justify-center">
        <Suspense
          fallback={
            <div className="text-slate-400 text-xs animate-pulse">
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

