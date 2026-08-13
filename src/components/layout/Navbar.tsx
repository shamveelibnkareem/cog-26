"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Trophy, Activity, User, Sparkles, Home } from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/standings", label: "Live Standings", icon: Trophy, badge: "LIVE" },
    { href: "/results", label: "Event Results", icon: Activity },
    { href: "/student", label: "Student Portal", icon: User },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 backdrop-blur-xl bg-slate-950/85">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center space-x-3 group shrink-0">
          <div className="p-2 bg-gradient-to-tr from-amber-500 via-orange-500 to-indigo-600 rounded-xl shadow-md shadow-amber-500/20 group-hover:scale-105 transition-transform">
            <Trophy className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-bold font-serif tracking-tight bg-gradient-to-r from-amber-200 via-white to-indigo-300 bg-clip-text text-transparent">
              ArtFest Arena
            </span>
            <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider block -mt-1">
              Public Festival Portal
            </span>
          </div>
        </Link>

        {/* Public Nav Links */}
        <nav className="hidden md:flex items-center space-x-1 bg-slate-900/80 p-1.5 rounded-xl border border-slate-800">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all relative",
                  isActive
                    ? "bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                )}
              >
                <Icon className={cn("w-3.5 h-3.5", isActive ? "text-slate-950" : "text-slate-400")} />
                <span>{item.label}</span>
                {item.badge && (
                  <span className={cn(
                    "text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider",
                    isActive ? "bg-slate-950 text-amber-400" : "bg-red-500/20 text-red-400 border border-red-500/30"
                  )}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Student Portal CTA */}
        <div className="flex items-center space-x-2">
          <Link
            href="/student"
            className="hidden sm:flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-slate-950 shadow-md shadow-amber-500/20 transition-all hover:scale-105"
          >
            <User className="w-3.5 h-3.5 text-slate-950" /> Student Portal
          </Link>
        </div>
      </div>

      {/* Mobile Navigation Bar */}
      <div className="md:hidden flex overflow-x-auto px-3 py-2 border-t border-slate-800/60 scrollbar-none gap-2 bg-slate-950/90">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0",
                isActive
                  ? "bg-amber-500 text-slate-950 font-bold"
                  : "bg-slate-900/80 text-slate-300 border border-slate-800"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}

