"use client";

import { useState, useMemo, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { X, Printer, Search, CreditCard, QrCode } from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";
import { Candidate, Team } from "@/lib/types";

export interface IdCardData {
  id: string;
  name: string;
  chestNumber: string;
  place: string;
  teamName: string;
  teamColor: string;
  section: string;
  qrPayload: string;
}

interface CandidateGroupLike {
  groupKey: string;
  candidateName: string;
  chestNumber: string;
  section: string;
  teamName: string;
  teamColor: string;
  candidateId?: string;
  place?: string;
}

interface CandidateIdCardsSubportalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateGroups: CandidateGroupLike[];
  candidates: Candidate[];
  teams: Team[];
  initialSearchQuery?: string;
}

export function CandidateIdCardsSubportal({
  isOpen,
  onClose,
  candidateGroups,
  candidates,
  teams,
  initialSearchQuery = "",
}: CandidateIdCardsSubportalProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [selectedSection, setSelectedSection] = useState<"ALL" | "Hizone" | "Pzone" | "Dzone">("ALL");
  const [selectedTeam, setSelectedTeam] = useState<string>("ALL");
  const [imgErrorMap, setImgErrorMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen) {
      setSearchQuery(initialSearchQuery || "");
    }
  }, [isOpen, initialSearchQuery]);

  // Consolidate candidate data across onboarded candidates and event registrations
  const allCards = useMemo(() => {
    const list: IdCardData[] = [];
    const seenMap = new Map<string, boolean>();

    // 1. Process candidate profiles from state
    candidates.forEach((cand) => {
      const key = (cand.chest_number && cand.chest_number !== "COG4011")
        ? cand.chest_number
        : `${cand.name.toLowerCase()}@${cand.team_name.toLowerCase()}`;
      
      if (seenMap.has(key)) return;
      seenMap.set(key, true);

      const teamObj = teams.find((t) => t.id === cand.team_id || t.name.toLowerCase() === cand.team_name.toLowerCase());
      const sectionLabel = cand.section || (teamObj?.zone === "HI_ZONE" ? "Hizone" : teamObj?.zone === "P_ZONE" ? "Pzone" : "Dzone");

      list.push({
        id: cand.id,
        name: cand.name,
        chestNumber: cand.chest_number || "COG4011",
        place: cand.place || "Main Campus",
        teamName: teamObj ? teamObj.name : (cand.team_name || "NABLAX"),
        teamColor: teamObj ? (teamObj.color_hex || "#86f5f6") : (cand.team_color || "#86f5f6"),
        section: sectionLabel,
        qrPayload: cand.chest_number || cand.qr_hash || cand.id,
      });
    });

    // 2. Process candidate groups from event registrations
    candidateGroups.forEach((group) => {
      const key = (group.chestNumber && group.chestNumber !== "COG4011")
        ? group.chestNumber
        : `${group.candidateName.toLowerCase()}@${group.teamName.toLowerCase()}`;

      if (seenMap.has(key)) return;
      seenMap.set(key, true);

      const teamObj = teams.find((t) => t.name.toLowerCase() === group.teamName.toLowerCase());
      list.push({
        id: group.candidateId || group.groupKey,
        name: group.candidateName,
        chestNumber: group.chestNumber || "COG4011",
        place: group.place || "Main Campus",
        teamName: group.teamName,
        teamColor: group.teamColor,
        section: group.section || "Hizone",
        qrPayload: group.chestNumber || group.candidateId || group.groupKey,
      });
    });

    return list;
  }, [candidates, candidateGroups, teams]);

  // Filtered Cards
  const filteredCards = useMemo(() => {
    return allCards.filter((card) => {
      const matchesSearch =
        searchQuery.trim() === "" ||
        card.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        card.chestNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        card.teamName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        card.place.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesSection = selectedSection === "ALL" || card.section === selectedSection;
      const matchesTeam = selectedTeam === "ALL" || card.teamName.toLowerCase() === selectedTeam.toLowerCase();

      return matchesSearch && matchesSection && matchesTeam;
    });
  }, [allCards, searchQuery, selectedSection, selectedTeam]);

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col overflow-hidden">
      {/* Print CSS Stylesheet */}
      <style jsx global>{`
        @media print {
          body {
            background-color: black !important;
            color: white !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print, header, nav, footer, button, .dark-toast {
            display: none !important;
          }
          #id-cards-subportal-root {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            height: auto !important;
            background: black !important;
            overflow: visible !important;
            padding: 0 !important;
          }
          #printable-cards-grid {
            display: grid !important;
            grid-template-columns: repeat(2, 2.9in) !important;
            gap: 0.2in !important;
            padding: 0.2in !important;
            margin: 0 auto !important;
            width: 100% !important;
            background: black !important;
          }
          .id-card-badge {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            background-color: #0a0a0a !important;
            border: 2px solid rgba(134, 245, 246, 0.4) !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      {/* Subportal Header Bar (No Print) */}
      <div id="id-cards-subportal-root" className="flex flex-col h-full">
        <div className="p-4 sm:p-6 bg-zinc-950 border-b border-zinc-900 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0 no-print">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-1">
              <CreditCard className="w-3.5 h-3.5 text-[#86f5f6]" /> Official Event Credential Subportal
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              Candidate ID Card & Badge Generator
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5 font-mono">
              Generate, preview, and print CR-80 standard ID badges (<span className="text-[#86f5f6]">2.9 in × 4.1 in</span>) matching official QR pass specifications.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <button
              onClick={handlePrint}
              disabled={filteredCards.length === 0}
              className="px-5 py-2.5 rounded-xl font-extrabold text-xs bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 flex items-center gap-2 shadow-lg disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-black" /> Print All ID Cards ({filteredCards.length})
            </button>
            <button
              onClick={onClose}
              className="p-2.5 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Controls (No Print) */}
        <div className="p-4 bg-black border-b border-zinc-900 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 no-print font-mono text-xs">
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search candidate name, chest no, place..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-8 pr-3 py-2 text-white focus:outline-none focus:border-[#86f5f6]/50"
              />
            </div>

            {/* Section Filter */}
            <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              {(["ALL", "Hizone", "Pzone", "Dzone"] as const).map((sec) => (
                <button
                  key={sec}
                  onClick={() => setSelectedSection(sec)}
                  className={cn(
                    "px-3 py-1 rounded-lg font-bold text-[11px] transition-all",
                    selectedSection === sec
                      ? "bg-[#86f5f6] text-black"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  {sec}
                </button>
              ))}
            </div>

            {/* Team Filter */}
            <select
              value={selectedTeam}
              onChange={(e) => setSelectedTeam(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#86f5f6]/50"
            >
              <option value="ALL">All Teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <span className="text-zinc-500 text-xs shrink-0">
            Showing <strong className="text-white">{filteredCards.length}</strong> of {allCards.length} ID Badges
          </span>
        </div>

        {/* Printable ID Cards Grid Container */}
        <div className="flex-1 overflow-y-auto p-6 bg-black">
          {filteredCards.length === 0 ? (
            <div className="py-24 text-center text-zinc-500 font-mono text-sm border border-dashed border-zinc-800 rounded-3xl p-8 max-w-md mx-auto no-print">
              No candidates match the selected search or filter criteria.
            </div>
          ) : (
            <div
              id="printable-cards-grid"
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 justify-items-center"
            >
              {filteredCards.map((card) => {
                const displayNameWithPlace = formatCandidateNameWithPlace(card.name, card.place);

                return (
                  <div
                    key={card.id}
                    className="id-card-badge printable-id-card w-[2.9in] h-[4.1in] bg-[#0a0a0a] border border-[#86f5f6]/30 rounded-3xl p-5 flex flex-col justify-between items-center text-center relative overflow-hidden shadow-2xl font-sans"
                  >
                    {/* Top Branding & Candidate Header */}
                    <div className="w-full flex flex-col items-center">
                      {!imgErrorMap[card.id] ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src="/title.webp"
                          alt="Cognizium Title"
                          onError={() => setImgErrorMap((prev) => ({ ...prev, [card.id]: true }))}
                          className="h-8 max-w-[130px] object-contain mx-auto"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] mx-auto shadow-sm">
                          <QrCode className="w-4 h-4" />
                        </div>
                      )}

                      {/* Subtitle */}
                      <span className="text-[10px] font-mono font-bold tracking-[0.25em] text-[#86f5f6] uppercase block mt-1">
                        OFFICIAL QR PASS
                      </span>

                      {/* Candidate Name & Place */}
                      <h3 className="font-extrabold text-base text-white tracking-tight leading-snug px-1 mt-2 uppercase max-h-12 overflow-hidden text-ellipsis line-clamp-2">
                        {displayNameWithPlace}
                      </h3>

                      {/* Team Name */}
                      <span className="text-xs font-mono font-bold text-[#f5f8a9] uppercase tracking-wider block mt-1">
                        {card.teamName}
                      </span>

                      {/* Chest Number */}
                      <div className="text-xs font-mono text-zinc-400 mt-1">
                        Chest No: <strong className="text-white font-bold tracking-wider">{card.chestNumber}</strong>
                      </div>
                    </div>

                    {/* Central Large QR Code Container */}
                    <div className="bg-white p-3.5 rounded-3xl mx-auto my-1 border border-[#86f5f6]/30 shadow-lg flex items-center justify-center shrink-0">
                      <QRCodeSVG
                        value={card.qrPayload}
                        size={135}
                        level="H"
                        includeMargin={false}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
