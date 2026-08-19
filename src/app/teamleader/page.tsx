"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Team,
  CompetitionEvent,
  EventCandidate,
  generateSmartChestNumber,
  getEventsBySection,
  checkDuplicateNameRegistration,
} from "@/lib/types";
import {
  fetchTeams,
  fetchEvents,
  fetchRegistrations,
  insertRegistration,
  deleteRegistration,
  subscribeToRegistrations,
  isSupabaseConfigured,
} from "@/lib/supabaseData";
import {
  Lock,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Search,
  Sparkles,
  KeyRound,
  ArrowRight,
  Trash2,
  User,
  Radio,
  X,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TL_SESSION_KEY = "tl_active_team_id";

export default function TeamLeaderPortalPage() {
  // Supabase Live Data State
  const [teams, setTeams] = useState<Team[]>([]);
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Session authentication state (sessionStorage for auto-logout security)
  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);
  const [isAuthLoaded, setIsAuthLoaded] = useState(false);

  // Login Form State
  const [selectedTeamIdForLogin, setSelectedTeamIdForLogin] = useState<string>("");
  const [passcodeInput, setPasscodeInput] = useState("");
  const [loginError, setLoginError] = useState("");

  // Shared Registrations State
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [isRealtimeActive, setIsRealtimeActive] = useState(false);

  const [participantName, setParticipantName] = useState("");
  const [selectedSection, setSelectedSection] = useState<"Hizone" | "Pzone" | "Dzone">("Hizone");
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [eventSearchQuery, setEventSearchQuery] = useState("");

  const [toastMessage, setToastMessage] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load session & registrations on mount + subscribe to Supabase Realtime
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let isMounted = true;

    async function loadData() {
      setIsLoading(true);
      if (typeof window !== "undefined") {
        const storedTeamId = sessionStorage.getItem(TL_SESSION_KEY);
        if (storedTeamId) {
          setActiveTeamId(storedTeamId);
        }
        setIsAuthLoaded(true);
        setIsRealtimeActive(isSupabaseConfigured());

        const [tms, evts, regs] = await Promise.all([
          fetchTeams(),
          fetchEvents(),
          fetchRegistrations(),
        ]);

        if (!isMounted) return;

        setTeams(tms);
        setEvents(evts);
        setRegistrations(regs);
        if (tms.length > 0) setSelectedTeamIdForLogin(tms[0].id);
        setIsLoading(false);

        // Subscribe to Realtime Postgres changes
        unsubscribe = subscribeToRegistrations(
          (newReg) => {
            setRegistrations((prev) => [newReg, ...prev.filter((r) => r.id !== newReg.id)]);
          },
          (deletedId) => {
            setRegistrations((prev) => prev.filter((r) => r.id !== deletedId));
          },
          (updatedReg) => {
            setRegistrations((prev) => prev.map((r) => (r.id === updatedReg.id ? updatedReg : r)));
          }
        );
      }
    }

    loadData();

    return () => {
      isMounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  const currentTeam: Team | undefined = teams.find((t) => t.id === activeTeamId);
  const selectedTeamForLogin: Team | undefined =
    teams.find((t) => t.id === selectedTeamIdForLogin) || teams[0];

  // Available events based strictly on selected Section
  const availableEventsForSection = getEventsBySection(selectedSection, events);

  // Dynamically filter events by search query (name, category, venue)
  const filteredEventsForSection = useMemo(() => {
    if (!eventSearchQuery.trim()) return availableEventsForSection;
    const q = eventSearchQuery.toLowerCase().trim();
    return availableEventsForSection.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q)
    );
  }, [availableEventsForSection, eventSearchQuery]);

  // Auto-select first available event when Section or Event Search Query changes
  useEffect(() => {
    if (filteredEventsForSection.length > 0) {
      const isCurrentValid = filteredEventsForSection.some((e) => e.id === selectedEventId);
      if (!isCurrentValid) {
        setSelectedEventId(filteredEventsForSection[0].id);
      }
    } else {
      setSelectedEventId("");
    }
  }, [selectedSection, filteredEventsForSection, selectedEventId]);

  const currentEvent =
    events.find((e) => e.id === selectedEventId) ||
    filteredEventsForSection[0] ||
    availableEventsForSection[0];

  // Smart Encoded chest number (e.g., COG4032)
  const previewChestNumber = currentTeam
    ? generateSmartChestNumber(selectedSection, currentTeam, registrations, teams)
    : "COG4011";

  // Duplicate Name Check
  const duplicateStatus = participantName.trim() && selectedEventId
    ? checkDuplicateNameRegistration(participantName, selectedEventId, registrations)
    : { isDuplicate: false };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  // Login Handler (Validates unique team passcode based on House Code)
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    if (!selectedTeamForLogin || passcodeInput.trim() !== selectedTeamForLogin.passcode) {
      setLoginError(
        `Invalid passcode for ${selectedTeamForLogin?.name || 'selected team'}! Use house passcode "${selectedTeamForLogin?.passcode}".`
      );
      return;
    }

    sessionStorage.setItem(TL_SESSION_KEY, selectedTeamIdForLogin);
    setActiveTeamId(selectedTeamIdForLogin);
    setPasscodeInput("");
    showToast(`Welcome ${selectedTeamForLogin.name} Leader! Session started.`);
  };

  // Logout Handler
  const handleLogout = () => {
    sessionStorage.removeItem(TL_SESSION_KEY);
    setActiveTeamId(null);
    setPasscodeInput("");
    setLoginError("");
  };

  // Registration Submit Handler (Pushes to Supabase Database)
  const handleRegisterParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTeam || !participantName.trim() || !currentEvent || duplicateStatus.isDuplicate || isSubmitting) return;

    setIsSubmitting(true);
    const assignedChestNumber = generateSmartChestNumber(selectedSection, currentTeam, registrations, teams);

    const newId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `ec-${Date.now()}`;

    const candId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `cand-manual-${Date.now()}`;

    const newRegistration: EventCandidate = {
      id: newId,
      event_id: currentEvent.id,
      candidate_id: candId,
      candidate_name: participantName.trim(),
      team_name: currentTeam.name,
      team_color: currentTeam.color_hex,
      checkin_status: "pending",
      points_awarded: 0,
      chest_number: assignedChestNumber,
      section: selectedSection,
    };

    // Push to Supabase database (and local cache fallback)
    const result = await insertRegistration(newRegistration);
    setRegistrations((prev) => [result, ...prev.filter((r) => r.id !== result.id)]);

    showToast(`Registered ${participantName.trim()} in Supabase DB [Chest No: ${assignedChestNumber}]!`);

    // Reset form
    setParticipantName("");
    setIsSubmitting(false);
  };

  // Remove Registration Handler (Deletes from Supabase Database)
  const handleRemoveRegistration = async (id: string, name: string, chestNo?: string) => {
    setRegistrations((prev) => prev.filter((r) => r.id !== id));
    await deleteRegistration(id, chestNo);
    showToast(`Removed registration for ${name} from Supabase DB`);
  };

  if (!isAuthLoaded || isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
          <span className="text-xs text-slate-400 font-mono">Loading Supabase Team Leader Console...</span>
        </div>
      </div>
    );
  }

  // --- UNAUTHENTICATED STATE: STRICT LOGIN SCREEN ---
  if (!activeTeamId || !currentTeam || !selectedTeamForLogin) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4">
        {toastMessage && (
          <div className="fixed top-6 right-6 z-50 bg-emerald-500 text-slate-950 font-bold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
            <CheckCircle2 className="w-5 h-5 text-slate-950" />
            {toastMessage}
          </div>
        )}

        <div className="w-full max-w-md bg-slate-900/90 p-6 sm:p-8 rounded-3xl border border-slate-800 backdrop-blur-xl shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold font-serif text-white">Team Leader Security Gate</h1>
            <p className="text-xs text-slate-400">
              Select your team and enter your team&apos;s house-code passcode to access portal
            </p>
          </div>

          {loginError && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-2xl text-xs text-red-300 flex items-center gap-2 animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">
                Select Your House / Team
              </label>
              <select
                value={selectedTeamIdForLogin}
                onChange={(e) => {
                  setSelectedTeamIdForLogin(e.target.value);
                  setPasscodeInput("");
                  setLoginError("");
                }}
                className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:border-amber-500 focus:outline-none"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.logo_symbol} {t.name} ({t.houseCode}) - Passcode: {t.passcode}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">
                Unique Passcode for {selectedTeamForLogin.name} ({selectedTeamForLogin.houseCode})
              </label>
              <input
                type="password"
                placeholder={`Enter passcode for ${selectedTeamForLogin.name} (e.g. ${selectedTeamForLogin.passcode})`}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm font-mono focus:border-amber-500 focus:outline-none"
                required
              />
            </div>

            <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Passcode for <strong>{selectedTeamForLogin.name} ({selectedTeamForLogin.houseCode})</strong>:
              </span>
              <button
                type="button"
                onClick={() => setPasscodeInput(selectedTeamForLogin.passcode)}
                className="font-mono text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 rounded-lg border border-amber-500/30 transition-all font-bold"
              >
                Auto-Fill ({selectedTeamForLogin.passcode})
              </button>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-slate-950 shadow-xl transition-all flex items-center justify-center gap-2"
            >
              Authenticate & Open Portal <ArrowRight className="w-4 h-4 text-slate-950" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- AUTHENTICATED STATE: TEAM LEADER WORKSPACE ---
  const myTeamRegistrations = registrations.filter((r) => r.team_name === currentTeam.name);
  const filteredMyRegistrations = myTeamRegistrations.filter((r) => {
    if (!searchFilter) return true;
    const q = searchFilter.toLowerCase();
    return (
      r.candidate_name.toLowerCase().includes(q) ||
      (r.chest_number && r.chest_number.toLowerCase().includes(q)) ||
      (r.section && r.section.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-amber-500 text-slate-950 font-bold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
          <CheckCircle2 className="w-5 h-5 text-slate-950" />
          {toastMessage}
        </div>
      )}

      {/* Header Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <span className="text-3xl">{currentTeam.logo_symbol}</span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold font-serif text-white tracking-tight">
                  {currentTeam.name} Leader Desk
                </h1>
                <span
                  className="text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider border"
                  style={{
                    backgroundColor: `${currentTeam.color_hex}20`,
                    borderColor: `${currentTeam.color_hex}40`,
                    color: currentTeam.color_hex,
                  }}
                >
                  {currentTeam.zone.replace("_", " ")}
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-semibold tracking-wider block">
                TEAM CODE: {currentTeam.code} • PASSCODE: {currentTeam.passcode}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {isRealtimeActive ? (
              <span className="text-xs text-emerald-400 font-mono hidden sm:flex items-center gap-1.5 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                Supabase Realtime Live
              </span>
            ) : (
              <span className="text-xs text-amber-400 font-mono hidden sm:flex items-center gap-1.5 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/20">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                Local Mode (No Supabase Env)
              </span>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 hover:text-rose-300 px-3 py-1.5 rounded-xl border border-rose-500/30 transition-all font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Overview Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block mb-1">
              Team Submissions
            </span>
            <span className="text-2xl font-black font-serif text-amber-400">
              {myTeamRegistrations.length}
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">Participants Registered</span>
          </div>

          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block mb-1">
              Hizone Registrations
            </span>
            <span className="text-2xl font-black font-serif text-emerald-400">
              {myTeamRegistrations.filter((r) => r.section === "Hizone").length}
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">Campus & Inter Events</span>
          </div>

          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider block mb-1">
              Pzone Registrations
            </span>
            <span className="text-2xl font-black font-serif text-purple-400">
              {myTeamRegistrations.filter((r) => r.section === "Pzone").length}
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">Primary Events</span>
          </div>

          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block mb-1">
              Dzone Registrations
            </span>
            <span className="text-2xl font-black font-serif text-cyan-400">
              {myTeamRegistrations.filter((r) => r.section === "Dzone").length}
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">District Events</span>
          </div>
        </div>

        {/* Data Entry Form */}
        <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 md:p-8 backdrop-blur-md space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Participant Entry & Global Chest Number Allocation
            </div>
            <h2 className="text-2xl font-bold font-serif text-white">Register Team Participant</h2>
            <p className="text-xs text-slate-400 mt-1">
              Enter participant name, choose Section (Hizone, Pzone, Dzone), and select event to issue a smart chest number (<span className="font-mono text-amber-400 font-bold">COG4032 format</span>).
            </p>
          </div>

          <form onSubmit={handleRegisterParticipant} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Step 1: Manual Participant Name Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 block">
                1. Participant Full Name <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Type participant's full name..."
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl pl-9 pr-4 py-2.5 text-sm font-semibold focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>
              <span className="text-[10px] text-slate-500 block">
                Direct text entry for student candidate name.
              </span>
            </div>

            {/* Step 2: Section & Section-Dependent Event */}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">
                  2. Select Section <span className="text-rose-400">*</span>
                </label>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value as "Hizone" | "Pzone" | "Dzone")}
                  className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:border-amber-500 focus:outline-none"
                >
                  <option value="Hizone">Hizone (Hi-Zone Campus & Inter Events)</option>
                  <option value="Pzone">Pzone (P-Zone Inter Events)</option>
                  <option value="Dzone">Dzone (D-Zone Inter Events)</option>
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-400 block">
                    3. Select Event (Filtered by {selectedSection}) <span className="text-rose-400">*</span>
                  </label>
                  {eventSearchQuery && (
                    <span className="text-[10px] font-bold text-amber-400">
                      {filteredEventsForSection.length} of {availableEventsForSection.length} events
                    </span>
                  )}
                </div>

                {/* Event Search Bar */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder={`Search ${selectedSection} events by name, category, venue...`}
                    value={eventSearchQuery}
                    onChange={(e) => setEventSearchQuery(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 text-white text-xs rounded-xl pl-9 pr-8 py-2 focus:outline-none focus:border-amber-500 transition-colors"
                  />
                  {eventSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setEventSearchQuery("")}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-white transition-colors"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Event Selection Dropdown */}
                <select
                  value={selectedEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:border-amber-500 focus:outline-none"
                >
                  {filteredEventsForSection.length === 0 ? (
                    <option value="">
                      {eventSearchQuery
                        ? `No events match "${eventSearchQuery}"`
                        : `No events available for ${selectedSection}`}
                    </option>
                  ) : (
                    filteredEventsForSection.map((evt) => (
                      <option key={evt.id} value={evt.id}>
                        {evt.name} ({evt.category}) - Venue: {evt.venue}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Step 3: Global Chest Number Preview & Submission */}
            <div className="space-y-3 flex flex-col justify-between">
              <div className="p-4 bg-slate-950 rounded-xl border border-amber-500/30 space-y-2">
                <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                  Auto-Generated Smart Encoded Chest Number
                </span>
                <div className="text-3xl font-black font-mono text-white tracking-widest bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/40 text-center">
                  {previewChestNumber}
                </div>
                <span className="text-[10px] text-slate-400 block text-center">
                  Encoded: COG + Zone (40/50/60) + Team Index + Member Seq (e.g. COG4032)
                </span>
              </div>

              {/* Duplicate Validation Status */}
              {duplicateStatus.isDuplicate ? (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{duplicateStatus.reason}</span>
                </div>
              ) : (
                <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Ready to register. Smart chest number ready.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={duplicateStatus.isDuplicate || !participantName.trim() || !selectedEventId || isSubmitting}
                className={cn(
                  "w-full py-3.5 rounded-xl font-bold text-sm transition-all shadow-xl flex items-center justify-center gap-2",
                  duplicateStatus.isDuplicate || !participantName.trim() || !selectedEventId || isSubmitting
                    ? "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700"
                    : "bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-slate-950 hover:scale-[1.01]"
                )}
              >
                {isSubmitting ? "Registering in Supabase DB..." : `Register & Issue Chest Number (${previewChestNumber})`}
              </button>
            </div>
          </form>
        </div>

        {/* Team Registrations Data Table */}
        <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 md:p-8 backdrop-blur-md space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-xl font-bold font-serif text-white">
                {currentTeam.name} Lineup Registrations ({myTeamRegistrations.length})
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Submitted participants and assigned smart chest numbers for {currentTeam.name}.
              </p>
            </div>

            {/* Search filter within team */}
            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search participant or chest no..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl pl-9 pr-4 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Chest Number</th>
                  <th className="py-3.5 px-4">Participant Name</th>
                  <th className="py-3.5 px-4">Section</th>
                  <th className="py-3.5 px-4">Event</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredMyRegistrations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No registrations recorded for {currentTeam.name}. Fill the form above to add team lineup items.
                    </td>
                  </tr>
                ) : (
                  filteredMyRegistrations.map((item) => {
                    const evt = events.find((e) => e.id === item.event_id);
                    return (
                      <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-amber-400">
                          <span className="bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg">
                            {item.chest_number || "COG4011"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-white">{item.candidate_name}</td>
                        <td className="py-3.5 px-4">
                          <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase">
                            {item.section || "Hizone"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-slate-200 block">
                            {evt?.name || item.event_id}
                          </span>
                          <span className="text-[10px] text-slate-400">{evt?.category}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                              item.checkin_status === "checked_in"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            )}
                          >
                            {item.checkin_status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => handleRemoveRegistration(item.id, item.candidate_name, item.chest_number)}
                            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 transition-all"
                            title="Cancel Registration"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
