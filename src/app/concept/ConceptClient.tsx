"use client";

import Link from "next/link";
import Image from "next/image";
import { Navbar } from "@/components/layout/Navbar";
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Compass,
  Binary,
  Layers,
  Scale,
  Activity,
  BookOpen,
  Feather,
  Globe2,
  Quote,
} from "lucide-react";
import { motion, useReducedMotion, type Transition } from "framer-motion";
import LineMaskSplit from "@/components/ui/LineMaskSplit";

const SACRED_FOUNDATIONS = [
  {
    num: "01",
    label: "MEASURE",
    surah: "SURAH AL-QAMAR 54:49",
    arabic: "إِنَّا كُلَّ شَيْءٍ خَلَقْنَاهُ بِقَدَرٍ",
    english: "Indeed, all things We created with predetermined measure.",
    title: "Predetermined Precision",
    meaning:
      "Nothing in the cosmos is accidental or rounded off. Every celestial orbit, atomic shell, and biological cycle is governed by predetermined cosmic calibration.",
    color: "#86f5f6",
  },
  {
    num: "02",
    label: "BALANCE",
    surah: "SURAH AR-RAHMAN 55:7",
    arabic: "وَالسَّمَاءَ رَفَعَهَا وَوَضَعَ الْمِيزَانَ",
    english: "And the heaven He raised and imposed the balance.",
    title: "Universal Equilibrium",
    meaning:
      "Equilibrium is the universal mandate. Justice, ethics, and intellectual inquiry require the same meticulous balance that holds the galaxies in gravitation.",
    color: "#f5f8a9",
  },
  {
    num: "03",
    label: "EXCELLENCE",
    surah: "SURAH AS-SAJDAH 32:7",
    arabic: "الَّذِي أَحْسَنَ كُلَّ شَيْءٍ خَلَقَهُ",
    english: "Who perfected everything which He created.",
    title: "Perfection in Creation",
    meaning:
      "Excellence (Ihsan) is woven into the infinitesimal details. True artistry and scholarship do not settle for approximations; they seek the ultimate precision.",
    color: "#86f5f6",
  },
];

const INTELLECTUAL_DISCIPLINES = [
  {
    code: "01",
    tag: "SIGNAL OVER NOISE",
    title: "Information Analytics",
    desc: "Extract the nuances of truth from information overload. Filter algorithmic noise to isolate subtle, verified signals within massive digital streams.",
    icon: Binary,
  },
  {
    code: "02",
    tag: "GRANULAR PROOF",
    title: "Scholarly Inquiry",
    desc: "Cultivate scientifically and philosophically rigorous investigations. Challenge dogmatic assumptions through relentless inquiry and micro-evidence.",
    icon: Compass,
  },
  {
    code: "03",
    tag: "MICRO-ACCOUNTABILITY",
    title: "Social Responsibility",
    desc: "Take practical micro-responsibilities seriously. Recognize that systemic integrity begins with individual accountability to the smallest human detail.",
    icon: Scale,
  },
  {
    code: "04",
    tag: "COSMIC SYMBIOSIS",
    title: "Ecological Equilibrium",
    desc: "Honor the subtle interconnections between self, society, and the biosphere. Respect the delicate web of balance that sustains all living creation.",
    icon: Globe2,
  },
];

const FESTIVAL_EXPRESSIONS = [
  {
    src: "/pic1.jpeg",
    title: "Stage & Atmosphere",
    tag: "STAGE ARTS",
    caption:
      "Vocal cadence, public discourse, and stage performances where every subtle modulation carries meaning.",
    aspect: "aspect-[4/3]",
  },
  {
    src: "/pic2.jpeg",
    title: "Intellectual Depth",
    tag: "SCHOLARSHIP",
    caption:
      "Debates, philosophical argumentation, and research paper defenses exploring granular proof.",
    aspect: "aspect-[4/3]",
  },
  {
    src: "/pic3.jpeg",
    title: "Creative Arts",
    tag: "FINE ARTS",
    caption:
      "Arabic calligraphy, visual canvases, and architectural miniatures calibrated to fractional millimetres.",
    aspect: "aspect-[4/3]",
  },
  {
    src: "/pic4.jpeg",
    title: "Championship Spirit",
    tag: "COMMUNITY",
    caption:
      "Over 700 candidates across 6 championship houses uniting in the pursuit of intellectual excellence.",
    aspect: "aspect-[4/3]",
  },
];

export function ConceptClient() {
  const prefersReducedMotion = useReducedMotion();

  const transitionConfig: Transition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.65, ease: [0.22, 1, 0.36, 1] };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#86f5f6] selection:text-black flex flex-col font-sans relative overflow-x-clip">
      <Navbar />

      {/* Atmospheric Background Glows */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-32 right-1/4 w-[40rem] h-[40rem] bg-gradient-to-b from-[#86f5f6]/5 via-[#f5f8a9]/3 to-transparent rounded-full blur-3xl opacity-60" />
        <div className="absolute top-1/3 -left-32 w-[35rem] h-[35rem] bg-gradient-to-tr from-[#86f5f6]/4 to-transparent rounded-full blur-3xl opacity-40" />
        <div className="absolute bottom-1/4 right-0 w-[45rem] h-[45rem] bg-gradient-to-tl from-[#f5f8a9]/4 via-[#86f5f6]/3 to-transparent rounded-full blur-3xl opacity-50" />
      </div>

      <div className="relative z-10 w-full flex-1 flex flex-col">
        {/* ========================================================================= */}
        {/* TOP BREADCRUMB & CONTEXT MARKER */}
        {/* ========================================================================= */}
        <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-4 border-b border-white/[0.08] pb-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-mono text-zinc-400 hover:text-[#86f5f6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86f5f6] rounded-lg py-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Inter-Campus Fest</span>
            </Link>

            <div className="inline-flex items-center gap-2 text-[0.6875rem] font-mono tracking-widest uppercase text-zinc-500">
              <span className="w-1.5 h-1.5 rounded-full bg-[#86f5f6] animate-pulse" />
              <span>[0.004] // THE NEXT DECIMAL • CONCEPT NOTE 2026</span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 1. CONCEPT HERO */}
        {/* ========================================================================= */}
        <section className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-16 md:py-24 relative">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={transitionConfig}
            className="space-y-6 sm:space-y-8"
          >
            {/* Super-Header Badge */}
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-[0.6875rem] font-mono uppercase tracking-widest font-bold">
              <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" />
              <span>THEME MANIFESTO • ZARRAH HORIZON</span>
            </div>

            {/* Main Editorial Heading */}
            <div className="space-y-2 sm:space-y-3 max-w-4xl">
              <LineMaskSplit
                as="h1"
                splitMode="lines"
                className="text-3xl sm:text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-tight text-white leading-tight sm:leading-[1.05] font-sans break-words"
                segments={[
                  { text: "BEYOND THE ", className: "text-white" },
                  { text: "VISIBLE.", gradient: "from-[#86f5f6] via-white to-[#f5f8a9]" },
                ]}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              />
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-lg sm:text-2xl md:text-3xl font-mono text-zinc-400 font-bold uppercase tracking-wider">
                <span className="text-white">ZARRAH HORIZON</span>
                <span className="text-zinc-600 hidden sm:inline">•</span>
                <span className="text-[#f5f8a9] italic font-serif lowercase font-normal tracking-normal text-xl sm:text-2xl">
                  the next decimal
                </span>
              </div>
            </div>

            {/* Thesis Statement */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4 border-t border-white/[0.08]">
              <div className="lg:col-span-7 space-y-4">
                <LineMaskSplit
                  as="p"
                  splitMode="lines"
                  text="The universe is an absolute totality of cosmic precision, not approximations. From galactic orbits to subatomic particle interactions, everything in existence is governed by microscopic measurements that never end in a simple integer."
                  className="text-base sm:text-xl text-zinc-200 font-light leading-relaxed font-sans"
                  transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                />
                <LineMaskSplit
                  as="p"
                  splitMode="lines"
                  text="Truth resides not in “rounding off” realities, but in the epistemic curiosity to search for the next decimal."
                  className="text-sm sm:text-base text-zinc-400 font-light leading-relaxed"
                  transition={{ duration: 0.65, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>

              {/* Coordinates & Curatorial Meta */}
              <div className="lg:col-span-5 bg-zinc-950/80 border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-3 font-mono text-xs text-zinc-400">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2 text-[0.6875rem] text-[#86f5f6] font-bold uppercase tracking-wider">
                  <span>[EDITION 2026 // DOSSIER]</span>
                  <span>ZARRAH HORIZON</span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-zinc-600 block text-[0.625rem] uppercase">Curator</span>
                    <span className="text-zinc-300 font-bold">HIDA Campus</span>
                  </div>
                  <div>
                    <span className="text-zinc-600 block text-[0.625rem] uppercase">Venue</span>
                    <span className="text-zinc-300 font-bold">Sirajul Huda, Kuttiady</span>
                  </div>
                  <div>
                    <span className="text-zinc-600 block text-[0.625rem] uppercase">Dates</span>
                    <span className="text-zinc-300 font-bold">November 20–22, 2026</span>
                  </div>
                  <div>
                    <span className="text-zinc-600 block text-[0.625rem] uppercase">Disciplines</span>
                    <span className="text-[#86f5f6] font-bold">Arts • Logic • Speech</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ========================================================================= */}
        {/* 2. THE MEANING: THE IDEA BEHIND THE HORIZON */}
        {/* ========================================================================= */}
        <section className="w-full bg-zinc-950/70 border-y border-white/[0.08] py-16 sm:py-24 relative">
          <div className="w-[92%] sm:w-full max-w-[1200px] mx-auto px-4 sm:px-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={transitionConfig}
              className="space-y-12"
            >
              {/* Section Header */}
              <div className="space-y-3">
                <LineMaskSplit
                  as="h2"
                  splitMode="lines"
                  className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight font-sans"
                  segments={[
                    { text: "THE IDEA BEHIND ", className: "text-white" },
                    { text: "THE HORIZON", gradient: "from-[#86f5f6] to-[#f5f8a9]" },
                  ]}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                />
                <p className="text-sm sm:text-base text-zinc-400 font-light max-w-2xl leading-relaxed">
                  Understanding why the microscopic speck (&ldquo;Zarrah&rdquo;) and the infinite
                  fractional decimal form the moral core of our festival.
                </p>
              </div>

              {/* Asymmetric Split Narrative Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                {/* Visual Typographic Anchor */}
                <div className="lg:col-span-5 bg-black/80 border border-zinc-800/80 rounded-3xl p-6 sm:p-8 space-y-6 relative overflow-hidden shadow-2xl">
                  <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-[#86f5f6]/10 to-transparent rounded-bl-full pointer-events-none" />

                  <div className="space-y-2">
                    <span className="text-[0.6875rem] font-mono font-bold text-zinc-500 uppercase tracking-widest block">
                      Fractional Expansion Constant
                    </span>
                    <div className="text-5xl sm:text-6xl font-black font-mono tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-[#86f5f6] via-white to-zinc-600">
                      0.004...∞
                    </div>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-zinc-900 font-mono text-xs">
                    <div className="flex items-start gap-3">
                      <span className="text-[#86f5f6] font-bold">[01]</span>
                      <div>
                        <strong className="text-white block">Zarrah (ذرة)</strong>
                        <span className="text-zinc-400">
                          The indivisible atom; the smallest conceivable particle carrying infinite cosmic calibration.
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="text-[#f5f8a9] font-bold">[02]</span>
                      <div>
                        <strong className="text-white block">The Fractional Mandate</strong>
                        <span className="text-zinc-400">
                          Reality never ceases at an integer. Life unfolds dynamically across infinite decimals.
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="text-[#86f5f6] font-bold">[03]</span>
                      <div>
                        <strong className="text-white block">Equilibrium</strong>
                        <span className="text-zinc-400">
                          Universal balance sustained through microscopic, predetermined calibration.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Narrative Prose Column */}
                <div className="lg:col-span-7 space-y-6 text-zinc-300 font-light text-base sm:text-lg leading-relaxed">
                  <p>
                    In contemporary culture, modern society has fallen into the trap of ignoring
                    microscopic details. Complex human conditions, ethical decisions, and artistic
                    endeavors are routinely flattened into coarse averages and convenient
                    approximations.
                  </p>
                  <p className="border-l-2 border-[#86f5f6] pl-4 sm:pl-6 text-white font-medium italic font-serif">
                    &ldquo;This is precisely where moral decay begins — when nuance is discarded
                    in favor of superficial generalizations, and when societal apathy replaces
                    intellectual rigor.&rdquo;
                  </p>
                  <p>
                    To restore balance and intellectual integrity, we must cultivate the courage to
                    inspect the subtle micro-realities that define our world. In science, a shift in
                    the fifth decimal alters the orbit of a planet; in human empathy, a subtle micro-action
                    restores dignity to a life. Cognizium 2026 is an invitation to inspect that horizon.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3. THE PHILOSOPHY: SACRED FOUNDATIONS & ACADEMIC DISCIPLINES */}
        {/* ========================================================================= */}
        <section className="w-[92%] sm:w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-16">
          {/* Movement A: Sacred Scripture Anchor */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={transitionConfig}
            className="space-y-8"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-[0.6875rem] font-mono font-bold tracking-widest uppercase text-[#f5f8a9]">
                <Scale className="w-3.5 h-3.5" />
                <span>[02 // SACRED & FOUNDATIONAL RATIONALES]</span>
              </div>
              <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                COSMIC CALIBRATION &{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f5f8a9] to-[#86f5f6]">
                  SACRED MEASURE
                </span>
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 font-light max-w-2xl leading-relaxed">
                Cosmic proportions, divine equilibrium, and ontological precision rooted in scriptural text.
              </p>
            </div>

            {/* Sacred Verses Editorial Triptych */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {SACRED_FOUNDATIONS.map((verse) => (
                <div
                  key={verse.num}
                  className="bg-zinc-950/80 border border-white/[0.08] hover:border-[#86f5f6]/40 rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-6 transition-all hover:-translate-y-1 relative overflow-hidden group shadow-lg"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-[0.6875rem] font-mono border-b border-zinc-900 pb-3">
                      <span className="font-bold" style={{ color: verse.color }}>
                        [VERSE // {verse.num} • {verse.label}]
                      </span>
                      <span className="text-zinc-500">{verse.surah}</span>
                    </div>

                    <p
                      className="text-2xl sm:text-3xl font-serif text-right leading-loose pt-1"
                      style={{ color: verse.color }}
                      dir="rtl"
                      lang="ar"
                    >
                      {verse.arabic}
                    </p>

                    <p className="text-zinc-200 text-sm sm:text-base italic font-serif leading-relaxed">
                      &ldquo;{verse.english}&rdquo;
                    </p>
                  </div>

                  <div className="pt-4 border-t border-zinc-900/80 space-y-1">
                    <h3 className="text-sm font-bold text-white font-sans">{verse.title}</h3>
                    <p className="text-xs text-zinc-400 font-light leading-relaxed">{verse.meaning}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Movement B: The Four Epistemic Disciplines */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={transitionConfig}
            className="space-y-8 pt-8 border-t border-white/[0.08]"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-[0.6875rem] font-mono font-bold tracking-widest uppercase text-[#86f5f6]">
                <Layers className="w-3.5 h-3.5" />
                <span>[03 // ACADEMIC & SOCIAL TRANSLATION]</span>
              </div>
              <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                THE FOUR EPISTEMIC{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                  DISCIPLINES
                </span>
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 font-light max-w-2xl leading-relaxed">
                Translating cosmic precision into actionable intellectual, analytical, and social disciplines.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {INTELLECTUAL_DISCIPLINES.map((d) => {
                const IconComponent = d.icon;
                return (
                  <div
                    key={d.code}
                    className="p-6 rounded-2xl bg-zinc-950/90 border border-white/[0.08] hover:border-[#86f5f6]/50 transition-all space-y-4 group shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] group-hover:scale-105 transition-transform">
                        <IconComponent className="w-5 h-5" />
                      </div>
                      <span className="text-[0.625rem] font-mono font-bold text-zinc-500">
                        [DISC // {d.code}]
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[0.6875rem] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block">
                        {d.tag}
                      </span>
                      <h3 className="text-lg font-bold text-white group-hover:text-[#86f5f6] transition-colors">
                        {d.title}
                      </h3>
                      <p className="text-xs text-zinc-400 leading-relaxed font-light">{d.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </section>

        {/* ========================================================================= */}
        {/* 4. FESTIVAL EXPRESSION: PHOTOGRAPHIC ESSAY */}
        {/* ========================================================================= */}
        <section className="w-full bg-zinc-950/60 border-t border-b border-white/[0.08] py-16 sm:py-24">
          <div className="w-[92%] sm:w-full max-w-[1200px] mx-auto px-4 sm:px-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={transitionConfig}
              className="space-y-12"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="inline-flex items-center gap-2 text-[0.6875rem] font-mono font-bold tracking-widest uppercase text-[#86f5f6]">
                    <Feather className="w-3.5 h-3.5" />
                    <span>[04 // CREATIVE EXPRESSION]</span>
                  </div>
                  <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                    EXPRESSION AT{" "}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                      THE HORIZON
                    </span>
                  </h2>
                  <p className="text-sm sm:text-base text-zinc-400 font-light leading-relaxed">
                    Across 3 competition zones and over 700 registered student candidates, the
                    philosophy of the next decimal takes physical form on stage, in debate halls,
                    and through fine canvas brushstrokes.
                  </p>
                </div>

                <div className="inline-flex items-center gap-2 text-xs font-mono text-zinc-500">
                  <span>CURATED FESTIVAL ARCHIVES</span>
                  <span>•</span>
                  <span>4 DIMENSIONS</span>
                </div>
              </div>

              {/* Asymmetric 4-Photo Editorial Arrangement */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
                {FESTIVAL_EXPRESSIONS.map((item, index) => (
                  <div
                    key={item.title}
                    className="group bg-black border border-white/[0.08] hover:border-[#86f5f6]/40 rounded-3xl overflow-hidden transition-all shadow-xl flex flex-col"
                  >
                    <div className="relative w-full aspect-[16/10] overflow-hidden bg-zinc-900">
                      <Image
                        src={item.src}
                        alt={item.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        loading={index === 0 ? "eager" : "lazy"}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-80 group-hover:opacity-60 transition-opacity" />

                      <div className="absolute top-4 left-4">
                        <span className="px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/[0.12] text-[0.625rem] font-mono font-bold tracking-widest text-[#86f5f6] uppercase">
                          {item.tag}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <h3 className="text-xl font-bold text-white group-hover:text-[#86f5f6] transition-colors">
                          {item.title}
                        </h3>
                        <p className="text-xs text-zinc-400 leading-relaxed font-light">
                          {item.caption}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-zinc-900/80 flex items-center justify-between text-[0.6875rem] font-mono text-zinc-500">
                        <span>ZARRAH HORIZON 2026</span>
                        <span>SERIES // 0{index + 1}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 5. CLOSING EXPERIENCE: THE NEXT DECIMAL BEGINS HERE */}
        {/* ========================================================================= */}
        <section className="w-[92%] sm:w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center relative">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={transitionConfig}
            className="w-full max-w-[760px] mx-auto space-y-8"
          >
            {/* Climax Icon / Badge */}
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[#86f5f6] shadow-inner">
              <Quote className="w-7 h-7 text-[#86f5f6]" />
            </div>

            {/* Closing Heading */}
            <div className="space-y-3">
              <span className="text-[0.6875rem] font-mono font-bold uppercase tracking-widest text-[#86f5f6] block">
                THE FINAL THEMATIC PROPOSITION
              </span>
              <h2 className="text-3xl sm:text-5xl md:text-6xl font-black uppercase text-white tracking-tight leading-tight">
                THE NEXT DECIMAL{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                  BEGINS HERE.
                </span>
              </h2>
            </div>

            {/* Climax Epigram */}
            <blockquote className="p-6 sm:p-8 rounded-3xl bg-zinc-950/90 border border-zinc-800/80 space-y-4 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl from-[#86f5f6]/10 via-[#f5f8a9]/5 to-transparent rounded-bl-full pointer-events-none" />
              <p className="text-lg sm:text-2xl text-white font-serif italic leading-relaxed relative z-10">
                &ldquo;Scroll less. Measure more. The next decimal is where the noise ends and the signal begins.&rdquo;
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2 text-[0.6875rem] font-mono relative z-10">
                <span className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                  #DecimalVoices
                </span>
                <span className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[#86f5f6]">
                  #TheNextDecimal
                </span>
                <span className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[#f5f8a9]">
                  #CosmicPrecision
                </span>
                <span className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                  #Cognizium2026
                </span>
              </div>
            </blockquote>

            {/* Clean, Non-Redundant Action Links */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs transition-all hover:scale-105 active:scale-95 shadow-lg shadow-[#86f5f6]/10 font-mono min-h-[44px]"
              >
                <span>Return to Festival Stage</span>
                <ArrowRight className="w-3.5 h-3.5 text-black" />
              </Link>

              <Link
                href="/brochure"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white font-bold text-xs transition-all font-mono min-h-[44px]"
              >
                <BookOpen className="w-4 h-4 text-[#86f5f6]" />
                <span>View Digital Brochure</span>
              </Link>
            </div>
          </motion.div>
        </section>
      </div>
    </div>
  );
}
