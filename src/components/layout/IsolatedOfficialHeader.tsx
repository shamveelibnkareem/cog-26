"use client";

import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { logoutRoleAction } from "@/app/actions/authActions";
import { cn } from "@/lib/utils";

interface IsolatedOfficialHeaderProps {
  portalTitle: string;
  roleBadge?: string;
  badgeColor?: "admin" | "judge" | "prize" | "invigilator" | "announce" | "media";
  icon: React.ComponentType<{ className?: string }>;
  actions?: React.ReactNode;
}

const portalConfig: Record<string, {
  gradient: string;
  text: string;
  glow: string;
  badge: string;
}> = {
  admin: {
    gradient: "from-amber-500 to-amber-600",
    text: "text-amber-300",
    glow: "shadow-glow-amber",
    badge: "bg-amber-500/10 text-amber-300 border border-amber-500/20",
  },
  judge: {
    gradient: "from-indigo-500 to-indigo-600",
    text: "text-indigo-300",
    glow: "shadow-glow-indigo",
    badge: "bg-indigo-500/10 text-indigo-300 border border-indigo-500/20",
  },
  prize: {
    gradient: "from-emerald-500 to-emerald-600",
    text: "text-emerald-300",
    glow: "shadow-glow-emerald",
    badge: "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20",
  },
  invigilator: {
    gradient: "from-rose-500 to-rose-600",
    text: "text-rose-300",
    glow: "shadow-glow-rose",
    badge: "bg-rose-500/10 text-rose-300 border border-rose-500/20",
  },
  announce: {
    gradient: "from-cyan-500 to-cyan-600",
    text: "text-cyan-300",
    glow: "shadow-glow-cyan",
    badge: "bg-cyan-500/10 text-cyan-300 border border-cyan-500/20",
  },
  media: {
    gradient: "from-indigo-500 to-indigo-600",
    text: "text-indigo-300",
    glow: "shadow-glow-indigo",
    badge: "bg-indigo-500/10 text-indigo-300 border border-indigo-500/20",
  },
};

export function IsolatedOfficialHeader({
  portalTitle,
  roleBadge,
  badgeColor,
  icon: Icon,
  actions,
}: IsolatedOfficialHeaderProps) {
  const config = badgeColor ? portalConfig[badgeColor] : portalConfig.admin;

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {}
    try {
      await logoutRoleAction();
    } catch {}
    document.cookie = "mock_auth_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    document.cookie = "mock_auth_authenticated=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    window.location.href = "/login";
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-black/85 backdrop-blur-xl print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Portal Brand */}
        <div className="flex items-center gap-3">
          <div className={cn(
            "p-2 rounded-xl flex items-center justify-center text-black font-black",
            config.gradient,
            config.glow
          )}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold text-white tracking-tight font-serif">
              {portalTitle}
            </span>
            {roleBadge && (
              <span className={cn("mt-0.5 text-[0.625rem] font-mono font-bold uppercase tracking-wider", config.badge)}>
                {roleBadge}
              </span>
            )}
          </div>
        </div>

        {/* Session Controls */}
        <div className="flex items-center gap-3">
          {actions}
          <span className={cn("text-[0.6875rem] font-mono text-zinc-300 hidden sm:flex items-center gap-1.5", config.text)}>
            <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
            Session: Active
          </span>
          <button
            onClick={handleSignOut}
            className={cn(
              "flex items-center gap-1.5 text-xs text-white font-semibold px-3 py-1.5 rounded-xl border transition-all duration-200 cursor-pointer",
              "border-white/[0.1] bg-white/[0.05] hover:bg-white/[0.1] hover:text-white",
            )}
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
