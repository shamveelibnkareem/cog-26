"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { forwardRef } from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  portal?: "admin" | "judge" | "prize" | "invigilator" | "announce";
  hoverable?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, portal, hoverable = true, padding = "md", children, ...props }, ref) => {
    const portalCard: Record<string, string> = {
      admin: "glass-card-admin",
      judge: "glass-card-judge",
      prize: "glass-card-prize",
      invigilator: "border-rose-500/10 bg-rose-500/5",
      announce: "border-cyan-500/10 bg-cyan-500/5",
    };

    const paddingStyles: Record<string, string> = {
      none: "p-0",
      sm: "p-4",
      md: "p-6",
      lg: "p-8",
    };

    const pCard = portal ? portalCard[portal] : "glass-card";

    return (
      <div
        ref={ref}
        className={cn(
          pCard,
          "rounded-2xl",
          hoverable ? "glass-card-hover" : "",
          paddingStyles[padding],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";

interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}
const CardHeader = forwardRef<HTMLDivElement, CardHeaderProps>(({ className, children, ...props }, ref) => (
  <div ref={ref} className={cn("flex flex-col space-y-1.5", className)} {...props}>
    {children}
  </div>
));
CardHeader.displayName = "CardHeader";

interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}
const CardTitle = forwardRef<HTMLHeadingElement, CardTitleProps>(({ className, children, ...props }, ref) => (
  <h3 ref={ref} className={cn("font-bold text-white text-lg tracking-tight", className)} {...props}>
    {children}
  </h3>
));
CardTitle.displayName = "CardTitle";

interface CardDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}
const CardDescription = forwardRef<HTMLParagraphElement, CardDescriptionProps>(({ className, children, ...props }, ref) => (
  <p ref={ref} className={cn("text-zinc-400 text-sm", className)} {...props}>
    {children}
  </p>
));
CardDescription.displayName = "CardDescription";

interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {}
const CardContent = forwardRef<HTMLDivElement, CardContentProps>(({ className, children, ...props }, ref) => (
  <div ref={ref} className={cn("mt-2", className)} {...props}>
    {children}
  </div>
));
CardContent.displayName = "CardContent";

interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {}
const CardFooter = forwardRef<HTMLDivElement, CardFooterProps>(({ className, children, ...props }, ref) => (
  <div ref={ref} className={cn("mt-4 flex items-center gap-2 pt-4 border-t border-white/[0.06]", className)} {...props}>
    {children}
  </div>
));
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
