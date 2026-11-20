"use client";

import { useState, useMemo, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { X, Printer, Search, CreditCard, QrCode, Download, Loader2 } from "lucide-react";
import JSZip from "jszip";
import html2canvas from "html2canvas";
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
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  const [downloadingCardId, setDownloadingCardId] = useState<string | null>(null);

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

  const handleExportZip = async () => {
    if (filteredCards.length === 0 || isExportingZip) return;
    setIsExportingZip(true);
    setExportProgress({ current: 0, total: filteredCards.length });

    try {
      const zip = new JSZip();
      const folder = zip.folder("cognizium-id-cards") || zip;

      // Ensure all webfonts and typography layout bounds are ready before canvas capture
      if (typeof document !== "undefined" && document.fonts) {
        await document.fonts.ready;
      }

      for (let i = 0; i < filteredCards.length; i++) {
        const card = filteredCards[i];
        setExportProgress({ current: i + 1, total: filteredCards.length });

        const cardEl = document.getElementById(`id-card-${card.id}`);
        if (!cardEl) continue;

        const canvas = await html2canvas(cardEl, {
          scale: 3,
          useCORS: true,
          allowTaint: true,
          backgroundColor: "#0d0f12",
          logging: false,
          imageTimeout: 6000,
          scrollX: 0,
          scrollY: 0,
          windowWidth: document.documentElement.offsetWidth || 1440,
          windowHeight: document.documentElement.offsetHeight || 900,
          ignoreElements: (element) => element.classList.contains("no-print"),
        });

        const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
        const base64Data = dataUrl.split(",")[1];
        if (!base64Data) continue;

        const safeChest = (card.chestNumber || `CAND_${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
        const safeName = (card.name || "Candidate").replace(/[^a-zA-Z0-9_-]/g, "_");
        const filename = `${safeChest}_${safeName}.jpg`;

        folder.file(filename, base64Data, { base64: true });
      }

      const content = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 },
      });

      const downloadUrl = URL.createObjectURL(content);
      const link = document.createElement("a");
      const sectionTag = selectedSection !== "ALL" ? `-${selectedSection.toLowerCase()}` : "";
      const teamTag = selectedTeam !== "ALL" ? `-${selectedTeam.toLowerCase().replace(/[^a-z0-9]/g, "")}` : "";
      link.href = downloadUrl;
      link.download = `cognizium-id-cards${sectionTag}${teamTag}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    } catch (err: any) {
      console.error("Failed to export ID cards to ZIP:", err);
      alert(`Export failed: ${err?.message || "Unknown error"}`);
    } finally {
      setIsExportingZip(false);
      setExportProgress(null);
    }
  };

  const handleDownloadSingleCard = async (card: IdCardData) => {
    if (downloadingCardId || isExportingZip) return;
    setDownloadingCardId(card.id);
    try {
      const cardEl = document.getElementById(`id-card-${card.id}`);
      if (!cardEl) return;

      // Ensure all webfonts are fully loaded and rasterized
      if (typeof document !== "undefined" && document.fonts) {
        await document.fonts.ready;
      }

      const canvas = await html2canvas(cardEl, {
        scale: 3,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#0d0f12",
        logging: false,
        imageTimeout: 6000,
        scrollX: 0,
        scrollY: 0,
        windowWidth: document.documentElement.offsetWidth || 1440,
        windowHeight: document.documentElement.offsetHeight || 900,
        ignoreElements: (element) => element.classList.contains("no-print"),
      });

      const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
      const link = document.createElement("a");
      const safeChest = (card.chestNumber || "CAND").replace(/[^a-zA-Z0-9_-]/g, "_");
      const safeName = (card.name || "Candidate").replace(/[^a-zA-Z0-9_-]/g, "_");
      link.href = dataUrl;
      link.download = `${safeChest}_${safeName}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      console.error("Error downloading single card:", err);
    } finally {
      setDownloadingCardId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col overflow-hidden">
      {/* Print CSS Stylesheet */}
      <style>{`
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

          <div className="flex items-center gap-2.5 w-full md:w-auto justify-between md:justify-end flex-wrap">
            {/* Export all filtered cards as ZIP */}
            <button
              onClick={handleExportZip}
              disabled={filteredCards.length === 0 || isExportingZip}
              className="px-5 py-2.5 rounded-xl font-extrabold text-xs bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black transition-all hover:scale-105 flex items-center gap-2 shadow-lg disabled:opacity-50 disabled:hover:scale-100 cursor-pointer"
              title="Download all filtered ID cards as high-resolution JPEG images inside a ZIP archive"
            >
              {isExportingZip ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>
                    Exporting {exportProgress ? `(${exportProgress.current}/${exportProgress.total})` : "..."}
                  </span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-black" />
                  <span>Export as ZIP ({filteredCards.length})</span>
                </>
              )}
            </button>

            {/* Print fallback button */}
            <button
              onClick={handlePrint}
              disabled={filteredCards.length === 0 || isExportingZip}
              className="px-4 py-2.5 rounded-xl font-bold text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              title="Print ID Badges via Browser Print Dialog"
            >
              <Printer className="w-4 h-4 text-zinc-400" />
              <span className="hidden sm:inline">Print</span>
            </button>

            <button
              onClick={onClose}
              disabled={isExportingZip}
              className="p-2.5 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800 transition-colors cursor-pointer"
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
                    "px-3 py-1 rounded-lg font-bold text-[0.6875rem] transition-all",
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
                    id={`id-card-${card.id}`}
                    className="group id-card-badge printable-id-card w-[278px] h-[393px] min-w-[278px] min-h-[393px] max-w-[278px] max-h-[393px] flex-shrink-0 shrink-0 bg-gradient-to-b from-[#0d0f12] via-[#08090b] to-[#0d0f12] border border-[#86f5f6]/35 rounded-[24px] p-4 flex flex-col items-center text-center relative overflow-hidden shadow-2xl font-sans select-none box-border"
                  >
                    {/* Hover Single Card Download (No Print) */}
                    <button
                      type="button"
                      onClick={() => handleDownloadSingleCard(card)}
                      disabled={downloadingCardId === card.id || isExportingZip}
                      className="no-print absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-zinc-900/90 hover:bg-[#86f5f6] text-zinc-400 hover:text-black border border-zinc-800 transition-all opacity-0 group-hover:opacity-100 cursor-pointer shadow-md z-10 disabled:opacity-50"
                      title="Download this card as high-res JPEG"
                    >
                      {downloadingCardId === card.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#86f5f6]" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* 1. TOP SECTION: Branding & Badge Credentials */}
                    <div className="w-full flex flex-col items-center shrink-0">
                      {/* Lanyard punch hole accent */}
                      <div className="w-8 h-1 rounded-full bg-zinc-800/80 mx-auto -mt-0.5 mb-1.5 opacity-60" />

                      {!imgErrorMap[card.id] ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src="/title.webp"
                          alt="Cognizium Title"
                          crossOrigin="anonymous"
                          onError={() => setImgErrorMap((prev) => ({ ...prev, [card.id]: true }))}
                          className="h-7 max-w-[125px] object-contain mx-auto"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center text-[#86f5f6] mx-auto shadow-sm">
                          <QrCode className="w-3.5 h-3.5" />
                        </div>
                      )}

                      {/* Official Pass & Zone Pill */}
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/25 text-[#86f5f6] text-[0.53125rem] font-mono font-bold tracking-[0.2em] uppercase mt-1 shrink-0">
                        <span>OFFICIAL PASS</span>
                        {card.section && (
                          <>
                            <span className="text-zinc-600">•</span>
                            <span>{card.section.toUpperCase()}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 2. MIDDLE SECTION: Candidate Profile & Chest Number */}
                    <div className="w-full flex flex-col items-center px-1 my-auto shrink-0 py-1">
                      {/* Candidate Name & Place - Bounding box stabilized with leading-normal, vertical padding, and no clipping */}
                      <div className="w-full flex items-center justify-center pt-1.5 pb-0.5 px-1">
                        <h3 className="font-black text-[0.875rem] text-white tracking-tight leading-normal uppercase text-center break-words max-w-full">
                          {displayNameWithPlace}
                        </h3>
                      </div>

                      {/* Team Name */}
                      <div className="text-[0.6875rem] font-mono font-extrabold text-[#f5f8a9] uppercase tracking-wider mt-0.5">
                        {card.teamName}
                      </div>

                      {/* Chest Number Credential Pill */}
                      <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-zinc-900/90 border border-zinc-700/70 text-xs font-mono mt-1.5 shadow-sm shrink-0">
                        <span className="text-zinc-400 text-[0.625rem] uppercase tracking-wider font-semibold">Chest:</span>
                        <span className="text-white font-black tracking-widest text-xs">{card.chestNumber}</span>
                      </div>
                    </div>

                    {/* 3. BOTTOM SECTION: Proportional QR Code & Scan Prompt */}
                    <div className="w-full flex flex-col items-center shrink-0 mt-auto pb-0.5">
                      <div className="bg-white p-2.5 rounded-2xl mx-auto border-2 border-[#86f5f6]/35 shadow-xl flex items-center justify-center shrink-0">
                        <QRCodeSVG
                          value={card.qrPayload}
                          size={106}
                          level="M"
                          includeMargin={false}
                        />
                      </div>

                      <div className="text-[0.5rem] font-mono text-zinc-500 uppercase tracking-widest mt-1.5">
                        Scan for Venue Check-in
                      </div>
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
