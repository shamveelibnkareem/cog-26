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
  ShieldCheck,
  Award,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/standings", label: "Leaderboard", icon: Trophy },
  { href: "/results", label: "Results", icon: Activity },
  { href: "/#zones", label: "Zones", icon: Layers },
  { href: "/concept", label: "Concept", icon: BookOpen },
  { href: "/brochure", label: "Brochure", icon: FileText },
];

export function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Prevent body scroll when mobile menu open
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

  // Close on ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  const isActive = (item: NavItem) => {
    if (item.href === "/") return pathname === "/";
    return pathname.startsWith(item.href) && !item.href.includes("#");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-black/80 backdrop-blur-lg transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3 shrink-0">
          <Link href="/" className="flex items-center group">
            <Image
              src="/title.webp"
              alt="Cognizium 2026"
              width={160}
              height={38}
              priority
              sizes="(max-width: 640px) 140px, 160px"
              quality={85}
              className="h-8 sm:h-10 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </Link>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-200 ease-smooth",
                  active
                    ? "bg-white/[0.06] text-[#86f5f6] shadow-glow-cyan"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.03]"
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="w-4 h-4" />
                {active && (
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#86f5f6]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/student"
            className="hidden lg:flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black text-sm font-bold shadow-glow-cyan hover:opacity-90 transition-all duration-200"
          >
            <User className="w-4 h-4" />
          </Link>

          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="lg:hidden h-9 w-9 items-center justify-center rounded-xl bg-zinc-950 border border-white/[0.08] text-zinc-300 hover:text-[#86f5f6] hover:border-[#86f5f6]/40 transition-all duration-200"
            aria-label="Open navigation menu"
            aria-expanded={isMobileMenuOpen}
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-[60] flex flex-col min-h-[100dvh] bg-black/90 backdrop-blur-xl lg:hidden overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] shrink-0">
            <Link href="/" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center">
              <Image
                src="/title.webp"
                alt="Cognizium 2026"
                width={140}
                height={34}
                sizes="140px"
                quality={85}
                className="h-7 w-auto object-contain"
              />
            </Link>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-2 text-zinc-400 hover:text-white rounded-lg transition-colors"
              aria-label="Close menu"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 flex flex-col px-6 py-8 gap-2">
            <nav className="flex flex-col gap-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 text-lg font-medium rounded-xl transition-colors",
                      active
                        ? "bg-white/[0.05] text-[#86f5f6] shadow-glow-cyan"
                        : "text-zinc-200 hover:text-white hover:bg-white/[0.03]"
                    )}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}

              <Link
                href="/student"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-3 px-4 py-3 mt-2 text-lg font-medium rounded-xl bg-gradient-to-r from-[#86f5f6]/10 to-[#f5f8a9]/10 border border-[#86f5f6]/20 text-[#86f5f6] shadow-glow-cyan"
              >
                <User className="w-5 h-5 shrink-0 text-[#86f5f6]" />
                Student Portal
              </Link>
            </nav>

            <div className="mt-auto pt-8 text-center font-mono text-[11px] text-zinc-500 uppercase tracking-widest">
              COGNIZIUM 2026
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
