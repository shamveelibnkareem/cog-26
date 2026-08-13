"use client";

import { ShieldCheck, Lock, Radio, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

interface IsolatedOfficialHeaderProps {
  portalTitle: string;
  roleBadge: string;
  badgeColor?: "amber" | "indigo" | "emerald" | "purple";
  icon: React.ElementType;
}

export function IsolatedOfficialHeader({
  portalTitle,
  roleBadge,
  badgeColor = "amber",
  icon: Icon,
}: IsolatedOfficialHeaderProps) {
  const handleSignOut = () => {
    document.cookie = "mock_auth_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    document.cookie = "mock_auth_authenticated=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    window.location.href = "/login";
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950/95 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        {/* Isolated Portal Title Banner */}
        <div className="flex items-center space-x-3">
          <div
            className={cn(
              "p-2 rounded-xl border shadow-inner flex items-center justify-center text-white",
              badgeColor === "amber" && "bg-amber-500/20 border-amber-500/40 text-amber-400",
              badgeColor === "indigo" && "bg-indigo-500/20 border-indigo-500/40 text-indigo-400",
              badgeColor === "emerald" && "bg-emerald-500/20 border-emerald-500/40 text-emerald-400",
              badgeColor === "purple" && "bg-purple-500/20 border-purple-500/40 text-purple-400"
            )}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-white tracking-tight font-serif">
                {portalTitle}
              </span>
              <span
                className={cn(
                  "text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider border",
                  badgeColor === "amber" && "bg-amber-500/20 text-amber-300 border-amber-500/40",
                  badgeColor === "indigo" && "bg-indigo-500/20 text-indigo-300 border-indigo-500/40",
                  badgeColor === "emerald" && "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
                  badgeColor === "purple" && "bg-purple-500/20 text-purple-300 border-purple-500/40"
                )}
              >
                {roleBadge}
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-semibold tracking-wider block">
              ISOLATED OFFICIAL SESSION • RESTRICTED ACCESS
            </span>
          </div>
        </div>

        {/* Isolated Session Controls */}
        <div className="flex items-center space-x-3">
          <span className="text-[11px] text-slate-400 font-mono hidden sm:flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Session: Active
          </span>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 text-xs text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 hover:text-rose-300 px-3 py-1.5 rounded-xl border border-rose-500/30 transition-all font-semibold"
            title="Sign out of official portal"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}

