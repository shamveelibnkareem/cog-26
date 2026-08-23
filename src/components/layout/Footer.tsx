import Link from "next/link";
import Image from "next/image";

export function Footer() {
  return (
    <footer className="w-full bg-black border-t border-zinc-800/50 pt-12 pb-8">
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8 items-start">
        {/* Column 1: Brand & Info */}
        <div className="flex flex-col items-start">
          <Image
            alt="Title"
            className="h-10 w-auto object-contain object-left"
            height={40}
            src="/title.webp"
            width={150}
          />
          <p className="text-sm text-zinc-400 mt-4 leading-relaxed">
            Experience the pinnacle of artistic expression, live scoring, and digital candidate passes across all competition zones.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <span className="text-xs text-zinc-500 uppercase tracking-wider">
              Organized By
            </span>
            <Image
              alt="HIDA"
              className="h-8 w-auto object-contain object-left"
              height={30}
              src="/hidalogo.webp"
              width={80}
            />
          </div>
        </div>

        {/* Column 2: Navigation */}
        <div className="flex flex-col">
          <h3 className="bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] bg-clip-text text-transparent font-semibold mb-4">
            Navigation
          </h3>
          <div className="flex flex-col gap-4 text-sm text-zinc-400">
            <Link href="/" className="hover:text-[#86f5f6] transition-colors duration-300">
              Home
            </Link>
            <Link href="/standings" className="hover:text-[#86f5f6] transition-colors duration-300">
              Live Standings
            </Link>
            <Link href="/results" className="hover:text-[#86f5f6] transition-colors duration-300">
              Event Results
            </Link>
            <Link href="/student" className="hover:text-[#86f5f6] transition-colors duration-300">
              Student Portal
            </Link>
          </div>
        </div>

        {/* Column 3: Connect */}
        <div className="flex flex-col">
          <h3 className="bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] bg-clip-text text-transparent font-semibold mb-4">
            Connect
          </h3>
          <p className="text-sm text-zinc-400">
            hidakuttiadi@gmail.com
          </p>
          <div className="text-sm text-zinc-400 mt-3">
            <span className="block">Sirajul Huda Grand Auditorium</span>
            <span className="block mt-1">Kuttiady</span>
          </div>
          <div className="flex gap-5 mt-6 text-sm text-zinc-400">
            <a
              href="https://www.instagram.com/cognizium_/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#86f5f6] transition-colors duration-300"
            >
              Instagram
            </a>
            <a
              href="https://www.youtube.com/@hidaofficialkty/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#86f5f6] transition-colors duration-300"
            >
              YouTube
            </a>
            <a
              href="https://www.facebook.com/hidaofficial/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#86f5f6] transition-colors duration-300"
            >
              Facebook
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
