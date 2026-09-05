"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Trophy,
  User,
  Home,
  Menu,
  X,
  BookOpen,
  Layers,
  Activity,
  FileText,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Authoritative Navigation Links
  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/standings", label: "Standings", icon: Trophy },
    { href: "/results", label: "Results", icon: Activity },
    { href: "/#zones", label: "Zones", icon: Layers },
    { href: "/concept", label: "Concept", icon: BookOpen },
    { href: "/brochure", label: "Brochure", icon: FileText },
  ];

  // Prevent background scrolling when mobile menu is open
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

  // Handle ESC key to close mobile drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  return (
    <header className="sticky top-0 z-[100] border-b border-white/[0.08] bg-black/90 backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        {/* Brand Logo & Festival Status */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center shrink-0 group">
            <Image
              src="/title.webp"
              alt="Cognizium 2026"
              width={160}
              height={38}
              priority
              sizes="(max-width: 640px) 140px, 160px"
              quality={75}
              className="h-8 sm:h-9 w-auto object-contain transition-opacity group-hover:opacity-90"
            />
          </Link>
        </div>

        {/* Public Nav Links (Desktop md:flex) */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href) && !item.href.includes("#");

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all duration-150 relative",
                  isActive
                    ? "bg-white/[0.08] text-white font-semibold border border-white/[0.12]"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                )}
              >
                <Icon
                  className={cn(
                    "w-3.5 h-3.5",
                    isActive ? "text-[#86f5f6]" : "text-zinc-500"
                  )}
                />
                <span>{item.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-[#86f5f6] rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Action Controls & Mobile Toggle */}
        <div className="flex items-center gap-2.5">
          {/* Student Portal CTA (Desktop/Tablet) */}
          <Link
            href="/student"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:opacity-90 transition-all hover:scale-[1.02] shadow-sm active:scale-[0.98]"
          >
            <User className="w-3.5 h-3.5 text-black" />
            <span>Student Portal</span>
          </Link>

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="md:hidden min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-zinc-950 border border-white/[0.12] text-zinc-300 hover:text-[#86f5f6] hover:border-[#86f5f6]/40 transition-colors flex items-center justify-center"
            aria-label="Open Mobile Menu"
            aria-expanded={isMobileMenuOpen}
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile Menu (Solid, Simple, Opaque Fullscreen Overlay) */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 w-full h-full min-h-[100dvh] bg-black z-[99999] flex flex-col md:hidden overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
        >
          {/* Top Bar inside Mobile Menu */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-black shrink-0">
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center"
            >
              <Image
                src="/title.webp"
                alt="Cognizium 2026"
                width={140}
                height={34}
                sizes="140px"
                quality={75}
                className="h-8 w-auto object-contain"
              />
            </Link>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="min-w-[44px] min-h-[44px] p-2 text-zinc-400 hover:text-white rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center transition-colors"
              aria-label="Close Menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Simple Clean Navigation Vertical List */}
          <div className="flex-1 flex flex-col justify-between px-6 py-6 bg-black">
            <nav className="flex flex-col gap-2">
              <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-2 px-3">
                Navigation
              </div>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href) && !item.href.includes("#");

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between px-4 py-3 rounded-xl text-base font-medium transition-colors",
                      isActive
                        ? "bg-zinc-900 text-[#86f5f6] border border-[#86f5f6]/30 font-semibold"
                        : "text-zinc-200 hover:text-white hover:bg-zinc-900 border border-transparent"
                    )}
                  >
                    <div className="flex items-center gap-3.5">
                      <Icon
                        className={cn(
                          "w-5 h-5",
                          isActive ? "text-[#86f5f6]" : "text-zinc-400"
                        )}
                      />
                      <span>{item.label}</span>
                    </div>
                    {isActive && (
                      <span className="w-2 h-2 rounded-full bg-[#86f5f6]" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Bottom Actions inside Mobile Drawer */}
            <div className="space-y-4 pt-6 border-t border-zinc-900 mt-6 shrink-0">
              <Link
                href="/student"
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black shadow-lg min-h-[48px]"
              >
                <User className="w-4 h-4 text-black" />
                <span>Student Candidate Portal</span>
                <ChevronRight className="w-4 h-4 text-black" />
              </Link>
              <div className="text-center font-mono text-[11px] text-zinc-500">
                COGNIZIUM 2026 • THE NEXT DECIMAL
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;

