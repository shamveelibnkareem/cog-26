"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

export function Footer() {
  const pathname = usePathname();

  // Do not render footer on the student portal
  if (pathname?.startsWith("/student")) {
    return null;
  }

  return (
    <footer className="relative z-50 w-full bg-black border-t border-white/[0.08] pt-14 pb-10 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 md:gap-8 items-start pb-10 border-b border-white/[0.06]">
          {/* Column 1: Brand & Festival Identity */}
          <div className="md:col-span-2 flex flex-col items-center md:items-start text-center md:text-left space-y-4">
            <Image
              alt="Cognizium 2026"
              className="h-9 w-auto object-contain mx-auto md:mx-0"
              height={36}
              src="/title.webp"
              width={160}
              sizes="160px"
              quality={75}
            />
            <p className="text-sm text-zinc-400 max-w-md leading-relaxed font-light">
              The official digital platform for Cognizium 2026 — The Next Decimal. An inter-team cultural and intellectual arena uniting 700+ candidates across 3 competition zones with live digital judging.
            </p>
            <div className="pt-2 flex items-center justify-center md:justify-start gap-3">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                Organized By
              </span>
              <Image
                alt="HIDA"
                className="h-7 w-auto object-contain"
                height={28}
                src="/hidalogo.webp"
                width={75}
                sizes="75px"
                quality={75}
              />
            </div>
          </div>

          {/* Column 2: Platform Navigation */}
          <div className="flex flex-col items-center md:items-start text-center md:text-left space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#86f5f6]">
              Platform Directory
            </h3>
            <nav className="flex flex-col items-center md:items-start space-y-2.5 text-xs text-zinc-400">
              <Link href="/" className="hover:text-white transition-colors">
                Home
              </Link>
              <Link href="/standings" className="hover:text-white transition-colors">
                Live Championship Standings
              </Link>
              <Link href="/results" className="hover:text-white transition-colors">
                Event Results & Posters
              </Link>
              <Link href="/student" className="hover:text-white transition-colors">
                Student Candidate Portal
              </Link>
              <Link href="/concept" className="hover:text-white transition-colors">
                The Next Decimal Concept
              </Link>
              <Link href="/brochure" className="hover:text-white transition-colors">
                Festival Brochure
              </Link>
            </nav>
          </div>

          {/* Column 3: Venue & Connect */}
          <div className="flex flex-col items-center md:items-start text-center md:text-left space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#f5f8a9]">
              Venue & Connect
            </h3>
            <div className="text-xs text-zinc-400 space-y-1.5 font-light">
              <span className="text-white font-medium block">Sirajul Huda Grand Auditorium</span>
              <span>Kuttiady, Calicut</span>
            </div>

            <div className="pt-2">
              <a
                href="mailto:hidakuttiadi@gmail.com"
                className="text-xs font-mono text-zinc-400 hover:text-[#86f5f6] transition-colors"
              >
                hidakuttiadi@gmail.com
              </a>
            </div>

            <div className="flex items-center justify-center md:justify-start gap-4 pt-1 text-xs text-zinc-400">
              <a
                href="https://www.instagram.com/cognizium_/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#86f5f6] transition-colors"
              >
                Instagram
              </a>
              <span className="text-zinc-700">•</span>
              <a
                href="https://www.youtube.com/@hidaofficialkty/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#86f5f6] transition-colors"
              >
                YouTube
              </a>
              <span className="text-zinc-700">•</span>
              <a
                href="https://www.facebook.com/hidaofficial/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#86f5f6] transition-colors"
              >
                Facebook
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Unified Copyright & Developer Credit */}
        <div className="pt-6 flex flex-wrap items-center justify-center text-center gap-x-3 gap-y-2 text-[11px] font-mono text-zinc-500">
          <span>© 2026 COGNIZIUM • ALL RIGHTS RESERVED • HIDA KUTTIADY</span>
          <span className="text-zinc-700 hidden sm:inline">•</span>
          <div className="inline-flex items-center gap-1.5">
            <span className="text-zinc-500 font-semibold tracking-wider uppercase">
              CRAFTED BY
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
