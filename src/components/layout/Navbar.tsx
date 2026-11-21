"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Home,
  Sparkles,
  Layers,
  Award,
  Trophy,
  Image as ImageIcon,
  BookOpen,
  User,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { href: "/#theme", label: "Theme", icon: Sparkles },
  { href: "/#results", label: "Results", icon: Award },
  { href: "/#standings", label: "Standings", icon: Trophy },
  { href: "/#gallery", label: "Gallery", icon: ImageIcon },
  { href: "/#brochure", label: "Brochure", icon: BookOpen },
];

export function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("hero");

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

  // Track active section on homepage via IntersectionObserver, scroll and hash
  useEffect(() => {
    if (pathname !== "/") {
      setActiveSection("");
      return;
    }

    const sectionIds = ["hero", "theme", "stages", "results", "standings", "gallery", "brochure", "schedule"];

    // Initial check from scroll position or window.location.hash
    if (typeof window !== "undefined") {
      if (window.scrollY < 200) {
        setActiveSection("hero");
      } else if (window.location.hash) {
        const initialHash = window.location.hash.replace("#", "");
        if (sectionIds.includes(initialHash)) {
          setActiveSection(initialHash);
        }
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            if (sectionIds.includes(id)) {
              setActiveSection(id);
            } else if (id === "latest-results") {
              setActiveSection("results");
            } else if (id === "leaderboard") {
              setActiveSection("standings");
            } else if (id === "brochure-cta") {
              setActiveSection("brochure");
            }
          }
        });
      },
      {
        rootMargin: "-20% 0px -60% 0px",
        threshold: 0,
      }
    );

    const observedElements: Element[] = [];
    sectionIds.forEach((id) => {
      const el =
        id === "results"
          ? document.getElementById("latest-results") || document.getElementById("results")
          : id === "standings"
          ? document.getElementById("leaderboard") || document.getElementById("standings")
          : id === "brochure"
          ? document.getElementById("brochure") || document.getElementById("brochure-cta")
          : document.getElementById(id);

      if (el) {
        observer.observe(el);
        observedElements.push(el);
      }
    });

    const handleScroll = () => {
      if (window.scrollY < 200) {
        setActiveSection("hero");
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    const handleHashChange = () => {
      const hash = window.location.hash.replace("#", "");
      if (sectionIds.includes(hash)) {
        setActiveSection(hash);
      }
    };
    window.addEventListener("hashchange", handleHashChange);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, [pathname]);

  const isActive = (item: NavItem) => {
    if (pathname === "/") {
      const sectionId = item.href.replace("/#", "");
      if (sectionId === "hero") {
        return activeSection === "hero" || activeSection === "";
      }
      return activeSection === sectionId;
    }
    return pathname.startsWith(item.href) && !item.href.includes("#");
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href === "/#hero" && pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.history.pushState(null, "", "/#hero");
      setActiveSection("hero");
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.06] bg-black/80 backdrop-blur-lg transition-all duration-300">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center justify-between gap-4">
        {/* Left Zone: Original title.webp Logo */}
        <div className="flex items-center justify-start justify-self-start shrink-0">
          <Link
            href="/"
            className="flex items-center group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6] rounded-lg"
          >
            <Image
              src="/title.webp"
              alt="Cognizium 2026"
              width={364}
              height={68}
              priority
              unoptimized
              className="h-8 sm:h-9 w-auto object-contain transition-transform group-hover:scale-[1.02]"
            />
          </Link>
        </div>

        {/* Center Zone: Desktop Navigation with Icon + Section Name */}
        <nav
          className="hidden lg:flex items-center justify-center justify-self-center gap-1 xl:gap-2 px-2 py-1 rounded-2xl bg-white/[0.03] border border-white/[0.06] backdrop-blur-md shadow-inner"
          aria-label="Primary Navigation"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href)}
                className={cn(
                  "group relative inline-flex items-center gap-2 px-2.5 xl:px-3 py-1.5 rounded-xl text-[0.6875rem] xl:text-xs font-mono font-medium transition-all duration-200 ease-out whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]",
                  active
                    ? "bg-white/[0.08] text-[#86f5f6] shadow-[0_0_20px_rgba(134,245,246,0.15)] font-semibold"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon
                  className={cn(
                    "w-3.5 h-3.5 shrink-0 transition-colors",
                    active ? "text-[#86f5f6]" : "text-zinc-400 group-hover:text-white"
                  )}
                />
                <span className="tracking-wide">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Zone: Actions / Profile Button */}
        <div className="flex items-center justify-end justify-self-end gap-3 shrink-0">
          <Link
            href="/student"
            className="hidden lg:flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black text-sm font-bold shadow-[0_0_20px_rgba(134,245,246,0.18)] hover:scale-105 active:scale-95 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6]"
            title="Student Portal"
            aria-label="Student Portal"
          >
            <User className="w-4 h-4 text-black" />
          </Link>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="group flex lg:hidden w-11 h-11 min-w-[44px] min-h-[44px] p-0 -mr-1 items-center justify-center rounded-full bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6] transition-all duration-200"
            aria-label="Open navigation menu"
            aria-expanded={isMobileMenuOpen}
          >
            <span className="flex h-9 w-9 p-0 items-center justify-center rounded-full bg-zinc-950 border border-white/[0.08] text-zinc-300 group-hover:text-[#86f5f6] group-hover:border-[#86f5f6]/40 group-active:scale-95 transition-all duration-200">
              <Menu className="w-5 h-5 shrink-0" />
            </span>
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
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between border-b border-white/[0.06] shrink-0">
            <Link href="/" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center">
              <Image
                src="/title.webp"
                alt="Cognizium 2026"
                width={364}
                height={68}
                sizes="140px"
                unoptimized
                className="h-8 sm:h-9 w-auto object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              className="group flex h-11 w-11 min-w-[44px] min-h-[44px] p-0 -mr-1 items-center justify-center rounded-full bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6] transition-all duration-200"
              aria-label="Close menu"
            >
              <span className="flex h-9 w-9 p-0 items-center justify-center text-zinc-300 group-hover:text-[#86f5f6] group-hover:border-[#86f5f6]/40 group-active:scale-95 rounded-full bg-zinc-950 border border-white/[0.08] transition-all duration-200">
                <X className="w-5 h-5 shrink-0" />
              </span>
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
                    onClick={(e) => {
                      setIsMobileMenuOpen(false);
                      handleNavClick(e, item.href);
                    }}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 text-lg font-medium rounded-xl transition-colors",
                      active
                        ? "bg-white/[0.05] text-[#86f5f6] shadow-[0_0_20px_rgba(134,245,246,0.15)]"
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
                className="flex items-center gap-3 px-4 py-3 mt-2 text-lg font-medium rounded-xl bg-gradient-to-r from-[#86f5f6]/10 to-[#f5f8a9]/10 border border-[#86f5f6]/20 text-[#86f5f6] shadow-[0_0_20px_rgba(134,245,246,0.15)]"
              >
                <User className="w-5 h-5 shrink-0 text-[#86f5f6]" />
                Student Portal
              </Link>
            </nav>

            <div className="mt-auto pt-8 text-center font-mono text-[0.6875rem] text-zinc-500 uppercase tracking-widest">
              COGNIZIUM 2026
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
