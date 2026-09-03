"use client";

import { useState, useEffect, useRef } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { DarkToast } from "@/components/ui/DarkToast";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { CompetitionEvent, EventCandidate, Candidate } from "@/lib/types";
import {
  fetchEvents,
  fetchRegistrations,
  fetchCandidates,
  updateEventStatus,
  updateCheckinStatus,
} from "@/lib/supabaseData";
import { QrCode, Camera, CheckCircle2, UserCheck, Radio, Search, ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Html5Qrcode } from "html5-qrcode";

export default function InvigilatorPortalPage() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [candidateList, setCandidateList] = useState<EventCandidate[]>([]);
  const [allCandidates, setAllCandidates] = useState<Candidate[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [activeTab, setActiveTab] = useState<"camera" | "manual">("camera");
  const [scannerActive, setScannerActive] = useState(false);
  const [scannedHash, setScannedHash] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  // Searchable ComboBox state
  const [isComboOpen, setIsComboOpen] = useState(false);
  const [comboSearchQuery, setComboSearchQuery] = useState("");
  const comboRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const [evts, regs, cands] = await Promise.all([
        fetchEvents(),
        fetchRegistrations(),
        fetchCandidates(),
      ]);
      setEvents(evts);
      setCandidateList(regs);
      setAllCandidates(cands);
      if (evts.length > 0) setSelectedEventId(evts[0].id);
      setIsLoading(false);
    }
    loadData();
  }, []);

  // Close ComboBox when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (comboRef.current && !comboRef.current.contains(event.target as Node)) {
        setIsComboOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // HTML5 Camera QR Scanner Lifecycle Management
  useEffect(() => {
    let html5QrCode: Html5Qrcode | null = null;
    let isStopped = false;

    if (scannerActive && activeTab === "camera") {
      const timer = setTimeout(() => {
        const element = document.getElementById("invigilator-qr-reader");
        if (!element) return;

        try {
          html5QrCode = new Html5Qrcode("invigilator-qr-reader");
          html5QrCode
            .start(
              { facingMode: "environment" },
              { fps: 10, qrbox: { width: 220, height: 220 } },
              (decodedText) => {
                if (!isStopped) {
                  handleSimulateScan(decodedText);
                }
              },
              () => {}
            )
            .catch((err) => {
              console.warn("Failed to start Html5Qrcode camera scanner:", err);
            });
        } catch (err) {
          console.warn("Html5Qrcode init exception:", err);
        }
      }, 300);

      return () => {
        isStopped = true;
        clearTimeout(timer);
        if (html5QrCode) {
          if (html5QrCode.isScanning) {
            html5QrCode.stop().then(() => html5QrCode?.clear()).catch(() => {});
          } else {
            try { html5QrCode.clear(); } catch (_) {}
          }
        }
      };
    }
  }, [scannerActive, activeTab, selectedEventId]);

  const currentEvent = events.find((e) => e.id === selectedEventId) || events[0];
  const enrolledForEvent = candidateList.filter((ec) => ec.event_id === selectedEventId);

  const filteredEventsForCombo = events.filter(
    (e) =>
      e.name.toLowerCase().includes(comboSearchQuery.toLowerCase()) ||
      e.venue.toLowerCase().includes(comboSearchQuery.toLowerCase()) ||
      e.category.toLowerCase().includes(comboSearchQuery.toLowerCase())
  );

  const handleToggleEventStatus = async () => {
    if (!currentEvent) return;
    const nextStatus = currentEvent.status === "pending" ? "live" : currentEvent.status === "live" ? "completed" : "pending";

    setEvents((prev) =>
      prev.map((e) => {
        if (e.id === selectedEventId) {
          return { ...e, status: nextStatus };
        }
        return e;
      })
    );
    await updateEventStatus(selectedEventId, nextStatus);
    showToast(`Competition status updated to ${nextStatus.toUpperCase()}`);
  };

  const handleSimulateScan = async (hash: string) => {
    const trimmed = hash.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    const matched = allCandidates.find(
      (c) =>
        (c.chest_number && c.chest_number.toLowerCase() === lower) ||
        (c.qr_hash && c.qr_hash.toLowerCase() === lower) ||
        c.id === trimmed
    );

    if (matched) {
      setCandidateList((prev) =>
        prev.map((item) =>
          item.candidate_id === matched.id && item.event_id === selectedEventId
            ? {
                ...item,
                checkin_status: "checked_in",
                checked_in_at: new Date().toISOString(),
              }
            : item
        )
      );
      await updateCheckinStatus(matched.id, selectedEventId);
      setScannedHash("");
      showToast(`Verified & Checked In ${matched.name} [Chest No: ${matched.chest_number}]!`);
    } else {
      showToast(`Invalid QR Pass or no candidate found matching "${trimmed}"!`);
    }
  };

  const handleCheckInCandidate = async (candidateId: string) => {
    const cand = allCandidates.find(c => c.id === candidateId);
    setCandidateList((prev) =>
      prev.map((item) =>
        item.candidate_id === candidateId && item.event_id === selectedEventId
          ? {
              ...item,
              checkin_status: "checked_in",
              checked_in_at: new Date().toISOString(),
            }
          : item
      )
    );
    await updateCheckinStatus(candidateId, selectedEventId);
    if (cand) showToast(`Checked in ${cand.name}!`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const checkedInCount = enrolledForEvent.filter((c) => c.checkin_status === "checked_in").length;

  if (isLoading || !currentEvent) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans">
        <IsolatedOfficialHeader
          portalTitle="Venue Invigilator & QR Pass Desk"
          roleBadge="Invigilator Portal"
          badgeColor="emerald"
          icon={QrCode}
        />
        <div className="flex-1 flex items-center justify-center p-6">
          <LoadingSpinner size="lg" label="Loading Entry Desk..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
      <IsolatedOfficialHeader
        portalTitle="Venue Invigilator & QR Pass Desk"
        roleBadge="Invigilator Portal"
        badgeColor="emerald"
        icon={QrCode}
      />

      {/* Toast Notification */}
      <DarkToast message={toastMessage} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8 font-sans">
        {/* Header */}
        <div className="bg-zinc-900/50 p-6 md:p-8 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2 font-bold px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30">
              <QrCode className="w-3.5 h-3.5 text-[#86f5f6]" /> Competition Entry & Pass Verification
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Invigilator Desk
            </h1>
            <p className="text-sm text-zinc-400 mt-1 font-normal">
              Select competition, verify candidate QR digital entry passes, and update live event status.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-zinc-900 p-4 rounded-xl border border-zinc-800 shrink-0">
            <div className="text-center">
              <span className="text-xs text-zinc-400 uppercase font-bold block font-mono">Attendance Roster</span>
              <span className="text-2xl font-black font-mono text-[#86f5f6]">
                {checkedInCount} / {enrolledForEvent.length}
              </span>
            </div>
          </div>
        </div>

        {/* Competition Selection & Status Bar */}
        <div className="bg-zinc-900/50 p-6 rounded-2xl border border-zinc-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2 w-full md:w-auto relative" ref={comboRef}>
            <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 block font-mono">
              Select competition
            </label>
            
            {/* Custom Searchable ComboBox Button */}
            <div
              onClick={() => setIsComboOpen((prev) => !prev)}
              className="bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold w-full md:w-96 flex items-center justify-between cursor-pointer hover:border-[#86f5f6]/50 transition-colors"
            >
              <span className="truncate font-sans">
                {currentEvent ? `${currentEvent.name} (${currentEvent.venue})` : "Select competition..."}
              </span>
              <ChevronDown className={cn("w-4 h-4 text-zinc-400 transition-transform", isComboOpen && "rotate-180")} />
            </div>

            {/* ComboBox Dropdown Popover */}
            {isComboOpen && (
              <div className="absolute top-full left-0 mt-2 w-full md:w-96 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl z-50 overflow-hidden font-sans">
                <div className="p-2.5 border-b border-zinc-800 flex items-center gap-2 bg-zinc-900/50">
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                  <input
                    type="text"
                    placeholder="Search competition name, venue..."
                    value={comboSearchQuery}
                    onChange={(e) => setComboSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-xs text-white focus:outline-none font-mono"
                    autoFocus
                  />
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-zinc-900 font-sans">
                  {filteredEventsForCombo.length === 0 ? (
                    <div className="p-3 text-xs text-zinc-500 text-center font-mono">No competitions found</div>
                  ) : (
                    filteredEventsForCombo.map((evt) => {
                      const isSelected = evt.id === selectedEventId;
                      return (
                        <div
                          key={evt.id}
                          onClick={() => {
                            setSelectedEventId(evt.id);
                            setIsComboOpen(false);
                            setComboSearchQuery("");
                          }}
                          className={cn(
                            "px-4 py-2.5 text-xs flex items-center justify-between cursor-pointer hover:bg-zinc-900 transition-colors",
                            isSelected && "bg-[#86f5f6]/10 text-[#86f5f6]"
                          )}
                        >
                          <div>
                            <span className="font-bold block text-white">{evt.name}</span>
                            <span className="text-[10px] text-zinc-400 font-mono">{evt.category} • {evt.venue}</span>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#86f5f6]" />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
            <div className="text-left">
              <span className="text-[10px] text-zinc-400 font-mono font-bold uppercase tracking-wider block">Status</span>
              <span className="text-sm font-bold text-white flex items-center gap-1.5 font-mono">
                <Radio className="w-4 h-4 text-[#86f5f6] animate-pulse" />
                {currentEvent.status.toUpperCase()}
              </span>
            </div>

            <button
              onClick={handleToggleEventStatus}
              className="px-4 py-2.5 rounded-xl font-extrabold text-xs bg-black text-[#86f5f6] border border-[#86f5f6]/60 hover:bg-[#86f5f6]/10 hover:border-[#86f5f6] hover:text-white transition-all cursor-pointer shadow-sm"
            >
              Toggle Status ({currentEvent.status === "pending" ? "Set Live" : currentEvent.status === "live" ? "Set Completed" : "Reset Pending"})
            </button>
          </div>
        </div>

        {/* Camera / Manual Check-In Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Scanner Console (Left Column) */}
          <div className="lg:col-span-5 bg-zinc-900/50 p-6 rounded-2xl border border-zinc-800 space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#86f5f6]" /> Digital Pass Verification
              </h3>

              <div className="flex gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  onClick={() => setActiveTab("camera")}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                    activeTab === "camera"
                      ? "bg-black text-[#86f5f6] border border-[#86f5f6]/50 shadow-sm"
                      : "text-zinc-400 hover:text-white border border-transparent"
                  )}
                >
                  Camera
                </button>
                <button
                  onClick={() => setActiveTab("manual")}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                    activeTab === "manual"
                      ? "bg-black text-[#86f5f6] border border-[#86f5f6]/50 shadow-sm"
                      : "text-zinc-400 hover:text-white border border-transparent"
                  )}
                >
                  Manual
                </button>
              </div>
            </div>

            {/* Camera Viewfinder with html5-qrcode Integration */}
            {activeTab === "camera" && (
              <div className="space-y-4 text-center">
                <div className="relative aspect-square max-w-xs mx-auto bg-black rounded-2xl border-2 border-dashed border-[#86f5f6]/40 flex flex-col items-center justify-center p-2 overflow-hidden">
                  {scannerActive ? (
                    <div className="w-full h-full relative overflow-hidden rounded-xl">
                      <div id="invigilator-qr-reader" className="w-full h-full" />
                    </div>
                  ) : (
                    <div className="space-y-3 p-6 text-center">
                      <Camera className="w-16 h-16 text-zinc-600 mx-auto" />
                      <p className="text-xs text-zinc-400 max-w-xs">
                        Click below to activate device webcam and scan candidate QR pass codes.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setScannerActive((prev) => !prev)}
                  className={cn(
                    "w-full py-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer shadow-sm",
                    scannerActive
                      ? "bg-black text-rose-400 border border-rose-500/60 hover:bg-rose-500/10 hover:border-rose-500"
                      : "bg-black text-[#86f5f6] border border-[#86f5f6]/60 hover:bg-[#86f5f6]/10 hover:border-[#86f5f6] hover:text-white"
                  )}
                >
                  {scannerActive ? "Stop Camera Scanner" : "Start Camera Webcam Scanner"}
                </button>
              </div>
            )}

            {/* Manual QR Hash Input */}
            {activeTab === "manual" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider font-mono">
                    Enter Candidate Chest No or QR Hash
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. COG4011"
                    value={scannedHash}
                    onChange={(e) => setScannedHash(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white text-xs rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#86f5f6]/50 font-mono transition-colors"
                  />
                </div>
                <button
                  onClick={() => handleSimulateScan(scannedHash)}
                  className="w-full py-3 bg-black text-[#86f5f6] border border-[#86f5f6]/60 hover:bg-[#86f5f6]/10 hover:border-[#86f5f6] hover:text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-sm"
                >
                  Verify Candidate Gate Pass
                </button>
              </div>
            )}
          </div>

          {/* Enrolled Candidate Attendance List (Right Column) */}
          <div className="lg:col-span-7 bg-zinc-900/50 p-6 rounded-2xl border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#86f5f6]" /> Candidate Roster
              </h3>
              <span className="text-xs text-zinc-400 font-mono">
                {enrolledForEvent.length} Candidates Enrolled
              </span>
            </div>

            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {enrolledForEvent.map((ec) => {
                const cand = allCandidates.find((c) => c.id === ec.candidate_id);
                const isCheckedIn = ec.checkin_status === "checked_in";

                return (
                  <div
                    key={ec.id}
                    className={cn(
                      "p-4 rounded-xl border transition-all flex items-center justify-between gap-4 bg-zinc-950/70",
                      isCheckedIn
                        ? "border-[#86f5f6]/40"
                        : "border-zinc-800/80 hover:border-zinc-700"
                    )}
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-white text-sm">{cand?.name || ec.candidate_name}</h4>
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-extrabold bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                          {ec.secret_code || "Code A"}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-black text-zinc-300 border border-slate-700/60">
                          {cand?.team_name || ec.team_name}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-400 mt-1 font-mono">
                        Chest No: <strong className="text-white font-mono">{cand?.chest_number || ec.chest_number}</strong>
                        {isCheckedIn && (
                          <span className="ml-3 text-[#86f5f6] font-mono font-semibold">
                            Checked in at {new Date(ec.checked_in_at || Date.now()).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {isCheckedIn ? (
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30 shrink-0">
                        <CheckCircle2 className="w-4 h-4" /> Attendance Verified
                      </span>
                    ) : (
                      <button
                        onClick={() => handleCheckInCandidate(ec.candidate_id)}
                        className="text-xs font-extrabold px-4 py-2 rounded-xl bg-black text-[#86f5f6] border border-[#86f5f6]/60 hover:bg-[#86f5f6]/10 hover:border-[#86f5f6] hover:text-white transition-all cursor-pointer shrink-0 shadow-sm"
                      >
                        Confirm Check-In
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
