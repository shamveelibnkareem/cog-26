"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
import { ArrowLeft } from "lucide-react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import LineMaskSplit from "@/components/ui/LineMaskSplit";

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
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-[#B4D3D9] selection:text-black">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 flex-1 w-full space-y-10">
        {/* Navigation Breadcrumb */}
        <div>
          <Link
            href="/#gallery"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-[#B4D3D9] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
        </div>

        {/* Section Header */}
        <div className="text-left space-y-4 max-w-3xl">
          <LineMaskSplit
            as="h1"
            splitMode="lines"
            className="text-4xl sm:text-5xl font-black uppercase text-white tracking-tight font-sans"
            segments={[
              { text: "Festival Gallery & ", className: "text-white" },
              { text: "Highlights", gradient: "morph" },
            ]}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
          <LineMaskSplit
            as="p"
            splitMode="lines"
            text="Capturing unforgettable moments of artistic brilliance and stage performances across Cognizium 2026 Zarrah Horizon."
            className="text-zinc-400 text-sm sm:text-base leading-relaxed font-light"
            transition={{ duration: 0.65, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>

        {/* Full Interactive Lightbox Gallery (no maxDisplayCount limit) */}
        <div className="pt-4 border-t border-zinc-900">
          <GalleryLightbox limit={100} />
        </div>
      </main>
    </div>
  );
}
