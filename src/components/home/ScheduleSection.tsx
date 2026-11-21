"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Calendar, Clock, MapPin, ArrowRight } from "lucide-react";
import LineMaskSplit from "@/components/ui/LineMaskSplit";
import { FestizeScheduleItem, FestizeApiResponse, FestizeScheduleResponse } from "@/lib/festize";
import { cn } from "@/lib/utils";

interface ScheduleSectionProps {
  prefersReducedMotion?: boolean | null;
}

export function ScheduleSection({ prefersReducedMotion = false }: ScheduleSectionProps) {
  const [events, setEvents] = useState<FestizeScheduleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function loadSchedule() {
      try {
        const res = await fetch("/api/festize/schedule");
        if (res.ok) {
          const json: FestizeApiResponse<FestizeScheduleResponse> = await res.json();
          if (mounted && json.success && Array.isArray(json.data?.items)) {
            setEvents(json.data.items);
            setIsLoading(false);
            return;
          }
        }
        if (mounted) {
          setEvents([]);
          setIsLoading(false);
        }
      } catch {
        if (mounted) {
          setEvents([]);
          setIsLoading(false);
        }
      }
    }
    loadSchedule();
    return () => {
      mounted = false;
    };
  }, []);

  const formatIST = (startTimeStr: string) => {
    try {
      const d = new Date(startTimeStr.replace(" ", "T"));
      return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(d);
    } catch {
      return startTimeStr;
    }
  };

  return (
    <motion.section
      id="schedule"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      viewport={{ once: true, margin: "0px" }}
      className="relative z-10 py-10 sm:py-16 lg:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.08] bg-black/60 scroll-mt-24 sm:scroll-mt-28"
      aria-labelledby="schedule-heading"
    >
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-6 sm:mb-10 lg:mb-14">
        <div className="text-left space-y-2 max-w-3xl">
          <span className="text-xs font-mono font-bold tracking-widest text-[var(--cognizium-gradient-start)] uppercase block">
            FESTIVAL RUNTIME
          </span>
          <LineMaskSplit
            id="schedule-heading"
            as="h2"
            splitMode="lines"
            className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight font-sans"
            segments={[
              { text: "Live Stage ", className: "text-white" },
              { text: "Schedule", gradient: "morph" },
            ]}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
          <p className="text-zinc-400 text-sm sm:text-base font-light max-w-2xl leading-relaxed">
            Real-time performance programming and track schedules across all 4 Main Stages and Spiral Off-Stages.
          </p>
        </div>

        {/* Desktop Header CTA */}
        <div className="hidden md:block shrink-0">
          <Link
            href="/schedule"
            className="group relative overflow-hidden inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-extrabold text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all hover:scale-105 shadow-md"
          >
            <span>Explore Full Schedule</span>
            <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>

      {/* Main Content */}
      {!isLoading && events.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {events.slice(0, 3).map((event, idx) => (
            <motion.div
              key={event.id || idx}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.5, delay: 0.08 * (idx + 1), ease: "easeOut" }
              }
              viewport={{ once: true, margin: "0px" }}
              className="p-4 sm:p-6 lg:p-8 rounded-xl sm:rounded-2xl lg:rounded-3xl bg-zinc-950/80 border border-white/[0.08] hover:border-[var(--cognizium-gradient-start)]/40 transition-all duration-300 space-y-3 sm:space-y-6 group flex flex-col justify-between relative overflow-hidden shadow-xl hover:-translate-y-1"
            >
              <div className="space-y-2 sm:space-y-4 relative z-10">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[0.6875rem] font-mono font-bold px-2.5 py-1 rounded-lg bg-[var(--cognizium-gradient-start)]/10 text-[var(--cognizium-gradient-start)] border border-[var(--cognizium-gradient-start)]/25">
                    {event.category?.name || "Competition"}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-zinc-500" />
                    {formatIST(event.startTime)} IST
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-white group-hover:text-[var(--cognizium-gradient-start)] transition-colors uppercase tracking-tight line-clamp-2">
                  {event.name}
                </h3>

                <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
                  <MapPin className="w-3.5 h-3.5 text-[var(--cognizium-gradient-start)] shrink-0" />
                  <span className="font-bold">{event.stage?.name || "Stage"}</span>
                  <span className="text-zinc-500">•</span>
                  <span className="text-zinc-400">{event.duration} min</span>
                </div>
              </div>

              <div className="pt-2.5 sm:pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-400 relative z-10">
                <span className="text-zinc-500 uppercase tracking-wider">Scheduled Event</span>
                <Link
                  href="/schedule"
                  className="flex items-center gap-1.5 font-bold uppercase tracking-widest text-[var(--cognizium-gradient-start)] group-hover:underline underline-offset-4"
                >
                  Timeline
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        /* Graceful Empty State */
        <div className="w-[92%] sm:w-full max-w-[580px] mx-auto p-4 sm:p-8 rounded-2xl bg-zinc-950/90 border border-white/[0.08] text-center space-y-3.5 sm:space-y-5 relative overflow-hidden shadow-2xl font-sans">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mx-auto text-[var(--cognizium-gradient-start)] shadow-inner">
            <Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cognizium-gradient-start)]" />
          </div>

          <div className="space-y-1.5 sm:space-y-2 max-w-lg mx-auto">
            <span className="text-[0.6875rem] font-mono font-bold uppercase tracking-widest text-[var(--cognizium-gradient-start)] block">
              Official Festival Schedule • Zarrah Horizon
            </span>
            <h3 className="text-xl sm:text-3xl font-black text-white tracking-tight">
              Stage Schedules In Preparation
            </h3>
            <p className="text-xs sm:text-base text-zinc-300 font-medium leading-relaxed font-sans">
              Stage schedules and performance slots are being coordinated with stage management desks. Verified day-wise timelines will be available here once published.
            </p>
          </div>

          <div className="pt-1.5 sm:pt-2">
            <Link
              href="/schedule"
              className="group relative overflow-hidden inline-flex items-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-xl font-extrabold text-xs sm:text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all hover:scale-105 shadow-lg"
            >
              <span>Explore Full Schedule</span>
              <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      )}

      {/* Mobile-Only CTA at bottom of section (Only rendered when items are populated to avoid duplicate in empty state) */}
      {!isLoading && events.length > 0 && (
        <div className="md:hidden w-full pt-6 flex justify-center">
          <Link
            href="/schedule"
            className="group relative overflow-hidden inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-extrabold text-sm bg-[image:var(--cognizium-gradient-linear)] text-black hover:opacity-95 transition-all w-full sm:w-auto shadow-md"
          >
            <span>Explore Full Schedule</span>
            <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      )}
    </motion.section>
  );
}
