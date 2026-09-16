"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
import { ArrowLeft } from "lucide-react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

const GalleryLightbox = dynamic(
  () => import("@/components/ui/GalleryLightbox").then((mod) => mod.GalleryLightbox),
  {
    ssr: false,
    loading: () => (
      <div className="py-20 flex items-center justify-center">
        <LoadingSpinner size="md" label="Loading Gallery..." />
      </div>
    ),
  }
);

export default function FullGalleryPage() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 flex-1 w-full space-y-10">
        {/* Navigation Breadcrumb */}
        <div>
          <Link
            href="/#gallery"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-[#86f5f6] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
        </div>

        {/* Section Header */}
        <div className="text-left space-y-4 max-w-3xl">
          <h1 className="text-4xl sm:text-5xl font-black uppercase text-white tracking-tight">
            Festival Gallery & <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">Highlights</span>
          </h1>
          <p className="text-zinc-400 text-sm sm:text-base leading-relaxed font-light">
            Capturing unforgettable moments of artistic brilliance and stage performances across Cognizium 2026 Zarrah Horizon.
          </p>
        </div>

        {/* Full Interactive Lightbox Gallery (no maxDisplayCount limit) */}
        <div className="pt-4 border-t border-zinc-900">
          <GalleryLightbox limit={100} />
        </div>
      </main>
    </div>
  );
}
