"use client";

import { useState, useEffect } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent, EventCandidate, Candidate } from "@/lib/types";
import {
  fetchEvents,
  fetchRegistrations,
  fetchCandidates,
  updateEventStatus,
  updateCheckinStatus,
} from "@/lib/supabaseData";
import { QrCode, Camera, CheckCircle2, UserCheck, ShieldCheck, AlertCircle, Search, Sparkles, MapPin, Radio, Clock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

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

  const currentEvent = events.find((e) => e.id === selectedEventId) || events[0];
  const enrolledForEvent = candidateList.filter((ec) => ec.event_id === selectedEventId);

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
    showToast(`Hall Event status updated to ${nextStatus.toUpperCase()}`);
  };

  const handleSimulateScan = async (hash: string) => {
    const matched = allCandidates.find(
      (c) =>
        c.qr_hash === hash ||
        (c.chest_number && c.chest_number.toLowerCase() === hash.trim().toLowerCase())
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
      showToast(`Verified & Checked In ${matched.name}!`);
    } else {
      showToast("QR Pass invalid or candidate not enrolled in this hall!");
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
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <IsolatedOfficialHeader
          portalTitle="Venue Invigilator & QR Pass Desk"
          roleBadge="Invigilator Portal"
          badgeColor="emerald"
          icon={QrCode}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
            <span className="text-xs text-slate-400 font-mono">Loading Hall Entry Desk...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <IsolatedOfficialHeader
        portalTitle="Venue Invigilator & QR Pass Desk"
        roleBadge="Invigilator Portal"
        badgeColor="emerald"
        icon={QrCode}
      />


      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-500 text-slate-950 font-bold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
          <CheckCircle2 className="w-5 h-5 text-slate-950" />
          {toastMessage}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900/90 p-6 md:p-8 rounded-2xl border border-emerald-900/40 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
              <QrCode className="w-3.5 h-3.5 text-emerald-400" /> Hall Entry & QR Pass Operations
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold font-serif bg-gradient-to-r from-white via-emerald-100 to-emerald-300 bg-clip-text text-transparent">
              Invigilator Desk
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Select venue hall, verify candidate QR digital entry passes, and update live event status.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-slate-950 p-4 rounded-xl border border-slate-800">
            <div className="text-center">
              <span className="text-xs text-slate-400 uppercase font-bold block">Hall Attendance</span>
              <span className="text-2xl font-black font-serif text-emerald-400">
                {checkedInCount} / {enrolledForEvent.length}
              </span>
            </div>
          </div>
        </div>

        {/* Hall Selection & Status Bar */}
        <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2 w-full md:w-auto">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Active Hall / Competition Event
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold w-full md:w-80 focus:outline-none focus:border-emerald-500"
            >
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name} ({evt.venue})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
            <div className="text-left">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Hall Status</span>
              <span className="text-sm font-bold text-white flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                {currentEvent.status.toUpperCase()}
              </span>
            </div>

            <button
              onClick={handleToggleEventStatus}
              className="px-4 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md shadow-emerald-500/20"
            >
              Toggle Status ({currentEvent.status === "pending" ? "Set Live" : currentEvent.status === "live" ? "Set Completed" : "Reset Pending"})
            </button>
          </div>
        </div>

        {/* Camera / Manual Check-In Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Scanner Console (Left Column) */}
          <div className="lg:col-span-5 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 backdrop-blur-md space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Camera className="w-5 h-5 text-emerald-400" /> Digital Pass Verification
              </h3>

              <div className="flex gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  onClick={() => setActiveTab("camera")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                    activeTab === "camera" ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
                  )}
                >
                  Camera
                </button>
                <button
                  onClick={() => setActiveTab("manual")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                    activeTab === "manual" ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
                  )}
                >
                  Manual
                </button>
              </div>
            </div>

            {/* Camera Viewfinder Simulation */}
            {activeTab === "camera" && (
              <div className="space-y-4 text-center">
                <div className="relative aspect-square max-w-xs mx-auto bg-slate-950 rounded-2xl border-2 border-dashed border-emerald-500/50 flex flex-col items-center justify-center p-6 overflow-hidden">
                  {scannerActive ? (
                    <div className="relative w-full h-full flex flex-col items-center justify-center space-y-3">
                      <div className="absolute inset-0 bg-emerald-500/10 animate-pulse rounded-xl" />
                      <div className="w-48 h-48 border-2 border-emerald-400 rounded-xl relative flex items-center justify-center">
                        <div className="w-full h-0.5 bg-emerald-400 absolute animate-bounce" />
                        <QrCode className="w-24 h-24 text-emerald-400/40" />
                      </div>
                      <span className="text-xs text-emerald-300 font-mono font-bold animate-pulse z-10">
                        Scanning Camera Viewfinder...
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <Camera className="w-16 h-16 text-slate-600 mx-auto" />
                      <p className="text-xs text-slate-400 max-w-xs">
                        Click below to activate device webcam and scan candidate QR pass codes.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setScannerActive((prev) => !prev)}
                  className={cn(
                    "w-full py-3 rounded-xl font-bold text-xs transition-all shadow-md",
                    scannerActive
                      ? "bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30"
                      : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-500/20"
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
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Enter Candidate Registration No or QR Hash
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ART-2026-001 or qr_hash_student_1"
                    value={scannedHash}
                    onChange={(e) => setScannedHash(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  onClick={() => handleSimulateScan(scannedHash)}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-emerald-500/20"
                >
                  Verify Candidate Gate Pass
                </button>
              </div>
            )}

            {/* Quick Demo Scan Buttons */}
            <div className="pt-4 border-t border-slate-800 space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Simulate Demo Gate Scans:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleSimulateScan(allCandidates[0]?.chest_number || "COG4011")}
                  className="p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl text-left text-xs transition-all"
                >
                  <span className="font-bold text-white block">Student 1 (Valid)</span>
                  <span className="text-[10px] text-slate-400 font-mono">{allCandidates[0]?.chest_number || "COG4011"}</span>
                </button>
                <button
                  onClick={() => handleSimulateScan("INVALID-PASS")}
                  className="p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl text-left text-xs transition-all"
                >
                  <span className="font-bold text-red-400 block">Invalid Pass</span>
                  <span className="text-[10px] text-slate-400">INVALID-PASS</span>
                </button>
              </div>
            </div>
          </div>

          {/* Enrolled Candidate Attendance List (Right Column) */}
          <div className="lg:col-span-7 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 backdrop-blur-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-emerald-400" /> Hall Candidate Roster
              </h3>
              <span className="text-xs text-slate-400">
                {enrolledForEvent.length} Candidates Registered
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
                      "p-4 rounded-xl border transition-all flex items-center justify-between gap-4",
                      isCheckedIn
                        ? "bg-emerald-950/20 border-emerald-500/40"
                        : "bg-slate-950/60 border-slate-800"
                    )}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-white text-sm">{cand?.name || ec.candidate_name}</h4>
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                          style={{ backgroundColor: cand?.team_color || ec.team_color || '#F59E0B' }}
                        >
                          {cand?.team_name || ec.team_name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        Chest No: <strong className="text-slate-200 font-mono">{cand?.chest_number || ec.chest_number}</strong>
                        {isCheckedIn && (
                          <span className="ml-3 text-emerald-400 font-semibold">
                            Checked in at {new Date(ec.checked_in_at || Date.now()).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {isCheckedIn ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        <CheckCircle2 className="w-4 h-4" /> Attendance Verified
                      </span>
                    ) : (
                      <button
                        onClick={() => handleCheckInCandidate(ec.candidate_id)}
                        className="text-xs font-bold px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 transition-all hover:scale-105"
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
