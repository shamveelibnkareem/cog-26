"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Trophy, Activity, User, Home, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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

        {/* Public Nav Links (Desktop) */}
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

        {/* Action Controls & Mobile Toggle */}
        <div className="flex items-center space-x-2">
          {/* Student Portal CTA (Desktop/Tablet) */}
          <Link
            href="/student"
            className="hidden sm:flex items-center gap-1.5 text-xs font-extrabold px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-90 transition-all hover:scale-105"
          >
            <User className="w-3.5 h-3.5 text-black" /> Student Portal
          </Link>

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="md:hidden p-2.5 rounded-xl bg-zinc-950 border border-[#86f5f6]/30 text-[#86f5f6] hover:bg-zinc-900 transition-colors"
            aria-label="Open Mobile Menu"
          >
            <Menu className="w-5 h-5 text-[#86f5f6]" />
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/25 backdrop-blur-sm md:hidden flex flex-col justify-center px-4">
          <div className="bg-zinc-950 border border-[#86f5f6]/30 p-6 rounded-2xl max-w-sm w-full mx-auto space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] rounded-lg">
                  <Trophy className="w-4 h-4 text-black" />
                </div>
                <span className="font-bold text-white text-sm">Navigation Menu</span>
              </div>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation List */}
            <nav className="flex flex-col space-y-2 pt-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/" && pathname.startsWith(item.href + "/"));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between p-3.5 rounded-xl text-xs font-bold transition-all",
                      isActive
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                        : "bg-black text-zinc-300 border border-zinc-800 hover:border-[#86f5f6]/40 hover:text-white"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          "w-4 h-4",
                          isActive ? "text-black" : "text-[#86f5f6]"
                        )}
                      />
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={cn(
                          "text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider",
                          isActive
                            ? "bg-black text-[#f5f8a9]"
                            : "bg-[#f5f8a9]/20 text-[#f5f8a9] border border-[#f5f8a9]/30"
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Close Button */}
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="mt-4 w-full p-4 rounded-xl bg-red-500/10 text-red-500 font-medium flex items-center justify-center gap-2 hover:bg-red-500/20 transition-colors text-xs"
            >
              <X className="w-4 h-4" /> Close Menu
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
