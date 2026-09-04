"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
import { CompetitionEvent } from "@/lib/types";
import {
  fetchEvents,
  updateEventMaxJudges,
  lockJudgeSlot,
  subscribeToEventJudgeUpdates,
  subscribeToAllEventsUpdates,
} from "@/lib/supabaseData";
import { setJudgeSlotStatusAction } from "@/app/actions/judgeActions";
import {
  ClipboardCheck,
  MapPin,
  Clock,
  Users,
  ArrowRight,
  CheckCircle2,
  Search,
  X,
  Plus,
  Minus,
  UserCheck,
  ChevronRight,
  ShieldCheck,
  Lock,
  Unlock,
  Eye,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export default function JudgePortalPage() {
  const router = useRouter();
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Pre-Evaluation Pop-up Modal State
  const [selectedEventModal, setSelectedEventModal] = useState<CompetitionEvent | null>(null);
  const [isReviewSelectionMode, setIsReviewSelectionMode] = useState<boolean>(false);
  const [modalMaxJudges, setModalMaxJudges] = useState<number>(1);
  const [isUpdatingSlot, setIsUpdatingSlot] = useState<boolean>(false);

  const loadData = async () => {
    const data = await fetchEvents();
    setEvents(data);
  };

  useEffect(() => {
    async function init() {
      setIsLoading(true);
      await loadData();
      setIsLoading(false);
    }
    init();

    // Background real-time updates for events dashboard
    const unsub = subscribeToAllEventsUpdates(() => {
      loadData();
    });
    return () => {
      unsub();
    };
  }, []);

  // Real-time subscription when modal is open for instantaneous slot locking across tablets
  useEffect(() => {
    if (!selectedEventModal?.id) return;

    const unsubscribe = subscribeToEventJudgeUpdates(selectedEventModal.id, (updatedEvt) => {
      setSelectedEventModal((prev) => (prev ? { ...prev, ...updatedEvt } : null));
      if (updatedEvt.max_judges) {
        setModalMaxJudges(Math.max(1, Math.min(3, Number(updatedEvt.max_judges))));
      }
      // Also refresh full events list in background
      loadData();
    });

    return () => {
      unsubscribe();
    };
  }, [selectedEventModal?.id]);

  const handleOpenGatewayModal = async (evt: CompetitionEvent) => {
    setSelectedEventModal(evt);
    setIsReviewSelectionMode(false);
    setModalMaxJudges(Math.max(1, Math.min(3, Number(evt.max_judges) || 1)));

    // Immediately fetch freshest event data from server to avoid stale slot race conditions
    try {
      const freshEvents = await fetchEvents();
      const fresh = freshEvents.find((e) => e.id === evt.id);
      if (fresh) {
        setSelectedEventModal(fresh);
        setModalMaxJudges(Math.max(1, Math.min(3, Number(fresh.max_judges) || 1)));
      }
    } catch {}
  };

  const handleOpenReviewModal = (evt: CompetitionEvent) => {
    setSelectedEventModal(evt);
    setIsReviewSelectionMode(true);
    setModalMaxJudges(Math.max(1, Math.min(3, Number(evt.max_judges) || 1)));
  };

  const handleSelectReviewPanel = (panel: number) => {
    if (!selectedEventModal) return;
    const eventId = selectedEventModal.id;
    if (typeof window !== "undefined") {
      localStorage.setItem(`cognizium_judge_panel_${eventId}`, String(panel));
      localStorage.setItem("cognizium_judge_panel", String(panel));
    }
    setSelectedEventModal(null);
    setIsReviewSelectionMode(false);
    router.push(`/judge/${eventId}?panel=${panel}`);
  };

  const handleAddJudgeSlot = async () => {
    if (!selectedEventModal || modalMaxJudges >= 3 || isUpdatingSlot) return;
    setIsUpdatingSlot(true);
    const next = Math.min(3, modalMaxJudges + 1);
    setModalMaxJudges(next);
    setSelectedEventModal({ ...selectedEventModal, max_judges: next });
    await updateEventMaxJudges(selectedEventModal.id, next);
    await loadData();
    setIsUpdatingSlot(false);
  };

  const handleRemoveJudgeSlot = async () => {
    if (!selectedEventModal || modalMaxJudges <= 1 || isUpdatingSlot) return;
    const slotToRemove = modalMaxJudges;
    const statusEntry = selectedEventModal.judge_status?.[String(slotToRemove)];
    const isLocked = selectedEventModal.locked_judges?.includes(slotToRemove);
    if (statusEntry?.status === "evaluating" || statusEntry?.status === "submitted" || isLocked) {
      alert(`Cannot remove Judge ${slotToRemove} slot because it is currently in use or submitted.`);
      return;
    }

    setIsUpdatingSlot(true);
    const next = Math.max(1, modalMaxJudges - 1);
    setModalMaxJudges(next);
    setSelectedEventModal({ ...selectedEventModal, max_judges: next });
    await updateEventMaxJudges(selectedEventModal.id, next);
    await loadData();
    setIsUpdatingSlot(false);
  };

  const handleSelectJudgePanel = async (panel: number) => {
    if (!selectedEventModal) return;
    setIsUpdatingSlot(true);

    const slotKey = String(panel);
    const statusEntry = selectedEventModal.judge_status?.[slotKey];
    const isLockedInArr = selectedEventModal.locked_judges?.includes(panel);
    if (statusEntry?.status === "closed") {
      alert(`Judge ${panel} has been closed by the administration.`);
      setIsUpdatingSlot(false);
      return;
    }

    // REVIEW NAVIGATION: If slot is already submitted, open directly in Read-Only review mode!
    if (statusEntry?.status === "submitted") {
      if (typeof window !== "undefined") {
        localStorage.setItem(`cognizium_judge_panel_${selectedEventModal.id}`, String(panel));
        localStorage.setItem("cognizium_judge_panel", String(panel));
      }
      const eventId = selectedEventModal.id;
      setSelectedEventModal(null);
      setIsUpdatingSlot(false);
      router.push(`/judge/${eventId}?panel=${panel}`);
      return;
    }

    if (statusEntry?.status === "evaluating" || isLockedInArr) {
      alert(`Judge ${panel} is already claimed by another device. Please select an available slot.`);
      setIsUpdatingSlot(false);
      return;
    }

    // Optimistically mark evaluating locally
    setSelectedEventModal((prev) => {
      if (!prev) return null;
      const js = { ...(prev.judge_status || {}) };
      js[slotKey] = { status: "evaluating", updated_at: new Date().toISOString() };
      const currentLocks = Array.from(new Set([...(prev.locked_judges || []), panel]));
      return { ...prev, judge_status: js, locked_judges: currentLocks };
    });

    // INSTANT CLAIM: Immediately trigger Server Action with Service Role Key to lock the slot globally
    try {
      await setJudgeSlotStatusAction(selectedEventModal.id, panel, "evaluating");
    } catch {
      await lockJudgeSlot(selectedEventModal.id, panel);
    }

    if (typeof window !== "undefined") {
      localStorage.setItem(`cognizium_judge_panel_${selectedEventModal.id}`, String(panel));
      localStorage.setItem("cognizium_judge_panel", String(panel));
    }

    const eventId = selectedEventModal.id;
    setSelectedEventModal(null);
    setIsUpdatingSlot(false);
    router.push(`/judge/${eventId}?panel=${panel}`);
  };

  const statusPriority: Record<string, number> = {
    live: 1,
    LIVE: 1,
    pending: 2,
    PENDING: 2,
    completed: 3,
    COMPLETED: 3,
    PUBLISHED: 4,
    published: 4,
  };

  const filteredEvents = events
    .filter((evt) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        evt.name.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q) ||
        (evt.venue && evt.venue.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const prioA = statusPriority[a.status] ?? 99;
      const prioB = statusPriority[b.status] ?? 99;
      if (prioA !== prioB) {
        return prioA - prioB;
      }
      return a.name.localeCompare(b.name);
    });

  // Safety check for Remove Judge Slot
  const slotToRemove = modalMaxJudges;
  const slotToRemoveStatus = selectedEventModal?.judge_status?.[String(slotToRemove)];
  const isSlotToRemoveLocked = selectedEventModal?.locked_judges?.includes(slotToRemove);
  const isSlotToRemoveBusy =
    slotToRemoveStatus?.status === "evaluating" ||
    slotToRemoveStatus?.status === "submitted" ||
    isSlotToRemoveLocked;
  const canRemoveJudgeSlot = modalMaxJudges > 1 && !isSlotToRemoveBusy;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans">
        <IsolatedOfficialHeader
          portalTitle="Judges Scoring Console"
          roleBadge="Judge Portal"
          badgeColor="indigo"
          icon={ClipboardCheck}
        />
        <div className="flex-1 flex items-center justify-center p-6">
          <LoadingSpinner size="lg" label="Loading Assigned Events..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
      <IsolatedOfficialHeader
        portalTitle="Judges Scoring Console"
        roleBadge="Judge Portal"
        badgeColor="indigo"
        icon={ClipboardCheck}
      />

      {/* Pre-Evaluation Pop-up Modal */}
      {selectedEventModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 max-w-xl w-full space-y-6 shadow-2xl relative font-sans">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-zinc-800 pb-5">
              <div className="flex items-center gap-3.5">
                <div
                  className={cn(
                    "w-12 h-12 rounded-2xl border flex items-center justify-center",
                    selectedEventModal.status === "completed" ||
                      selectedEventModal.status === "PUBLISHED" ||
                      selectedEventModal.publication_status === "published" ||
                      isReviewSelectionMode
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : "bg-[#86f5f6]/10 border-[#86f5f6]/30 text-[#86f5f6]"
                  )}
                >
                  {selectedEventModal.status === "completed" ||
                  selectedEventModal.status === "PUBLISHED" ||
                  selectedEventModal.publication_status === "published" ||
                  isReviewSelectionMode ? (
                    <Eye className="w-6 h-6 text-emerald-400" />
                  ) : (
                    <UserCheck className="w-6 h-6 text-[#86f5f6]" />
                  )}
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
                    <span>
                      {selectedEventModal.status === "completed" ||
                      selectedEventModal.status === "PUBLISHED" ||
                      selectedEventModal.publication_status === "published" ||
                      isReviewSelectionMode
                        ? "Review Event Scores"
                        : "Select Your Judge Profile"}
                    </span>
                    {(selectedEventModal.status === "completed" ||
                      selectedEventModal.status === "PUBLISHED" ||
                      selectedEventModal.publication_status === "published" ||
                      isReviewSelectionMode) && (
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono font-bold border border-emerald-500/30">
                        Read-Only
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-zinc-400 font-mono">
                    Event: <strong className="text-white">{selectedEventModal.name}</strong> ({selectedEventModal.category})
                    {selectedEventModal.venue ? ` • ${selectedEventModal.venue}` : ""}
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setSelectedEventModal(null);
                  setIsReviewSelectionMode(false);
                }}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Controls Bar: In Review Mode, show completed summary; in Live mode, show Add/Remove Judge */}
            {selectedEventModal.status === "completed" ||
            selectedEventModal.status === "PUBLISHED" ||
            selectedEventModal.publication_status === "published" ||
            isReviewSelectionMode ? (
              <div className="flex items-center justify-between bg-black/60 border border-zinc-800/80 p-3 rounded-2xl font-mono text-xs flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">Assigned Panels:</span>
                  <span className="font-extrabold text-white bg-zinc-900 px-2.5 py-1 rounded-lg border border-zinc-800">
                    {modalMaxJudges} Panel{modalMaxJudges > 1 ? "s" : ""} Completed
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 rounded-xl text-xs font-bold font-mono border bg-emerald-500/10 text-emerald-400 border-emerald-500/30 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Event Completed (Read-Only)
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between bg-black/60 border border-zinc-800/80 p-3 rounded-2xl font-mono text-xs flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">Assigned Panels:</span>
                  <span className="font-extrabold text-white bg-zinc-900 px-2.5 py-1 rounded-lg border border-zinc-800">
                    {modalMaxJudges} / 3 Active
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Remove Judge Button */}
                  <button
                    onClick={handleRemoveJudgeSlot}
                    disabled={!canRemoveJudgeSlot || isUpdatingSlot}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-1.5 border bg-zinc-900 text-rose-400 border-rose-500/30 hover:bg-rose-500/10 hover:border-rose-500 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    title={
                      modalMaxJudges <= 1
                        ? "Minimum 1 judge required"
                        : isSlotToRemoveBusy
                        ? `Cannot remove Judge ${slotToRemove} because it is currently in use or submitted`
                        : `Remove Judge ${slotToRemove} slot`
                    }
                  >
                    <Minus className="w-3.5 h-3.5" />
                    <span>Remove Judge</span>
                  </button>

                  {/* Add Judge Button */}
                  <button
                    onClick={handleAddJudgeSlot}
                    disabled={modalMaxJudges >= 3 || isUpdatingSlot}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-1.5 border bg-zinc-900 text-[#86f5f6] border-[#86f5f6]/30 hover:bg-[#86f5f6]/10 hover:border-[#86f5f6] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    title={modalMaxJudges >= 3 ? "Maximum 3 judges reached" : "Add judge slot"}
                  >
                    {isUpdatingSlot ? <LoadingSpinner size="xs" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>Add Judge</span>
                  </button>
                </div>
              </div>
            )}

            {/* Dynamic Judge Slots (J1, J2, J3) */}
            <div className="space-y-3 font-mono max-h-80 overflow-y-auto pr-1">
              {Array.from({ length: modalMaxJudges }, (_, i) => i + 1).map((panel) => {
                // REVIEW MODE: Bypass lock/in-use logic for completed events! All panels selectable!
                if (
                  selectedEventModal.status === "completed" ||
                  selectedEventModal.status === "PUBLISHED" ||
                  selectedEventModal.publication_status === "published" ||
                  isReviewSelectionMode
                ) {
                  return (
                    <button
                      key={panel}
                      onClick={() => handleSelectReviewPanel(panel)}
                      className="w-full p-4 rounded-2xl border transition-all flex items-center justify-between group text-left shadow-md bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-400 hover:bg-emerald-900/30 text-zinc-300 cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm border font-mono bg-emerald-500/20 text-emerald-400 border-emerald-500/40">
                          J{panel}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-white text-base">
                            <span className="text-emerald-400">Review J{panel} (Judge {panel})</span>
                          </h4>
                          <p className="text-[11px] text-zinc-400">
                            Inspect candidate scores & entered marks • Strictly Read-Only
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border font-mono flex items-center gap-1.5 transition-all shadow-sm bg-emerald-500/20 text-emerald-300 border-emerald-500/50 group-hover:bg-emerald-500 group-hover:text-black">
                          <Eye className="w-3.5 h-3.5 text-emerald-400 group-hover:text-black" /> Review J{panel} <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                        </span>
                      </div>
                    </button>
                  );
                }

                const statusEntry = selectedEventModal.judge_status?.[String(panel)];
                const isLockedInArr = selectedEventModal.locked_judges?.includes(panel);
                const isClosed = statusEntry?.status === "closed";
                const isEvaluating = !isClosed && (statusEntry?.status === "evaluating" || isLockedInArr);
                const isSubmitted = statusEntry?.status === "submitted";

                const isBlocked = isEvaluating || isClosed;

                return (
                  <button
                    key={panel}
                    onClick={() => handleSelectJudgePanel(panel)}
                    disabled={isBlocked || isUpdatingSlot}
                    className={cn(
                      "w-full p-4 rounded-2xl border transition-all flex items-center justify-between group text-left shadow-md",
                      isClosed
                        ? "bg-rose-500/5 border-rose-500/30 text-zinc-500 opacity-70 cursor-not-allowed"
                        : isEvaluating
                        ? "bg-red-500/5 border-red-500/40 text-zinc-400 opacity-80 cursor-not-allowed"
                        : isSubmitted
                        ? "bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-500 hover:bg-emerald-900/30 text-zinc-300 cursor-pointer"
                        : "bg-black border-zinc-800 text-zinc-300 hover:border-[#86f5f6]/60 hover:bg-zinc-900/60 cursor-pointer"
                    )}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm border font-mono",
                        isClosed
                          ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                          : isEvaluating
                          ? "bg-red-500/10 text-red-400 border-red-500/30"
                          : isSubmitted
                          ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                          : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                      )}>
                        J{panel}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-white text-base">
                          {isClosed ? (
                            <span className="text-rose-400">J{panel} (Closed / Disabled)</span>
                          ) : isEvaluating ? (
                            <span className="text-red-400">J{panel} (Currently in Use)</span>
                          ) : isSubmitted ? (
                            <span className="text-emerald-400">J{panel} (Submitted)</span>
                          ) : (
                            <span>Select Judge {panel} (J{panel})</span>
                          )}
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          {isClosed
                            ? "Panel is currently closed by the administration"
                            : isEvaluating
                            ? "Active evaluation session on another tablet"
                            : isSubmitted
                            ? "Scores submitted & locked • Tap to review entered marks"
                            : "Slot available for evaluation"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border font-mono flex items-center gap-1.5 transition-all shadow-sm",
                        isClosed
                          ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                          : isEvaluating
                          ? "bg-red-500/20 text-red-400 border-red-500/50"
                          : isSubmitted
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 group-hover:bg-emerald-500 group-hover:text-black"
                          : "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/40 group-hover:bg-[#86f5f6] group-hover:text-black"
                      )}>
                        {isClosed ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-rose-400" /> Closed
                          </>
                        ) : isEvaluating ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-red-400" /> In Use
                          </>
                        ) : isSubmitted ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-emerald-400 group-hover:text-black" /> Review <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                          </>
                        ) : (
                          <>
                            Select J{panel} <ChevronRight className="w-3.5 h-3.5 ml-1" />
                          </>
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8 font-sans">
        {/* Header */}
        <div className="bg-zinc-900/50 p-6 md:p-8 rounded-2xl border border-zinc-800">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-3 font-bold">
            <ClipboardCheck className="w-3.5 h-3.5 text-[#86f5f6]" /> Digital Judging Console
          </div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
            Judge Event Dashboard
          </h1>
          <p className="text-sm text-zinc-400 mt-2 max-w-2xl font-normal">
            Select an active event to start judgment. Real-time multi-tablet presence and isolated mark submission.
          </p>
        </div>

        {/* Live & Upcoming Events Grid with Search */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#86f5f6]" /> Assigned Competition Events
              <span className="text-xs font-mono text-zinc-400 font-normal ml-2">
                ({filteredEvents.length} {filteredEvents.length === 1 ? "event" : "events"})
              </span>
            </h2>

            {/* Search Input Bar */}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search event name, category, or venue..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-9 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-colors font-mono"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 p-12 text-center space-y-3">
              <Search className="w-8 h-8 text-zinc-600 mx-auto" />
              <h3 className="text-base font-bold text-white">No Events Found</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto font-mono font-normal">
                No competition events match your query &quot;{searchQuery}&quot;.
              </p>
              <button
                onClick={() => setSearchQuery("")}
                className="mt-2 px-4 py-2 text-xs font-mono font-bold bg-zinc-900 hover:bg-zinc-800 text-[#86f5f6] border border-zinc-700 rounded-xl transition-all cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredEvents.map((evt) => {
                const isLive = evt.status === "live";
                const isCompleted = evt.status === "completed" || evt.status === "PUBLISHED" || evt.publication_status === "published";
                const isPending = evt.status === "pending" || (!isLive && !isCompleted);
                const assignedJudgesCount = Math.max(1, Math.min(3, Number(evt.max_judges) || 1));

                return (
                  <div
                    key={evt.id}
                    className={cn(
                      "p-6 rounded-2xl border transition-all flex flex-col justify-between space-y-6 bg-zinc-900/40 hover:border-[#86f5f6]/40",
                      isLive
                        ? "border-[#86f5f6]/50"
                        : isCompleted
                        ? "border-zinc-800 opacity-90"
                        : "border-zinc-800/80 opacity-75"
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider bg-zinc-900 text-[#86f5f6] border border-[#86f5f6]/30">
                          {evt.category}
                        </span>

                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-1",
                            isLive
                              ? "bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30"
                              : isCompleted
                              ? "bg-zinc-900 text-zinc-400 border border-zinc-800"
                              : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                          )}
                        >
                          {isLive && <span className="w-2 h-2 rounded-lg bg-[#86f5f6] animate-pulse" />}
                          {isPending ? "Pending" : evt.status}
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-white tracking-tight">{evt.name}</h3>

                      <div className="space-y-1.5 text-xs text-zinc-400 pt-2 border-t border-zinc-900 font-mono">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-[#86f5f6] shrink-0" />
                          <span>{evt.venue}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#f5f8a9] shrink-0" />
                          <span>{evt.enrolled_count} Enrolled Candidates</span>
                        </div>

                        {/* Live Judge Presence Badges */}
                        <div className="flex items-center gap-2 pt-1 border-t border-zinc-900/60 flex-wrap">
                          <span className="text-[11px] text-zinc-500 font-semibold">Judges ({assignedJudgesCount}):</span>
                          {Array.from({ length: assignedJudgesCount }, (_, i) => i + 1).map((p) => {
                            const st = evt.judge_status?.[String(p)]?.status;
                            const isLck = evt.locked_judges?.includes(p);
                            return (
                              <span
                                key={p}
                                className={cn(
                                  "px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-tight font-mono border",
                                  st === "submitted"
                                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                    : st === "evaluating" || isLck
                                    ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                                    : "bg-zinc-900 text-zinc-400 border-zinc-800"
                                )}
                              >
                                J{p}: {st === "submitted" ? "Submitted" : st === "evaluating" || isLck ? "Evaluating" : "Ready"}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {isLive ? (
                      <button
                        onClick={() => handleOpenGatewayModal(evt)}
                        className="w-full py-3 px-4 rounded-xl font-extrabold text-center text-xs flex items-center justify-center gap-2 transition-all bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01] shadow-md cursor-pointer font-sans"
                      >
                        Start Judgement <ArrowRight className="w-4 h-4 text-black" />
                      </button>
                    ) : isCompleted ? (
                      <button
                        type="button"
                        onClick={() => handleOpenReviewModal(evt)}
                        className="w-full py-3 px-4 rounded-xl font-bold text-center text-xs flex items-center justify-center gap-2 transition-all bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800 hover:text-white font-mono cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#86f5f6]" /> Review Scores (Read-Only)
                      </button>
                    ) : (
                      <button
                        disabled
                        className="w-full py-3 px-4 rounded-xl font-bold text-center text-xs flex items-center justify-center gap-2 bg-zinc-900/50 text-zinc-500 border border-zinc-800/80 cursor-not-allowed opacity-60 font-mono"
                      >
                        <Clock className="w-4 h-4 text-zinc-500" /> Waiting for Invigilator (Pending)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
