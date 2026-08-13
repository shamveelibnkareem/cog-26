"use client";

import { useState } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { INITIAL_CANDIDATES, INITIAL_EVENT_CANDIDATES, INITIAL_EVENTS, CompetitionEvent, EventCandidate } from "@/lib/mockData";
import { QrCode, Camera, CheckCircle2, UserCheck, ShieldCheck, AlertCircle, Search, Sparkles, MapPin, Radio, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export default function InvigilatorPortalPage() {
  const [events, setEvents] = useState<CompetitionEvent[]>(INITIAL_EVENTS);
  const [selectedEventId, setSelectedEventId] = useState(INITIAL_EVENTS[1].id); // Digital Character Design (Lab 2)
  const [candidateList, setCandidateList] = useState<EventCandidate[]>(INITIAL_EVENT_CANDIDATES);
  const [activeTab, setActiveTab] = useState<"camera" | "manual">("camera");
  const [scannerActive, setScannerActive] = useState(false);
  const [scannedHash, setScannedHash] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  const currentEvent = events.find((e) => e.id === selectedEventId) || events[0];
  const enrolledForEvent = candidateList.filter((ec) => ec.event_id === selectedEventId);

  const handleToggleEventStatus = () => {
    setEvents((prev) =>
      prev.map((e) => {
        if (e.id === selectedEventId) {
          const nextStatus = e.status === "pending" ? "live" : e.status === "live" ? "completed" : "pending";
          return { ...e, status: nextStatus };
        }
        return e;
      })
    );
    showToast(`Hall Event status updated to ${currentEvent.status === "pending" ? "LIVE" : currentEvent.status === "live" ? "COMPLETED" : "PENDING"}`);
  };

  const handleSimulateScan = (hash: string) => {
    const matched = INITIAL_CANDIDATES.find((c) => c.qr_hash === hash || c.registration_no === hash);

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
      setScannedHash("");
      showToast(`✓ Verified & Checked In ${matched.name}!`);
    } else {
      showToast("❌ QR Pass invalid or candidate not enrolled in this hall!");
    }
  };

  const handleCheckInCandidate = (candidateId: string) => {
    const cand = INITIAL_CANDIDATES.find(c => c.id === candidateId);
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
    if (cand) showToast(`✓ Checked in ${cand.name}!`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const checkedInCount = enrolledForEvent.filter((c) => c.checkin_status === "checked_in").length;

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
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900/90 p-6 md:p-8 rounded-2xl border border-emerald-900/40 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
              <QrCode className="w-3.5 h-3.5 text-emerald-400" /> Venue Manager & Invigilator Portal
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold font-serif bg-gradient-to-r from-white via-emerald-100 to-emerald-300 bg-clip-text text-transparent">
              Hall Invigilator Console
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Verify participant QR codes, mark attendance, and manage real-time hall event statuses.
            </p>
          </div>

          {/* Hall & Event Selector */}
          <div className="w-full md:w-auto">
            <label className="text-xs font-bold text-slate-400 block mb-1">Select Assigned Venue Hall</label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="w-full md:w-72 bg-slate-950 border border-slate-700 text-white rounded-xl py-2.5 px-3 text-sm font-semibold focus:outline-none focus:border-emerald-500"
            >
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.venue} - {evt.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Hall Status Bar */}
        <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 backdrop-blur-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">{currentEvent.venue}</span>
            </div>
            <h2 className="text-2xl font-bold text-white">{currentEvent.name}</h2>
            <span className="text-xs text-slate-400">Category: {currentEvent.category} • Scheduled: {new Date(currentEvent.scheduled_time).toLocaleTimeString()}</span>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <span
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1.5",
                currentEvent.status === "live"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : currentEvent.status === "completed"
                  ? "bg-slate-800 text-slate-400 border border-slate-700"
                  : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
              )}
            >
              {currentEvent.status === "live" && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
              Hall Status: {currentEvent.status}
            </span>

            <button
              onClick={handleToggleEventStatus}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-600 hover:to-indigo-700 text-slate-950 transition-all shadow-md hover:scale-105"
            >
              Update Hall Event Status →
            </button>
          </div>
        </div>

        {/* Camera Scanner & Attendance Roster Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* QR Scanner Console (Left Column) */}
          <div className="lg:col-span-5 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 backdrop-blur-md space-y-6">
            <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setActiveTab("camera")}
                className={cn(
                  "flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2",
                  activeTab === "camera"
                    ? "bg-emerald-500 text-slate-950 shadow-md"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <Camera className="w-4 h-4" /> Camera Feed
              </button>
              <button
                onClick={() => setActiveTab("manual")}
                className={cn(
                  "flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2",
                  activeTab === "manual"
                    ? "bg-emerald-500 text-slate-950 shadow-md"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <Search className="w-4 h-4" /> Manual Lookup
              </button>
            </div>

            {activeTab === "camera" ? (
              <div className="space-y-4">
                <div className="relative aspect-square bg-slate-950 rounded-2xl border-2 border-dashed border-emerald-500/40 flex flex-col items-center justify-center overflow-hidden p-6 text-center">
                  {scannerActive ? (
                    <div className="relative w-full h-full flex flex-col items-center justify-center bg-slate-900/90 rounded-xl">
                      <div className="absolute inset-x-0 top-0 h-1 bg-emerald-400 shadow-lg shadow-emerald-500/80 animate-bounce" />
                      <QrCode className="w-24 h-24 text-emerald-400 animate-pulse mb-4" />
                      <span className="text-sm font-bold text-white">Live Camera Active</span>
                      <span className="text-xs text-slate-400 mt-1">Point candidate QR pass at lens</span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <Camera className="w-16 h-16 text-slate-600 mx-auto" />
                      <h4 className="font-bold text-white text-base">Venue Camera Scanner</h4>
                      <p className="text-xs text-slate-400 max-w-xs">
                        Activate camera for instant hall entry verification.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setScannerActive(!scannerActive)}
                  className="w-full py-3 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-600 text-slate-950 transition-all shadow-md shadow-emerald-500/20"
                >
                  {scannerActive ? "Stop Camera" : "Start Live Camera Feed"}
                </button>

                {/* Quick Simulation Trigger */}
                <div className="pt-4 border-t border-slate-800 space-y-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Simulate Candidate Scan
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {INITIAL_CANDIDATES.slice(0, 3).map((cand) => (
                      <button
                        key={cand.id}
                        onClick={() => handleSimulateScan(cand.qr_hash)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:border-emerald-500 hover:text-emerald-300 transition-all"
                      >
                        Scan {cand.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1">
                    Registration Number or QR Hash
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. ART-2026-001"
                      value={scannedHash}
                      onChange={(e) => setScannedHash(e.target.value)}
                      className="flex-1 bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      onClick={() => handleSimulateScan(scannedHash)}
                      className="px-4 py-2.5 bg-emerald-500 text-slate-950 font-bold text-sm rounded-xl hover:bg-emerald-600 transition-all"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Enrolled Candidate Attendance List (Right Column) */}
          <div className="lg:col-span-7 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 backdrop-blur-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="font-bold text-white text-lg">Hall Attendance List</h3>
                <span className="text-xs text-slate-400">Venue: {currentEvent.venue}</span>
              </div>

              <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400 font-mono">
                {checkedInCount} / {enrolledForEvent.length} Checked In
              </span>
            </div>

            <div className="space-y-3">
              {enrolledForEvent.map((cand) => {
                const isCheckedIn = cand.checkin_status === "checked_in";

                return (
                  <div
                    key={cand.id}
                    className={cn(
                      "p-4 rounded-xl border transition-all flex items-center justify-between gap-4",
                      isCheckedIn
                        ? "bg-emerald-500/10 border-emerald-500/40"
                        : "bg-slate-950/60 border-slate-800 hover:border-slate-700"
                    )}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-base">{cand.candidate_name}</span>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded text-white"
                          style={{ backgroundColor: cand.team_color }}
                        >
                          {cand.team_name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        Reg No: <strong className="text-slate-200">{cand.registration_no}</strong>
                        {isCheckedIn && (
                          <span className="ml-3 text-emerald-400 font-semibold">
                            ✓ Checked in at {new Date(cand.checked_in_at || Date.now()).toLocaleTimeString()}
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
                        onClick={() => handleCheckInCandidate(cand.candidate_id)}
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
