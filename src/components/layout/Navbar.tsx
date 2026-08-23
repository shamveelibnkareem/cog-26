"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Trophy, User, Home, Menu, X, BookOpen, Layers, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Authoritative Navigation Links - Synchronized across Desktop and Mobile
  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/concept", label: "Concept", icon: BookOpen },
    { href: "/#zones", label: "Zone Stages", icon: Layers },
    { href: "/#leaderboard", label: "Leaderboard", icon: Trophy },
    { href: "/#gallery", label: "Gallery", icon: ImageIcon },
  ];

  return (
    <header className="sticky top-0 z-[100] border-b border-zinc-800/50 bg-black/95 backdrop-blur-md transform-gpu will-change-transform">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        {/* Brand Logo Image (Static, no scale on hover) */}
        <Link href="/" className="flex items-center shrink-0">
          <Image
            src="/title.webp"
            alt="ArtFest Arena"
            width={180}
            height={44}
            priority
            className="h-10 w-auto object-contain"
          />
        </Link>

        {/* Public Nav Links (Desktop strictly hidden md:flex) */}
        <nav className="hidden md:flex items-center gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href + "/"));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors relative",
                  isActive
                    ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-bold"
                    : "text-zinc-200 hover:text-[#86f5f6] hover:bg-zinc-900/60"
                )}
              >
                <Icon className={cn("w-3.5 h-3.5", isActive ? "text-black" : "text-[#86f5f6]")} />
                <span>{item.label}</span>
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

      {/* Mobile Menu Overlay (Bulletproof z-[9999] bg-black/95 Full-Screen Container strictly md:hidden) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 h-[100dvh] w-full bg-black/95 backdrop-blur-xl z-[9999] flex flex-col items-center justify-center md:hidden p-6">
          {/* Isolated Top-Right Close Button */}
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="absolute top-6 right-6 p-3 text-zinc-400 hover:text-white transition-colors z-10"
            aria-label="Close Menu"
          >
            <X className="w-8 h-8" />
          </button>

          {/* Navigation Links Column */}
          <nav className="flex flex-col items-center justify-center gap-5 w-full max-w-sm font-sans">
            <div className="flex flex-col items-center gap-2 text-center pb-4 border-b border-zinc-800/80 w-full mb-2">
              <Image
                src="/title.webp"
                alt="ArtFest Arena"
                width={180}
                height={44}
                priority
                className="h-10 w-auto object-contain"
              />
            </div>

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
                    "flex items-center justify-center gap-3 px-6 py-4 rounded-2xl text-base font-bold transition-all w-full text-center relative shadow-lg",
                    isActive
                      ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold"
                      : "bg-zinc-950 text-zinc-200 border border-zinc-800 hover:border-[#86f5f6]/50 hover:text-white"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-5 h-5 shrink-0",
                      isActive ? "text-black" : "text-[#86f5f6]"
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}

export default Navbar;

