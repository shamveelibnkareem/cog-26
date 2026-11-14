"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { forwardRef } from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "portal";
  size?: "default" | "sm" | "lg" | "icon";
  portal?: "admin" | "judge" | "prize" | "invigilator" | "announce" | "media";
  asChild?: boolean;
  loading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", portal, asChild = false, loading, ...props }, ref) => {
    const Comp = asChild ? "button" : "button";

    // Portal color mapping
    const portalColors: Record<string, { bg: string; text: string; hover: string; glow: string }> = {
      admin: { bg: "bg-amber-500", text: "text-black", hover: "hover:bg-amber-400", glow: "shadow-glow-amber" },
      judge: { bg: "bg-indigo-500", text: "text-white", hover: "hover:bg-indigo-400", glow: "shadow-glow-indigo" },
      prize: { bg: "bg-emerald-500", text: "text-white", hover: "hover:bg-emerald-400", glow: "shadow-glow-emerald" },
      invigilator: { bg: "bg-rose-500", text: "text-white", hover: "hover:bg-rose-400", glow: "shadow-glow-rose" },
      announce: { bg: "bg-cyan-500", text: "text-black", hover: "hover:bg-cyan-400", glow: "shadow-glow-cyan" },
      media: { bg: "bg-indigo-500", text: "text-white", hover: "hover:bg-indigo-400", glow: "shadow-glow-indigo" },
    };

    const pColor = portal ? portalColors[portal] : null;

    const baseStyles = "relative inline-flex items-center justify-center rounded-xl font-sans font-bold text-sm transition-all duration-200 ease-smooth disabled:pointer-events-none disabled:opacity-50";

    const variants = {
      default: "bg-white text-black hover:bg-zinc-100 shadow-card",
      destructive: "bg-rose-500 text-white hover:bg-rose-600 shadow-glow-rose",
      outline: "border border-zinc-700 bg-transparent hover:bg-zinc-800 text-zinc-200",
      secondary: "bg-zinc-800 text-zinc-200 hover:bg-zinc-700",
      ghost: "hover:bg-zinc-800 text-zinc-400 hover:text-white",
      portal: pColor
        ? `${pColor.bg} ${pColor.text} ${pColor.hover} ${pColor.glow}`
        : "bg-zinc-800 text-zinc-200",
    };

    const sizes = {
      default: "h-11 px-5 py-2.5 gap-2",
      sm: "h-9 px-3.5 gap-1.5",
      lg: "h-12 px-8 gap-2.5",
      icon: "h-11 w-11 gap-0",
    };

    return (
      <Comp
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading && (
          <svg
            className="animate-spin -ml-1 mr-2 h-4 w-4 shrink-0 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
        )}
        {props.children}
      </Comp>
    );
  }
);

Button.displayName = "Button";

export { Button };
