"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { forwardRef } from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  portal?: "admin" | "judge" | "prize" | "invigilator" | "announce";
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, portal, ...props }, ref) => {
    const portalBorder: Record<string, string> = {
      admin: "border-amber-500/30 focus:border-amber-400 focus:ring-amber-500/20",
      judge: "border-indigo-500/30 focus:border-indigo-400 focus:ring-indigo-500/20",
      prize: "border-emerald-500/30 focus:border-emerald-400 focus:ring-emerald-500/20",
      invigilator: "border-rose-500/30 focus:border-rose-400 focus:ring-rose-500/20",
      announce: "border-cyan-500/30 focus:border-cyan-400 focus:ring-cyan-500/20",
    };

    const pBorder = portal ? portalBorder[portal] : "border-zinc-700 focus:border-[#86f5f6] focus:ring-[#86f5f6]/20";

    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          "flex h-11 w-full rounded-xl border bg-zinc-950/80 px-4 py-2.5 text-zinc-100 placeholder-zinc-500 transition-all duration-200 ease-smooth focus:outline-none focus:ring-1 disabled:cursor-not-allowed disabled:opacity-50",
          pBorder,
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";

export { Input };
