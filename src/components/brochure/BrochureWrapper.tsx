"use client";
import dynamic from "next/dynamic";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

// Dynamically import the viewer to completely bypass SSR and Webpack Node evaluation
const BrochureViewer = dynamic(() => import("./BrochureViewer"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 bg-[#111111] flex flex-col items-center justify-center gap-5">
      <LoadingSpinner size="xl" color="#86f5f6" trackColor="#27272a" />
      <div className="text-center space-y-1 animate-pulse">
        <h3 className="text-xs font-bold font-mono tracking-widest uppercase text-white">
          COGNIZIUM 26 • INTER-CAMPUS FEST
        </h3>
        <p className="text-[0.6875rem] text-zinc-500 font-mono">
          Loading Official Festival Brochure...
        </p>
      </div>
    </div>
  ),
});

export default function BrochureWrapper() {
  return <BrochureViewer />;
}
