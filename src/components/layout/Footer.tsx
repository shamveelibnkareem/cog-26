"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

export function Footer() {
  const pathname = usePathname();

  // Do not render footer on availability/portal screens
  if (
    pathname?.startsWith("/student") ||
    pathname?.startsWith("/results") ||
    pathname?.startsWith("/standings") ||
    pathname?.startsWith("/leaderboard")
  ) {
    return null;
  }

  return (
    <footer id="footer" className="relative z-50 w-full bg-black border-t border-white/[0.08] pt-8 sm:pt-12 pb-6 sm:pb-10 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 sm:gap-8 items-start pb-6 sm:pb-10 border-b border-white/[0.06]">
          {/* Column 1: Brand & Festival Identity */}
          <div className="md:col-span-2 flex flex-col items-center md:items-start text-center md:text-left space-y-3 sm:space-y-4">
            <Image
              alt="Cognizium 2026"
              className="h-8 sm:h-9 w-auto object-contain mx-auto md:mx-0"
              height={36}
              src="/title.webp"
              width={160}
              sizes="160px"
              quality={75}
            />
            <p className="text-xs sm:text-sm text-zinc-400 max-w-md leading-relaxed font-light">
              The official digital platform for Cognizium 2026 — The Next Decimal. An inter-campus cultural and intellectual fest uniting 700+ candidates across 3 competition zones.
            </p>
            <div className="pt-1 sm:pt-2 flex items-center justify-center md:justify-start gap-3">
              <span className="text-[0.625rem] sm:text-[0.6875rem] font-mono uppercase tracking-wider text-zinc-500">
                Organized By
              </span>
              <Image
                alt="HIDA"
                className="h-6 sm:h-7 w-auto object-contain"
                height={28}
                src="/hidalogo.webp"
                width={75}
                sizes="75px"
                quality={75}
              />
            </div>
          </div>

          {/* Group Columns 2 & 3 in a 2-column grid on mobile */}
          <div className="w-full grid grid-cols-2 gap-4 sm:gap-6 md:contents text-left">
            {/* Column 2: Platform Navigation */}
            <div className="flex flex-col items-start text-left space-y-2 sm:space-y-3">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--cognizium-gradient-start)] transition-colors duration-300">
                Platform Directory
              </h3>
              <nav className="flex flex-col items-start space-y-2 text-xs text-zinc-400">
                <Link href="/" className="hover:text-white transition-colors">
                  Home
                </Link>
                <Link href="/standings" className="hover:text-white transition-colors">
                  Live Standings
                </Link>
                <Link href="/results" className="hover:text-white transition-colors">
                  Event Results
                </Link>
                <Link href="/concept" className="hover:text-white transition-colors">
                  Concept
                </Link>
                <Link href="/brochure" className="hover:text-white transition-colors">
                  Brochure
                </Link>
              </nav>
            </div>

            {/* Column 3: Venue & Connect */}
            <div className="flex flex-col items-start text-left space-y-2 sm:space-y-3">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--cognizium-gradient-end)] transition-colors duration-300">
                Venue & Connect
              </h3>
              <div className="text-xs text-zinc-400 space-y-1 font-light">
                <span className="text-white font-medium block">Sirajul Huda</span>
                <span>Kuttiady, Calicut</span>
              </div>

              <div className="pt-1">
                <a
                  href="mailto:hidakuttiadi@gmail.com"
                  className="text-xs font-mono text-zinc-400 hover:text-[var(--cognizium-gradient-start)] transition-colors duration-300 truncate block max-w-full"
                >
                  hidakuttiadi@gmail.com
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 text-xs text-zinc-400">
                <a
                  href="https://www.instagram.com/cognizium_/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--cognizium-gradient-start)] transition-colors duration-300"
                >
                  Instagram
                </a>
                <span className="text-zinc-700">•</span>
                <a
                  href="https://www.youtube.com/@hidaofficialkty/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--cognizium-gradient-start)] transition-colors duration-300"
                >
                  YouTube
                </a>
                <span className="text-zinc-700">•</span>
                <a
                  href="https://www.facebook.com/hidaofficial/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--cognizium-gradient-start)] transition-colors duration-300"
                >
                  Facebook
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Unified Copyright & Developer Credit */}
        <div className="pt-6 flex flex-wrap items-center justify-center text-center gap-x-3 gap-y-2 text-[0.6875rem] font-mono text-zinc-500">
          <span>© 2026 COGNIZIUM • ALL RIGHTS RESERVED • HIDA KUTTIADY</span>
          <span className="text-zinc-700 hidden sm:inline">•</span>
          <div className="inline-flex items-center gap-1.5">
            <span className="text-zinc-500 font-semibold tracking-wider uppercase">
              DEVELOPED BY
            </span>
            <Link
              href="https://loopdesign.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity"
            >
              <Image
                src="/loop.webp"
                alt="Loop Design"
                width={70}
                height={24}
                className="h-3 w-auto object-contain"
              />
              <span className="text-zinc-400 font-medium uppercase">DESIGN CO.</span>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
