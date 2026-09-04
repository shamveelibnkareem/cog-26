import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Scan, Brain, HeartHandshake, Leaf, ArrowLeft, Sparkles, Binary, Compass, Quote } from "lucide-react";

export default function ConceptPage() {
  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#86f5f6] selection:text-black flex flex-col">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16 space-y-16 flex-1 w-full">
        {/* Top Breadcrumb / Back Link */}
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-mono text-zinc-400 hover:text-[#86f5f6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6] rounded-lg p-1 -ml-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Main Arena
          </Link>
        </div>

        {/* Hero Section */}
        <section className="space-y-6 text-left border-b border-zinc-800 pb-12 relative">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono font-bold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" /> CONCEPT NOTE 2026
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight uppercase">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] via-white to-[#f5f8a9]">
              Decimal Voices | The Next Decimal
            </span>
          </h1>

          <p className="text-xl sm:text-2xl text-zinc-300 font-medium font-mono border-l-2 border-[#86f5f6] pl-4 py-1">
            &ldquo;The universe is an absolute totality of Cosmic Precision.&rdquo;
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-zinc-500 pt-2">
            <span>THEME: THE NEXT DECIMAL</span>
            <span>•</span>
            <span>EDITION: COGNIZIUM 2026</span>
          </div>
        </section>

        {/* Quranic Quotes Section */}
        <section className="space-y-8">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#86f5f6] uppercase tracking-widest">
              <Binary className="w-4 h-4 text-[#86f5f6]" /> SACRED & FOUNDATIONAL RATIONALES
            </div>
            <p className="text-sm text-zinc-400 font-mono">
              Cosmic proportions and divine calibration from sacred scripture.
            </p>
          </div>

          <div className="space-y-6">
            {/* Quote 1: Surah Al-Qamar 54:49 */}
            <blockquote className="p-6 sm:p-8 bg-zinc-950/80 rounded-2xl border border-zinc-800/80 hover:border-[#86f5f6]/40 transition-colors space-y-4 relative overflow-hidden">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 border-b border-zinc-900 pb-3">
                <span className="text-[#86f5f6] font-bold">[VERSE // 01 • MEASURE]</span>
                <span>SURAH AL-QAMAR 54:49</span>
              </div>
              <p
                className="text-2xl sm:text-3xl font-serif text-[#86f5f6] text-right leading-loose tracking-wide pt-2"
                dir="rtl"
                lang="ar"
              >
                إِنَّا كُلَّ شَيْءٍ خَلَقْنَاهُ بِقَدَرٍ
              </p>
              <p className="text-zinc-200 text-base sm:text-lg italic font-serif leading-relaxed">
                &ldquo;Indeed, all things We created with predetermined measure.&rdquo;
              </p>
              <footer className="text-xs font-mono font-bold text-[#f5f8a9] uppercase tracking-wider pt-2 border-t border-zinc-900 flex justify-between items-center">
                <span>— Surah Al-Qamar (54:49)</span>
                <span className="text-zinc-500 text-[10px]">Predetermined Precision</span>
              </footer>
            </blockquote>

            {/* Quote 2: Surah Ar-Rahman 55:7 */}
            <blockquote className="p-6 sm:p-8 bg-zinc-950/80 rounded-2xl border border-zinc-800/80 hover:border-[#f5f8a9]/40 transition-colors space-y-4 relative overflow-hidden">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 border-b border-zinc-900 pb-3">
                <span className="text-[#f5f8a9] font-bold">[VERSE // 02 • BALANCE]</span>
                <span>SURAH AR-RAHMAN 55:7</span>
              </div>
              <p
                className="text-2xl sm:text-3xl font-serif text-[#f5f8a9] text-right leading-loose tracking-wide pt-2"
                dir="rtl"
                lang="ar"
              >
                وَالسَّمَاءَ رَفَعَهَا وَوَضَعَ الْمِيزَانَ
              </p>
              <p className="text-zinc-200 text-base sm:text-lg italic font-serif leading-relaxed">
                &ldquo;And the heaven He raised and imposed the balance.&rdquo;
              </p>
              <footer className="text-xs font-mono font-bold text-[#f5f8a9] uppercase tracking-wider pt-2 border-t border-zinc-900 flex justify-between items-center">
                <span>— Surah Ar-Rahman (55:7)</span>
                <span className="text-zinc-500 text-[10px]">Universal Equilibrium</span>
              </footer>
            </blockquote>

            {/* Quote 3: Surah As-Sajdah 32:7 */}
            <blockquote className="p-6 sm:p-8 bg-zinc-950/80 rounded-2xl border border-zinc-800/80 hover:border-[#86f5f6]/40 transition-colors space-y-4 relative overflow-hidden">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 border-b border-zinc-900 pb-3">
                <span className="text-[#86f5f6] font-bold">[VERSE // 03 • EXCELLENCE]</span>
                <span>SURAH AS-SAJDAH 32:7</span>
              </div>
              <p
                className="text-2xl sm:text-3xl font-serif text-[#86f5f6] text-right leading-loose tracking-wide pt-2"
                dir="rtl"
                lang="ar"
              >
                الَّذِي أَحْسَنَ كُلَّ شَيْءٍ خَلَقَهُ
              </p>
              <p className="text-zinc-200 text-base sm:text-lg italic font-serif leading-relaxed">
                &ldquo;Who perfected everything which He created.&rdquo;
              </p>
              <footer className="text-xs font-mono font-bold text-[#f5f8a9] uppercase tracking-wider pt-2 border-t border-zinc-900 flex justify-between items-center">
                <span>— Surah As-Sajdah (32:7)</span>
                <span className="text-zinc-500 text-[10px]">Perfection in Creation</span>
              </footer>
            </blockquote>
          </div>
        </section>

        {/* Core Philosophy Section */}
        <section className="space-y-8 border-t border-b border-zinc-800 py-12">
          <h2 className="text-3xl sm:text-4xl font-extrabold uppercase text-white tracking-tight">
            The Epistemic Mandate: <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Beyond Approximations</span>
          </h2>

          <div className="space-y-6 text-zinc-300 text-base sm:text-lg leading-relaxed font-light">
            <p>
              The universe operates on absolute cosmic precision, not approximations. From galactic orbits and gravitational equilibrium to subatomic interactions and cellular differentiation, everything in nature is governed by microscopic measurements. These calculations never end in an integer; rather, they unfold dynamically across infinite fractional dimensions. Truth resides not in &apos;rounding off&apos; realities, but in the epistemic curiosity to search for the next decimal.
            </p>

            <p>
              In contemporary culture, modern society has fallen into the trap of ignoring microscopic details. Complex human conditions, ethical decisions, and artistic endeavors are routinely flattened into coarse averages and convenient approximations. This is precisely where moral decay begins — when nuance is discarded in favor of superficial generalizations, and when societal apathy replaces intellectual rigor. To restore balance and moral integrity, we must cultivate the courage to inspect the subtle micro-realities that define our world.
            </p>
          </div>
        </section>

        {/* The Primary Academic Objective (Grid Section) */}
        <section className="space-y-8">
          <div className="space-y-2">
            <h2 className="text-3xl sm:text-4xl font-extrabold uppercase text-white tracking-tight">
              The Primary Academic <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Objectives</span>
            </h2>
            <p className="text-zinc-400 text-sm font-mono">
              Translating cosmic precision into actionable intellectual, analytical, and social disciplines.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Objective 1 */}
            <div className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800/80 space-y-4 hover:border-[#86f5f6]/60 transition-all group shadow-sm">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] group-hover:scale-110 transition-transform">
                  <Scan className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono font-bold text-zinc-500">[OBJ // 01]</span>
              </div>
              <h3 className="text-xl font-bold text-white group-hover:text-[#86f5f6] transition-colors">
                Information Technology Analytics
              </h3>
              <p className="text-zinc-300 text-sm leading-relaxed font-light">
                Extract the nuances of truth from information overload. Filter out algorithmic noise to discover subtle, verified signals within massive data streams.
              </p>
            </div>

            {/* Objective 2 */}
            <div className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800/80 space-y-4 hover:border-[#f5f8a9]/60 transition-all group shadow-sm">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9] group-hover:scale-110 transition-transform">
                  <Brain className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono font-bold text-zinc-500">[OBJ // 02]</span>
              </div>
              <h3 className="text-xl font-bold text-white group-hover:text-[#f5f8a9] transition-colors">
                Intellectual Discipline
              </h3>
              <p className="text-zinc-300 text-sm leading-relaxed font-light">
                Cultivate scientifically and philosophically precise investigations. Challenge dogmatic assumptions through relentless inquiry and granular proof.
              </p>
            </div>

            {/* Objective 3 */}
            <div className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800/80 space-y-4 hover:border-[#86f5f6]/60 transition-all group shadow-sm">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] group-hover:scale-110 transition-transform">
                  <HeartHandshake className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono font-bold text-zinc-500">[OBJ // 03]</span>
              </div>
              <h3 className="text-xl font-bold text-white group-hover:text-[#86f5f6] transition-colors">
                Social Responsibility
              </h3>
              <p className="text-zinc-300 text-sm leading-relaxed font-light">
                Take minor practical micro-responsibilities seriously. Recognize that systemic integrity begins with individual accountability to the smallest detail.
              </p>
            </div>

            {/* Objective 4 */}
            <div className="p-8 rounded-2xl bg-zinc-950 border border-zinc-800/80 space-y-4 hover:border-[#f5f8a9]/60 transition-all group shadow-sm">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 flex items-center justify-center text-[#f5f8a9] group-hover:scale-110 transition-transform">
                  <Leaf className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono font-bold text-zinc-500">[OBJ // 04]</span>
              </div>
              <h3 className="text-xl font-bold text-white group-hover:text-[#f5f8a9] transition-colors">
                Ecological Interdependence
              </h3>
              <p className="text-zinc-300 text-sm leading-relaxed font-light">
                Respect the subtle identities and connections within oneself, society, and the universe. Honor the delicate web of balance that sustains all creation.
              </p>
            </div>
          </div>
        </section>

        {/* Footer Quote Section */}
        <section className="pt-4 pb-12">
          <div className="p-8 sm:p-12 rounded-3xl bg-zinc-950 border border-zinc-800 text-center space-y-6 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-[#86f5f6]/10 to-transparent rounded-bl-full pointer-events-none" />
            <p className="text-xl sm:text-2xl md:text-3xl font-extrabold text-white leading-relaxed relative z-10 font-serif">
              &ldquo;Scroll less. Measure more. The next decimal is where the noise ends and the signal begins.&rdquo;
            </p>

            <div className="flex flex-wrap justify-center gap-2.5 text-xs font-mono text-[#86f5f6] relative z-10">
              <span className="px-3 py-1.5 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30">
                #DecimalVoices
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 text-[#f5f8a9]">
                #TheNextDecimal
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30">
                #CosmicPrecision
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 text-[#f5f8a9]">
                #Cognizium2026
              </span>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
