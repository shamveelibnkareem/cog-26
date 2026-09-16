"use client";

import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface IsolatedOfficialHeaderProps {
  portalTitle: string;
  roleBadge: string;
  badgeColor?: "amber" | "indigo" | "emerald" | "purple";
  icon: React.ComponentType<{ className?: string }>;
  actions?: React.ReactNode;
}

export function IsolatedOfficialHeader({
  portalTitle,
  roleBadge,
  icon: Icon,
  actions,
}: IsolatedOfficialHeaderProps) {
  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore errors during sign-out if unauthenticated
    }
    document.cookie = "mock_auth_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    document.cookie = "mock_auth_authenticated=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    window.location.href = "/login";
  };


  return (
    <header className="sticky top-0 z-50 border-b border-[#86f5f6]/20 bg-black/95 backdrop-blur-xl print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        {/* Isolated Portal Title Banner */}
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-black">
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-white tracking-tight font-serif">
                {portalTitle}
              </span>
              <span className="text-xs font-mono font-medium text-[#86f5f6]">
                ({roleBadge})
              </span>
            </div>
            <span className="text-[10px] text-zinc-400 font-semibold tracking-wider block">
              ISOLATED OFFICIAL SESSION • RESTRICTED ACCESS
            </span>
          </div>
        </div>

        {/* Isolated Session Controls */}
        <div className="flex items-center space-x-3">
          {actions}
          <span className="text-[11px] text-zinc-300 font-mono hidden sm:flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
            Session: Active
          </span>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 text-xs text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 hover:text-rose-300 px-3 py-1.5 rounded-xl border border-rose-500/30 transition-all font-semibold cursor-pointer"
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
