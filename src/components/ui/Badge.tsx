"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { forwardRef } from "react";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info" | "portal";
  portal?: "admin" | "judge" | "prize" | "invigilator" | "announce" | "media";
}

const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", portal, ...props }, ref) => {
    const portalColors: Record<string, string> = {
      admin: "bg-amber-500/10 text-amber-300 border-amber-500/20",
      judge: "bg-indigo-500/10 text-indigo-300 border-indigo-500/20",
      prize: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
      invigilator: "bg-rose-500/10 text-rose-300 border-rose-500/20",
      announce: "bg-cyan-500/10 text-cyan-300 border-cyan-500/20",
    };

    const portalBadge: Record<string, string> = {
      admin: "bg-amber-500/10 text-amber-300 border-amber-500/20",
      judge: "bg-indigo-500/10 text-indigo-300 border-indigo-500/20",
      prize: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
      invigilator: "bg-rose-500/10 text-rose-300 border-rose-500/20",
      announce: "bg-cyan-500/10 text-cyan-300 border-cyan-500/20",
      media: "bg-indigo-500/10 text-indigo-300 border-indigo-500/20",
    };

    const variants: Record<string, string> = {
      default: "bg-zinc-800 text-zinc-200 border border-zinc-700",
      secondary: "bg-zinc-700 text-zinc-300 border border-zinc-600",
      destructive: "bg-rose-500/10 text-rose-300 border border-rose-500/20",
      outline: "border border-zinc-700 bg-transparent text-zinc-300",
      success: "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20",
      warning: "bg-amber-500/10 text-amber-300 border border-amber-500/20",
      info: "bg-cyan-500/10 text-cyan-300 border border-cyan-500/20",
    };

    const variantClass = portal ? portalBadge[portal] : variants[variant];

    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider font-mono",
          variantClass,
          className
        )}
        {...props}
      />
    );
  }
);

Badge.displayName = "Badge";

export { Badge };
