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

        {/* Public Nav Links (Desktop strictly hidden md:flex) */}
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

          {/* Mobile Hamburger Button (strictly md:hidden) */}
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="md:hidden p-2.5 rounded-xl bg-zinc-950 border border-[#86f5f6]/30 text-[#86f5f6] hover:bg-zinc-900 transition-colors"
            aria-label="Open Mobile Menu"
          >
            <Menu className="w-5 h-5 text-[#86f5f6]" />
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay (Bulletproof 100dvh Full-Screen Centered Container) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 h-[100dvh] w-full bg-black/80 backdrop-blur-md z-[100] flex flex-col items-center justify-center md:hidden p-6">
          {/* Isolated Absolute Close Button */}
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="absolute top-6 right-6 p-2 text-zinc-400 hover:text-white transition-colors z-10"
            aria-label="Close Menu"
          >
            <X className="w-7 h-7" />
          </button>

          {/* Centered Card & Navigation Link Wrapper */}
          <div className="bg-zinc-950 border border-[#86f5f6]/30 p-8 rounded-3xl max-w-xs w-full shadow-2xl flex flex-col items-center justify-center gap-6 relative">
            <div className="flex flex-col items-center gap-2 text-center pb-3 border-b border-zinc-800 w-full">
              <div className="p-2.5 bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] rounded-xl">
                <Trophy className="w-6 h-6 text-black" />
              </div>
              <span className="font-bold text-white text-base">Navigation</span>
            </div>

            {/* Inner Navigation Link Wrapper */}
            <nav className="flex flex-col items-center justify-center gap-3.5 w-full">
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
                      "flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl text-sm font-bold transition-all w-full text-center relative",
                      isActive
                        ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                        : "bg-black text-zinc-300 border border-zinc-800 hover:border-[#86f5f6]/40 hover:text-white"
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-4 h-4",
                        isActive ? "text-black" : "text-[#86f5f6]"
                      )}
                    />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span
                        className={cn(
                          "text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ml-1",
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
          </div>
        </div>
      )}
    </header>
  );
}
