"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Trophy, Activity, User, Home } from "lucide-react";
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
    <header className="sticky top-0 z-50 border-b border-[#86f5f6]/20 backdrop-blur-xl bg-black/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center space-x-3 group shrink-0">
          <div className="p-2 bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] rounded-xl group-hover:scale-105 transition-transform">
            <Trophy className="w-5 h-5 text-black" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              ArtFest Arena
            </span>
            <span className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest block -mt-1">
              Public Festival Portal
            </span>
          </div>
        </Link>

        {/* Public Nav Links */}
        <nav className="hidden md:flex items-center space-x-1 bg-zinc-950 p-1.5 rounded-xl border border-[#86f5f6]/20">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all relative",
                  isActive
                    ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                    : "text-zinc-300 hover:text-white hover:bg-zinc-900"
                )}
              >
                <Icon className={cn("w-3.5 h-3.5", isActive ? "text-black" : "text-[#86f5f6]")} />
                <span>{item.label}</span>
                {item.badge && (
                  <span className={cn(
                    "text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider",
                    isActive ? "bg-black text-[#f5f8a9]" : "bg-[#f5f8a9]/20 text-[#f5f8a9] border border-[#f5f8a9]/30"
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
            className="hidden sm:flex items-center gap-1.5 text-xs font-extrabold px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-90 transition-all hover:scale-105"
          >
            <User className="w-3.5 h-3.5 text-black" /> Student Portal
          </Link>
        </div>
      </div>

      {/* Mobile Navigation Bar */}
      <div className="md:hidden flex overflow-x-auto px-3 py-2 border-t border-[#86f5f6]/20 scrollbar-none gap-2 bg-black">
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
                  ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-bold"
                  : "bg-zinc-950 text-zinc-300 border border-zinc-800"
              )}
            >
              <Icon className="w-3.5 h-3.5 text-[#86f5f6]" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
