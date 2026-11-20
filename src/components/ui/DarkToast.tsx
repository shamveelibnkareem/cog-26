"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertTriangle, AlertCircle, Info, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DarkToastProps {
  message?: string | null;
  type?: "success" | "warning" | "error" | "info";
  portal?: "admin" | "judge" | "prize" | "invigilator" | "announce";
  chestNumber?: string;
  onUndo?: () => void;
  undoLabel?: string;
  className?: string;
  duration?: number;
  onClose?: () => void;
}

const portalIconColor: Record<string, string> = {
  admin: "text-amber-400",
  judge: "text-indigo-400",
  prize: "text-emerald-400",
  invigilator: "text-rose-400",
  announce: "text-cyan-400",
};

export function DarkToast({
  message,
  type = "success",
  portal,
  chestNumber,
  onUndo,
  undoLabel = "Undo",
  className,
  duration = 3500,
  onClose,
}: DarkToastProps) {
  useEffect(() => {
    if (!message || !onClose) return;

    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  const getIcon = () => {
    switch (type) {
      case "success": return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
      case "warning": return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case "error": return <AlertCircle className="w-4 h-4 text-rose-400" />;
      case "info": return <Info className="w-4 h-4 text-[#B4D3D9]" />;
      default: return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
    }
  };

  const portalGlow = portal ? {
    admin: "shadow-glow-amber border-amber-500/30",
    judge: "shadow-glow-indigo border-indigo-500/30",
    prize: "shadow-glow-emerald border-emerald-500/30",
    invigilator: "shadow-glow-rose border-rose-500/30",
    announce: "shadow-glow-cyan border-cyan-500/30",
  }[portal] : "shadow-card";

  return (
    <AnimatePresence>
      {message && (
        <div className="fixed inset-x-0 bottom-6 z-[99999] flex justify-center pointer-events-none px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className={cn(
              "bg-black/95 border border-white/[0.08] rounded-2xl shadow-2xl pointer-events-auto",
              "px-6 py-4 flex items-center justify-between gap-4 max-w-md w-full sm:w-auto",
              "backdrop-blur-xl font-sans",
              portalGlow,
              className
            )}
          >
            <div className="shrink-0">
              {getIcon()}
            </div>

            <div className="flex-1 min-w-0">
              <span className="text-sm sm:text-base font-bold bg-gradient-to-r from-[#B4D3D9] to-[#9B8EC7] bg-clip-text text-transparent tracking-wide leading-tight">
                {message}
              </span>
              {chestNumber && (
                <span className="mt-1 inline-flex items-center gap-1 font-mono text-[0.625rem] font-bold px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.06] text-[#B4D3D9]">
                  Chest: {chestNumber}
                </span>
              )}
            </div>

            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                className="ml-2 px-3 py-1.5 rounded-xl bg-zinc-900 text-[#B4D3D9] hover:bg-zinc-800 border border-zinc-700 text-xs font-mono font-bold transition-all shadow-md shrink-0"
              >
                <RefreshCw className="w-3 h-3 mr-1" />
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
