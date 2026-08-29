"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertTriangle, AlertCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DarkToastProps {
  message?: string | null;
  type?: "success" | "warning" | "error" | "info";
  chestNumber?: string;
  onUndo?: () => void;
  undoLabel?: string;
  className?: string;
  duration?: number;
  onClose?: () => void;
}

export function DarkToast({
  message,
  type = "success",
  chestNumber,
  onUndo,
  undoLabel = "Undo",
  className,
  duration = 3000,
  onClose,
}: DarkToastProps) {
  useEffect(() => {
    if (!message || !onClose) return;

    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  return (
    <AnimatePresence>
      {message && (
        <div className="fixed inset-x-0 bottom-12 z-[99999] flex justify-center pointer-events-none px-4">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className={cn(
              "bg-black/90 border border-zinc-800 rounded-2xl shadow-2xl pointer-events-auto",
              "px-6 py-3.5 flex items-center justify-center gap-3.5 max-w-md w-full sm:w-auto",
              "backdrop-blur-md font-sans",
              className
            )}
          >
            <div className="shrink-0">
              {type === "success" && <CheckCircle2 className="w-4 h-4 text-[#86f5f6]" />}
              {type === "warning" && <AlertTriangle className="w-4 h-4 text-amber-400" />}
              {type === "error" && <AlertCircle className="w-4 h-4 text-rose-400" />}
              {type === "info" && <Info className="w-4 h-4 text-[#86f5f6]" />}
            </div>

            <div className="flex-1 flex items-center justify-center gap-2">
              <span className="text-xs sm:text-sm font-extrabold bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] bg-clip-text text-transparent tracking-wide leading-tight text-center">
                {message}
              </span>

              {chestNumber && (
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[#86f5f6] shrink-0">
                  {chestNumber}
                </span>
              )}
            </div>

            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                className="ml-2 px-3 py-1 rounded-xl bg-zinc-900 text-[#86f5f6] hover:bg-zinc-800 border border-zinc-700 text-xs font-mono font-bold transition-all shadow-md shrink-0 hover:scale-105"
              >
                {undoLabel}
              </button>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export const Toaster = DarkToast;
