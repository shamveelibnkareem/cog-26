"use client";

import { useState, useEffect, useMemo, use } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import {
  Candidate,
  CompetitionEvent,
  EventCandidate,
  getTeamThemeColor,
} from "@/lib/types";
import {
  fetchCandidates,
  fetchEvents,
  fetchRegistrations,
  fetchCandidateEnrolledEvents,
} from "@/lib/supabaseData";
import {
  User,
  QrCode,
  Calendar,
  Lock,
  ArrowRight,
  MapPin,
  Clock,
  Share2,
  ExternalLink,
  Globe,
  Instagram,
  Linkedin,
  Github,
  Twitter,
  Copy,
  Check,
  AlertCircle,
  Trophy,
  Sparkles,
} from "lucide-react";
import { formatCandidateNameWithPlace } from "@/lib/utils";
import { QRCodeSVG } from "qrcode.react";
import { calculateCandidatePrizes } from "@/lib/prizeLogic";
import { calculateEventCandidatesResults } from "@/lib/pointCalculator";

function formatRankPlacement(rank: number | string) {
  const r = Number(rank);
  if (r === 1) return "Placed 1st Prize";
  if (r === 2) return "Placed 2nd Prize";
  if (r === 3) return "Placed 3rd Prize";
  const s = ["th", "st", "nd", "rd"];
  const v = r % 100;
  const suffix = s[(v - 20) % 10] || s[v] || s[0] || "th";
  return `Placed ${r}${suffix}`;
}

interface PublicProfileProps {
  params: Promise<{ id: string }>;
}

export default function PublicCandidateProfilePage({ params }: PublicProfileProps) {
  const resolvedParams = use(params);
  const candidateIdentifier = decodeURIComponent(resolvedParams.id || "").trim();

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [allEvents, setAllEvents] = useState<CompetitionEvent[]>([]);
  const [allEventCandidates, setAllEventCandidates] = useState<EventCandidate[]>([]);

  const [toastMessage, setToastMessage] = useState<string>("");
  const [isCopied, setIsCopied] = useState<boolean>(false);

  useEffect(() => {
    async function loadCandidateProfile() {
      setIsLoading(true);
      try {
        const [cands, evts, eCands] = await Promise.all([
          fetchCandidates(),
          fetchEvents(),
          fetchRegistrations(),
        ]);
        setAllEvents(evts);
        setAllEventCandidates(eCands);

        const lowerId = candidateIdentifier.toLowerCase();
        const found = cands.find(
          (c) =>
            (c.chest_number && c.chest_number.trim().toLowerCase() === lowerId) ||
            (c.id && c.id.trim().toLowerCase() === lowerId) ||
            (c.qr_hash && c.qr_hash.trim().toLowerCase() === lowerId)
        );

        if (found) {
          setCandidate(found);
          try {
            const directRegs = await fetchCandidateEnrolledEvents(found.id, found.chest_number);
            if (directRegs && directRegs.length > 0) {
              const existingIds = new Set(eCands.map((r) => r.id));
              const extra = directRegs.filter((r) => !existingIds.has(r.id));
              setAllEventCandidates([...eCands, ...extra]);
            }
          } catch (err) {
            console.warn("Direct candidate enrolled events fetch error:", err);
          }
        } else {
          setCandidate(null);
        }
      } catch (err) {
        console.error("Failed to load public candidate profile", err);
      } finally {
        setIsLoading(false);
      }
    }

    if (candidateIdentifier) {
      loadCandidateProfile();
    }
  }, [candidateIdentifier]);

  // Enrolled events for this candidate (explicitly including both Individual and Group events)
  const candidateEvents = useMemo(() => {
    if (!candidate) return [];
    const lowerId = (candidate.id || "").trim().toLowerCase();
    const lowerChest = (candidate.chest_number || "").trim().toLowerCase();

    return allEventCandidates.filter((ec) => {
      const ecCandId = (ec.candidate_id || "").trim().toLowerCase();
      const ecChest = (ec.chest_number || "").trim().toLowerCase();
      const ecRowId = (ec.id || "").trim().toLowerCase();

      return (
        (lowerId && (ecCandId === lowerId || ecRowId === lowerId || ecChest === lowerId)) ||
        (lowerChest && (ecChest === lowerChest || ecCandId === lowerChest))
      );
    });
  }, [candidate, allEventCandidates]);

  // Accumulated points strictly from published Individual competitions
  const candidateAccumulatedPoints = useMemo(() => {
    if (!candidate) return 0;
    const eventMap = new Map(allEvents.map((e) => [e.id, e]));
    const lowerId = (candidate.id || "").trim().toLowerCase();
    const lowerChest = (candidate.chest_number || "").trim().toLowerCase();

    const candRegs = allEventCandidates.filter((r) => {
      const ecCandId = (r.candidate_id || "").trim().toLowerCase();
      const ecChest = (r.chest_number || "").trim().toLowerCase();
      const ecRowId = (r.id || "").trim().toLowerCase();

      const matchesStudent =
        (lowerId && (ecCandId === lowerId || ecRowId === lowerId || ecChest === lowerId)) ||
        (lowerChest && (ecChest === lowerChest || ecCandId === lowerChest));
      if (!matchesStudent) return false;

      const evt = eventMap.get(r.event_id);
      const isCandPub =
        (r.status || "").toLowerCase() === "published" ||
        (r.publication_status || "").toLowerCase() === "published";
      const isEvtPub =
        !evt ||
        (evt.status || "").toLowerCase() === "published" ||
        (evt.publication_status || "").toLowerCase() === "published";

      return isCandPub && isEvtPub;
    });

    if (candRegs.length > 0) {
      return candRegs.reduce((sum, r) => {
        const evt = eventMap.get(r.event_id);
        const isGroup =
          evt?.event_type === "Group" ||
          evt?.is_group_event === true ||
          (typeof evt?.group_size === "number" && evt.group_size > 1) ||
          (r as any).event_type === "Group" ||
          (r as any).is_group_event === true ||
          (r as any).isGroupEntry === true;
        if (isGroup) return sum;
        return sum + (r.points_awarded || 0);
      }, 0);
    }

    return candidate.total_points || 0;
  }, [candidate, allEventCandidates, allEvents]);

  // Accumulated prize money (INR) strictly from published results
  const candidatePrizeBreakdown = useMemo(() => {
    if (!candidate) return [];
    return calculateCandidatePrizes(
      candidate.chest_number || candidate.id,
      allEventCandidates,
      allEvents
    );
  }, [candidate, allEventCandidates, allEvents]);

  const candidateTotalPrize = useMemo(() => {
    return candidatePrizeBreakdown.reduce((sum, item) => sum + item.prizeAmount, 0);
  }, [candidatePrizeBreakdown]);

  // Native share & copy handler
  const handleShare = async () => {
    if (!candidate) return;
    const publicUrl = typeof window !== "undefined" ? window.location.href : "";
    const shareData = {
      title: `${candidate.name} | COGNIZIUM 2026 Profile`,
      text: `Check out ${candidate.name}'s official COGNIZIUM 2026 profile, competitions, and digital pass!`,
      url: publicUrl,
    };

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(publicUrl);
        setIsCopied(true);
        setToastMessage("Profile link copied to clipboard!");
        setTimeout(() => {
          setIsCopied(false);
          setToastMessage("");
        }, 3500);
        return;
      }
    } catch (_) {}

    setToastMessage("Profile link: " + publicUrl);
    setTimeout(() => setToastMessage(""), 5000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <LoadingSpinner size="lg" label="Loading Candidate Profile..." />
        </div>
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col justify-between selection:bg-[#86f5f6] selection:text-black">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-zinc-950 border border-zinc-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-black text-white tracking-tight">Candidate Not Found</h1>
              <p className="text-xs text-zinc-400 font-mono leading-relaxed">
                We couldn&apos;t find any participant matching &ldquo;{candidateIdentifier}&rdquo;. Please verify the chest number or link.
              </p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/student"
                className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs rounded-xl transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-[#86f5f6]/10 font-mono"
              >
                <Lock className="w-3.5 h-3.5 text-black" />
                <span>Student Portal</span>
              </Link>
              <Link
                href="/"
                className="w-full sm:w-auto px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-bold text-xs rounded-xl transition-all font-mono"
              >
                Back to Fest
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-[#86f5f6] selection:text-black">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 flex-1 w-full space-y-8 md:space-y-10">
        {/* Public Header Bar */}
        <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative overflow-hidden shadow-lg">
          {/* Ambient subtle light */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-[#86f5f6]/10 to-transparent rounded-bl-full pointer-events-none" />

          <div className="space-y-1 relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" /> Public Candidate Profile
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              COGNIZIUM 2026
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 relative z-10 w-full sm:w-auto justify-end">
            <button
              onClick={handleShare}
              className="min-h-[42px] px-4 py-2 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs rounded-xl transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-[#86f5f6]/10 font-mono"
              title="Share candidate profile"
            >
              {isCopied ? <Check className="w-4 h-4 text-black" /> : <Share2 className="w-4 h-4 text-black" />}
              <span>{isCopied ? "Link Copied!" : "Share Profile"}</span>
            </button>

            <Link
              href="/student"
              className="min-h-[42px] px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 active:scale-95 font-mono"
            >
              <User className="w-3.5 h-3.5 text-[#86f5f6]" />
              <span>Portal Login</span>
            </Link>
          </div>
        </div>

        {/* Side-by-Side Desktop Grid: Profile Card & Digital Pass */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
          {/* Left Column: Candidate Info Profile Card + Stats Summary */}
          <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800 relative overflow-hidden shadow-xl flex flex-col justify-between space-y-6 text-center">
            <div className="relative z-10 flex flex-col items-center space-y-4">
              {/* Profile Avatar */}
              <div className="w-20 h-20 md:w-24 md:h-24 rounded-3xl bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] flex items-center justify-center text-3xl md:text-4xl font-black text-black shadow-lg shadow-[#86f5f6]/10">
                {candidate.name.charAt(0)}
              </div>

              <div className="space-y-3 w-full">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {formatCandidateNameWithPlace(candidate.name, candidate.place)}
                </h2>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 font-mono">
                  <span
                    className="px-3 py-1 rounded-xl text-xs font-bold text-white shadow-sm"
                    style={{ backgroundColor: candidate.team_color || getTeamThemeColor(candidate.team_name) }}
                  >
                    {candidate.team_name}
                  </span>
                  <span className="px-3 py-1 rounded-xl text-xs font-bold bg-zinc-900 border border-zinc-800 text-zinc-300">
                    {candidate.section || "General"}
                  </span>
                  <span className="px-3 py-1 rounded-xl text-xs font-black bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] tracking-wider">
                    {candidate.chest_number}
                  </span>
                </div>

                {/* Candidate Bio statement if available */}
                {candidate.bio && (
                  <div className="pt-2 px-2">
                    <p className="text-xs sm:text-sm text-zinc-300 italic bg-black/40 border border-zinc-800/80 rounded-2xl px-4 py-3 max-w-md mx-auto font-sans leading-relaxed">
                      &ldquo;{candidate.bio}&rdquo;
                    </p>
                  </div>
                )}

                {/* Social media icons */}
                {(candidate.instagram_url ||
                  candidate.linkedin_url ||
                  candidate.github_url ||
                  candidate.twitter_url ||
                  candidate.portfolio_url) && (
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    {candidate.instagram_url && (
                      <a
                        href={candidate.instagram_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-9 h-9 rounded-xl bg-pink-500/10 hover:bg-pink-500/20 border border-pink-500/30 text-pink-400 flex items-center justify-center transition-all hover:scale-110 shadow-sm"
                        title="Instagram Profile"
                      >
                        <Instagram className="w-4 h-4" />
                      </a>
                    )}
                    {candidate.linkedin_url && (
                      <a
                        href={candidate.linkedin_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-9 h-9 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 flex items-center justify-center transition-all hover:scale-110 shadow-sm"
                        title="LinkedIn Profile"
                      >
                        <Linkedin className="w-4 h-4" />
                      </a>
                    )}
                    {candidate.github_url && (
                      <a
                        href={candidate.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-9 h-9 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 flex items-center justify-center transition-all hover:scale-110 shadow-sm"
                        title="GitHub Profile"
                      >
                        <Github className="w-4 h-4" />
                      </a>
                    )}
                    {candidate.twitter_url && (
                      <a
                        href={candidate.twitter_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-9 h-9 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-400 flex items-center justify-center transition-all hover:scale-110 shadow-sm"
                        title="Twitter / X Profile"
                      >
                        <Twitter className="w-4 h-4" />
                      </a>
                    )}
                    {candidate.portfolio_url && (
                      <a
                        href={candidate.portfolio_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-9 h-9 rounded-xl bg-[#86f5f6]/10 hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 text-[#86f5f6] flex items-center justify-center transition-all hover:scale-110 shadow-sm"
                        title="Website / Portfolio"
                      >
                        <Globe className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Points & Prize Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 font-mono w-full">
              <div className="bg-black/70 p-4 rounded-2xl border border-zinc-800/80 text-center flex flex-col justify-center">
                <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider block">
                  Points
                </span>
                <span className="text-2xl sm:text-3xl font-black text-[#86f5f6] leading-tight block mt-1">
                  {candidateAccumulatedPoints}{" "}
                  <span className="text-xs text-zinc-500 font-sans font-normal">pts</span>
                </span>
              </div>

              <div className="bg-black/70 p-4 rounded-2xl border border-amber-500/20 text-center flex flex-col justify-center">
                <span className="text-[10px] text-amber-400 uppercase font-bold tracking-wider block">
                  Prize Money
                </span>
                <span className="text-2xl sm:text-3xl font-black text-amber-300 leading-tight block mt-1">
                  ₹ {candidateTotalPrize.toLocaleString()}
                </span>
              </div>

              <div className="bg-black/70 p-4 rounded-2xl border border-zinc-800/80 text-center flex flex-col justify-center">
                <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider block">
                  Events
                </span>
                <span className="text-2xl sm:text-3xl font-black text-[#f5f8a9] leading-tight block mt-1">
                  {candidateEvents.length}
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Digital Gate Pass QR Code Card */}
          <div
            id="public-gate-pass"
            className="bg-zinc-950 p-6 md:p-8 rounded-3xl border-2 border-[#86f5f6]/30 text-center space-y-6 shadow-2xl shadow-[#86f5f6]/5 relative overflow-hidden flex flex-col justify-between items-center"
          >
            {/* Ambient subtle glow */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-[#86f5f6]/10 to-transparent rounded-bl-full pointer-events-none" />

            <div className="space-y-1 w-full">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-[11px] font-mono uppercase tracking-widest font-bold">
                <QrCode className="w-3.5 h-3.5 text-[#86f5f6]" /> Official QR Gate Pass
              </div>
              <h3 className="text-xl font-black text-white tracking-tight pt-1">
                COGNIZIUM 2026
              </h3>
            </div>

            {/* QR Code Container */}
            <div className="bg-white p-5 rounded-2xl mx-auto w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center border-4 border-black shadow-xl shrink-0">
              <QRCodeSVG
                value={candidate.chest_number || candidate.qr_hash || candidate.id}
                size={184}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="space-y-3 font-mono w-full">
              <div className="inline-block px-4 py-1.5 rounded-xl bg-black border border-zinc-800">
                <span className="text-xs text-zinc-400">CHEST NO: </span>
                <span className="text-base font-black text-[#86f5f6] tracking-wider">
                  {candidate.chest_number}
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-sans max-w-xs mx-auto leading-relaxed">
                Scan at venue entrance desk for instant invigilator check-in & competition verification.
              </p>

              <div className="pt-1 flex items-center justify-center gap-2">
                <button
                  onClick={handleShare}
                  className="px-4 py-2 rounded-xl bg-black hover:bg-zinc-900 border border-[#86f5f6]/40 text-[#86f5f6] text-xs font-bold flex items-center gap-2 transition-all hover:scale-105 active:scale-95 shadow-sm"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Pass</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Enrolled Events Schedule */}
        {candidateEvents.length > 0 && (
          <div className="bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-800 space-y-4 w-full shadow-lg">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <h3 className="text-sm md:text-base font-bold text-white flex items-center gap-2 font-mono">
                <Calendar className="w-4 h-4 text-[#86f5f6]" /> Enrolled Event Schedule
              </h3>
              <span className="text-xs font-mono text-zinc-400">
                {candidateEvents.length} Competitions
              </span>
            </div>

            <div className="space-y-3">
              {candidateEvents.map((se) => {
                const eventInfo = allEvents.find((e) => e.id === se.event_id) || {
                  name: "Competition Event",
                  venue: "Main Hall",
                  scheduled_time: new Date().toISOString(),
                };
                const isGroup =
                  (eventInfo as any).event_type === "Group" ||
                  Boolean((eventInfo as any).is_group_event) ||
                  ((eventInfo as any).group_size && (eventInfo as any).group_size > 1);

                const isEvtPublished =
                  ((eventInfo as any).status || "").toLowerCase() === "published" ||
                  ((eventInfo as any).publication_status || "").toLowerCase() === "published";
                const isCandPublished =
                  (se.status || "").toLowerCase() === "published" ||
                  (se.publication_status || "").toLowerCase() === "published";
                const isOfficiallyPublished = isEvtPublished || isCandPublished;
                const prizeItem = candidatePrizeBreakdown.find((p) => p.eventId === se.event_id);

                // Team performance lookup for Group / Individual events
                let effectiveRank = se.rank;
                let effectiveGrade = se.grade;
                let earnedPoints = Number(se.points_awarded) || Number(se.total_calculated_points) || 0;
                if (!earnedPoints && effectiveRank) {
                  earnedPoints = Number(se.position_points) || 0;
                }

                // If Group event, inherit team's standing if missing on this specific row
                if (isGroup) {
                  const teamRegs = allEventCandidates.filter(
                    (c) =>
                      c.event_id === se.event_id &&
                      (c.team_name || "").trim().toLowerCase() === (se.team_name || candidate?.team_name || "").trim().toLowerCase()
                  );
                  if (!effectiveRank) {
                    const withRank = teamRegs.find((r) => r.rank);
                    if (withRank) effectiveRank = withRank.rank;
                  }
                  if (!effectiveGrade) {
                    const withGrade = teamRegs.find((r) => r.grade);
                    if (withGrade) effectiveGrade = withGrade.grade;
                  }
                  if (!earnedPoints && effectiveRank) {
                    const withPoints = teamRegs.find((r) => Number(r.points_awarded) > 0);
                    if (withPoints) earnedPoints = Number(withPoints.points_awarded);
                  }
                }

                // Fallback: dynamic calculation if results are officially published but points/rank not populated
                if ((!effectiveRank || !earnedPoints) && isOfficiallyPublished) {
                  const eventCands = allEventCandidates.filter((c) => c.event_id === se.event_id);
                  if (eventCands.length > 0) {
                    const results = calculateEventCandidatesResults(
                      eventCands,
                      (eventInfo as any).participant_count || (isGroup ? 4 : 1),
                      isGroup
                    );
                    const candResult = results.find(
                      (r) =>
                        r.id === se.id ||
                        r.candidate_id === se.candidate_id ||
                        (isGroup && (r.team_name || "").trim().toLowerCase() === (se.team_name || candidate?.team_name || "").trim().toLowerCase()) ||
                        (r.chest_number && (se.chest_number || "").trim() && r.chest_number.trim().toLowerCase() === se.chest_number.trim().toLowerCase())
                    );
                    if (candResult) {
                      if (!effectiveRank && candResult.rank) effectiveRank = candResult.rank;
                      if (!effectiveGrade && candResult.grade) effectiveGrade = candResult.grade;
                      if (!earnedPoints) earnedPoints = candResult.totalPoints || candResult.positionPoints || 0;
                    }
                  }
                }

                return (
                  <div
                    key={se.id}
                    className="p-4 bg-black rounded-2xl border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs hover:border-zinc-700 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-white text-sm font-sans">{eventInfo.name}</h4>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-zinc-800/60 text-zinc-300 border-zinc-700/60">
                          {isGroup ? "Group" : "Individual"}
                        </span>
                        {se.checkin_status === "absent" ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/30">
                            ABSENT
                          </span>
                        ) : isOfficiallyPublished ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            Result Published
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                            {se.checkin_status || "PENDING"}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-zinc-400 text-[11px]">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-zinc-500" />
                          {eventInfo.venue || "Venue"}
                        </span>
                        {eventInfo.scheduled_time && (
                          <span className="flex items-center gap-1 text-zinc-500">
                            <Clock className="w-3 h-3 text-zinc-600" />
                            {new Date(eventInfo.scheduled_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </div>

                    {isOfficiallyPublished && (effectiveRank || effectiveGrade) && (
                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        <span className="font-bold text-[#f5f8a9] bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 px-2.5 py-1 rounded-lg text-xs">
                          {[
                            effectiveGrade ? `Grade ${effectiveGrade}` : null,
                            effectiveRank
                              ? `${formatRankPlacement(effectiveRank)}${earnedPoints > 0 ? (isGroup ? ` (+${earnedPoints} Team Pts)` : ` (+${earnedPoints} Pts)`) : ""}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </span>
                        {prizeItem && (
                          <span className="px-2 py-1 rounded-lg bg-amber-400/15 text-amber-300 border border-amber-400/30 font-bold text-xs">
                            ₹ {prizeItem.prizeAmount}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl bg-zinc-900/95 border border-[#86f5f6]/40 text-white text-xs font-mono shadow-2xl flex items-center gap-2.5 backdrop-blur-md animate-in fade-in slide-in-from-bottom-4">
          <Check className="w-4 h-4 text-[#86f5f6]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
