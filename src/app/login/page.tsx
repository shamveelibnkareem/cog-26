"use client";

import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import {
  Shield,
  ClipboardCheck,
  QrCode,
  Gift,
  ArrowRight,
  Lock,
  User,
  Users,
  Sparkles,
  Camera,
} from "lucide-react";

export default function LoginPage() {
  const portalRoutes = [
    {
      title: "Director & Admin Portal",
      href: "/login/admin",
      icon: Shield,
      description: "Director operations, manual result publishing & team rank management",
      badge: "Supabase Auth",
      color: "from-[#86f5f6]/20 to-[#f5f8a9]/10",
      accent: "text-[#86f5f6]",
    },
    {
      title: "Digital Judge Portal",
      href: "/login/judge",
      icon: ClipboardCheck,
      description: "Tablet score entry, criterion evaluation & live judging console",
      badge: "Official Judge",
      color: "from-[#86f5f6]/15 to-transparent",
      accent: "text-[#86f5f6]",
    },
    {
      title: "Venue Invigilator Desk",
      href: "/login/invigilator",
      icon: QrCode,
      description: "Venue check-in desk, QR pass scanner & hall attendance",
      badge: "Hall Security",
      color: "from-[#f5f8a9]/15 to-transparent",
      accent: "text-[#f5f8a9]",
    },
    {
      title: "Prize & Ceremonies Desk",
      href: "/login/prize-team",
      icon: Gift,
      description: "Physical medal claims, candidate logistics & award handovers",
      badge: "Prize Logistics",
      color: "from-[#86f5f6]/15 to-transparent",
      accent: "text-[#86f5f6]",
    },
    {
      title: "Official Media Crew",
      href: "/login/media",
      icon: Camera,
      description: "Event photo uploads, cloud media storage & festival photography coverage",
      badge: "Media Team",
      color: "from-[#86f5f6]/15 to-transparent",
      accent: "text-[#86f5f6]",
    },
  ];

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full flex flex-col items-center justify-center space-y-8">
        {/* Header */}
        <div className="text-center space-y-3 max-w-xl">
          <div className="w-12 h-12 rounded-2xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
            Official Portal Directory
          </h1>
          <p className="text-xs text-zinc-400 font-mono">
            Select your official festival role to access your dedicated security login portal.
          </p>
        </div>

        {/* 4 Distinct Portal Entry Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
          {portalRoutes.map((portal) => {
            const Icon = portal.icon;
            return (
              <Link
                key={portal.href}
                href={portal.href}
                className="group p-6 rounded-3xl border border-zinc-800 bg-zinc-950 hover:border-[#86f5f6]/40 transition-all hover:scale-[1.01] flex flex-col justify-between space-y-4 shadow-xl relative overflow-hidden"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-black border border-zinc-800 flex items-center justify-center group-hover:border-[#86f5f6]/40 transition-colors">
                      <Icon className={`w-5 h-5 ${portal.accent}`} />
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-black border border-zinc-800 text-zinc-400 group-hover:text-white transition-colors">
                      {portal.badge}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-white group-hover:text-[#86f5f6] transition-colors flex items-center gap-2">
                      {portal.title}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                      {portal.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-900 flex items-center justify-between text-xs font-mono font-bold text-[#86f5f6]">
                  <span>Proceed to Login</span>
                  <ArrowRight className="w-4 h-4 text-[#86f5f6] group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* External / Public Portals Links */}
        <div className="pt-4 border-t border-zinc-900 w-full max-w-xl text-center space-y-3">
          <span className="text-xs text-zinc-500 font-mono block">
            Public & Participant Portals:
          </span>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#86f5f6] hover:text-white px-4 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-[#86f5f6]/40 transition-all"
            >
              <User className="w-3.5 h-3.5" />
              <span>Student Pass & Certificates (/student)</span>
            </Link>

            <Link
              href="/teamleader"
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#f5f8a9] hover:text-white px-4 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-[#f5f8a9]/40 transition-all"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Team Leader Portal (/teamleader)</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}


