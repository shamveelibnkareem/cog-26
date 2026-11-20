"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Trophy,
  Users,
  ShieldCheck,
  ListChecks,
  Award,
  FileText,
  CalendarClock,
  Layers,
  ClipboardList,
  Settings,
  History,
  Menu,
  X,
  ChevronLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PortalLayoutProps {
  portalTitle: string;
  roleBadge?: string;
  badgeColor?: "admin" | "judge" | "prize" | "invigilator" | "announce" | "media";
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  sidebarItems?: PortalSidebarItem[];
  actions?: React.ReactNode;
}

interface PortalSidebarItem {
  id: string;
  label: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  onClick?: () => void;
}

const defaultSidebarItems: PortalSidebarItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "competitions", label: "Competitions", icon: Trophy },
  { id: "teams", label: "Teams", icon: Users },
  { id: "schedule", label: "Schedule", icon: CalendarClock },
  { id: "results", label: "Results", icon: ListChecks },
  { id: "publish", label: "Publish", icon: Award },
  { id: "exports", label: "Exports", icon: FileText },
];

export function PortalLayout({
  portalTitle,
  roleBadge,
  badgeColor,
  icon: Icon,
  children,
  sidebarItems = defaultSidebarItems,
  actions,
}: PortalLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<string>("dashboard");

  // Portal config for consistent theming
  const portalConfig: Record<string, {
    gradient: string;
    text: string;
    glow: string;
    badge: string;
    active: string;
  }> = {
    admin: {
      gradient: "from-amber-500 to-amber-600",
      text: "text-amber-300",
      glow: "shadow-glow-amber",
      badge: "bg-amber-500/10 text-amber-300 border border-amber-500/20",
      active: "bg-amber-500 text-black",
    },
    judge: {
      gradient: "from-indigo-500 to-indigo-600",
      text: "text-indigo-300",
      glow: "shadow-glow-indigo",
      badge: "bg-indigo-500/10 text-indigo-300 border border-indigo-500/20",
      active: "bg-indigo-500 text-white",
    },
    prize: {
      gradient: "from-emerald-500 to-emerald-600",
      text: "text-emerald-300",
      glow: "shadow-glow-emerald",
      badge: "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20",
      active: "bg-emerald-500 text-white",
    },
    invigilator: {
      gradient: "from-rose-500 to-rose-600",
      text: "text-rose-300",
      glow: "shadow-glow-rose",
      badge: "bg-rose-500/10 text-rose-300 border border-rose-500/20",
      active: "bg-rose-500 text-white",
    },
    announce: {
      gradient: "from-cyan-500 to-cyan-600",
      text: "text-cyan-300",
      glow: "shadow-glow-cyan",
      badge: "bg-cyan-500/10 text-cyan-300 border border-cyan-500/20",
      active: "bg-cyan-500 text-black",
    },
    media: {
      gradient: "from-indigo-500 to-indigo-600",
      text: "text-indigo-300",
      glow: "shadow-glow-indigo",
      badge: "bg-indigo-500/10 text-indigo-300 border border-indigo-500/20",
      active: "bg-indigo-500 text-white",
    },
  };

  const config = badgeColor ? portalConfig[badgeColor] : portalConfig.admin;

  // Prevent body scroll on mobile menu
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-[#86f5f6]/30 selection:text-black">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-black/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          {/* Mobile menu toggle + sidebar collapse */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              className="flex lg:hidden h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 border border-white/[0.08] text-zinc-300 hover:text-white transition-colors"
              aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            >
              {isSidebarOpen ? <ChevronLeft className="w-5 h-5 shrink-0" /> : <Menu className="w-5 h-5 shrink-0" />}
            </button>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="hidden flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 border border-white/[0.08] text-zinc-300 hover:text-white transition-colors"
              aria-label="Open navigation"
            >
              <X className="w-5 h-5 shrink-0" />
            </button>
          </div>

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

          {/* Actions + Sign Out */}
          <div className="flex items-center gap-2">
            {actions}
            <button
              onClick={() => {
                document.cookie = "mock_auth_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
                document.cookie = "mock_auth_authenticated=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
                window.location.href = "/login";
              }}
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all duration-200",
              )}
              title="Sign out"
            >
              <span className="sr-only">Sign Out</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside
          className={cn(
            "fixed lg:relative left-0 top-14 z-30 w-72 h-[calc(100vh-3.5rem)] bg-black/90 border-r border-white/[0.06] backdrop-blur-xl transition-all duration-300 overflow-y-auto",
            isSidebarOpen ? "translate-x-0 lg:translate-x-0" : "-translate-x-full lg:translate-x-0 lg:w-20",
            "flex flex-col"
          )}
          aria-label="Sidebar navigation"
        >
          {/* Brand mark when collapsed */}
          {!isSidebarOpen && typeof window !== "undefined" && window.innerWidth >= 1024 && (
            <div className="flex items-center justify-center h-14 border-b border-white/[0.06] bg-black/95 shrink-0">
              <div className={cn("p-1.5 rounded-lg flex items-center justify-center text-black font-black", config.gradient, config.glow)}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          )}

          {isSidebarOpen && (
            <div className="flex flex-col h-full py-4">
              <nav className="flex flex-col gap-1 px-3">
                {sidebarItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeItem === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveItem(item.id);
                        item.onClick?.();
                      }}
                      className={cn(
                        "flex items-center gap-3 w-full px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ease-smooth",
                        active
                          ? `${config.active} shadow-glow-cyan`
                          : "text-zinc-300 hover:text-white hover:bg-white/[0.03]"
                      )}
                    >
                      <Icon className={cn("w-4 h-4 shrink-0", active ? "text-current" : "text-zinc-500")} />
                      <span>{item.label}</span>
                      {item.badge && (
                        <span className={cn(
                          "ml-auto h-6 px-2 py-0.5 rounded-full text-[0.625rem] font-bold font-mono",
                          active ? "bg-white text-black" : "bg-zinc-800 text-zinc-400 border border-white/[0.06]"
                        )}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="mt-auto px-4 pb-6 pt-6 border-t border-white/[0.06]">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-950 border border-white/[0.06] text-xs font-mono">
                  <span className="w-2 h-2 rounded-full bg-[#86f5f6] animate-pulse" />
                  <span className="text-zinc-300">System: Online</span>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Mobile overlay */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-[50] bg-black/70 backdrop-blur-sm lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Main Content */}
        <main
          className={cn(
            "flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8 pb-12 overflow-y-auto",
            isSidebarOpen && typeof window !== "undefined" && window.innerWidth >= 1024 ? "lg:pl-72" : ""
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export default PortalLayout;
