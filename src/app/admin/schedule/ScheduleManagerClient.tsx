"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { CompetitionEvent, EventCandidate } from "@/lib/types";
import {
  detectClashes,
  parseScheduleCSV,
  generateSampleScheduleCSV,
  formatTimestampToDisplay,
  getClashesForEvent,
  getParallelEvents,
  shiftEventTime,
  groupEventsIntoParallelSlots,
  getEventTimeInterval,
  CandidateClash,
  VenueClash,
  ParsedScheduleRow,
} from "@/lib/clashDetection";
import {
  updateEventScheduleAction,
  bulkUploadEventScheduleAction,
  fetchScheduleLockStatusAction,
  toggleScheduleLockAction,
} from "@/app/actions/adminActions";
import { logAdminAction } from "@/lib/supabaseData";
import {
  Calendar,
  Clock,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  UploadCloud,
  Download,
  Search,
  Filter,
  Pencil,
  X,
  ChevronDown,
  ChevronUp,
  Users,
  Check,
  Loader2,
  Sparkles,
  RefreshCw,
  SlidersHorizontal,
  CalendarClock,
  Menu,
  FileSpreadsheet,
  AlertCircle,
  Eye,
  Lock,
  Unlock,
  ShieldCheck,
  LayoutGrid,
  List,
  ArrowRight,
  ArrowLeftRight,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ScheduleManagerClientProps {
  events: CompetitionEvent[];
  registrations: EventCandidate[];
  onEventsUpdated: (updatedEvents: CompetitionEvent[]) => void;
  onOpenMobileSidebar?: () => void;
}

export function ScheduleManagerClient({
  events,
  registrations,
  onEventsUpdated,
  onOpenMobileSidebar,
}: ScheduleManagerClientProps) {
  // Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error" | "info">("success");

  const showToast = (msg: string, type: "success" | "error" | "info" = "success") => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [venueFilter, setVenueFilter] = useState("all");
  const [clashFilter, setClashFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Modals & Drawer States
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CompetitionEvent | null>(null);
  const [manualForm, setManualForm] = useState({
    start_time: "",
    end_time: "",
    venue_name: "",
  });
  const [isSavingManual, setIsSavingManual] = useState(false);

  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvFileName, setCsvFileName] = useState("");
  const [parsedResult, setParsedResult] = useState<{
    rows: ParsedScheduleRow[];
    matchedCount: number;
    unmatchedCount: number;
    validRowsToApply: Array<{
      eventId: string;
      start_time: string;
      end_time: string;
      venue_name: string;
    }>;
  } | null>(null);
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isClashModalOpen, setIsClashModalOpen] = useState(false);

  // View Mode: Table View vs Parallel Stages Grid (Multi-Stage Timeline)
  const [viewMode, setViewMode] = useState<"table" | "parallel">("table");

  // Schedule Lock state (verified timetable protection)
  const [isScheduleLocked, setIsScheduleLocked] = useState(false);
  const [lockedAt, setLockedAt] = useState<string | null>(null);
  const [isTogglingLock, setIsTogglingLock] = useState(false);

  // Inline clash detail dropdown / panel state (stores currently expanded eventId)
  const [expandedClashEventId, setExpandedClashEventId] = useState<string | null>(null);

  // Fetch persisted timetable lock status on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const lockRes = await fetchScheduleLockStatusAction();
        if (mounted) {
          setIsScheduleLocked(lockRes.isLocked);
          setLockedAt(lockRes.lockedAt);
        }
      } catch (err) {
        console.warn("[ScheduleManager] Failed to fetch schedule lock state:", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // 1. Run Automated Clash Engine
  const clashResult = useMemo(() => {
    return detectClashes(events, registrations);
  }, [events, registrations]);

  // Unique venues list for filter
  const allVenues = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => {
      const v = (e.venue_name || e.venue || "").trim();
      if (v) set.add(v);
    });
    return Array.from(set).sort();
  }, [events]);

  // Unique dates list for filter
  const allDates = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => {
      const raw = e.start_time || e.scheduled_time;
      if (raw) {
        try {
          const dateStr = new Date(raw).toISOString().split("T")[0];
          set.add(dateStr);
        } catch {}
      }
    });
    return Array.from(set).sort();
  }, [events]);

  // Scheduled vs Unscheduled metrics
  const scheduledEventsCount = useMemo(() => {
    return events.filter((e) => Boolean(e.start_time || e.scheduled_time)).length;
  }, [events]);

  const scheduleProgressPercent = useMemo(() => {
    if (events.length === 0) return 0;
    return Math.round((scheduledEventsCount / events.length) * 100);
  }, [scheduledEventsCount, events.length]);

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      const vName = (e.venue_name || e.venue || "").toLowerCase();
      const rawDate = e.start_time || e.scheduled_time || "";
      const dateOnly = rawDate ? rawDate.split("T")[0] : "";
      const hasSchedule = Boolean(rawDate);
      const isClashing = (clashResult.clashCountByEventId[e.id] || 0) > 0;

      // Search match
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        e.name.toLowerCase().includes(q) ||
        vName.includes(q) ||
        (e.category || "").toLowerCase().includes(q) ||
        (e.bucket || "").toLowerCase().includes(q);

      // Date match
      const matchesDate = dateFilter === "all" || dateOnly === dateFilter;

      // Venue match
      const matchesVenue = venueFilter === "all" || vName === venueFilter.toLowerCase();

      // Category match
      const matchesCategory =
        categoryFilter === "all" ||
        (e.category || "").toLowerCase() === categoryFilter.toLowerCase();

      // Clash status match
      let matchesClash = true;
      if (clashFilter === "clashes") {
        matchesClash = isClashing;
      } else if (clashFilter === "scheduled") {
        matchesClash = hasSchedule;
      } else if (clashFilter === "unscheduled") {
        matchesClash = !hasSchedule;
      }

      return matchesSearch && matchesDate && matchesVenue && matchesCategory && matchesClash;
    });
  }, [
    events,
    searchQuery,
    dateFilter,
    venueFilter,
    categoryFilter,
    clashFilter,
    clashResult.clashCountByEventId,
  ]);

  // Parallel Slots computation for Multi-Stage Grid View
  const parallelSlots = useMemo(() => {
    return groupEventsIntoParallelSlots(filteredEvents);
  }, [filteredEvents]);

  // Quick Time Shift Action (+15m, +30m, +1h)
  const handleQuickShift = async (event: CompetitionEvent, minutes: number) => {
    if (isScheduleLocked) {
      showToast("Cannot shift time: schedule is locked. Unlock schedule first.", "error");
      return;
    }
    const shifted = shiftEventTime(event, minutes);
    if (!shifted) {
      showToast("Cannot shift time for an unscheduled event", "error");
      return;
    }

    try {
      // Optimistically update events list
      const updatedList = events.map((e) =>
        e.id === event.id
          ? {
              ...e,
              start_time: shifted.start_time,
              end_time: shifted.end_time,
              scheduled_time: shifted.start_time,
            }
          : e
      );
      onEventsUpdated(updatedList);
      showToast(`Shifted "${event.name}" by +${minutes < 60 ? `${minutes}m` : "1h"}`, "success");

      const res = await updateEventScheduleAction(event.id, {
        start_time: shifted.start_time,
        end_time: shifted.end_time,
        venue_name: event.venue_name || event.venue,
      });

      if (!res.success) {
        showToast(res.error || "Failed to persist time shift in database", "error");
      } else {
        logAdminAction(
          "SCHEDULE_SHIFTED",
          `Shifted schedule for "${event.name}" by +${minutes < 60 ? `${minutes}m` : "1h"}`,
          { eventId: event.id, eventName: event.name, shiftMinutes: minutes, newStart: shifted.start_time }
        ).catch(() => {});
      }
    } catch (err: any) {
      showToast(err?.message || "Error shifting time", "error");
    }
  };

  // Quick Venue Change Action
  const handleQuickVenueChange = async (event: CompetitionEvent, newVenue: string) => {
    if (isScheduleLocked) {
      showToast("Cannot change venue: schedule is locked. Unlock schedule first.", "error");
      return;
    }
    if (!newVenue.trim()) return;

    try {
      const updatedList = events.map((e) =>
        e.id === event.id
          ? {
              ...e,
              venue: newVenue.trim(),
              venue_name: newVenue.trim(),
            }
          : e
      );
      onEventsUpdated(updatedList);
      showToast(`Stage updated to "${newVenue.trim()}" for "${event.name}"`, "success");

      const res = await updateEventScheduleAction(event.id, {
        start_time: event.start_time || event.scheduled_time,
        end_time: event.end_time,
        venue_name: newVenue.trim(),
      });

      if (!res.success) {
        showToast(res.error || "Failed to persist venue change in database", "error");
      } else {
        logAdminAction(
          "SCHEDULE_VENUE_CHANGED",
          `Changed venue for "${event.name}" to "${newVenue.trim()}"`,
          { eventId: event.id, eventName: event.name, venue: newVenue.trim() }
        ).catch(() => {});
      }
    } catch (err: any) {
      showToast(err?.message || "Error changing venue", "error");
    }
  };

  // Toggle Schedule Lock (verification gate)
  const handleToggleScheduleLock = async () => {
    if (!isScheduleLocked) {
      if (clashResult.candidateClashes.length > 0) {
        showToast(
          `Cannot lock schedule: ${clashResult.candidateClashes.length} candidate clash(es) must be resolved before locking.`,
          "error"
        );
        return;
      }
      if (scheduledEventsCount === 0) {
        showToast("Cannot lock an empty schedule. Please schedule competitions first.", "error");
        return;
      }
    }

    try {
      setIsTogglingLock(true);
      const targetState = !isScheduleLocked;
      const res = await toggleScheduleLockAction(targetState);
      if (res.success) {
        setIsScheduleLocked(res.isLocked);
        setLockedAt(res.lockedAt);
        showToast(
          res.isLocked
            ? "Timetable schedule locked & verified with 0 conflicts!"
            : "Timetable unlocked for modifications.",
          res.isLocked ? "success" : "info"
        );
        logAdminAction(
          "SCHEDULE_LOCK_TOGGLED",
          res.isLocked
            ? "Locked timetable schedule after verifying 0 conflicts"
            : "Unlocked timetable schedule for editing",
          { isLocked: res.isLocked, lockedAt: res.lockedAt }
        ).catch(() => {});
      } else {
        showToast(res.error || "Failed to update timetable lock status", "error");
      }
    } catch (err: any) {
      showToast(err?.message || "Error updating timetable lock", "error");
    } finally {
      setIsTogglingLock(false);
    }
  };

  // Handle Manual Modal Open
  const handleOpenManualModal = (event?: CompetitionEvent) => {
    if (event) {
      setEditingEvent(event);
      // Format start_time for datetime-local input
      const startIso = event.start_time || event.scheduled_time || "";
      let startVal = "";
      if (startIso) {
        try {
          const d = new Date(startIso);
          if (!isNaN(d.getTime())) {
            startVal = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16);
          }
        } catch {}
      }

      const endIso = event.end_time || "";
      let endVal = "";
      if (endIso) {
        try {
          const d = new Date(endIso);
          if (!isNaN(d.getTime())) {
            endVal = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16);
          }
        } catch {}
      }

      setManualForm({
        start_time: startVal,
        end_time: endVal,
        venue_name: event.venue_name || event.venue || "",
      });
    } else {
      setEditingEvent(null);
      setManualForm({
        start_time: "",
        end_time: "",
        venue_name: "",
      });
    }
    setIsManualModalOpen(true);
  };

  // Instant Live Clash Check within Manual Modal
  const manualModalConflicts = useMemo(() => {
    if (!editingEvent || !manualForm.start_time) return [];

    const simulatedStart = new Date(manualForm.start_time).getTime();
    if (isNaN(simulatedStart)) return [];

    let simulatedEnd = manualForm.end_time
      ? new Date(manualForm.end_time).getTime()
      : simulatedStart + 45 * 60 * 1000;
    if (isNaN(simulatedEnd) || simulatedEnd <= simulatedStart) {
      simulatedEnd = simulatedStart + 45 * 60 * 1000;
    }

    const simulatedEvent: CompetitionEvent = {
      ...editingEvent,
      start_time: new Date(simulatedStart).toISOString(),
      end_time: new Date(simulatedEnd).toISOString(),
      venue_name: manualForm.venue_name,
      venue: manualForm.venue_name,
    };

    // Replace editingEvent in test list
    const simulatedEvents = events.map((e) =>
      e.id === editingEvent.id ? simulatedEvent : e
    );

    const testClashes = detectClashes(simulatedEvents, registrations);
    return testClashes.candidateClashes.filter(
      (c) => c.eventA.id === editingEvent.id || c.eventB.id === editingEvent.id
    );
  }, [editingEvent, manualForm, events, registrations]);

  // Save Manual Schedule
  const handleSaveManualSchedule = async () => {
    if (isScheduleLocked) {
      showToast("Cannot modify schedule: timetable is locked. Unlock schedule first.", "error");
      return;
    }
    if (!editingEvent) return;
    if (!manualForm.start_time) {
      showToast("Please enter a valid start time", "error");
      return;
    }

    try {
      setIsSavingManual(true);
      const startIso = new Date(manualForm.start_time).toISOString();
      let endIso: string | null = null;
      if (manualForm.end_time) {
        const parsed = new Date(manualForm.end_time);
        if (!isNaN(parsed.getTime())) {
          endIso = parsed.toISOString();
        }
      }
      if (!endIso) {
        endIso = new Date(new Date(startIso).getTime() + 45 * 60 * 1000).toISOString();
      }

      const res = await updateEventScheduleAction(editingEvent.id, {
        start_time: startIso,
        end_time: endIso,
        venue_name: manualForm.venue_name.trim(),
      });

      if (!res.success) {
        showToast(res.error || "Failed to update schedule", "error");
        return;
      }

      // Optimistic update
      const updatedList = events.map((e) => {
        if (e.id === editingEvent.id) {
          return {
            ...e,
            start_time: startIso,
            end_time: endIso,
            scheduled_time: startIso,
            venue: manualForm.venue_name.trim() || e.venue,
            venue_name: manualForm.venue_name.trim() || e.venue,
          };
        }
        return e;
      });

      onEventsUpdated(updatedList);
      setIsManualModalOpen(false);
      showToast(`Schedule saved for "${editingEvent.name}"`, "success");
      logAdminAction(
        "SCHEDULE_UPDATED",
        `Updated schedule for "${editingEvent.name}" (${manualForm.venue_name.trim()} at ${manualForm.start_time})`,
        {
          eventId: editingEvent.id,
          eventName: editingEvent.name,
          start: startIso,
          end: endIso,
          venue: manualForm.venue_name.trim(),
        }
      ).catch(() => {});
    } catch (err: any) {
      showToast(err?.message || "Error saving schedule", "error");
    } finally {
      setIsSavingManual(false);
    }
  };

  // Quick preset duration buttons (+30m, +45m, +1h, +1.5h, +2h)
  const applyDurationPreset = (minutes: number) => {
    if (!manualForm.start_time) return;
    const startMs = new Date(manualForm.start_time).getTime();
    if (isNaN(startMs)) return;
    const endMs = startMs + minutes * 60 * 1000;
    const endLocal = new Date(endMs - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setManualForm((prev) => ({ ...prev, end_time: endLocal }));
  };

  // Handle CSV File Upload
  const handleCSVFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);
    setCsvFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = (event.target?.result as string) || "";
      const result = parseScheduleCSV(text, events);
      setParsedResult(result);
    };
    reader.readAsText(file);
  };

  // Apply Bulk CSV Schedule
  const handleApplyBulkSchedule = async () => {
    if (isScheduleLocked) {
      showToast("Cannot bulk import: timetable is locked. Unlock schedule first.", "error");
      return;
    }
    if (!parsedResult || parsedResult.validRowsToApply.length === 0) {
      showToast("No valid rows ready to apply", "error");
      return;
    }

    try {
      setIsApplyingBulk(true);
      const res = await bulkUploadEventScheduleAction(parsedResult.validRowsToApply);

      if (!res.success) {
        showToast(res.error || "Failed to import schedule", "error");
        return;
      }

      // Optimistically update events state
      const updateMap = new Map<string, { start_time: string; end_time: string; venue_name: string }>();
      parsedResult.validRowsToApply.forEach((r) => updateMap.set(r.eventId, r));

      const updatedList = events.map((e) => {
        const item = updateMap.get(e.id);
        if (item) {
          return {
            ...e,
            start_time: item.start_time,
            end_time: item.end_time,
            scheduled_time: item.start_time,
            venue: item.venue_name,
            venue_name: item.venue_name,
          };
        }
        return e;
      });

      onEventsUpdated(updatedList);
      setIsBulkModalOpen(false);
      setCsvFile(null);
      setParsedResult(null);

      logAdminAction(
        "SCHEDULE_BULK_UPLOAD",
        `Bulk imported timetable schedule for ${parsedResult.validRowsToApply.length} events`,
        { count: parsedResult.validRowsToApply.length }
      );

      // Run clash detection check immediately
      const postClashes = detectClashes(updatedList, registrations);
      if (postClashes.candidateClashes.length > 0) {
        showToast(
          `Schedule imported (${res.count} events). ⚠️ ${postClashes.candidateClashes.length} candidate clashes detected!`,
          "info"
        );
      } else {
        showToast(`Successfully scheduled ${res.count} events with 0 candidate clashes!`, "success");
      }
    } catch (err: any) {
      showToast(err?.message || "Failed to apply schedule", "error");
    } finally {
      setIsApplyingBulk(false);
    }
  };

  // Download Sample Template CSV
  const handleDownloadSampleCSV = () => {
    const csvStr = generateSampleScheduleCSV(events);
    const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "cognizium26-timetable-template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Downloaded sample timetable template", "info");
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={cn(
            "fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl font-mono text-xs shadow-2xl flex items-center gap-3 border transition-all animate-in slide-in-from-bottom-2",
            toastType === "success"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-300"
              : toastType === "error"
              ? "bg-rose-950/90 border-rose-500/40 text-rose-300"
              : "bg-amber-950/90 border-amber-500/40 text-amber-300"
          )}
        >
          {toastType === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toastType === "error" ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="ml-2 text-zinc-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Header Bar */}
      <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-900 pb-4">
          <div className="flex items-center gap-3">
            {onOpenMobileSidebar && (
              <button
                onClick={onOpenMobileSidebar}
                className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2 font-mono">
                <CalendarClock className="w-5 h-5 text-[#86f5f6]" /> Timetable & Schedule Manager
              </h3>
              <p className="text-xs text-zinc-400 mt-1 font-mono">
                Event scheduling, venue allocation & automated candidate clash detection
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap font-mono text-xs">
            <button
              onClick={() => setIsBulkModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold hover:scale-105 transition-all shadow-md flex items-center gap-2 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4 text-black" />
              <span>Bulk Upload Schedule (CSV)</span>
            </button>

            <button
              onClick={handleDownloadSampleCSV}
              className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors flex items-center gap-1.5"
              title="Download CSV Template"
            >
              <Download className="w-4 h-4 text-[#86f5f6]" />
              <span className="hidden md:inline">Sample CSV</span>
            </button>

            {clashResult.totalClashesCount > 0 ? (
              <button
                onClick={() => setIsClashModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-300 font-bold hover:bg-rose-500/20 transition-all flex items-center gap-1.5 animate-pulse cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>Audit Clashes ({clashResult.candidateClashes.length})</span>
              </button>
            ) : (
              <span className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>0 Clashes</span>
              </span>
            )}

            {/* Schedule Verification & Locking Control */}
            {isScheduleLocked ? (
              <button
                type="button"
                onClick={handleToggleScheduleLock}
                disabled={isTogglingLock}
                className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold hover:bg-emerald-500/25 transition-all flex items-center gap-2 cursor-pointer shadow-md"
                title={
                  lockedAt
                    ? `Schedule verified & locked on ${formatTimestampToDisplay(new Date(lockedAt).getTime())}. Click to unlock.`
                    : "Schedule is verified & locked with 0 conflicts. Click to unlock."
                }
              >
                {isTogglingLock ? (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <div className="flex flex-col text-left">
                  <span className="text-[0.625rem] font-extrabold tracking-wide uppercase text-emerald-300">
                    Schedule Locked
                  </span>
                  <span className="text-[0.5625rem] text-emerald-400/80 -mt-0.5">
                    Verified (0 Clashes)
                  </span>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleToggleScheduleLock}
                disabled={isTogglingLock}
                className={cn(
                  "px-3.5 py-2 rounded-xl border font-bold transition-all flex items-center gap-2 cursor-pointer shadow-md",
                  clashResult.candidateClashes.length > 0
                    ? "bg-zinc-900/80 border-zinc-800 text-zinc-500 hover:border-rose-500/40 hover:text-zinc-400"
                    : "bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
                )}
                title={
                  clashResult.candidateClashes.length > 0
                    ? `Cannot lock schedule: ${clashResult.candidateClashes.length} candidate conflict(s) must be resolved first`
                    : "Lock and verify final timetable once all conflicts are cleared"
                }
              >
                {isTogglingLock ? (
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <div className="flex flex-col text-left">
                  <span className="text-[0.625rem] font-extrabold tracking-wide uppercase">
                    Lock Schedule
                  </span>
                  <span className="text-[0.5625rem] text-zinc-400 -mt-0.5">
                    {clashResult.candidateClashes.length > 0
                      ? `Resolve ${clashResult.candidateClashes.length} clashes`
                      : "0 Conflicts • Ready"}
                  </span>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* High-Visibility Clash Alert Banner */}
        {clashResult.candidateClashes.length > 0 && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 font-mono text-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-lg shadow-rose-950/20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-rose-200 text-sm flex items-center gap-2">
                  <span>TIMETABLE OVERLAP ALERT:</span>
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 font-extrabold text-xs">
                    {clashResult.candidateClashes.length} Candidate Conflict{clashResult.candidateClashes.length === 1 ? "" : "s"}
                  </span>
                </div>
                <p className="text-zinc-400 text-xs mt-0.5">
                  {clashResult.clashingCandidateCount} unique candidate{clashResult.clashingCandidateCount === 1 ? "" : "s"} enrolled in simultaneously overlapping competitions.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end md:self-auto">
              <button
                onClick={() => {
                  setClashFilter("clashes");
                  showToast("Filtered view to show only clashing events", "info");
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-semibold"
              >
                Filter Clashing Events
              </button>
              <button
                onClick={() => setIsClashModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-rose-500 text-black font-extrabold text-xs hover:scale-105 transition-all shadow-md"
              >
                Review & Resolve
              </button>
            </div>
          </div>
        )}

        {/* Summary Telemetry Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs">
          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-zinc-500 uppercase tracking-wider text-[0.625rem]">Total Competitions</span>
            <div className="text-2xl font-bold text-white font-mono">{events.length}</div>
            <span className="text-zinc-400 text-[0.625rem]">Active Fest Lineup</span>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-zinc-500 uppercase tracking-wider text-[0.625rem]">Scheduled Events</span>
            <div className="text-2xl font-bold text-[#86f5f6] font-mono">
              {scheduledEventsCount} <span className="text-sm font-normal text-zinc-500">/ {events.length}</span>
            </div>
            <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden mt-1">
              <div
                className="bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] h-full transition-all duration-500"
                style={{ width: `${scheduleProgressPercent}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-zinc-500 uppercase tracking-wider text-[0.625rem]">Active Venues</span>
            <div className="text-2xl font-bold text-zinc-100 font-mono">{allVenues.length}</div>
            <span className="text-zinc-400 text-[0.625rem]">
              {clashResult.venueClashes.length > 0 ? (
                <span className="text-rose-400">{clashResult.venueClashes.length} Venue Overlaps</span>
              ) : (
                "Allocated Stages"
              )}
            </span>
          </div>

          <div
            className={cn(
              "p-4 rounded-xl border space-y-1 cursor-pointer transition-all",
              clashResult.candidateClashes.length > 0
                ? "bg-rose-950/20 border-rose-500/40 hover:bg-rose-950/40"
                : "bg-emerald-950/20 border-emerald-500/30"
            )}
            onClick={() => {
              if (clashResult.candidateClashes.length > 0) setIsClashModalOpen(true);
            }}
          >
            <span className="text-zinc-500 uppercase tracking-wider text-[0.625rem]">Candidate Clashes</span>
            <div
              className={cn(
                "text-2xl font-bold font-mono",
                clashResult.candidateClashes.length > 0 ? "text-rose-400" : "text-emerald-400"
              )}
            >
              {clashResult.candidateClashes.length}
            </div>
            <span className="text-[0.625rem] text-zinc-400">
              {clashResult.candidateClashes.length > 0 ? "Click to view overlap audit" : "All clear & conflict free"}
            </span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 font-mono text-xs bg-black p-3 rounded-2xl border border-zinc-800">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search event, venue, or stage..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2 text-xs placeholder:text-zinc-500 focus:outline-none focus:border-[#86f5f6]/50 transition-all"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Date Filter */}
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
            >
              <option value="all">All Dates</option>
              {allDates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {/* Venue Filter */}
            <select
              value={venueFilter}
              onChange={(e) => setVenueFilter(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
            >
              <option value="all">All Venues</option>
              {allVenues.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
            >
              <option value="all">All Categories</option>
              <option value="Stage">Stage Events</option>
              <option value="Off-Stage">Off-Stage Events</option>
            </select>

            {/* Clash Status Filter */}
            <select
              value={clashFilter}
              onChange={(e) => setClashFilter(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#86f5f6]"
            >
              <option value="all">All Statuses</option>
              <option value="clashes">⚠️ Only Clashing Events</option>
              <option value="scheduled">Scheduled Events</option>
              <option value="unscheduled">Unscheduled Events</option>
            </select>

            {(searchQuery || dateFilter !== "all" || venueFilter !== "all" || categoryFilter !== "all" || clashFilter !== "all") && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setDateFilter("all");
                  setVenueFilter("all");
                  setCategoryFilter("all");
                  setClashFilter("all");
                }}
                className="px-2.5 py-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white text-xs"
                title="Reset Filters"
              >
                Reset
              </button>
            )}

            {/* View Mode Switcher: Table View vs Parallel Stages Grid */}
            <div className="flex items-center rounded-xl bg-zinc-900 p-1 border border-zinc-800 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer",
                  viewMode === "table"
                    ? "bg-zinc-800 text-white shadow-sm font-bold"
                    : "text-zinc-400 hover:text-white"
                )}
                title="Switch to Master Table View"
              >
                <List className="w-3.5 h-3.5" />
                <span>Table View</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("parallel")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer",
                  viewMode === "parallel"
                    ? "bg-gradient-to-r from-[#86f5f6]/20 to-[#f5f8a9]/20 border border-[#86f5f6]/40 text-[#86f5f6] font-bold shadow-sm"
                    : "text-zinc-400 hover:text-white"
                )}
                title="Switch to Parallel Stages Grid (Multi-Stage Operations Matrix)"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#86f5f6]" />
                <span>Parallel Stages Grid</span>
              </button>
            </div>
          </div>
        </div>

        {/* VIEW 1: TIMETABLE MASTER DATA TABLE */}
        {viewMode === "table" && (
          <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead>
                <tr className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-4 text-center">#</th>
                  <th className="py-2.5 px-4 text-left">Competition</th>
                  <th className="py-2.5 px-4 text-left">Venue / Stage</th>
                  <th className="py-2.5 px-4 text-left">Scheduled Time Window</th>
                  <th className="py-2.5 px-4 text-center">Candidates</th>
                  <th className="py-2.5 px-4 text-left">Clash Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-zinc-500 text-xs">
                      No competitions match your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredEvents.map((evt, idx) => {
                    const hasSchedule = Boolean(evt.start_time || evt.scheduled_time);
                    const startDisplay = evt.start_time || evt.scheduled_time;
                    const endDisplay = evt.end_time;
                    const venueLabel = evt.venue_name || evt.venue;
                    const clashCount = clashResult.clashCountByEventId[evt.id] || 0;
                    const candCount = registrations.filter((r) => r.event_id === evt.id).length;
                    const isExpanded = expandedClashEventId === evt.id;

                    return (
                      <React.Fragment key={evt.id}>
                        <tr
                          className={cn(
                            "border-b border-zinc-800/80 hover:bg-zinc-900/40 transition-colors",
                            clashCount > 0 && "bg-rose-950/10"
                          )}
                        >
                          <td className="py-3 px-4 text-center text-zinc-500 font-bold">{idx + 1}</td>

                          {/* Competition Details */}
                          <td className="py-3 px-4 text-left">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold text-zinc-100 text-sm">{evt.name}</span>
                              <div className="flex items-center gap-2 text-[0.6875rem] text-zinc-400">
                                <span className="px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                                  {evt.bucket?.replace(/_/g, " ") || "Hi-Zone"}
                                </span>
                                <span>•</span>
                                <span>{evt.category || "General"}</span>
                                <span>•</span>
                                <span className="text-zinc-500">{evt.event_type || "Individual"}</span>
                              </div>
                            </div>
                          </td>

                          {/* Venue / Stage */}
                          <td className="py-3 px-4 text-left">
                            {venueLabel ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 font-medium text-xs">
                                <MapPin className="w-3.5 h-3.5 text-[#86f5f6] shrink-0" />
                                <span>{venueLabel}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900/60 text-zinc-500 text-[0.6875rem] border border-zinc-800/60">
                                <AlertCircle className="w-3 h-3" /> Unassigned
                              </span>
                            )}
                          </td>

                          {/* Time Window */}
                          <td className="py-3 px-4 text-left">
                            {hasSchedule ? (
                              <div className="flex flex-col gap-0.5">
                                <div className="font-bold text-zinc-200 flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  <span>{formatTimestampToDisplay(new Date(startDisplay!).getTime())}</span>
                                </div>
                                {endDisplay && (
                                  <div className="text-[0.6875rem] text-zinc-400 pl-5">
                                    → {formatTimestampToDisplay(new Date(endDisplay).getTime())}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-zinc-500 text-xs">
                                <Clock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                                <span>Not Scheduled</span>
                              </span>
                            )}
                          </td>

                          {/* Candidates Count */}
                          <td className="py-3 px-4 text-center font-bold text-zinc-300">
                            <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs">
                              {candCount}
                            </span>
                          </td>

                          {/* Clash Status with Prominent Warning & Inline View Clashes Button */}
                          <td className="py-3 px-4 text-left">
                            {clashCount > 0 ? (
                              <div className="flex flex-col gap-1.5 items-start">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold text-xs">
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                  <span>
                                    Warning: {clashCount} Candidate{clashCount === 1 ? "" : "s"} have overlapping schedules
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setExpandedClashEventId(isExpanded ? null : evt.id)}
                                  className={cn(
                                    "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer shadow-sm",
                                    isExpanded
                                      ? "bg-zinc-800 text-white border-zinc-700"
                                      : "bg-rose-950/50 text-rose-200 border-rose-500/40 hover:bg-rose-900/60 hover:text-white"
                                  )}
                                >
                                  <Eye className="w-3 h-3 text-[#86f5f6]" />
                                  <span>{isExpanded ? "Hide Clashes" : "View Clashes"}</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3 h-3 ml-0.5" />
                                  ) : (
                                    <ChevronDown className="w-3 h-3 ml-0.5" />
                                  )}
                                </button>
                              </div>
                            ) : hasSchedule ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <span>No Conflicts</span>
                              </span>
                            ) : (
                              <span className="text-zinc-600 text-[0.6875rem]">Unscheduled</span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleOpenManualModal(evt)}
                              className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-[#86f5f6]/50 hover:bg-zinc-800 transition-all font-semibold flex items-center gap-1.5 ml-auto cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#86f5f6]" />
                              <span>{hasSchedule ? "Edit" : "Schedule"}</span>
                            </button>
                          </td>
                        </tr>

                        {/* Inline Expandable Clash Resolution Panel */}
                        {isExpanded && clashCount > 0 && (
                          <tr className="bg-zinc-950 border-b border-rose-500/30">
                            <td colSpan={7} className="p-4 bg-zinc-900/40 border-y border-rose-500/30">
                              <div className="space-y-3 font-mono">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-zinc-800">
                                  <div className="flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                                    <span className="text-xs font-bold text-white uppercase tracking-wider">
                                      Schedule Conflict Resolution: {evt.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[0.6875rem] text-zinc-400">Quick Shift Timing:</span>
                                    {[15, 30, 60].map((mins) => (
                                      <button
                                        key={mins}
                                        type="button"
                                        onClick={() => handleQuickShift(evt, mins)}
                                        disabled={isScheduleLocked}
                                        className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700 text-[0.6875rem] font-bold transition-all flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                                        title={`Shift start & end time by +${mins} minutes`}
                                      >
                                        <span>+{mins < 60 ? `${mins}m` : "1h"} Shift</span>
                                      </button>
                                    ))}

                                    {/* Quick Stage Swap */}
                                    <div className="flex items-center gap-1.5 pl-2 border-l border-zinc-800">
                                      <span className="text-[0.6875rem] text-zinc-400">Stage:</span>
                                      <select
                                        value={evt.venue_name || evt.venue || ""}
                                        onChange={(e) => handleQuickVenueChange(evt, e.target.value)}
                                        disabled={isScheduleLocked}
                                        className="bg-zinc-900 border border-zinc-700 text-zinc-200 rounded-md px-2 py-1 text-[0.6875rem] focus:outline-none focus:border-[#86f5f6] disabled:opacity-40"
                                      >
                                        <option value="">Choose Stage</option>
                                        {allVenues.map((v) => (
                                          <option key={v} value={v}>
                                            {v}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleOpenManualModal(evt)}
                                      className="px-2 py-1 rounded-md bg-zinc-800 text-[#86f5f6] border border-zinc-700 text-[0.6875rem] font-bold hover:bg-zinc-700 transition-all flex items-center gap-1 cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      <span>Edit Schedule</span>
                                    </button>
                                  </div>
                                </div>

                                {/* Clashing Candidates Listing */}
                                {(() => {
                                  const evtClashes = getClashesForEvent(evt.id, clashResult.candidateClashes);
                                  if (evtClashes.length === 0) {
                                    return (
                                      <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-500/30 text-emerald-300 text-xs">
                                        ✓ All candidate clashes for this competition have been resolved!
                                      </div>
                                    );
                                  }

                                  return (
                                    <div className="space-y-2">
                                      <span className="text-[0.6875rem] font-bold text-zinc-400 uppercase tracking-wider block">
                                        Affected Candidates ({evtClashes.length})
                                      </span>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        {evtClashes.map((c) => {
                                          const otherEvent = c.eventA.id === evt.id ? c.eventB : c.eventA;
                                          return (
                                            <div
                                              key={c.id}
                                              className="p-2.5 rounded-lg bg-zinc-950 border border-rose-500/30 space-y-1.5 text-xs"
                                            >
                                              <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-1.5">
                                                  <span className="font-bold text-white">{c.candidateName}</span>
                                                  <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-300 font-mono text-[0.625rem]">
                                                    {c.chestNumber}
                                                  </span>
                                                  <span className="px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 text-[0.625rem]">
                                                    {c.teamName}
                                                  </span>
                                                </div>
                                                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[0.625rem] font-bold">
                                                  {c.overlapDurationMinutes}m overlap
                                                </span>
                                              </div>

                                              <div className="text-[0.6875rem] text-zinc-400 flex items-center gap-1.5">
                                                <span>Overlaps with:</span>
                                                <strong className="text-zinc-200">{otherEvent.name}</strong>
                                                <span className="text-zinc-500">at</span>
                                                <span className="text-[#86f5f6]">{otherEvent.venue}</span>
                                              </div>

                                              <div className="flex items-center justify-between text-[0.625rem] text-zinc-500 pt-1 border-t border-zinc-900">
                                                <span>Window: {c.overlapWindow}</span>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const fullOther = events.find((e) => e.id === otherEvent.id);
                                                    if (fullOther) handleOpenManualModal(fullOther);
                                                  }}
                                                  className="text-[#86f5f6] hover:underline font-bold"
                                                >
                                                  Reschedule {otherEvent.name} →
                                                </button>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: PARALLEL STAGES GRID (MULTI-STAGE OPERATIONS MATRIX) */}
        {viewMode === "parallel" && (
          <div className="space-y-4 font-mono">
            {/* Explanatory Banner */}
            <div className="flex items-center justify-between flex-wrap gap-2 p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-xs">
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-[#86f5f6]" />
                <span className="text-zinc-300 font-semibold">
                  Multi-Stage Operations Matrix — Simultaneous events across stages without participant clashes
                </span>
              </div>
              <span className="text-[0.6875rem] text-zinc-400">
                {parallelSlots.length} Parallel Time Block{parallelSlots.length === 1 ? "" : "s"}
              </span>
            </div>

            {parallelSlots.length === 0 ? (
              <div className="p-12 text-center rounded-2xl border border-zinc-800 bg-zinc-950 text-zinc-500 space-y-2">
                <CalendarClock className="w-8 h-8 text-zinc-600 mx-auto" />
                <div className="text-sm font-bold text-zinc-300">No Scheduled Competitions to Display</div>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  Assign time slots to events or upload a CSV schedule to visualize parallel stages running simultaneously.
                </p>
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(true)}
                  className="mt-3 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black text-xs font-bold hover:scale-105 transition-all cursor-pointer"
                >
                  Upload CSV Timetable
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {parallelSlots.map((slot, sIdx) => {
                  const hasCandidateClash = slot.events.some(
                    (e) => (clashResult.clashCountByEventId[e.id] || 0) > 0
                  );
                  const activeStagesCount = new Set(
                    slot.events.map((e) => e.venue_name || e.venue || "Unassigned")
                  ).size;

                  return (
                    <div
                      key={sIdx}
                      className={cn(
                        "rounded-2xl border bg-zinc-950 p-4 space-y-4 transition-all shadow-md",
                        hasCandidateClash
                          ? "border-rose-500/40 bg-rose-950/10"
                          : "border-zinc-800 hover:border-zinc-700"
                      )}
                    >
                      {/* Slot Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800/80 text-xs">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-amber-400 shrink-0">
                            <Clock className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-bold text-white text-sm">
                              {slot.slotLabel} → {formatTimestampToDisplay(slot.endMs)}
                            </span>
                            <span className="text-[0.6875rem] text-zinc-400 block">
                              Duration: {Math.max(1, Math.round((slot.endMs - slot.startMs) / (60 * 1000)))} mins
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-[0.6875rem] font-semibold">
                            {slot.events.length} Parallel Event{slot.events.length === 1 ? "" : "s"} across {activeStagesCount} Stage{activeStagesCount === 1 ? "" : "s"}
                          </span>

                          {hasCandidateClash ? (
                            <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-[0.6875rem] flex items-center gap-1.5 animate-pulse">
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                              <span>Candidate Overlap Alert</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-[0.6875rem] flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>0 Conflicts (Parallel OK)</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Parallel Event Cards Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                        {slot.events.map((evt) => {
                          const candCount = registrations.filter((r) => r.event_id === evt.id).length;
                          const clashCount = clashResult.clashCountByEventId[evt.id] || 0;
                          const venueLabel = evt.venue_name || evt.venue || "Unassigned Stage";
                          const isExpanded = expandedClashEventId === evt.id;

                          return (
                            <div
                              key={evt.id}
                              className={cn(
                                "rounded-xl border p-3.5 space-y-3 transition-all flex flex-col justify-between",
                                clashCount > 0
                                  ? "bg-rose-950/20 border-rose-500/40 shadow-lg shadow-rose-950/20"
                                  : "bg-zinc-900/50 border-zinc-800/80 hover:bg-zinc-900/80"
                              )}
                            >
                              <div className="space-y-2">
                                {/* Stage & Category Topline */}
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs font-bold">
                                    <MapPin className="w-3 h-3 text-[#86f5f6]" />
                                    <span>{venueLabel}</span>
                                  </span>
                                  <span className="text-[0.625rem] text-zinc-400 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                                    {evt.category || "General"}
                                  </span>
                                </div>

                                {/* Event Name */}
                                <div>
                                  <h5 className="font-bold text-white text-sm">{evt.name}</h5>
                                  <span className="text-[0.6875rem] text-zinc-400">
                                    {evt.bucket?.replace(/_/g, " ") || "Hi-Zone"} • {candCount} Candidates
                                  </span>
                                </div>

                                {/* Timings */}
                                <div className="text-[0.6875rem] text-zinc-300 flex items-center gap-1.5">
                                  <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                                  <span>
                                    {formatTimestampToDisplay(new Date(evt.start_time || evt.scheduled_time!).getTime())}
                                    {evt.end_time && ` → ${formatTimestampToDisplay(new Date(evt.end_time).getTime())}`}
                                  </span>
                                </div>

                                {/* Clash Status Badge & Warning */}
                                {clashCount > 0 ? (
                                  <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/40 space-y-1.5">
                                    <div className="text-rose-300 font-bold text-xs flex items-center gap-1">
                                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                      <span>
                                        Warning: {clashCount} Candidate{clashCount === 1 ? "" : "s"} have overlapping schedules
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setExpandedClashEventId(isExpanded ? null : evt.id)}
                                      className="text-[0.6875rem] font-bold text-[#86f5f6] hover:underline flex items-center gap-1 cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>{isExpanded ? "Hide Details" : "View Clashing Candidates"}</span>
                                    </button>
                                  </div>
                                ) : (
                                  <div className="px-2 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[0.6875rem] flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>✓ Parallel Running (0 Candidate Overlaps)</span>
                                  </div>
                                )}

                                {/* Clashing candidate breakdown when expanded */}
                                {isExpanded && clashCount > 0 && (
                                  <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1 text-[0.6875rem]">
                                    {getClashesForEvent(evt.id, clashResult.candidateClashes).map((c) => {
                                      const other = c.eventA.id === evt.id ? c.eventB : c.eventA;
                                      return (
                                        <div key={c.id} className="pb-1 border-b border-zinc-900 last:border-0">
                                          <div className="font-bold text-white">{c.candidateName} ({c.chestNumber})</div>
                                          <div className="text-zinc-400 text-[0.625rem]">
                                            Also in {other.name} ({other.venue})
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              {/* Card Actions / Quick Shifts */}
                              <div className="pt-2 border-t border-zinc-800 flex items-center justify-between gap-1 flex-wrap text-[0.6875rem]">
                                <div className="flex items-center gap-1">
                                  <span className="text-[0.625rem] text-zinc-500">Shift:</span>
                                  {[15, 30, 60].map((mins) => (
                                    <button
                                      key={mins}
                                      type="button"
                                      onClick={() => handleQuickShift(evt, mins)}
                                      disabled={isScheduleLocked}
                                      className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-[0.625rem] font-bold disabled:opacity-40 cursor-pointer"
                                      title={`Shift by +${mins}m`}
                                    >
                                      +{mins < 60 ? `${mins}m` : "1h"}
                                    </button>
                                  ))}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleOpenManualModal(evt)}
                                  className="px-2 py-1 rounded-lg bg-zinc-800 text-zinc-200 hover:text-white border border-zinc-700 text-[0.625rem] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3 text-[#86f5f6]" />
                                  <span>Edit</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL 1: Manual Schedule Editor */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95 font-mono">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-[#86f5f6]" />
                <h4 className="text-base font-bold text-white">
                  {editingEvent ? `Schedule: ${editingEvent.name}` : "Assign Event Schedule"}
                </h4>
              </div>
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Event Selector (if opened globally) */}
            {!editingEvent && (
              <div className="space-y-1.5 text-xs">
                <label className="text-zinc-400 font-semibold">Select Competition Event</label>
                <select
                  onChange={(e) => {
                    const found = events.find((ev) => ev.id === e.target.value);
                    if (found) handleOpenManualModal(found);
                  }}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs focus:outline-none focus:border-[#86f5f6]"
                >
                  <option value="">-- Choose Competition --</option>
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.bucket || "Hi-Zone"})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Venue Field */}
            <div className="space-y-1.5 text-xs">
              <label className="text-zinc-400 font-semibold flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#86f5f6]" /> Venue / Stage
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. Main Auditorium, Hall A, Stage 1..."
                  value={manualForm.venue_name}
                  onChange={(e) => setManualForm((p) => ({ ...p, venue_name: e.target.value }))}
                  className="flex-1 bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs focus:outline-none focus:border-[#86f5f6]"
                />
                {allVenues.length > 0 && (
                  <select
                    onChange={(e) => {
                      if (e.target.value) setManualForm((p) => ({ ...p, venue_name: e.target.value }));
                    }}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-xl px-2.5 text-xs"
                  >
                    <option value="">Presets</option>
                    {allVenues.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Start Time Field */}
            <div className="space-y-1.5 text-xs">
              <label className="text-zinc-400 font-semibold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-400" /> Start Date & Time
              </label>
              <input
                type="datetime-local"
                value={manualForm.start_time}
                onChange={(e) => setManualForm((p) => ({ ...p, start_time: e.target.value }))}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs focus:outline-none focus:border-[#86f5f6]"
              />
            </div>

            {/* End Time Field & Presets */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <label className="text-zinc-400 font-semibold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-400" /> End Date & Time
                </label>
                <div className="flex items-center gap-1 text-[0.625rem]">
                  <span className="text-zinc-500">Duration:</span>
                  {[30, 45, 60, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => applyDurationPreset(m)}
                      className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800"
                    >
                      +{m}m
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="datetime-local"
                value={manualForm.end_time}
                onChange={(e) => setManualForm((p) => ({ ...p, end_time: e.target.value }))}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs focus:outline-none focus:border-[#86f5f6]"
              />
            </div>

            {/* Live Conflict Engine Feedback within Modal */}
            {manualForm.start_time && (
              <div
                className={cn(
                  "p-3 rounded-xl border text-xs space-y-1",
                  manualModalConflicts.length > 0
                    ? "bg-rose-950/30 border-rose-500/40 text-rose-300"
                    : "bg-emerald-950/20 border-emerald-500/30 text-emerald-300"
                )}
              >
                {manualModalConflicts.length > 0 ? (
                  <>
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                      <span>
                        Conflict Warning: {manualModalConflicts.length} Candidate Overlap{manualModalConflicts.length === 1 ? "" : "s"} Detected!
                      </span>
                    </div>
                    <ul className="text-[0.6875rem] list-disc list-inside space-y-0.5 pl-1">
                      {manualModalConflicts.slice(0, 3).map((c, i) => (
                        <li key={i}>
                          <strong>{c.candidateName}</strong> ({c.chestNumber}) is also in{" "}
                          <strong>{c.eventA.id === editingEvent?.id ? c.eventB.name : c.eventA.name}</strong>
                        </li>
                      ))}
                      {manualModalConflicts.length > 3 && (
                        <li>...and {manualModalConflicts.length - 3} more</li>
                      )}
                    </ul>
                  </>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>✓ No candidate conflicts detected for this time slot</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-900 text-xs">
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingManual || !manualForm.start_time}
                onClick={handleSaveManualSchedule}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold flex items-center gap-2 hover:scale-105 transition-all disabled:opacity-50 cursor-pointer shadow-md"
              >
                {isSavingManual && <Loader2 className="w-4 h-4 animate-spin text-black" />}
                <span>Save Timetable Slot</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Bulk CSV Upload & Mapping Preview */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95 font-mono max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-[#86f5f6]" />
                <h4 className="text-base font-bold text-white">Bulk Upload Timetable Schedule (CSV)</h4>
              </div>
              <button
                onClick={() => {
                  setIsBulkModalOpen(false);
                  setParsedResult(null);
                  setCsvFile(null);
                }}
                className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 flex-1 pr-1 custom-scrollbar">
              {/* Dropzone & Template Download */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
                <div>
                  <span className="font-semibold text-zinc-200 text-xs block">
                    Upload Spreadsheet File (.csv)
                  </span>
                  <span className="text-[0.6875rem] text-zinc-400 block">
                    Columns: Event Name, Start Time, End Time, Venue
                  </span>
                </div>
                <button
                  onClick={handleDownloadSampleCSV}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs flex items-center gap-1.5 shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[#86f5f6]" />
                  <span>Download Sample Template</span>
                </button>
              </div>

              {/* Hidden File Input & Upload Trigger */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCSVFileChange}
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-zinc-800 hover:border-[#86f5f6]/50 rounded-2xl p-6 text-center cursor-pointer transition-all bg-zinc-900/20 hover:bg-zinc-900/40"
              >
                <FileSpreadsheet className="w-8 h-8 text-[#86f5f6] mx-auto mb-2" />
                <div className="font-bold text-zinc-200 text-xs">
                  {csvFileName ? csvFileName : "Click to browse or drop CSV file here"}
                </div>
                <span className="text-[0.6875rem] text-zinc-500 mt-1 block">
                  Automatically maps event names and standardizes dates
                </span>
              </div>

              {/* Parsed Result Preview */}
              {parsedResult && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-300">
                      Import Preview: {parsedResult.rows.length} Total Rows Parsed
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-bold text-[0.625rem]">
                        {parsedResult.matchedCount} Valid & Matched
                      </span>
                      {parsedResult.unmatchedCount > 0 && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-400 font-bold text-[0.625rem]">
                          {parsedResult.unmatchedCount} Unmatched
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 max-h-56 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-[0.6875rem]">
                      <thead>
                        <tr className="bg-zinc-900/90 border-b border-zinc-800 text-zinc-400 uppercase tracking-wider sticky top-0">
                          <th className="py-2 px-3">Row</th>
                          <th className="py-2 px-3">CSV Event Name</th>
                          <th className="py-2 px-3">Matched Event</th>
                          <th className="py-2 px-3">Venue</th>
                          <th className="py-2 px-3">Start Time</th>
                          <th className="py-2 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/60">
                        {parsedResult.rows.map((row, idx) => (
                          <tr key={idx} className={cn(!row.isValid && "bg-rose-950/10")}>
                            <td className="py-2 px-3 text-zinc-500">{row.csvRowIndex}</td>
                            <td className="py-2 px-3 text-zinc-200 font-medium">{row.rawEventName}</td>
                            <td className="py-2 px-3 text-zinc-400">
                              {row.matchedEventName || <span className="text-rose-400">None</span>}
                            </td>
                            <td className="py-2 px-3 text-zinc-400">{row.venue || "-"}</td>
                            <td className="py-2 px-3 text-zinc-300">
                              {row.startTime ? formatTimestampToDisplay(new Date(row.startTime).getTime()) : "-"}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold">
                              {row.isValid ? (
                                <span className="text-emerald-400">Ready</span>
                              ) : (
                                <span className="text-rose-400">{row.statusMessage}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-900 text-xs shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsBulkModalOpen(false);
                  setParsedResult(null);
                  setCsvFile(null);
                }}
                className="px-4 py-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isApplyingBulk || !parsedResult || parsedResult.validRowsToApply.length === 0}
                onClick={handleApplyBulkSchedule}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold flex items-center gap-2 hover:scale-105 transition-all disabled:opacity-50 cursor-pointer shadow-md"
              >
                {isApplyingBulk && <Loader2 className="w-4 h-4 animate-spin text-black" />}
                <span>
                  Confirm & Apply Schedule ({parsedResult?.validRowsToApply.length || 0} Events)
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Detailed Conflict Audit & Resolution Modal */}
      {isClashModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95 font-mono max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
                <h4 className="text-base font-bold text-white">
                  Timetable Clash Audit & Conflict Review ({clashResult.candidateClashes.length + clashResult.venueClashes.length})
                </h4>
              </div>
              <button
                onClick={() => setIsClashModalOpen(false)}
                className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 flex-1 pr-1 custom-scrollbar">
              {/* Candidate Conflicts Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs border-b border-zinc-900 pb-2">
                  <span className="font-bold text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-rose-400" />
                    Candidate Overlaps ({clashResult.candidateClashes.length})
                  </span>
                  <span className="text-[0.6875rem] text-zinc-500">
                    Same candidate scheduled across overlapping time slots
                  </span>
                </div>

                {clashResult.candidateClashes.length === 0 ? (
                  <div className="p-4 rounded-xl bg-zinc-900/40 text-center text-zinc-500 text-xs">
                    No candidate clashes detected.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {clashResult.candidateClashes.map((clash) => (
                      <div
                        key={clash.id}
                        className="p-3.5 rounded-xl bg-zinc-900/60 border border-rose-500/30 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-sm">{clash.candidateName}</span>
                            <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono text-[0.625rem]">
                              {clash.chestNumber}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[0.625rem]">
                              {clash.teamName}
                            </span>
                          </div>

                          <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[0.6875rem] font-bold">
                            {clash.overlapDurationMinutes} min overlap
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[0.6875rem] pt-1 border-t border-zinc-800/80">
                          {/* Event A */}
                          <div className="p-2 rounded-lg bg-zinc-950/80 border border-zinc-800 space-y-1">
                            <div className="font-bold text-zinc-200">{clash.eventA.name}</div>
                            <div className="text-zinc-400 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#86f5f6]" /> {clash.eventA.venue}
                            </div>
                            <div className="text-amber-400/90 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {clash.eventA.startTime}
                            </div>
                            <button
                              onClick={() => {
                                const ev = events.find((e) => e.id === clash.eventA.id);
                                if (ev) {
                                  setIsClashModalOpen(false);
                                  handleOpenManualModal(ev);
                                }
                              }}
                              className="mt-1 text-[0.625rem] text-[#86f5f6] hover:underline font-bold"
                            >
                              Reschedule Event A →
                            </button>
                          </div>

                          {/* Event B */}
                          <div className="p-2 rounded-lg bg-zinc-950/80 border border-zinc-800 space-y-1">
                            <div className="font-bold text-zinc-200">{clash.eventB.name}</div>
                            <div className="text-zinc-400 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#86f5f6]" /> {clash.eventB.venue}
                            </div>
                            <div className="text-amber-400/90 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {clash.eventB.startTime}
                            </div>
                            <button
                              onClick={() => {
                                const ev = events.find((e) => e.id === clash.eventB.id);
                                if (ev) {
                                  setIsClashModalOpen(false);
                                  handleOpenManualModal(ev);
                                }
                              }}
                              className="mt-1 text-[0.625rem] text-[#86f5f6] hover:underline font-bold"
                            >
                              Reschedule Event B →
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Venue Conflicts Section */}
              {clashResult.venueClashes.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-zinc-900">
                  <div className="flex items-center justify-between text-xs border-b border-zinc-900 pb-2">
                    <span className="font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-amber-400" />
                      Venue Overlaps ({clashResult.venueClashes.length})
                    </span>
                    <span className="text-[0.6875rem] text-zinc-500">
                      Two competitions scheduled at the same stage simultaneously
                    </span>
                  </div>

                  <div className="space-y-2">
                    {clashResult.venueClashes.map((vc) => (
                      <div
                        key={vc.id}
                        className="p-3 rounded-xl bg-zinc-900/60 border border-amber-500/30 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-amber-300">Venue: {vc.venueName}</span>
                          <span className="text-[0.625rem] text-zinc-400">{vc.overlapWindow}</span>
                        </div>
                        <div className="text-zinc-300 text-[0.6875rem]">
                          <strong>{vc.eventA.name}</strong> overlaps with <strong>{vc.eventB.name}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-zinc-900 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setIsClashModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
