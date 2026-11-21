"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Download,
  Share2,
  Maximize2,
  Check,
  Camera,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { DarkToast } from "@/components/ui/DarkToast";
import {
  fetchLatestMediaAssets,
  fetchGalleryHdDriveFolderUrl,
  subscribeToMediaAssetsUpdates,
} from "@/lib/supabaseData";

export interface GalleryItem {
  id: string;
  src: string;
  alt: string;
  title: string;
  caption?: string | null;
  uploaded_by?: string | null;
  created_at?: string | null;
  source?: "supabase" | "festize";
  isFallback?: boolean;
  hd_drive_url?: string | null;
}

/**
 * Default empty array export for backward compatibility.
 * Old test images have been retired from the active rendering path.
 */
export const DEFAULT_GALLERY_IMAGES: GalleryItem[] = [];

interface GalleryLightboxProps {
  initialImages?: GalleryItem[];
  limit?: number;
  maxDisplayCount?: number;
  initialHdFolderUrl?: string | null;
}

export function GalleryLightbox({
  initialImages,
  limit = 8,
  maxDisplayCount,
  initialHdFolderUrl,
}: GalleryLightboxProps) {
  const [images, setImages] = useState<GalleryItem[]>(initialImages || []);
  const [globalHdFolderUrl, setGlobalHdFolderUrl] = useState<string | null>(initialHdFolderUrl || null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(!initialImages);
  const [error, setError] = useState<string | null>(null);
  const lightboxContainerRef = useRef<HTMLDivElement>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const displayedImages = maxDisplayCount ? images.slice(0, maxDisplayCount) : images;
  const hasMore = !isLoading && Boolean(maxDisplayCount) && images.length > (maxDisplayCount || 4);
  const activeImage = selectedIndex !== null ? displayedImages[selectedIndex] : null;

  const loadMedia = useCallback(async () => {
    try {
      setError(null);

      // Concurrently query Source A (Supabase), Source B (Festize Gallery), and Global Drive Folder URL
      const [sbResult, fzResult, folderUrlResult] = await Promise.allSettled([
        fetchLatestMediaAssets(limit),
        fetch("/api/festize/gallery").then((r) => r.json()),
        fetchGalleryHdDriveFolderUrl(),
      ]);

      if (!isMountedRef.current) return;

      if (folderUrlResult.status === "fulfilled") {
        setGlobalHdFolderUrl(folderUrlResult.value);
      }

      const combined: GalleryItem[] = [];
      const seenUrls = new Set<string>();

      // 1. Process Supabase Media Assets
      if (sbResult.status === "fulfilled" && Array.isArray(sbResult.value)) {
        sbResult.value.forEach((a) => {
          if (a.file_url && !seenUrls.has(a.file_url)) {
            seenUrls.add(a.file_url);
            const cleanCaption = a.caption?.trim() || null;
            combined.push({
              id: `sb-${a.id}`,
              src: a.file_url,
              alt: cleanCaption || "Cognizium 2026 Festival photograph",
              title: cleanCaption || "",
              caption: cleanCaption,
              uploaded_by: a.uploaded_by,
              created_at: a.created_at,
              source: "supabase",
              isFallback: false,
              hd_drive_url: a.hd_drive_url?.trim() || null,
            });
          }
        });
      }

      // 2. Process Festize Gallery Assets
      if (
        fzResult.status === "fulfilled" &&
        fzResult.value?.success &&
        Array.isArray(fzResult.value.data?.items)
      ) {
        fzResult.value.data.items.forEach((item: { url: string; alt?: string }, idx: number) => {
          if (item.url && !seenUrls.has(item.url)) {
            seenUrls.add(item.url);
            combined.push({
              id: `fz-${idx}-${item.url.slice(-16)}`,
              src: item.url,
              alt: item.alt || "Festival Photograph",
              title: item.alt || "",
              caption: item.alt?.trim() || null,
              source: "festize",
              isFallback: false,
            });
          }
        });
      }

      // If at least one source succeeded
      if (combined.length > 0) {
        setImages(combined);
      } else {
        if (sbResult.status === "rejected" && fzResult.status === "rejected") {
          setError("Unable to load festival photographs.");
        }
        setImages([]);
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      console.warn("[GalleryLightbox] Failed to load media assets:", err);
      setError("Unable to load festival photographs.");
      setImages([]);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [limit]);

  useEffect(() => {
    setMounted(true);
    if (!initialImages) {
      loadMedia();
    }

    // Subscribe to real-time media updates
    const unsubscribe = subscribeToMediaAssetsUpdates(() => {
      loadMedia();
    });

    return () => {
      unsubscribe();
    };
  }, [initialImages, loadMedia]);

  // Safe Toast Trigger with Auto-Dismiss Timer & Previous Timeout Clearance
  const triggerToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMsg(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMsg("");
    }, 3000);
  }, []);

  // Clean up toast timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const handlePrev = useCallback(() => {
    setSelectedIndex((prev) => {
      if (prev === null) return null;
      return prev === 0 ? displayedImages.length - 1 : prev - 1;
    });
  }, [displayedImages.length]);

  const handleNext = useCallback(() => {
    setSelectedIndex((prev) => {
      if (prev === null) return null;
      return prev === displayedImages.length - 1 ? 0 : prev + 1;
    });
  }, [displayedImages.length]);

  const handleClose = useCallback(() => {
    setSelectedIndex(null);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Lock background scroll when lightbox modal is open
  useEffect(() => {
    if (selectedIndex !== null) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [selectedIndex]);

  // Keyboard navigation & ESC close listeners
  useEffect(() => {
    if (selectedIndex === null) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        handleClose();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "ArrowRight") {
        handleNext();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedIndex, handleClose, handlePrev, handleNext]);

  // Download Handler
  const handleDownload = async (item: GalleryItem) => {
    try {
      const response = await fetch(item.src);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      let ext = "jpg";
      if (blob.type === "image/webp" || item.src.includes(".webp")) {
        ext = "webp";
      } else if (blob.type === "image/png" || item.src.includes(".png")) {
        ext = "png";
      }
      link.download = `${item.id || "festival-photo"}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      triggerToast(`✓ Downloaded image`);
    } catch {
      // Fallback direct link download
      const link = document.createElement("a");
      link.href = item.src;
      link.target = "_blank";
      link.download = item.id;
      link.click();
      triggerToast(`✓ Opening image download link...`);
    }
  };

  // Share Handler
  const handleShare = async (item: GalleryItem) => {
    const shareData = {
      title: item.title,
      text: item.caption
        ? `${item.caption} • Cognizium 2026 Zarrah Horizon`
        : `Check out festival photo on Cognizium 2026!`,
      url: window.location.href,
    };

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share(shareData);
        triggerToast("✓ Shared successfully!");
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }

    // Fallback to Clipboard Copy
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(item.src);
        setIsCopied(true);
        triggerToast("✓ Image URL copied to clipboard!");
        setTimeout(() => setIsCopied(false), 2000);
      } catch {
        triggerToast("Unable to copy link.");
      }
    }
  };

  // Native Full Screen API Handler
  const handleFullScreen = () => {
    if (!lightboxContainerRef.current) return;
    if (!document.fullscreenElement) {
      lightboxContainerRef.current.requestFullscreen?.().catch((err) => {
        console.error("Error enabling fullscreen:", err);
      });
    } else {
      document.exitFullscreen?.().catch((err) => {
        console.error("Error exiting fullscreen:", err);
      });
    }
  };

  return (
    <>
      <DarkToast message={toastMsg} onClose={() => setToastMsg("")} />

      {/* 1. Loading Skeleton State: Stable dimensions matching real cards, no flashing fallback images */}
      {isLoading && (
        <div className="w-full grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-6 max-w-7xl mx-auto">
          {Array.from({ length: maxDisplayCount || 8 }).map((_, idx) => (
            <div
              key={`gallery-skeleton-${idx}`}
              className="relative aspect-video w-full h-auto rounded-2xl overflow-hidden bg-zinc-950/80 border border-zinc-900/80 animate-pulse flex items-center justify-center"
            >
              <div className="w-8 h-8 rounded-full bg-zinc-900/50 flex items-center justify-center text-zinc-800">
                <Camera className="w-4 h-4 text-zinc-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. Error State */}
      {!isLoading && error && images.length === 0 && (
        <div className="w-full py-8 sm:py-16 px-4 flex flex-col items-center justify-center text-center rounded-2xl border border-zinc-800/60 bg-zinc-950/40 max-w-xl mx-auto space-y-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500">
            <Camera className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-zinc-300">Unable to load festival photographs</p>
            <p className="text-xs text-zinc-500 max-w-xs leading-relaxed">
              Please check your connection and try refreshing the gallery.
            </p>
          </div>
          <button
            onClick={() => {
              setIsLoading(true);
              setError(null);
              loadMedia();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/60 text-xs font-mono text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 3. Empty State (Clean fresh gallery empty state) */}
      {!isLoading && !error && images.length === 0 && (
        <div className="w-full py-8 sm:py-16 px-4 flex flex-col items-center justify-center text-center rounded-2xl border border-zinc-800/60 bg-zinc-950/40 max-w-xl mx-auto space-y-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[#86f5f6]">
            <Camera className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <p className="text-sm sm:text-base font-bold text-white">Official Festival Gallery</p>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-md leading-relaxed font-light">
            The stage is set! Unforgettable highlights and performance photographs will be curated and published here live during Cognizium 2026 Zarrah Horizon.
          </p>
        </div>
      )}

      {/* 4. Resolved Dynamic Gallery Grid */}
      {!isLoading && images.length > 0 && (
        <div className="w-full grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-6 max-w-7xl mx-auto">
          {displayedImages.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: Math.min(idx * 0.03, 0.25), ease: "easeOut" }}
              onClick={() => setSelectedIndex(idx)}
              className="group relative aspect-video w-full h-auto rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800/80 hover:border-[#B4D3D9]/50 cursor-pointer transition-all duration-300 shadow-lg transform-gpu will-change-transform flex flex-col justify-end"
            >
              {/* Image with object-cover w-full h-full and hover zoom */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.src}
                alt={item.alt}
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                loading="lazy"
              />

              {/* Caption Overlay at the Bottom: Rendered strictly when non-empty */}
              {item.caption && (
                <>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent pointer-events-none transition-opacity group-hover:from-black/95" />
                  <div className="relative z-10 p-2 sm:p-4">
                    <p className="text-[0.625rem] sm:text-xs font-semibold text-white line-clamp-1 sm:line-clamp-2 leading-tight drop-shadow-md">
                      {item.caption}
                    </p>
                  </div>
                </>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* "View all" Button when more than 4 photos */}
      {hasMore && (
        <div className="pt-10 sm:pt-14 mt-4 flex justify-start w-full">
          <Link
            href="/gallery"
            className="group relative overflow-hidden inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[image:var(--cognizium-gradient-linear)] text-black font-extrabold text-xs transition-all hover:scale-[1.02] shadow-sm min-h-[44px]"
          >
            <span>View all</span>
            <ChevronRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      )}

      {/* Strict Fullscreen Lightbox Modal rendered via React Portal attached to document.body */}
      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {activeImage && selectedIndex !== null && (
              <motion.div
                ref={lightboxContainerRef}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={handleClose}
                className="fixed inset-0 z-[99999] w-full h-[100dvh] bg-black/95 flex flex-col items-center justify-center p-4 md:p-8 select-none overflow-hidden"
              >
                {/* Top-Right Control Buttons */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="fixed top-4 right-4 sm:top-6 sm:right-6 z-[100000] flex items-center gap-2 pointer-events-auto"
                >
                  {/* Expand / Fullscreen Button */}
                  <button
                    onClick={handleFullScreen}
                    className="w-10 h-10 bg-black/60 hover:bg-black/80 text-zinc-300 hover:text-white rounded-full border border-white/10 backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer shadow-lg"
                    title="Fullscreen Mode"
                  >
                    <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  {/* Close (X) Button */}
                  <button
                    onClick={handleClose}
                    className="w-10 h-10 bg-black/60 hover:bg-black/80 text-zinc-300 hover:text-white rounded-full border border-white/10 backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer shadow-lg"
                    title="Close Lightbox (Esc)"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Borderless Side Navigation Arrows Fixed to Left & Right Edges */}
                {displayedImages.length > 1 && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePrev();
                      }}
                      className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 z-[100000] w-10 h-10 sm:w-12 sm:h-12 bg-black/60 hover:bg-black/80 text-zinc-300 hover:text-white rounded-full border border-white/10 backdrop-blur-md flex items-center justify-center transition-all pointer-events-auto cursor-pointer shadow-lg"
                      title="Previous Image"
                    >
                      <ChevronLeft className="w-6 h-6 sm:w-7 sm:h-7" />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNext();
                      }}
                      className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-[100000] w-10 h-10 sm:w-12 sm:h-12 bg-black/60 hover:bg-black/80 text-zinc-300 hover:text-white rounded-full border border-white/10 backdrop-blur-md flex items-center justify-center transition-all pointer-events-auto cursor-pointer shadow-lg"
                      title="Next Image"
                    >
                      <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7" />
                    </button>
                  </>
                )}

                {/* Main Image Viewport Area with Strict Flex Containment */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex items-center justify-center max-w-full pointer-events-auto overflow-hidden"
                >
                  <motion.div
                    key={activeImage.id}
                    initial={{ scale: 0.96, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.96, opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="relative flex items-center justify-center max-w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeImage.src}
                      alt={activeImage.alt}
                      className="object-contain max-w-full max-h-[75vh] md:max-h-[85vh] w-auto h-auto rounded-xl shadow-2xl"
                    />
                  </motion.div>
                </div>

                {/* Bottom Bar: Decoupled from image height, sitting neatly with mt-4 */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mt-4 shrink-0 w-full max-w-xl flex flex-col items-center justify-center pointer-events-auto z-[100000]"
                >
                  {/* Image Caption: Rendered only if non-empty, preserving clean captionless design */}
                  {activeImage.caption && (
                    <div className="text-center px-4 mb-2">
                      <p className="text-xs sm:text-sm font-semibold text-white/90 drop-shadow">
                        {activeImage.caption}
                      </p>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex items-center justify-center gap-1.5 sm:gap-3 flex-wrap px-2">
                    <button
                      onClick={handleFullScreen}
                      className="px-3 py-1.5 sm:px-4 sm:py-2 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white rounded-lg border border-white/5 font-mono text-[0.6875rem] sm:text-xs tracking-wider uppercase flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span>FULL SCREEN</span>
                    </button>

                    <button
                      onClick={() => handleDownload(activeImage)}
                      className="px-3 py-1.5 sm:px-4 sm:py-2 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white rounded-lg border border-white/5 font-mono text-[0.6875rem] sm:text-xs tracking-wider uppercase flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span>DOWNLOAD</span>
                    </button>

                    {/* Download HD Button: Exclusively for Source A (Supabase Gallery) */}
                    {/* Festize Gallery (Source B) is strictly isolated and remains completely untouched */}
                    {activeImage.source === "supabase" && (
                      globalHdFolderUrl ? (
                        <a
                          href={globalHdFolderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 sm:px-4 sm:py-2 bg-gradient-to-r from-[#86f5f6]/10 to-[#f5f8a9]/10 hover:from-[#86f5f6]/20 hover:to-[#f5f8a9]/20 text-[#86f5f6] hover:text-[#f5f8a9] rounded-lg border border-[#86f5f6]/40 font-mono text-[0.6875rem] sm:text-xs tracking-wider uppercase flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer shadow-sm group/hd"
                          title="Open official Google Drive folder for original high-resolution downloads"
                        >
                          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#86f5f6] group-hover/hd:scale-110 transition-transform" />
                          <span className="font-bold">DOWNLOAD HD</span>
                          <ExternalLink className="w-3 h-3 text-[#86f5f6]/70 group-hover/hd:text-[#f5f8a9]" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="px-3 py-1.5 sm:px-4 sm:py-2 bg-white/[0.03] text-zinc-600 rounded-lg border border-white/5 font-mono text-[0.6875rem] sm:text-xs tracking-wider uppercase flex items-center gap-1.5 sm:gap-2 cursor-not-allowed select-none opacity-50"
                          title="High-resolution Google Drive folder link has not been published yet"
                        >
                          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-600" />
                          <span>HD UNAVAILABLE</span>
                        </button>
                      )
                    )}

                    <button
                      onClick={() => handleShare(activeImage)}
                      className="px-3 py-1.5 sm:px-4 sm:py-2 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white rounded-lg border border-white/5 font-mono text-[0.6875rem] sm:text-xs tracking-wider uppercase flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer"
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                      <span>SHARE</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
