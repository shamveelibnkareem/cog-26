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
} from "lucide-react";
import { DarkToast } from "@/components/ui/DarkToast";

export interface GalleryItem {
  id: string;
  src: string;
  alt: string;
  title: string;
}

export const DEFAULT_GALLERY_IMAGES: GalleryItem[] = [
  {
    id: "1001367779",
    src: "https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=1200&q=80",
    alt: "Fine Arts & Stage Performance Showcase",
    title: "Fine Arts Studio Showcase",
  },
  {
    id: "1001367780",
    src: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1200&q=80",
    alt: "Expressive Charcoal & Canvas Art Arena",
    title: "Charcoal & Canvas Art Arena",
  },
  {
    id: "1001367781",
    src: "https://images.unsplash.com/photo-1460723237483-7a6dc9d0b212?auto=format&fit=crop&w=1200&q=80",
    alt: "Stage Performance & Cultural Auditorium",
    title: "Stage Performance Arena",
  },
  {
    id: "1001367782",
    src: "/title.webp",
    alt: "Cognizium 2026 Zarrah Horizon Title Banner",
    title: "Cognizium 2026 Title Showcase",
  },
  {
    id: "1001367783",
    src: "/hidalogo.webp",
    alt: "HIDA Official Festival Emblem",
    title: "HIDA Official Emblem",
  },
  {
    id: "1001367784",
    src: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80",
    alt: "Open Air Amphitheatre Competitions",
    title: "Open Air Amphitheatre",
  },
  {
    id: "1001367785",
    src: "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1200&q=80",
    alt: "Calligraphy & Graphic Design Studio",
    title: "Calligraphy Studio",
  },
  {
    id: "1001367786",
    src: "https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?auto=format&fit=crop&w=1200&q=80",
    alt: "Official Trophy & Award Distribution Ceremony",
    title: "Official Award Ceremony",
  },
  {
    id: "1001367787",
    src: "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80",
    alt: "Sahityotsav Grand Inauguration Gathering",
    title: "Grand Inauguration Gathering",
  },
];

interface GalleryLightboxProps {
  images?: GalleryItem[];
}

export function GalleryLightbox({ images = DEFAULT_GALLERY_IMAGES }: GalleryLightboxProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const lightboxContainerRef = useRef<HTMLDivElement>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeImage = selectedIndex !== null ? images[selectedIndex] : null;

  useEffect(() => {
    setMounted(true);
  }, []);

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
    if (selectedIndex === null) return;
    setSelectedIndex((prev) => (prev === null || prev === 0 ? images.length - 1 : prev - 1));
  }, [selectedIndex, images.length]);

  const handleNext = useCallback(() => {
    if (selectedIndex === null) return;
    setSelectedIndex((prev) => (prev === null || prev === images.length - 1 ? 0 : prev + 1));
  }, [selectedIndex, images.length]);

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
      link.download = `${item.id || item.title.toLowerCase().replace(/[^a-z0-9]/g, "-")}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      triggerToast(`✓ Downloaded image ${item.id}`);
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
      text: `Check out photo #${item.id} on Cognizium 2026 Zarrah Horizon!`,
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
        await navigator.clipboard.writeText(window.location.href);
        setIsCopied(true);
        triggerToast("✓ Link copied to clipboard!");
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

      {/* 3-Column Clean Gallery Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {images.map((item, idx) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: idx * 0.05, ease: "easeOut" }}
            viewport={{ once: true, margin: "0px" }}
            onClick={() => setSelectedIndex(idx)}
            className="group relative h-64 rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800/80 hover:border-zinc-500 cursor-pointer transition-all duration-300 shadow-md transform-gpu will-change-transform"
          >
            {/* Image Thumbnail */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.src}
              alt={item.alt}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
              loading="lazy"
            />
          </motion.div>
        ))}
      </div>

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
                className="fixed inset-0 z-[99999] w-screen h-[100dvh] bg-black/95 flex flex-col select-none overflow-hidden"
              >
                {/* Top-Right Control Buttons */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="fixed top-4 right-4 sm:top-6 sm:right-6 z-[100000] flex items-center gap-1 pointer-events-auto"
                >
                  {/* Expand / Fullscreen Button */}
                  <button
                    onClick={handleFullScreen}
                    className="w-10 h-10 bg-transparent text-zinc-400 hover:text-white hover:bg-white/10 rounded-md flex items-center justify-center transition-colors"
                    title="Fullscreen Mode"
                  >
                    <Maximize2 className="w-5 h-5" />
                  </button>

                  {/* Close (X) Button */}
                  <button
                    onClick={handleClose}
                    className="w-10 h-10 bg-transparent text-zinc-400 hover:text-white hover:bg-white/10 rounded-md flex items-center justify-center transition-colors"
                    title="Close Lightbox (Esc)"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Borderless Side Navigation Arrows Fixed to Left & Right Edges */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrev();
                  }}
                  className="fixed left-2 sm:left-6 top-1/2 -translate-y-1/2 z-[100000] w-12 h-12 bg-transparent text-zinc-400 hover:text-white hover:bg-white/10 rounded-md flex items-center justify-center transition-colors pointer-events-auto"
                  title="Previous Image"
                >
                  <ChevronLeft className="w-7 h-7" />
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNext();
                  }}
                  className="fixed right-2 sm:right-6 top-1/2 -translate-y-1/2 z-[100000] w-12 h-12 bg-transparent text-zinc-400 hover:text-white hover:bg-white/10 rounded-md flex items-center justify-center transition-colors pointer-events-auto"
                  title="Next Image"
                >
                  <ChevronRight className="w-7 h-7" />
                </button>

                {/* Main Image Viewport Area with Strict Flex Containment */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 w-full min-h-0 relative flex items-center justify-center p-4 md:p-8 pointer-events-auto overflow-hidden"
                >
                  <motion.div
                    key={activeImage.id}
                    initial={{ scale: 0.96, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.96, opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="max-w-full max-h-full flex items-center justify-center relative overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeImage.src}
                      alt={activeImage.alt}
                      className="max-w-full max-h-full object-contain w-auto h-auto rounded-sm shadow-2xl"
                    />
                  </motion.div>
                </div>

                {/* Bottom Caption & Borderless Action Bar */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="shrink-0 w-full pb-6 pt-2 flex flex-col items-center justify-center pointer-events-auto z-[100000] bg-black/90"
                >
                  {/* Image ID / Caption */}
                  <div className="text-center font-mono text-xs text-zinc-400 tracking-wider mb-3">
                    {activeImage.id}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-center gap-2 sm:gap-4 flex-wrap px-4">
                    <button
                      onClick={handleFullScreen}
                      className="px-4 py-2 bg-transparent text-zinc-400 hover:text-white hover:bg-white/10 rounded-md font-mono text-xs tracking-wider uppercase flex items-center gap-2 transition-colors"
                    >
                      <Maximize2 className="w-4 h-4" />
                      <span>FULL SCREEN</span>
                    </button>

                    <button
                      onClick={() => handleDownload(activeImage)}
                      className="px-4 py-2 bg-transparent text-zinc-400 hover:text-white hover:bg-white/10 rounded-md font-mono text-xs tracking-wider uppercase flex items-center gap-2 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>DOWNLOAD</span>
                    </button>

                    <button
                      onClick={() => handleShare(activeImage)}
                      className="px-4 py-2 bg-transparent text-zinc-400 hover:text-white hover:bg-white/10 rounded-md font-mono text-xs tracking-wider uppercase flex items-center gap-2 transition-colors"
                    >
                      {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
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
