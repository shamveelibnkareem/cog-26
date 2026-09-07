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

/* ── Page wrapper with realistic paper shadows and spine depth ──────────────── */
interface PageProps {
  dataUrl: string;
  pageNum: number;
  totalPages: number;
  width: number;
  height: number;
  isCover?: boolean;
}

const PageWrapper = React.forwardRef<HTMLDivElement, PageProps>(
  ({ dataUrl, pageNum, totalPages, width, height, isCover }, ref) => {
    // Determine if page is on left or right in double-page spread mode
    // Page 1 is Cover (single right/center), Page 2 is Left, Page 3 is Right, etc.
    const isLeftPage = !isCover && pageNum % 2 === 0;
    const isRightPage = !isCover && pageNum % 2 === 1;

    return (
      <div
        ref={ref}
        style={{ width, height }}
        className="relative overflow-hidden select-none bg-zinc-950 shadow-2xl"
      >
        {dataUrl ? (
          <>
            <img
              src={dataUrl}
              alt={`Brochure Page ${pageNum}`}
              style={{ width: "100%", height: "100%" }}
              className="w-full h-full object-fill pointer-events-none"
              draggable={false}
            />

            {/* Spine Depth Crease Gradient (Center Fold) */}
            {isLeftPage && (
              <div className="absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-black/35 via-black/10 to-transparent pointer-events-none z-10" />
            )}
            {isRightPage && (
              <div className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-black/35 via-black/10 to-transparent pointer-events-none z-10" />
            )}

            {/* Subtle Outer Page Edge Shading */}
            {isLeftPage && (
              <div className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/20 to-transparent pointer-events-none z-10" />
            )}
            {isRightPage && (
              <div className="absolute inset-y-0 right-0 w-2 bg-gradient-to-l from-black/20 to-transparent pointer-events-none z-10" />
            )}

            {/* Cover Page Special Gloss/Sheen Highlight */}
            {isCover && (
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.03] to-transparent pointer-events-none z-10" />
            )}
          </>
        ) : (
          <div
            className="flex flex-col items-center justify-center bg-zinc-900 gap-2.5 h-full w-full"
            style={{ width, height }}
          >
            <div className="w-6 h-6 border-2 border-[#86f5f6]/30 border-t-[#86f5f6] rounded-full animate-spin" />
            <span className="text-[11px] text-zinc-400 font-mono tracking-wider">
              {isCover ? "Cover Page" : `Page ${pageNum}`}
            </span>
          </div>
        )}
      </div>
    );
  }
);
PageWrapper.displayName = "PageWrapper";

/* ── Main viewer ─────────────────────────────────────────────────────────────── */
export default function BrochureViewer() {
  const [pages, setPages] = useState<string[]>([]);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(0); // 0-indexed page in flipbook
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [dims, setDims] = useState({ width: 420, height: 420 });
  const [pageRatio, setPageRatio] = useState(1); // real height/width ratio from PDF
  const [isMobile, setIsMobile] = useState(false);

  const bookRef = useRef<{
    pageFlip: () => {
      flipPrev: () => void;
      flipNext: () => void;
      turnToPage: (page: number) => void;
      getCurrentPageIndex: () => number;
    };
  } | null>(null);

  /* ── Responsive page dimensions & mobile detection ──────────────────────── */
  const recalcDims = useCallback((ratio: number) => {
    if (typeof window === "undefined") return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw < 768;
    setIsMobile(mobile);

    const availH = vh - 120; // top bar + bottom bar padding
    const availW = mobile ? vw - 32 : vw - 120;

    let pw = mobile ? availW : Math.floor(availW / 2);
    let ph = Math.round(pw * ratio);

    if (ph > availH) {
      ph = availH;
      pw = Math.round(ph / ratio);
    }

    pw = Math.max(160, Math.min(pw, mobile ? 520 : 640));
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
        const renderScale = Math.max(2, Math.ceil(960 / nativeVp.width));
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
            slots[i - 1] = canvas.toDataURL("image/jpeg", 0.92);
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

  const onFlip = useCallback((e: { data: number }) => {
    setCurrentPage(e.data);
  }, []);

  const goToPrev = useCallback(() => {
    bookRef.current?.pageFlip().flipPrev();
  }, []);

  const goToNext = useCallback(() => {
    bookRef.current?.pageFlip().flipNext();
  }, []);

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
  const zoomOut = () => setScale((s) => Math.max(+(s - 0.2).toFixed(1), 0.5));

  // Determine current page indicator label
  const getPageIndicatorText = () => {
    if (numPages === 0) return "-- / --";
    if (currentPage === 0) return `Cover (Page 1 of ${numPages})`;
    if (isMobile) return `Page ${currentPage + 1} of ${numPages}`;
    
    // Spread view on desktop
    const leftPage = currentPage;
    const rightPage = currentPage + 1;
    if (rightPage <= numPages) {
      return `Pages ${leftPage}–${rightPage} of ${numPages}`;
    }
    return `Page ${leftPage} of ${numPages}`;
  };

  const isAtFirstPage = currentPage === 0;
  const isAtLastPage = currentPage >= numPages - 1;

  /* ─────────────────────────────────────────────────────────────────────────── */
  return (
    <div className="fixed inset-0 bg-[#0c0c0e] flex flex-col overflow-hidden select-none">
      {/* ── Top Bar: Back button only ───────────────────────────────────────── */}
      <div className="shrink-0 flex items-center px-4 h-[52px] z-40">
        <Link
          href="/"
          className="w-10 h-10 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          aria-label="Back to home"
          title="Back to Home"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
      </div>

      {/* ── Main Book Reader Area ───────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center overflow-hidden relative px-2 sm:px-6">
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-[#0c0c0e]">
            <LoadingSpinner size="xl" color="#86f5f6" trackColor="#27272a" />
            <div className="text-center space-y-1 animate-pulse">
              <h3 className="text-xs font-bold font-mono tracking-widest uppercase text-white">
                COGNIZIUM 26 • ARENA SYSTEM
              </h3>
              <p className="text-[11px] text-zinc-500 font-mono">
                Opening Interactive 3D Brochure...
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {!isLoading && loadError && (
          <div className="flex flex-col items-center gap-4 text-center px-6 z-30 max-w-md">
            <p className="text-white/60 text-sm">{loadError}</p>
            <a
              href="/brochure.pdf"
              download
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-black font-bold text-sm hover:bg-white/90 transition-all"
            >
              <Download className="w-4 h-4" /> Download PDF
            </a>
          </div>
        )}

        {/* Floating Left Page-Turn Button */}
        {!isLoading && !loadError && (
          <button
            onClick={goToPrev}
            disabled={isAtFirstPage}
            aria-label="Previous Page"
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-black/60 border border-white/10 hover:border-[#86f5f6]/50 backdrop-blur-md flex items-center justify-center text-white/75 hover:text-[#86f5f6] hover:scale-110 active:scale-95 transition-all shadow-2xl disabled:opacity-0 disabled:pointer-events-none group"
          >
            <ChevronLeft className="w-6 h-6 group-hover:-translate-x-0.5 transition-transform" />
          </button>
        )}

        {/* Floating Right Page-Turn Button */}
        {!isLoading && !loadError && (
          <button
            onClick={goToNext}
            disabled={isAtLastPage}
            aria-label="Next Page"
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-black/60 border border-white/10 hover:border-[#86f5f6]/50 backdrop-blur-md flex items-center justify-center text-white/75 hover:text-[#86f5f6] hover:scale-110 active:scale-95 transition-all shadow-2xl disabled:opacity-0 disabled:pointer-events-none group"
          >
            <ChevronRight className="w-6 h-6 group-hover:translate-x-0.5 transition-transform" />
          </button>
        )}

        {/* 3D FlipBook Rendering Container */}
        {!isLoading && !loadError && pages.length > 0 && (
          <div
            className="transition-transform duration-300 ease-out flex items-center justify-center"
            style={{
              transform: `scale(${scale})`,
              transformOrigin: "center center",
            }}
          >
            <div className="relative p-2 rounded-2xl shadow-[0_30px_90px_rgba(0,0,0,0.95)]">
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
                flippingTime={800}
                usePortrait={isMobile}
                startZIndex={0}
                autoSize={true}
                maxShadowOpacity={0.8}
                showCover={true}
                mobileScrollSupport={true}
                onFlip={onFlip}
                className="magazine-flipbook"
                style={{ margin: "0 auto" }}
                clickEventForward={true}
                useMouseEvents={true}
                swipeDistance={25}
                showPageCorners={true}
                disableFlipByClick={false}
              >
                {/* Real Book Pages: Child 0 is Cover Page */}
                {pages.map((dataUrl, i) => (
                  <PageWrapper
                    key={`brochure_page_${i + 1}`}
                    dataUrl={dataUrl}
                    pageNum={i + 1}
                    totalPages={numPages}
                    width={dims.width}
                    height={dims.height}
                    isCover={i === 0}
                  />
                ))}
              </HTMLFlipBook>
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom Floating Toolbar ──────────────────────────────────────────── */}
      {!isLoading && !loadError && (
        <div className="shrink-0 flex items-center justify-center pb-5 pt-2 z-40">
          <div className="flex items-center gap-1 sm:gap-1.5 px-4 py-2.5 rounded-full bg-[#18181c]/90 border border-white/[0.1] backdrop-blur-xl shadow-[0_15px_35px_rgba(0,0,0,0.8)] text-white/80">
            {/* Previous Page */}
            <ToolBtn
              onClick={goToPrev}
              disabled={isAtFirstPage}
              label="Previous Page (←)"
            >
              <ChevronLeft className="w-4 h-4" />
            </ToolBtn>

            {/* Page Indicator */}
            <span className="px-3.5 text-white/90 text-xs font-mono min-w-[140px] text-center font-bold select-none tracking-wide">
              {getPageIndicatorText()}
            </span>

            {/* Next Page */}
            <ToolBtn
              onClick={goToNext}
              disabled={isAtLastPage}
              label="Next Page (→)"
            >
              <ChevronRight className="w-4 h-4" />
            </ToolBtn>

            <Divider />

            {/* Zoom Out */}
            <ToolBtn onClick={zoomOut} disabled={scale <= 0.5} label="Zoom Out (-)">
              <ZoomOut className="w-4 h-4" />
            </ToolBtn>

            {/* Zoom In */}
            <ToolBtn onClick={zoomIn} disabled={scale >= 2.0} label="Zoom In (+)">
              <ZoomIn className="w-4 h-4" />
            </ToolBtn>

            <Divider />

            {/* Fullscreen in New Tab */}
            <a
              href="/brochure.pdf"
              target="_blank"
              rel="noopener noreferrer"
              title="Open Raw PDF in Fullscreen"
              className="w-8 h-8 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-all"
            >
              <Maximize2 className="w-4 h-4" />
            </a>

            {/* Download */}
            <a
              href="/brochure.pdf"
              download
              title="Download Brochure PDF"
              className="w-8 h-8 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-all"
            >
              <Download className="w-4 h-4" />
            </a>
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
      className="w-8 h-8 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all disabled:opacity-20 disabled:pointer-events-none"
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="w-px h-4 bg-white/10 mx-1.5" />;
}
