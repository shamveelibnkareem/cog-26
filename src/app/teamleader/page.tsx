"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { IsolatedOfficialHeader } from "@/components/layout/IsolatedOfficialHeader";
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
  KeyRound,
  ArrowRight,
  Trash2,
  User,
  Radio,
  Loader2,
  Sparkles,
  ChevronDown,
  Check,
  QrCode,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { QRCodeSVG } from "qrcode.react";

const TL_SESSION_KEY = "tl_active_team_id";

export default function TeamLeaderPortalPage() {
  // Supabase Live Data State
  const [teams, setTeams] = useState<Team[]>([]);
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedQrCandidate, setSelectedQrCandidate] = useState<EventCandidate | null>(null);

  // Session authentication state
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

  // Searchable ComboBox state
  const [isComboOpen, setIsComboOpen] = useState(false);
  const [comboSearchQuery, setComboSearchQuery] = useState("");
  const comboRef = useRef<HTMLDivElement>(null);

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

  const currentTeam: Team | undefined = teams.find((t) => t.id === activeTeamId);
  const selectedTeamForLogin: Team | undefined =
    teams.find((t) => t.id === selectedTeamIdForLogin) || teams[0];

  // Available events based strictly on selected Section
  const availableEventsForSection = useMemo(() => {
    return getEventsBySection(selectedSection, events);
  }, [selectedSection, events]);

  // Filtered events for Searchable ComboBox
  const filteredEventsForCombo = useMemo(() => {
    if (!comboSearchQuery.trim()) return availableEventsForSection;
    const q = comboSearchQuery.toLowerCase().trim();
    return availableEventsForSection.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q)
    );
  }, [availableEventsForSection, comboSearchQuery]);

  // Auto-select first available event when Section changes
  useEffect(() => {
    if (availableEventsForSection.length > 0) {
      const isCurrentValid = availableEventsForSection.some((e) => e.id === selectedEventId);
      if (!isCurrentValid) {
        setSelectedEventId(availableEventsForSection[0].id);
      }
    } else {
      setSelectedEventId("");
    }
  }, [selectedSection, availableEventsForSection, selectedEventId]);

  const currentEvent =
    events.find((e) => e.id === selectedEventId) ||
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
    if (!currentTeam || !participantName.trim() || !selectedEventId || isSubmitting) return;

    if (duplicateStatus.isDuplicate) {
      showToast("Cannot register: Candidate already registered for this event!");
      return;
    }

    setIsSubmitting(true);

    const generatedId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `cand-reg-${Date.now()}`;

    const newReg: EventCandidate = {
      id: generatedId,
      event_id: selectedEventId,
      candidate_id: generatedId,
      candidate_name: participantName.trim(),
      chest_number: previewChestNumber,
      team_name: currentTeam.name,
      team_color: currentTeam.color_hex || "#86f5f6",
      checkin_status: "pending",
      points_awarded: 0,
      section: selectedSection,
    };

    // Optimistic UI update
    setRegistrations((prev) => [newReg, ...prev]);

    // Persist to Supabase Database
    const savedReg = await insertRegistration(newReg);

    if (savedReg && savedReg.id) {
      setRegistrations((prev) =>
        prev.map((r) => (r.id === generatedId ? savedReg : r))
      );
    }

    setParticipantName("");
    setIsSubmitting(false);
    showToast(`Successfully registered ${newReg.candidate_name} [Chest No: ${previewChestNumber}]!`);
  };

  // Candidate Deletion Handler (Deletes from Supabase Database)
  const handleRemoveRegistration = async (id: string, name: string, chestNo?: string) => {
    setRegistrations((prev) => prev.filter((item) => item.id !== id));
    await deleteRegistration(id, chestNo);
    showToast(`Removed participant ${name}`);
  };

  // Registrations filtered for active logged-in Team
  const myTeamRegistrations = useMemo(() => {
    if (!currentTeam) return [];
    return registrations.filter(
      (r) => r.team_name.toLowerCase() === currentTeam.name.toLowerCase()
    );
  }, [registrations, currentTeam]);

  // Filtered registrations for directory table search
  const filteredRegistrations = useMemo(() => {
    if (!searchFilter.trim()) return myTeamRegistrations;
    const q = searchFilter.toLowerCase().trim();
    return myTeamRegistrations.filter((r) => {
      const matchedEvt = events.find((e) => e.id === r.event_id);
      return (
        r.candidate_name.toLowerCase().includes(q) ||
        (r.chest_number && r.chest_number.toLowerCase().includes(q)) ||
        (matchedEvt && matchedEvt.name.toLowerCase().includes(q)) ||
        (r.section && r.section.toLowerCase().includes(q))
      );
    });
  }, [myTeamRegistrations, searchFilter, events]);

  if (isLoading || !isAuthLoaded) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col font-mono text-xs">
        <IsolatedOfficialHeader
          portalTitle="Team Leader Management Portal"
          roleBadge="Team Leader Desk"
          badgeColor="indigo"
          icon={Radio}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-[#86f5f6] animate-spin" />
            <span className="text-xs text-zinc-400 font-mono">Loading Team Leader Portal...</span>
          </div>
        </div>
      </div>
    );
  }

  // Strictly Render Passcode Login Screen if Not Authenticated
  if (!activeTeamId || !currentTeam) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col font-sans">
        <IsolatedOfficialHeader
          portalTitle="Team Leader Management Portal"
          roleBadge="Team Leader Security Gate"
          badgeColor="indigo"
          icon={Lock}
        />

        {toastMessage && (
          <div className="fixed top-20 right-6 z-50 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
            <CheckCircle2 className="w-5 h-5 text-black" />
            {toastMessage}
          </div>
        )}

        <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md bg-zinc-950 border border-[#86f5f6]/20 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden backdrop-blur-md">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#86f5f6]/5 rounded-full blur-3xl pointer-events-none" />

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#86f5f6]/10 border border-[#86f5f6]/30 flex items-center justify-center mx-auto text-[#86f5f6]">
                <KeyRound className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                Team Leader Portal
              </h1>
              <p className="text-xs text-zinc-400">
                Select your house team and enter your unique team passcode to access candidate registration.
              </p>
            </div>

            {loginError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-start gap-2 animate-shake">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-300 block font-mono">
                  Select Participating Team / House
                </label>
                <select
                  value={selectedTeamIdForLogin}
                  onChange={(e) => setSelectedTeamIdForLogin(e.target.value)}
                  className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-3 text-sm font-semibold focus:border-[#86f5f6]/50 focus:outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.houseCode}) • Zone: {t.zone}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-300 block font-mono">
                  Enter Team Passcode
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-3.5" />
                  <input
                    type="password"
                    placeholder={`Enter passcode (e.g. ${selectedTeamForLogin?.passcode || 'BAG001'})...`}
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-9 pr-4 py-3 text-sm font-semibold focus:border-[#86f5f6]/50 focus:outline-none font-mono"
                    required
                  />
                </div>
                <span className="text-[10px] text-zinc-500 block">
                  Passcode required for session authentication.
                </span>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black shadow-lg hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
              >
                <span>Unlock Portal & Register</span>
                <ArrowRight className="w-4 h-4 text-black" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Team Leader Portal UI
  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans">
      {/* Official Isolated Header */}
      <header className="bg-zinc-950 border-b border-zinc-800 px-4 sm:px-6 py-4 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-[#86f5f6] border border-[#86f5f6]/30 shadow-inner"
              style={{ backgroundColor: currentTeam.color_hex || "#86f5f6" }}
            >
              {currentTeam.logo_symbol || currentTeam.houseCode}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-white text-base">{currentTeam.name} House</h1>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#86f5f6]/10 text-[#86f5f6] border border-[#86f5f6]/30">
                  {currentTeam.houseCode}
                </span>
              </div>
              <span className="text-xs text-zinc-400 font-mono">Team Leader Portal • Logged In</span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {isRealtimeActive ? (
              <span className="text-xs text-[#86f5f6] font-mono hidden sm:flex items-center gap-1.5 bg-[#86f5f6]/10 px-3 py-1.5 rounded-xl border border-[#86f5f6]/30">
                <Radio className="w-3.5 h-3.5 text-[#86f5f6] animate-pulse" />
                Realtime Sync Live
              </span>
            ) : (
              <span className="text-xs text-[#f5f8a9] font-mono hidden sm:flex items-center gap-1.5 bg-[#f5f8a9]/10 px-3 py-1.5 rounded-xl border border-[#f5f8a9]/30">
                <span className="w-2 h-2 rounded-full bg-[#f5f8a9] animate-pulse" />
                Local Mode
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

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up">
          <CheckCircle2 className="w-5 h-5 text-black" />
          {toastMessage}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {/* Overview Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#86f5f6]/20">
            <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block mb-1">
              Team Submissions
            </span>
            <span className="text-2xl font-black font-mono text-[#86f5f6]">
              {myTeamRegistrations.length}
            </span>
            <span className="text-xs text-zinc-500 block mt-0.5">Participants Registered</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#f5f8a9]/20">
            <span className="text-[10px] font-mono font-bold text-[#f5f8a9] uppercase tracking-wider block mb-1">
              Hizone Registrations
            </span>
            <span className="text-2xl font-black font-mono text-[#f5f8a9]">
              {myTeamRegistrations.filter((r) => r.section === "Hizone").length}
            </span>
            <span className="text-xs text-zinc-500 block mt-0.5">Campus & Inter Events</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#86f5f6]/20">
            <span className="text-[10px] font-mono font-bold text-[#86f5f6] uppercase tracking-wider block mb-1">
              Pzone Registrations
            </span>
            <span className="text-2xl font-black font-mono text-[#86f5f6]">
              {myTeamRegistrations.filter((r) => r.section === "Pzone").length}
            </span>
            <span className="text-xs text-zinc-500 block mt-0.5">Primary Events</span>
          </div>

          <div className="p-4 bg-zinc-950 rounded-2xl border border-[#f5f8a9]/20">
            <span className="text-[10px] font-mono font-bold text-[#f5f8a9] uppercase tracking-wider block mb-1">
              Dzone Registrations
            </span>
            <span className="text-2xl font-black font-mono text-[#f5f8a9]">
              {myTeamRegistrations.filter((r) => r.section === "Dzone").length}
            </span>
            <span className="text-xs text-zinc-500 block mt-0.5">District Events</span>
          </div>
        </div>

        {/* Data Entry Form */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] text-xs font-mono uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#86f5f6]" /> Participant Entry & Smart Chest Number Allocation
            </div>
            <h2 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
              Register Team Participant
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Enter participant name, choose Section (Hizone, Pzone, Dzone), and select event to issue a smart chest number (<span className="font-mono text-[#86f5f6] font-bold">COG4032 format</span>).
            </p>
          </div>

          <form onSubmit={handleRegisterParticipant} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Step 1: Participant Name Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-400 block font-mono">
                1. Participant Full Name <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Type participant's full name..."
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-9 pr-4 py-2.5 text-sm font-semibold focus:border-[#86f5f6]/50 focus:outline-none"
                  required
                />
              </div>
              <span className="text-[10px] text-zinc-500 block">
                Direct text entry for student candidate name.
              </span>
            </div>

            {/* Step 2: Section & Searchable Event ComboBox Selection */}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-zinc-400 block mb-1 font-mono">
                  2. Select Section <span className="text-rose-400">*</span>
                </label>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value as "Hizone" | "Pzone" | "Dzone")}
                  className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:border-[#86f5f6]/50 focus:outline-none"
                >
                  <option value="Hizone">Hizone (Hi-Zone Campus & Inter Events)</option>
                  <option value="Pzone">Pzone (P-Zone Inter Events)</option>
                  <option value="Dzone">Dzone (D-Zone Inter Events)</option>
                </select>
              </div>

              <div className="space-y-2 relative" ref={comboRef}>
                <label className="text-xs font-bold text-zinc-400 block font-mono">
                  3. Select Event <span className="text-rose-400">*</span>
                </label>

                {/* Custom Searchable ComboBox Button */}
                <div
                  onClick={() => setIsComboOpen((prev) => !prev)}
                  className="bg-black border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold w-full flex items-center justify-between cursor-pointer hover:border-[#86f5f6]/50 transition-colors"
                >
                  <span className="truncate">
                    {currentEvent
                      ? `${currentEvent.name} (${currentEvent.category}) - Venue: ${currentEvent.venue}`
                      : "Select competition event..."}
                  </span>
                  <ChevronDown className={cn("w-4 h-4 text-zinc-400 transition-transform", isComboOpen && "rotate-180")} />
                </div>

                {/* ComboBox Dropdown Popover */}
                {isComboOpen && (
                  <div className="absolute top-full left-0 mt-2 w-full bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl z-50 overflow-hidden">
                    <div className="p-2 border-b border-zinc-900 flex items-center gap-2">
                      <Search className="w-3.5 h-3.5 text-zinc-400" />
                      <input
                        type="text"
                        placeholder={`Search ${selectedSection} events...`}
                        value={comboSearchQuery}
                        onChange={(e) => setComboSearchQuery(e.target.value)}
                        className="w-full bg-transparent text-xs text-white focus:outline-none font-mono"
                        autoFocus
                      />
                      {comboSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setComboSearchQuery("")}
                          className="text-zinc-500 hover:text-white text-xs px-1 font-mono"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="max-h-60 overflow-y-auto divide-y divide-zinc-900/60 font-mono">
                      {filteredEventsForCombo.length === 0 ? (
                        <div className="p-3 text-xs text-zinc-500 text-center">
                          No events match &quot;{comboSearchQuery}&quot; in {selectedSection}
                        </div>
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
                                "px-4 py-2.5 text-xs flex items-center justify-between cursor-pointer hover:bg-black transition-colors",
                                isSelected && "bg-[#86f5f6]/10 text-[#86f5f6]"
                              )}
                            >
                              <div>
                                <span className="font-bold block text-white">{evt.name}</span>
                                <span className="text-[10px] text-zinc-400">{evt.category} • Venue: {evt.venue}</span>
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
            </div>

            {/* Step 3: Chest Number Preview & Submission */}
            <div className="space-y-3 flex flex-col justify-between">
              <div className="p-4 bg-black rounded-xl border border-[#86f5f6]/30 space-y-2">
                <span className="text-[10px] font-black uppercase text-[#86f5f6] tracking-wider block font-mono">
                  Auto-Generated Smart Encoded Chest Number
                </span>
                <div className="text-3xl font-black font-mono text-white tracking-widest bg-zinc-900 p-2.5 rounded-lg border border-[#86f5f6]/30 text-center">
                  {previewChestNumber}
                </div>
                <span className="text-[10px] text-zinc-400 block text-center font-mono">
                  Encoded: COG + Zone + Team + Seq
                </span>
              </div>

              {/* Duplicate Validation Status */}
              {duplicateStatus.isDuplicate ? (
                <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{duplicateStatus.reason}</span>
                </div>
              ) : (
                <div className="p-2.5 bg-black border border-[#86f5f6]/30 rounded-xl text-xs text-[#86f5f6] flex items-center gap-2 font-mono">
                  <CheckCircle2 className="w-4 h-4 text-[#86f5f6] shrink-0" />
                  <span>Ready to register. Smart chest number ready.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={duplicateStatus.isDuplicate || !participantName.trim() || !selectedEventId || isSubmitting}
                className={cn(
                  "w-full py-3.5 rounded-xl font-extrabold text-sm transition-all shadow-lg flex items-center justify-center gap-2",
                  duplicateStatus.isDuplicate || !participantName.trim() || !selectedEventId || isSubmitting
                    ? "bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800"
                    : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.02]"
                )}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                    <span>Registering Participant...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-black" />
                    <span>Register & Issue Chest Number</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Team Registrations Directory Table */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <User className="w-5 h-5 text-[#86f5f6]" /> {currentTeam.name} Candidate Directory
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Manage registered team participants and issue candidate chest numbers.
              </p>
            </div>

            {/* Directory Search Filter */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Filter by name, chest no, event..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full bg-black border border-zinc-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-[#86f5f6]/50 font-mono"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead>
                <tr className="border-b border-zinc-900 text-zinc-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Chest Number</th>
                  <th className="py-3.5 px-4">Participant Name</th>
                  <th className="py-3.5 px-4">Section</th>
                  <th className="py-3.5 px-4">Enrolled Event</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {filteredRegistrations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-2 py-4">
                        <User className="w-8 h-8 text-zinc-600 mb-1" />
                        <span className="font-semibold text-zinc-400 text-sm">No registered candidates found</span>
                        <span className="text-xs text-zinc-500">
                          {searchFilter ? "Try adjusting your search filter." : "Use the form above to add your house participants."}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRegistrations.map((item) => {
                    const evt = events.find((e) => e.id === item.event_id);
                    return (
                      <tr key={item.id} className="hover:bg-black transition-colors">
                        <td className="py-4 px-4 font-mono font-bold">
                          <span className="bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] px-3 py-1 rounded-xl text-xs">
                            {item.chest_number || "COG4011"}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-bold text-white text-sm block">{item.candidate_name}</span>
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={cn(
                              "inline-block text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider border font-mono",
                              item.section === "Hizone" && "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30",
                              item.section === "Pzone" && "bg-[#f5f8a9]/10 text-[#f5f8a9] border-[#f5f8a9]/30",
                              item.section === "Dzone" && "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30"
                            )}
                          >
                            {item.section || "Hizone"}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-semibold text-zinc-100 text-xs block">
                            {evt?.name || item.event_id}
                          </span>
                          <span className="text-[10px] text-zinc-400">
                            {evt?.category} • Venue: {evt?.venue}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setSelectedQrCandidate(item)}
                              className="p-2 rounded-xl bg-[#86f5f6]/10 text-[#86f5f6] hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5 font-mono"
                              title="View Dynamic QR Pass"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>View Pass</span>
                            </button>
                            <button
                              onClick={() =>
                                handleRemoveRegistration(item.id, item.candidate_name, item.chest_number)
                              }
                              className="p-2 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 transition-all text-xs font-semibold inline-flex items-center gap-1.5"
                              title="Remove Registration"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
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

      {/* Dynamic QR Pass Modal */}
      {selectedQrCandidate && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-black border border-[#86f5f6]/20 rounded-3xl max-w-sm w-full p-6 text-center space-y-5 shadow-2xl relative">
            <button
              onClick={() => setSelectedQrCandidate(null)}
              className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-white rounded-full bg-zinc-900 border border-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#86f5f6] bg-[#86f5f6]/10 px-3 py-1 rounded-full border border-[#86f5f6]/20 inline-block">
                Digital Entry Gate Pass
              </span>
              <h2 className="text-xl font-bold font-serif text-white pt-1">
                {selectedQrCandidate.candidate_name}
              </h2>
              <p className="text-xs text-zinc-400 font-mono">
                {selectedQrCandidate.team_name} • {selectedQrCandidate.section || "Hizone"}
              </p>
            </div>

            {/* Dynamic QR Code */}
            <div className="bg-white p-4 rounded-2xl mx-auto w-48 h-48 flex items-center justify-center border-2 border-[#86f5f6]/40 shadow-inner">
              <QRCodeSVG
                value={selectedQrCandidate.chest_number || selectedQrCandidate.candidate_id}
                size={160}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 text-center font-mono">
              <span className="text-[10px] text-zinc-500 uppercase block">Chest Number Payload</span>
              <span className="text-lg font-black text-[#86f5f6] tracking-widest">
                {selectedQrCandidate.chest_number || "COG4011"}
              </span>
            </div>

            <p className="text-[11px] text-zinc-400 italic">
              Screenshot or present this pass at entry gate scanners for instant check-in.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
