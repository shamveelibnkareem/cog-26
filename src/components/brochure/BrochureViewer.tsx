"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import HTMLFlipBook from "react-pageflip";
import Link from "next/link";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import {
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Download,
  Maximize2,
  ZoomIn,
  ZoomOut,
  LayoutGrid,
  MoreHorizontal,
} from "lucide-react";

/* ── Dynamic PDF.js Loader (completely bypasses Webpack bundler evaluation) ── */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function loadPdfjsEngine(): Promise<any> {
  const dynamicImport = new Function("url", "return import(url)");

  // Method 1: Local self-hosted static asset (Fastest, zero network fetch error, offline safe)
  try {
    const mod = await dynamicImport("/pdfjs/pdf.min.mjs");
    if (mod && (mod.getDocument || mod.default?.getDocument)) {
      const lib = mod.getDocument ? mod : mod.default;
      lib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      return lib;
    }
  } catch (e) {
    console.warn("Local static PDF.js load failed, trying CDN fallback:", e);
  }

  // Method 2: Unpkg ESM CDN
  try {
    const mod = await dynamicImport(
      "https://unpkg.com/pdfjs-dist@4.4.168/build/pdf.min.mjs"
    );
    if (mod && (mod.getDocument || mod.default?.getDocument)) {
      const lib = mod.getDocument ? mod : mod.default;
      lib.GlobalWorkerOptions.workerSrc =
        "https://unpkg.com/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs";
      return lib;
    }
  } catch (e) {
    console.warn("Direct ESM CDN import failed, falling back to UMD script:", e);
  }

  // Method 3: Global window.pdfjsLib (if already loaded)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (typeof window !== "undefined" && (window as any).pdfjsLib) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lib = (window as any).pdfjsLib;
    lib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    return lib;
  }

  // Method 4: Dynamically inject standard UMD script tag
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.async = true;
    script.onload = () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const lib = (window as any).pdfjsLib;
      if (lib) {
        lib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve(lib);
      } else {
        reject(new Error("pdfjsLib global not found after script injection"));
      }
    };
    script.onerror = () =>
      reject(new Error("Failed to load pdf.js script from CDN"));
    document.head.appendChild(script);
  });
}

/* ── Page wrapper (forwardRef required by react-pageflip) ───────────────────── */
interface PageProps {
  dataUrl: string;
  pageNum: number;
  width: number;
  height: number;
}

const PageWrapper = React.forwardRef<HTMLDivElement, PageProps>(
  ({ dataUrl, pageNum, width, height }, ref) => (
    <div
      ref={ref}
      style={{ width, height }}
      className="relative overflow-hidden select-none bg-zinc-900 shadow-2xl"
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`Page ${pageNum}`}
          style={{ width: "100%", height: "100%" }}
          className="w-full h-full object-fill pointer-events-none"
          draggable={false}
        />
      ) : (
        <div
          className="flex flex-col items-center justify-center bg-zinc-900 gap-2"
          style={{ width, height }}
        >
          <div className="w-6 h-6 border-2 border-[#86f5f6]/30 border-t-[#86f5f6] rounded-full animate-spin" />
          <span className="text-[10px] text-zinc-500 font-mono">
            Page {pageNum}
          </span>
        </div>
      )}
    </div>
  )
);
PageWrapper.displayName = "PageWrapper";

/* ── Blank page — pushes PDF cover to the right side of the first spread ────── */
interface BlankProps {
  width: number;
  height: number;
}

const BlankPage = React.forwardRef<HTMLDivElement, BlankProps>(
  ({ width, height }, ref) => (
    <div
      ref={ref}
      style={{ width, height }}
      className="bg-zinc-950 overflow-hidden select-none shadow-lg"
    />
  )
);
BlankPage.displayName = "BlankPage";

/* ── Main viewer ─────────────────────────────────────────────────────────────── */
export default function BrochureViewer() {
  const [pages, setPages] = useState<string[]>([]);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [dims, setDims] = useState({ width: 420, height: 420 });
  const [pageRatio, setPageRatio] = useState(1); // real height/width ratio from PDF

  const bookRef = useRef<{
    pageFlip: () => { flipPrev: () => void; flipNext: () => void };
  } | null>(null);

  /* ── Responsive page dimensions ─────────────────────────────────────────── */
  const recalcDims = useCallback((ratio: number) => {
    if (typeof window === "undefined") return;
    const availH = window.innerHeight - 112; // top bar + bottom bar
    const availW = window.innerWidth - 64; // side breathing room
    let pw = Math.floor(availW / 2);
    let ph = Math.round(pw * ratio);
    if (ph > availH) {
      ph = availH;
      pw = Math.round(ph / ratio);
    }
    pw = Math.max(160, Math.min(pw, 560));
    ph = Math.round(pw * ratio);
    setDims({ width: pw, height: ph });
  }, []);

  useEffect(() => {
    recalcDims(pageRatio);
    const onResize = () => recalcDims(pageRatio);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [pageRatio, recalcDims]);

  /* ── Load & render PDF ─────────────────────────────────────────────────── */
  useEffect(() => {
    let isCancelled = false;

    async function init() {
      try {
        const pdfjs = await loadPdfjsEngine();
        if (isCancelled) return;

        const pdf = await pdfjs.getDocument("/brochure.pdf").promise;
        if (isCancelled) return;

        const total: number = pdf.numPages;
        setNumPages(total);

        // 1. Detect natural page aspect ratio from page 1
        const firstPage = await pdf.getPage(1);
        const nativeVp = firstPage.getViewport({ scale: 1 });
        if (nativeVp?.width && nativeVp?.height) {
          const ratio = nativeVp.height / nativeVp.width;
          setPageRatio(ratio);
        }

        // 2. Pre-fill placeholders so flipbook mounts immediately
        const slots: string[] = new Array(total).fill("");
        setPages([...slots]);
        setIsLoading(false);

        // 3. Render pages progressively at high resolution
        const renderScale = Math.max(2, Math.ceil(900 / nativeVp.width));
        for (let i = 1; i <= total; i++) {
          if (isCancelled) break;
          const page = await pdf.getPage(i);
          const vp = page.getViewport({ scale: renderScale });
          const canvas = document.createElement("canvas");
          canvas.width = vp.width;
          canvas.height = vp.height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport: vp }).promise;
            slots[i - 1] = canvas.toDataURL("image/jpeg", 0.9);
            if (!isCancelled) {
              setPages([...slots]);
            }
          }
        }
      } catch (err: unknown) {
        if (isCancelled) return;
        console.error("BrochureViewer error:", err);
        setLoadError(
          err instanceof Error ? err.message : "Failed to load brochure PDF"
        );
        setIsLoading(false);
      }
    }

    init();
    return () => {
      isCancelled = true;
    };
  }, []);

  const onFlip = useCallback((e: { data: number }) => setCurrentPage(e.data + 1), []);
  const goToPrev = useCallback(() => bookRef.current?.pageFlip().flipPrev(), []);
  const goToNext = useCallback(() => bookRef.current?.pageFlip().flipNext(), []);

  /* ── Keyboard navigation: ← prev page, → next page ─────────────────────── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goToPrev();
      if (e.key === "ArrowRight") goToNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goToPrev, goToNext]);

  const zoomIn = () => setScale((s) => Math.min(+(s + 0.2).toFixed(1), 2.0));
  const zoomOut = () => setScale((s) => Math.max(+(s - 0.2).toFixed(1), 0.4));

  /* ─────────────────────────────────────────────────────────────────────────── */
  return (
    <div className="fixed inset-0 bg-[#111111] flex flex-col overflow-hidden">
      {/* ── Top bar ─────────────────────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center px-4 h-[52px]">
        <Link
          href="/"
          className="w-9 h-9 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-all"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
      </div>

      {/* ── Main area ───────────────────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center overflow-hidden relative">
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-[#111111]">
            <LoadingSpinner size="xl" color="#86f5f6" trackColor="#27272a" />
            <div className="text-center space-y-1 animate-pulse">
              <h3 className="text-xs font-bold font-mono tracking-widest uppercase text-white">
                COGNIZIUM 26 • ARENA SYSTEM
              </h3>
              <p className="text-[11px] text-zinc-500 font-mono">
                Loading Official Festival Brochure...
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {!isLoading && loadError && (
          <div className="flex flex-col items-center gap-4 text-center px-6 z-30">
            <p className="text-white/50 text-sm">{loadError}</p>
            <a
              href="/brochure.pdf"
              download
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-black font-bold text-sm hover:bg-white/90 transition-all"
            >
              <Download className="w-4 h-4" /> Download PDF
            </a>
          </div>
        )}

        {/* 3D FlipBook Rendering */}
        {!isLoading && !loadError && pages.length > 0 && (
          <div
            style={{
              transform: `scale(${scale})`,
              transformOrigin: "center center",
              transition: "transform 0.25s ease",
            }}
          >
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            <HTMLFlipBook
              ref={bookRef as any}
              width={dims.width}
              height={dims.height}
              size="fixed"
              minWidth={160}
              maxWidth={dims.width}
              minHeight={160}
              maxHeight={dims.height}
              startPage={0}
              drawShadow={true}
              flippingTime={700}
              usePortrait={false}
              startZIndex={0}
              autoSize={false}
              maxShadowOpacity={0.65}
              showCover={false}
              mobileScrollSupport={true}
              onFlip={onFlip}
              className=""
              style={{}}
              clickEventForward={true}
              useMouseEvents={true}
              swipeDistance={30}
              showPageCorners={true}
              disableFlipByClick={false}
            >
              {/* Blank left page → PDF cover lands on the right */}
              <BlankPage width={dims.width} height={dims.height} />

              {pages.map((dataUrl, i) => (
                <PageWrapper
                  key={`page_${i + 1}`}
                  dataUrl={dataUrl}
                  pageNum={i + 1}
                  width={dims.width}
                  height={dims.height}
                />
              ))}
            </HTMLFlipBook>
          </div>
        )}
      </div>

      {/* ── Bottom toolbar ───────────────────────────────────────────────────── */}
      {!isLoading && !loadError && (
        <div className="shrink-0 flex items-center justify-center pb-5 pt-2">
          <div className="flex items-center gap-0.5 px-3 py-2 rounded-full bg-[#1e1e1e] border border-white/[0.08] shadow-2xl">
            <ToolBtn
              onClick={goToPrev}
              disabled={currentPage <= 1}
              label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </ToolBtn>

            <span className="px-3 text-white/60 text-xs font-mono min-w-[64px] text-center tabular-nums select-none">
              {currentPage} / {numPages}
            </span>

            <ToolBtn
              onClick={goToNext}
              disabled={currentPage >= numPages}
              label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </ToolBtn>

            <Divider />

            <ToolBtn label="Thumbnail view">
              <LayoutGrid className="w-[15px] h-[15px]" />
            </ToolBtn>

            <ToolBtn onClick={zoomOut} disabled={scale <= 0.4} label="Zoom out">
              <ZoomOut className="w-[15px] h-[15px]" />
            </ToolBtn>

            <ToolBtn onClick={zoomIn} disabled={scale >= 2.0} label="Zoom in">
              <ZoomIn className="w-[15px] h-[15px]" />
            </ToolBtn>

            <Divider />

            <a
              href="/brochure.pdf"
              target="_blank"
              rel="noopener noreferrer"
              title="Open in new tab"
              className="w-8 h-8 flex items-center justify-center rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-all"
            >
              <Maximize2 className="w-[15px] h-[15px]" />
            </a>

            <a
              href="/brochure.pdf"
              download
              title="Download PDF"
              className="w-8 h-8 flex items-center justify-center rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-all"
            >
              <Download className="w-[15px] h-[15px]" />
            </a>

            <ToolBtn label="More options">
              <MoreHorizontal className="w-4 h-4" />
            </ToolBtn>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Helpers ─────────────────────────────────────────────────────────────────── */
function ToolBtn({
  children,
  onClick,
  disabled,
  label,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="w-8 h-8 flex items-center justify-center rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-all disabled:opacity-25 disabled:cursor-not-allowed"
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="w-px h-4 bg-white/10 mx-1" />;
}
