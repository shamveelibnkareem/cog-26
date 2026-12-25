"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { DarkToast } from "@/components/ui/DarkToast";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { enrollCandidateServerAction, unassignCandidateServerAction } from "@/app/actions/teamLeaderActions";
import {
  Team,
  Candidate,
  CompetitionEvent,
  EventCandidate,
  generateSmartChestNumber,
  getEventsBySection,
} from "@/lib/types";
import {
  fetchTeams,
  fetchEvents,
  fetchCandidates,
  fetchRegistrations,
  insertCandidate,
  deleteCandidate,
  insertRegistration,
  deleteRegistration,
  subscribeToRegistrations,
  fetchPortalLockStatus,
  subscribeToPortalLockStatus,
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
  ChevronDown,
  Check,
  QrCode,
  X,
  UserPlus,
  CalendarPlus,
  Square,
  CheckSquare,
  MoreVertical,
  Edit,
  MapPin,
  Eye,
} from "lucide-react";
import { cn, formatCandidateNameWithPlace } from "@/lib/utils";
import { QRCodeSVG } from "qrcode.react";

const TL_SESSION_KEY = "tl_active_team_id";

/**
 * Determine Team Group for Conditional Zone Selection Rules:
 * - Group 1 (NABLAX, MATRIX, SCALARX): Campus Fest, P Zone, D Zone
 * - Group 2 (RADIPHY, DECIPHY, LOGIPHY): Campus Fest, D Zone (P Zone hidden)
 * - Group 3 (METRIPHY, NOMOPHY, AXIOPHY): Dropdown hidden entirely, auto-assigned to Campus Fest
 */
function getTeamGroup(teamName?: string): 1 | 2 | 3 {
  const name = (teamName || "").trim().toUpperCase();

  if (name.includes("NABLAX") || name.includes("MATRIX") || name.includes("SCALARX")) {
    return 1;
  }

  if (name.includes("RADIPHY") || name.includes("DECIPHY") || name.includes("LOGIPHY")) {
    return 2;
  }

  // Group 3: METRIPHY, NOMOPHY, AXIOPHY (and any fallback)
  return 3;
}

/**
 * Helper to display clean user-facing zone labels (Hides 'Inter', renames 'Hizone' -> 'Campus Fest')
 */
function getSectionLabel(section?: string): string {
  if (!section) return "Hi Zone";
  const s = section.toLowerCase();
  if (s.includes("hi") || s.includes("campus") || s.includes("hizone")) return "Hi Zone";
  if (s.includes("pzone") || s.includes("p_zone") || s === "pzone") return "P Zone";
  if (s.includes("dzone") || s.includes("d_zone") || s === "dzone") return "D Zone";
  return "Hi Zone";
}

/**
 * Helper to identify the mandatory 'Upanyasam' (Essay) event
 */
const isUpanyasamEvent = (e?: { id?: string; name?: string }) => {
  if (!e) return false;
  const name = (e.name || "").toLowerCase().trim();
  return (
    e.id === "evt-15" ||
    name === "ഉപന്യാസം" ||
    name.includes("ഉപന്യാസം") ||
    name.includes("upanyasam") ||
    name === "essay"
  );
};

/**
 * Teams belonging strictly to the Hi Zone Campus fest bucket.
 */
const HI_ZONE_CAMPUS_TEAMS = ["NABLAX", "MATRIX", "SCALARX"];

/**
 * Validates if a candidate belongs strictly to the Hi Zone Campus bucket.
 * Restricts mandatory 'Upanyasam' (Essay) auto-assignment to only Hi Zone Campus candidates,
 * completely excluding Hi Zone Inter, D Zone, and P Zone candidates.
 */
function isHiZoneCampusCandidate(
  candidate?: { team_name?: string; section?: string } | null,
  team?: { name?: string; participating_zones?: string[] } | null
): boolean {
  if (!candidate && !team) return false;
  const teamName = (candidate?.team_name || team?.name || "").trim().toUpperCase();
  const section = (candidate?.section || "").trim().toLowerCase();

  // 1. Team check: Must belong to one of the Hi Zone Campus teams (NABLAX, MATRIX, SCALARX)
  const isCampusTeam = HI_ZONE_CAMPUS_TEAMS.some((t) => teamName.includes(t) || teamName === t);
  if (!isCampusTeam) return false;

  // 2. Section check: Exclude if registered in Pzone or Dzone
  if (
    section.includes("pzone") ||
    section.includes("p_zone") ||
    section === "pzone" ||
    section.includes("dzone") ||
    section.includes("d_zone") ||
    section === "dzone"
  ) {
    return false;
  }

  return true;
}

export default function TeamLeaderPortalPage() {
  const router = useRouter();

  // Supabase Live Data State
  const [teams, setTeams] = useState<Team[]>([]);
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [registrations, setRegistrations] = useState<EventCandidate[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedQrCandidate, setSelectedQrCandidate] = useState<{ name: string; chest_number: string; team_name: string; team_color?: string; place?: string } | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<{ id: string; top: number; right: number } | null>(null);
  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(null);

  // Session authentication state
  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);
  const [isAuthLoaded, setIsAuthLoaded] = useState(false);

  // Login Form State
  const [selectedTeamIdForLogin, setSelectedTeamIdForLogin] = useState<string>("");
  const [passcodeInput, setPasscodeInput] = useState("");
  const [loginError, setLoginError] = useState("");

  // Submitting state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [searchFilter, setSearchFilter] = useState("");

  // Two-Step Workflow Tab State ('register' vs 'assign')
  const [activeWorkflowTab, setActiveWorkflowTab] = useState<"register" | "assign">("register");

  // Step 1: Candidate Onboarding Form State
  const [registerName, setRegisterName] = useState("");
  const [registerPlace, setRegisterPlace] = useState("");
  const [registerSection, setRegisterSection] = useState<"Hizone" | "Pzone" | "Dzone">("Hizone");

  // Step 2 Mode Toggle: 'individual' vs 'group'
  const [assignMode, setAssignMode] = useState<"individual" | "group">("individual");

  // Mode 1: Individual Assignment State (1 Candidate -> Up to 4 Individual Events)
  const [selectedCandidateIdForAssign, setSelectedCandidateIdForAssign] = useState<string>("");
  const [assignSection, setAssignSection] = useState<"Hizone" | "Pzone" | "Dzone">("Hizone");
  const [selectedEventIdsForAssign, setSelectedEventIdsForAssign] = useState<string[]>([]);
  const [isComboOpen, setIsComboOpen] = useState(false);
  const [comboSearchQuery, setComboSearchQuery] = useState("");
  const comboRef = useRef<HTMLDivElement>(null);

  // Mode 2: Group Assignment State (1 Group Event -> Exactly group_size Candidates)
  const [selectedEventForGroupAssignId, setSelectedEventForGroupAssignId] = useState<string>("");
  const [selectedGroupCandidateIds, setSelectedGroupCandidateIds] = useState<string[]>([]);
  const [isGroupCandidateComboOpen, setIsGroupCandidateComboOpen] = useState(false);
  const [groupCandidateSearchQuery, setGroupCandidateSearchQuery] = useState("");
  const groupCandidateComboRef = useRef<HTMLDivElement>(null);

  // Portal Lock State from System Admin
  const [isPortalLocked, setIsPortalLocked] = useState<boolean>(false);
  const [isDismissedViewOnly, setIsDismissedViewOnly] = useState<boolean>(false);

  // Load session, candidates & registrations on mount + subscribe to Realtime
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let isMounted = true;

    const unsubLock = subscribeToPortalLockStatus((locked) => {
      if (isMounted) {
        setIsPortalLocked(locked);
        if (!locked) {
          setIsDismissedViewOnly(false);
        }
      }
    });

    async function loadData() {
      setIsLoading(true);
      if (typeof window !== "undefined") {
        const storedTeamId = sessionStorage.getItem(TL_SESSION_KEY);
        if (storedTeamId) {
          setActiveTeamId(storedTeamId);
        }
        setIsAuthLoaded(true);

        const lockStatus = await fetchPortalLockStatus();
        if (isMounted) {
          setIsPortalLocked(lockStatus);
          if (!lockStatus) {
            setIsDismissedViewOnly(false);
          }
        }

        const [tms, evts, cands, regs] = await Promise.all([
          fetchTeams(),
          fetchEvents(),
          fetchCandidates(),
          fetchRegistrations(),
        ]);

        if (!isMounted) return;

        setTeams(tms);
        setEvents(evts);
        setCandidates(cands);

        // Deduplicate fetched registrations strictly per (candidate, event)
        const uniqueRegs: EventCandidate[] = [];
        const seenRegKeys = new Set<string>();
        for (const r of (regs || [])) {
          const candKey = r.candidate_id || r.chest_number || r.candidate_name;
          const pairKey = `${candKey}_${r.event_id}`;
          if (!seenRegKeys.has(pairKey)) {
            seenRegKeys.add(pairKey);
            uniqueRegs.push(r);
          }
        }
        setRegistrations(uniqueRegs);
        if (tms.length > 0) setSelectedTeamIdForLogin(tms[0].id);
        setIsLoading(false);

        // Subscribe to Realtime Postgres changes with duplicate prevention
        unsubscribe = subscribeToRegistrations(
          (newReg) => {
            setRegistrations((prev) => {
              const newCandKey = newReg.candidate_id || newReg.chest_number || newReg.candidate_name;
              const filtered = prev.filter((r) => {
                if (r.id === newReg.id) return false;
                const rCandKey = r.candidate_id || r.chest_number || r.candidate_name;
                if (r.event_id === newReg.event_id && rCandKey && newCandKey && rCandKey === newCandKey) {
                  return false;
                }
                return true;
              });
              return [newReg, ...filtered];
            });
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
      if (unsubscribe) unsubscribe();
      if (unsubLock) unsubLock();
    };
  }, []);

  // Close ComboBox when clicking outside & dismiss floating menu on scroll
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (comboRef.current && !comboRef.current.contains(event.target as Node)) {
        setIsComboOpen(false);
      }
      if (groupCandidateComboRef.current && !groupCandidateComboRef.current.contains(event.target as Node)) {
        setIsGroupCandidateComboOpen(false);
      }
    }

    function handleScrollOrResize() {
      setMenuAnchor(null);
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, []);

  const currentTeam: Team | undefined = teams.find((t) => t.id === activeTeamId);
  const selectedTeamForLogin: Team | undefined =
    teams.find((t) => t.id === selectedTeamIdForLogin) || teams[0];

  // Active Team Group based on team name rules
  const activeGroup = useMemo(() => {
    return getTeamGroup(currentTeam?.name);
  }, [currentTeam]);

  // Enforce zone/section selection rules whenever currentTeam changes
  useEffect(() => {
    if (activeGroup === 3) {
      // Group 3: Hardcode to Hizone (Campus Fest)
      setRegisterSection("Hizone");
    } else if (activeGroup === 2 && registerSection === "Pzone") {
      // Group 2: P Zone hidden, reset to Hizone if Pzone was selected
      setRegisterSection("Hizone");
    }
  }, [activeGroup, registerSection, currentTeam]);

  // Candidates belonging to logged-in team
  const myTeamCandidates = useMemo(() => {
    if (!currentTeam) return [];
    return candidates.filter(
      (c) => c.team_name.toLowerCase() === currentTeam.name.toLowerCase()
    );
  }, [candidates, currentTeam]);

  // Event assignments belonging to logged-in team (Strictly Deduplicated per candidate & event)
  const myTeamRegistrations = useMemo(() => {
    if (!currentTeam) return [];
    const teamRegs = registrations.filter(
      (r) => r.team_name && r.team_name.toLowerCase() === currentTeam.name.toLowerCase()
    );

    const seenKeys = new Set<string>();
    const uniqueList: EventCandidate[] = [];
    for (const r of teamRegs) {
      const candKey = r.candidate_id || r.chest_number || r.candidate_name;
      const key = `${candKey}_${r.event_id}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        uniqueList.push(r);
      }
    }
    return uniqueList;
  }, [registrations, currentTeam]);

  // Available events for selected assign section
  const availableEventsForAssignSection = useMemo(() => {
    return getEventsBySection(assignSection, events);
  }, [assignSection, events]);

  // Mode 1: Individual Events Only
  const individualEventsForAssignSection = useMemo(() => {
    return availableEventsForAssignSection.filter(
      (e) => e.event_type !== "Group" && !e.is_group_event
    );
  }, [availableEventsForAssignSection]);

  const filteredIndividualEventsForCombo = useMemo(() => {
    if (!comboSearchQuery.trim()) return individualEventsForAssignSection;
    const q = comboSearchQuery.toLowerCase().trim();
    return individualEventsForAssignSection.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q)
    );
  }, [individualEventsForAssignSection, comboSearchQuery]);

  // Mode 2: Group Events Only
  const groupEventsForAssignSection = useMemo(() => {
    return availableEventsForAssignSection.filter(
      (e) => e.event_type === "Group" || e.is_group_event === true
    );
  }, [availableEventsForAssignSection]);

  const selectedGroupEventObj = useMemo(() => {
    return (
      groupEventsForAssignSection.find((e) => e.id === selectedEventForGroupAssignId) ||
      groupEventsForAssignSection[0]
    );
  }, [groupEventsForAssignSection, selectedEventForGroupAssignId]);

  const maxGroupsAllowed = useMemo(() => {
    if (!selectedGroupEventObj) return 1;
    return Number(selectedGroupEventObj.max_per_team) || 1;
  }, [selectedGroupEventObj]);

  const groupSizeLimit = useMemo(() => {
    if (!selectedGroupEventObj) return 1;
    return selectedGroupEventObj.group_size != null
      ? Number(selectedGroupEventObj.group_size)
      : (selectedGroupEventObj.event_type === "Group" ? 2 : 1);
  }, [selectedGroupEventObj]);

  const currentGroupsRegisteredCount = useMemo(() => {
    if (!selectedGroupEventObj) return 0;
    const registeredCandidateCount = myTeamRegistrations.filter(
      (r) => r.event_id === selectedGroupEventObj.id
    ).length;
    return Math.floor(registeredCandidateCount / (groupSizeLimit || 1));
  }, [selectedGroupEventObj, myTeamRegistrations, groupSizeLimit]);

  const isSelectedGroupEventAlreadyRegistered = useMemo(() => {
    return currentGroupsRegisteredCount >= maxGroupsAllowed;
  }, [currentGroupsRegisteredCount, maxGroupsAllowed]);

  // Auto-default selected group event when section or list changes
  useEffect(() => {
    if (groupEventsForAssignSection.length > 0 && !selectedEventForGroupAssignId) {
      setSelectedEventForGroupAssignId(groupEventsForAssignSection[0].id);
    }
  }, [groupEventsForAssignSection, selectedEventForGroupAssignId]);

  // Clean state reset when toggling between Individual and Group Modes
  const handleAssignModeChange = (newMode: "individual" | "group") => {
    setAssignMode(newMode);
    setSelectedEventIdsForAssign([]);
    setSelectedGroupCandidateIds([]);
    setIsComboOpen(false);
    setIsGroupCandidateComboOpen(false);
    setComboSearchQuery("");
    setGroupCandidateSearchQuery("");
  };

  // Auto-select candidate for Step 2 Mode 1 if not selected
  useEffect(() => {
    if (myTeamCandidates.length > 0 && !selectedCandidateIdForAssign) {
      setSelectedCandidateIdForAssign(myTeamCandidates[0].id);
    }
  }, [myTeamCandidates, selectedCandidateIdForAssign]);

  // Sync selected candidate's section when candidate selection changes in Mode 1
  const selectedCandidateForAssign = useMemo(() => {
    return myTeamCandidates.find((c) => c.id === selectedCandidateIdForAssign) || myTeamCandidates[0];
  }, [myTeamCandidates, selectedCandidateIdForAssign]);

  // Strictly reset newly selected events when candidate selection changes
  useEffect(() => {
    setSelectedEventIdsForAssign([]);
    setIsComboOpen(false);
  }, [selectedCandidateIdForAssign]);

  // Existing assignments for selected candidate (Strictly Deduplicated per event_id from scratch)
  const candidateExistingRegs = useMemo(() => {
    if (!selectedCandidateForAssign) return [];
    const eventMap = new Map<string, EventCandidate>();

    // Start from clean map to guarantee zero state accumulation across renders
    for (const r of registrations) {
      const matchesCandidate =
        (r.candidate_id && r.candidate_id === selectedCandidateForAssign.id) ||
        (r.chest_number && r.chest_number === selectedCandidateForAssign.chest_number) ||
        (r.candidate_name && selectedCandidateForAssign.name &&
          r.candidate_name.trim().toLowerCase() === selectedCandidateForAssign.name.trim().toLowerCase() &&
          r.team_name && currentTeam?.name &&
          r.team_name.trim().toLowerCase() === currentTeam.name.trim().toLowerCase());

      if (matchesCandidate && r.event_id) {
        if (!eventMap.has(r.event_id)) {
          eventMap.set(r.event_id, r);
        }
      }
    }
    return Array.from(eventMap.values());
  }, [registrations, selectedCandidateForAssign, currentTeam]);

  // Existing Individual assignments for selected candidate (Group events exempt from 4-limit)
  const candidateExistingIndividualRegs = useMemo(() => {
    if (!selectedCandidateForAssign) return [];
    return candidateExistingRegs.filter((r) => {
      const targetEvent = events.find((e) => e.id === r.event_id);
      return !targetEvent || (targetEvent.event_type !== "Group" && !targetEvent.is_group_event);
    });
  }, [candidateExistingRegs, events, selectedCandidateForAssign]);

  // Existing Stage individual events for selected candidate (Max 4)
  const candidateExistingStageRegs = useMemo(() => {
    if (!selectedCandidateForAssign) return [];
    return candidateExistingIndividualRegs.filter((r) => {
      const targetEvent = events.find((e) => e.id === r.event_id);
      return targetEvent?.category === "Stage";
    });
  }, [candidateExistingIndividualRegs, events, selectedCandidateForAssign]);

  // Existing Off-Stage individual events for selected candidate (Max 4, excluding Upanyasam)
  const candidateExistingOffStageOtherRegs = useMemo(() => {
    if (!selectedCandidateForAssign) return [];
    return candidateExistingIndividualRegs.filter((r) => {
      const targetEvent = events.find((e) => e.id === r.event_id);
      return targetEvent?.category === "Off-Stage" && !isUpanyasamEvent(targetEvent);
    });
  }, [candidateExistingIndividualRegs, events, selectedCandidateForAssign]);

  // Whether candidate has Upanyasam assigned
  const isCandidateAssignedUpanyasam = useMemo(() => {
    if (!selectedCandidateForAssign) return false;
    return candidateExistingIndividualRegs.some((r) => {
      const targetEvent = events.find((e) => e.id === r.event_id);
      return isUpanyasamEvent(targetEvent);
    });
  }, [candidateExistingIndividualRegs, events, selectedCandidateForAssign]);

  const candidateExistingEventIds = useMemo(() => {
    return new Set(candidateExistingRegs.map((r) => r.event_id));
  }, [candidateExistingRegs]);

  // Ensure selected candidate in Hi Zone Campus has mandatory Upanyasam auto-assigned if missing
  useEffect(() => {
    if (!selectedCandidateForAssign || !currentTeam || isPortalLocked || events.length === 0) return;
    if (!isHiZoneCampusCandidate(selectedCandidateForAssign, currentTeam)) return;
    if (isCandidateAssignedUpanyasam) return;

    const upanyasamEvent = events.find((e) => isUpanyasamEvent(e));
    if (!upanyasamEvent) return;

    enrollCandidateServerAction({
      event_id: upanyasamEvent.id,
      candidate_id: selectedCandidateForAssign.id,
      candidate_name: selectedCandidateForAssign.name,
      chest_number: selectedCandidateForAssign.chest_number,
      team_name: currentTeam.name,
      team_color: currentTeam.color_hex || "#86f5f6",
      section: selectedCandidateForAssign.section || "Hizone",
    }).then((res) => {
      if (res.success && res.data) {
        setRegistrations((prev) => {
          const filtered = prev.filter(
            (r) =>
              r.id !== res.data!.id &&
              !(
                r.event_id === res.data!.event_id &&
                (r.candidate_id === selectedCandidateForAssign.id ||
                  r.chest_number === selectedCandidateForAssign.chest_number)
              )
          );
          return [res.data!, ...filtered];
        });
      }
    }).catch((err) => console.warn("Auto-sync Upanyasam error:", err));
  }, [selectedCandidateForAssign, currentTeam, events, isPortalLocked, isCandidateAssignedUpanyasam]);

  // Sync selected candidate's section & strictly reset interaction state when candidate changes
  useEffect(() => {
    if (selectedCandidateForAssign?.section) {
      setAssignSection(selectedCandidateForAssign.section);
    }
    setSelectedEventIdsForAssign([]);
    setIsComboOpen(false);
    setComboSearchQuery("");
  }, [selectedCandidateForAssign]);

  // Reset interaction states when toggling between Workflow Tabs ('register' vs 'assign')
  useEffect(() => {
    setSelectedEventIdsForAssign([]);
    setSelectedGroupCandidateIds([]);
    setIsComboOpen(false);
    setIsGroupCandidateComboOpen(false);
    setComboSearchQuery("");
    setGroupCandidateSearchQuery("");
  }, [activeWorkflowTab]);

  // Auto-default and validate selected group event when section or list changes
  useEffect(() => {
    if (groupEventsForAssignSection.length > 0) {
      const existsInCurrentSection = groupEventsForAssignSection.some(
        (e) => e.id === selectedEventForGroupAssignId
      );
      if (!existsInCurrentSection) {
        setSelectedEventForGroupAssignId(groupEventsForAssignSection[0].id);
        setSelectedGroupCandidateIds([]);
      }
    } else {
      setSelectedEventForGroupAssignId("");
      setSelectedGroupCandidateIds([]);
    }
  }, [groupEventsForAssignSection, selectedEventForGroupAssignId]);

  // Clear invalid multi-selections when section changes
  useEffect(() => {
    setSelectedEventIdsForAssign((prev) =>
      prev.filter((id) => individualEventsForAssignSection.some((e) => e.id === id))
    );
  }, [assignSection, individualEventsForAssignSection]);

  // Smart Encoded chest number calculation for Step 1
  const previewChestNumber = useMemo(() => {
    if (!currentTeam) return "COG4011";
    return generateSmartChestNumber(registerSection, currentTeam, candidates, teams);
  }, [registerSection, currentTeam, candidates, teams]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  // Toggle multi-select candidates for Group events (Mode 2)
  const toggleGroupCandidateSelection = (candidateId: string) => {
    if (!selectedGroupEventObj) return;

    const cand = myTeamCandidates.find((c) => c.id === candidateId);
    const isAlreadyAssigned = myTeamRegistrations.some(
      (r) =>
        r.event_id === selectedGroupEventObj.id &&
        ((r.candidate_id && r.candidate_id === candidateId) ||
          (r.chest_number && cand?.chest_number && r.chest_number === cand.chest_number))
    );
    if (isAlreadyAssigned) {
      showToast(`${cand?.name || 'Candidate'} is already registered for "${selectedGroupEventObj.name}"!`);
      return;
    }

    if (selectedGroupCandidateIds.includes(candidateId)) {
      setSelectedGroupCandidateIds((prev) => prev.filter((id) => id !== candidateId));
    } else {
      if (selectedGroupCandidateIds.length >= groupSizeLimit) {
        showToast(`Group quota limit reached! Exactly ${groupSizeLimit} candidates allowed for "${selectedGroupEventObj.name}".`);
        return;
      }
      setSelectedGroupCandidateIds((prev) => [...prev, candidateId]);
    }
  };

  // Toggle multi-select individual events for candidate (Mode 1: 4 Stage + 4 Off-Stage + Upanyasam = 9 Max)
  const toggleEventSelection = (eventId: string) => {
    const targetEvent = events.find((e) => e.id === eventId);
    if (!targetEvent) return;

    const isSelectedCandCampus = isHiZoneCampusCandidate(selectedCandidateForAssign, currentTeam);

    if (isUpanyasamEvent(targetEvent) && isSelectedCandCampus) {
      showToast(`"Upanyasam" is mandatory and automatically included for Hi Zone Campus candidates.`);
      return;
    }

    if (candidateExistingEventIds.has(eventId)) {
      showToast(`Candidate is already assigned to this event!`);
      return;
    }

    const maxPerTeam = targetEvent.max_participants || targetEvent.max_per_team || (targetEvent.category === "Off-Stage" ? 3 : 2);

    if (selectedEventIdsForAssign.includes(eventId)) {
      setSelectedEventIdsForAssign((prev) => prev.filter((id) => id !== eventId));
    } else {
      // Check team event quota limit
      const currentTeamCountForEvent = myTeamRegistrations.filter((r) => r.event_id === eventId).length;
      if (currentTeamCountForEvent >= maxPerTeam) {
        showToast(`Quota full for this event (Max: ${maxPerTeam} candidates per team).`);
        return;
      }

      // Check Stage limit (Strictly Max 4)
      if (targetEvent.category === "Stage") {
        if (candidateExistingStageRegs.length >= 4) {
          showToast(`Maximum limit reached! Candidate already has 4 Stage events assigned in the system.`);
          return;
        }
        const currentSelectedStage = selectedEventIdsForAssign.filter((id) => {
          const e = events.find((evt) => evt.id === id);
          return e?.category === "Stage";
        }).length;

        if (candidateExistingStageRegs.length + currentSelectedStage >= 4) {
          showToast(`Maximum limit reached! A candidate can be assigned to a maximum of 4 Stage events.`);
          return;
        }
      }

      // Check Off-Stage limit (Strictly Max 4 excluding Upanyasam)
      if (targetEvent.category === "Off-Stage" && !isUpanyasamEvent(targetEvent)) {
        if (candidateExistingOffStageOtherRegs.length >= 4) {
          showToast(`Maximum limit reached! Candidate already has 4 Off-Stage events assigned in the system.`);
          return;
        }
        const currentSelectedOffStage = selectedEventIdsForAssign.filter((id) => {
          const e = events.find((evt) => evt.id === id);
          return e?.category === "Off-Stage" && !isUpanyasamEvent(e);
        }).length;

        if (candidateExistingOffStageOtherRegs.length + currentSelectedOffStage >= 4) {
          showToast(`Maximum limit reached! A candidate can be assigned to a maximum of 4 Off-Stage events (plus Upanyasam).`);
          return;
        }
      }

      // Total individual events cap (Max 9: 4 Stage + 4 Off-Stage + Upanyasam)
      const totalIndividualCount = candidateExistingIndividualRegs.length + selectedEventIdsForAssign.length;
      if (totalIndividualCount >= 9) {
        showToast(`Maximum limit reached! Total individual events cannot exceed 9 (4 Stage + 4 Off-Stage + Upanyasam).`);
        return;
      }

      setSelectedEventIdsForAssign((prev) => [...prev, eventId]);
    }
  };

  // Login Handler
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    if (!selectedTeamForLogin || passcodeInput.trim() !== selectedTeamForLogin.passcode) {
      setLoginError(
        `Invalid passcode for ${selectedTeamForLogin?.name || 'selected team'}! Please check your credentials.`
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
    setSelectedCandidateIdForAssign("");
    setSelectedEventIdsForAssign([]);
    setSelectedGroupCandidateIds([]);
    setSelectedEventForGroupAssignId("");
    setEditingCandidateId(null);
    setMenuAnchor(null);
    setSelectedQrCandidate(null);
    setComboSearchQuery("");
    setGroupCandidateSearchQuery("");
    setIsComboOpen(false);
    setIsGroupCandidateComboOpen(false);
  };

  // Step 1 Submit: Candidate Onboarding (Create Profile)
  const handleRegisterCandidateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPortalLocked) {
      showToast("Time Up: Registrations are now closed.");
      return;
    }
    if (!currentTeam || !registerName.trim() || isSubmitting) return;

    if (!registerPlace.trim()) {
      showToast(`Please enter the candidate's place / location!`);
      return;
    }

    // Automatic Uppercase Formatting
    const formattedName = registerName.trim().toUpperCase();
    const formattedPlace = registerPlace.trim().toUpperCase();

    // Composite Uniqueness Validation (Name + Place)
    const isDuplicate = myTeamCandidates.some(
      (c) =>
        (c.name || "").trim().toUpperCase() === formattedName &&
        (c.place || "").trim().toUpperCase() === formattedPlace
    );
    if (isDuplicate) {
      showToast(`Candidate "${formattedName}" from "${formattedPlace}" is already onboarded under ${currentTeam.name}!`);
      return;
    }

    setIsSubmitting(true);

    const generatedId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `cand-${Date.now()}`;

    const finalSection = activeGroup === 3 ? "Hizone" : registerSection;

    const newCandidate = await insertCandidate({
      id: generatedId,
      name: formattedName,
      chest_number: previewChestNumber,
      team_name: currentTeam.name,
      team_color: currentTeam.color_hex || "#86f5f6",
      section: finalSection,
      place: formattedPlace,
    });

    setCandidates((prev) => [newCandidate, ...prev]);

    // Auto-assignment of 'Upanyasam' (Essay) immediately - STRICTLY restricted to Hi Zone Campus candidates
    let autoEnrolledUpanyasam = false;
    const isCampusCandidate = isHiZoneCampusCandidate(
      { team_name: currentTeam.name, section: finalSection },
      currentTeam
    );
    const upanyasamEvent = events.find((e) => isUpanyasamEvent(e));
    if (upanyasamEvent && isCampusCandidate) {
      try {
        const autoEnrollRes = await enrollCandidateServerAction({
          event_id: upanyasamEvent.id,
          candidate_id: newCandidate.id,
          candidate_name: newCandidate.name,
          chest_number: newCandidate.chest_number,
          team_name: currentTeam.name,
          team_color: currentTeam.color_hex || "#86f5f6",
          section: finalSection,
        });
        if (autoEnrollRes.success && autoEnrollRes.data) {
          setRegistrations((prev) => [autoEnrollRes.data!, ...prev]);
          autoEnrolledUpanyasam = true;
        }
      } catch (autoErr) {
        console.warn("Auto-enroll Upanyasam error:", autoErr);
      }
    }

    setSelectedCandidateIdForAssign(newCandidate.id);
    setRegisterName("");
    setRegisterPlace("");
    setIsSubmitting(false);

    showToast(
      `Onboarded ${formatCandidateNameWithPlace(newCandidate.name, newCandidate.place)} Chest No: ${newCandidate.chest_number}${autoEnrolledUpanyasam ? " • Upanyasam Auto-Assigned" : ""
      }. Proceed to Step 2 to assign events.`
    );
  };

  // Step 2 Submit: Batch Event Assignment (Mode 1 vs Mode 2)
  const handleAssignEventSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPortalLocked) {
      showToast("Time Up: Registrations are now closed.");
      return;
    }
    if (!currentTeam || isSubmitting) return;

    if (assignMode === "group") {
      // Mode 2: Group Assignment Workflow
      if (!selectedGroupEventObj) {
        showToast(`No group event selected!`);
        return;
      }
      const registeredCandidateCount = myTeamRegistrations.filter(
        (r) => r.event_id === selectedGroupEventObj.id
      ).length;
      const currentGroupsCount = Math.floor(registeredCandidateCount / (groupSizeLimit || 1));
      if (currentGroupsCount >= maxGroupsAllowed) {
        showToast(`Your team has already registered the maximum allowed groups (${maxGroupsAllowed}) for "${selectedGroupEventObj.name}"!`);
        return;
      }
      if (selectedGroupCandidateIds.length !== groupSizeLimit) {
        showToast(`Exactly ${groupSizeLimit} members required for "${selectedGroupEventObj.name}"! Currently selected: ${selectedGroupCandidateIds.length}.`);
        return;
      }

      setIsSubmitting(true);
      const newRegistrationsBatch: EventCandidate[] = [];
      let hasError = false;

      for (const candId of selectedGroupCandidateIds) {
        const candObj = myTeamCandidates.find((c) => c.id === candId);
        if (!candObj) continue;

        const exists = myTeamRegistrations.some(
          (r) => r.event_id === selectedGroupEventObj.id && r.candidate_id === candId
        );
        if (exists) continue;

        const result = await enrollCandidateServerAction({
          event_id: selectedGroupEventObj.id,
          candidate_id: candObj.id,
          candidate_name: candObj.name,
          chest_number: candObj.chest_number,
          team_name: currentTeam.name,
          team_color: currentTeam.color_hex || "#86f5f6",
          section: assignSection,
        });

        if (!result.success || !result.data) {
          hasError = true;
          if (result.error === "Registrations are closed.") {
            setIsPortalLocked(true);
            showToast("Time Up: Registrations are now closed.");
          } else {
            showToast(`Enrollment Failed for "${candObj.name}": ${result.error || "Database error"}`);
          }
          break;
        }

        newRegistrationsBatch.push(result.data);
      }

      if (!hasError && newRegistrationsBatch.length > 0) {
        setRegistrations((prev) => {
          const batchKeys = new Set(
            newRegistrationsBatch.map((nr) => `${nr.candidate_id || nr.chest_number}_${nr.event_id}`)
          );
          const batchIds = new Set(newRegistrationsBatch.map((nr) => nr.id));
          const filtered = prev.filter(
            (r) =>
              !batchIds.has(r.id) &&
              !batchKeys.has(`${r.candidate_id || r.chest_number}_${r.event_id}`)
          );
          return [...newRegistrationsBatch, ...filtered];
        });
        const count = newRegistrationsBatch.length;
        setSelectedGroupCandidateIds([]);
        setIsGroupCandidateComboOpen(false);
        showToast(`Successfully registered group of ${count} candidate(s) to "${selectedGroupEventObj.name}"!`);
        router.refresh();
      }
      setIsSubmitting(false);
    } else {
      // Mode 1: Individual Assignment Workflow
      if (!selectedCandidateForAssign) {
        showToast(`Please select a candidate!`);
        return;
      }

      if (selectedEventIdsForAssign.length === 0) {
        showToast(`Please select at least 1 individual event!`);
        return;
      }

      // Filter out any events already assigned to candidate
      const eventsToEnroll = selectedEventIdsForAssign.filter(
        (eventId) => !candidateExistingEventIds.has(eventId)
      );

      if (eventsToEnroll.length === 0) {
        showToast(`All selected events are already assigned to this candidate!`);
        setSelectedEventIdsForAssign([]);
        return;
      }

      // Validate Category Limits Before Batch Enrollment
      const newSelectedStageCount = eventsToEnroll.filter((id) => {
        const e = events.find((evt) => evt.id === id);
        return e?.category === "Stage";
      }).length;

      const newSelectedOffStageCount = eventsToEnroll.filter((id) => {
        const e = events.find((evt) => evt.id === id);
        return e?.category === "Off-Stage" && !isUpanyasamEvent(e);
      }).length;

      if (candidateExistingStageRegs.length + newSelectedStageCount > 4) {
        showToast(`Maximum limit exceeded! Candidate can have at most 4 Stage individual events assigned.`);
        return;
      }

      if (candidateExistingOffStageOtherRegs.length + newSelectedOffStageCount > 4) {
        showToast(`Maximum limit exceeded! Candidate can have at most 4 Off-Stage individual events assigned (plus Upanyasam).`);
        return;
      }

      if (candidateExistingIndividualRegs.length + eventsToEnroll.length > 9) {
        showToast(`Maximum limit exceeded! Candidate can have at most 9 Individual events assigned (4 Stage + 4 Off-Stage + Upanyasam).`);
        return;
      }

      setIsSubmitting(true);
      const newRegistrationsBatch: EventCandidate[] = [];
      let hasError = false;

      for (const eventId of eventsToEnroll) {
        const targetEvent = events.find((e) => e.id === eventId);
        const maxPerTeam = targetEvent?.max_participants || targetEvent?.max_per_team || (targetEvent?.category === "Off-Stage" ? 3 : 2);
        const currentTeamCountForEvent = myTeamRegistrations.filter((r) => r.event_id === eventId).length;

        if (currentTeamCountForEvent >= maxPerTeam) {
          showToast(`Quota full for "${targetEvent?.name || 'event'}" (Max: ${maxPerTeam} candidates per team).`);
          continue;
        }

        const result = await enrollCandidateServerAction({
          event_id: eventId,
          candidate_id: selectedCandidateForAssign.id,
          candidate_name: selectedCandidateForAssign.name,
          chest_number: selectedCandidateForAssign.chest_number,
          team_name: currentTeam.name,
          team_color: currentTeam.color_hex || "#86f5f6",
          section: assignSection,
        });

        if (!result.success || !result.data) {
          hasError = true;
          if (result.error === "Registrations are closed.") {
            setIsPortalLocked(true);
            showToast("Time Up: Registrations are now closed.");
          } else {
            showToast(`Enrollment Failed for "${targetEvent?.name || eventId}": ${result.error || "Database error"}`);
          }
          break;
        }

        newRegistrationsBatch.push(result.data);
      }

      if (!hasError && newRegistrationsBatch.length > 0) {
        setRegistrations((prev) => {
          const batchKeys = new Set(
            newRegistrationsBatch.map((nr) => `${nr.candidate_id || nr.chest_number}_${nr.event_id}`)
          );
          const batchIds = new Set(newRegistrationsBatch.map((nr) => nr.id));
          const filtered = prev.filter(
            (r) =>
              !batchIds.has(r.id) &&
              !batchKeys.has(`${r.candidate_id || r.chest_number}_${r.event_id}`)
          );
          return [...newRegistrationsBatch, ...filtered];
        });
        const count = newRegistrationsBatch.length;
        setSelectedEventIdsForAssign([]);
        setIsComboOpen(false);
        const candLabel = selectedCandidateForAssign.place
          ? `${selectedCandidateForAssign.name} ${selectedCandidateForAssign.place} ${selectedCandidateForAssign.chest_number}`
          : `${selectedCandidateForAssign.name} ${selectedCandidateForAssign.chest_number}`;
        showToast(`Candidate ${candLabel} successfully mapped to ${count} individual event(s)!`);
        router.refresh();
      }
      setIsSubmitting(false);
    }
  };

  // Unassign specific event from candidate
  const handleUnassignEvent = async (registrationId: string, candName: string, evtName: string, eventId?: string) => {
    if (isPortalLocked) {
      showToast("Time Up: Registrations are now closed.");
      return;
    }
    const isSelectedCandCampus = isHiZoneCampusCandidate(selectedCandidateForAssign, currentTeam);
    if (isUpanyasamEvent({ id: eventId, name: evtName }) && isSelectedCandCampus) {
      showToast(`"Upanyasam" is mandatory for Hi Zone Campus candidates and cannot be unassigned.`);
      return;
    }
    const cand = myTeamCandidates.find((c) => c.name.toLowerCase() === candName.toLowerCase());
    setRegistrations((prev) =>
      prev.filter(
        (r) =>
          r.id !== registrationId &&
          !(eventId && r.event_id === eventId && (r.candidate_id === cand?.id || r.chest_number === cand?.chest_number))
      )
    );
    const res = await unassignCandidateServerAction(registrationId, cand?.chest_number, cand?.id, eventId);
    if (!res.success) {
      if (res.error === "Registrations are closed.") {
        setIsPortalLocked(true);
        showToast("Time Up: Registrations are now closed.");
      } else {
        showToast(res.error || `Failed to unassign ${candName}`);
      }
      return;
    }
    showToast(`Unassigned ${candName} from ${evtName}`);
    router.refresh();
  };

  // Delete candidate profile completely
  const handleDeleteCandidateProfile = async (candId: string, candName: string) => {
    if (isPortalLocked) {
      showToast("Time Up: Registrations are now closed.");
      return;
    }
    const targetCand = candidates.find((c) => c.id === candId);
    setCandidates((prev) => prev.filter((c) => c.id !== candId));
    setRegistrations((prev) =>
      prev.filter(
        (r) =>
          r.candidate_id !== candId &&
          !(targetCand?.chest_number && r.chest_number === targetCand.chest_number)
      )
    );
    if (selectedCandidateIdForAssign === candId) {
      const remainingCands = myTeamCandidates.filter((c) => c.id !== candId);
      setSelectedCandidateIdForAssign(remainingCands[0]?.id || "");
      setSelectedEventIdsForAssign([]);
    }
    setSelectedGroupCandidateIds((prev) => prev.filter((id) => id !== candId));
    await deleteCandidate(candId);
    showToast(`Deleted candidate profile ${candName}`);
  };

  // Combined candidates view with mapped events
  const candidatesDirectory = useMemo(() => {
    if (!currentTeam) return [];

    let filteredCands = myTeamCandidates;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase().trim();
      filteredCands = myTeamCandidates.filter((cand) => {
        const candRegs = myTeamRegistrations.filter((r) => r.candidate_id === cand.id);
        const mappedEvtNames = candRegs.map((r) => {
          const e = events.find((evt) => evt.id === r.event_id);
          return e?.name || "";
        }).join(" ").toLowerCase();

        return (
          cand.name.toLowerCase().includes(q) ||
          cand.chest_number.toLowerCase().includes(q) ||
          mappedEvtNames.includes(q) ||
          (cand.section && cand.section.toLowerCase().includes(q)) ||
          getSectionLabel(cand.section).toLowerCase().includes(q)
        );
      });
    }

    return filteredCands.map((cand) => {
      const candRegs = myTeamRegistrations.filter((r) => r.candidate_id === cand.id);

      // Deduplicate candidate registrations strictly by event ID
      const seenEventIds = new Set<string>();
      const uniqueCandRegs = candRegs.filter((r) => {
        if (!r.event_id || seenEventIds.has(r.event_id)) return false;
        seenEventIds.add(r.event_id);
        return true;
      });

      const mappedEvents = uniqueCandRegs.map((r) => {
        const evt = events.find((e) => e.id === r.event_id);
        return {
          registrationId: r.id,
          eventId: r.event_id,
          eventName: evt?.name || r.event_id,
          category: evt?.category || "General",
          venue: evt?.venue || "",
        };
      });

      return {
        ...cand,
        mappedEvents,
      };
    });
  }, [myTeamCandidates, myTeamRegistrations, events, searchFilter, currentTeam]);

  if (isLoading || !isAuthLoaded) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans text-xs">
        <div className="flex-1 flex items-center justify-center p-6">
          <LoadingSpinner size="lg" label="Loading Team Leader Portal..." />
        </div>
      </div>
    );
  }

  // Strictly Render Passcode Login Screen if Not Authenticated
  if (!activeTeamId || !currentTeam) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
        <DarkToast message={toastMessage} />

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
                Select your team and enter your unique team passcode to access candidate onboarding.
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
                  Select Participating Team
                </label>
                <select
                  value={selectedTeamIdForLogin}
                  onChange={(e) => setSelectedTeamIdForLogin(e.target.value)}
                  className="w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-3 text-sm font-semibold focus:border-[#86f5f6]/50 focus:outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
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
                    placeholder="Enter team passcode..."
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-9 pr-4 py-3 text-sm font-semibold focus:border-[#86f5f6]/50 focus:outline-none font-mono"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black shadow-lg hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
              >
                <span>Unlock Portal & Onboard Candidates</span>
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
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col font-sans selection:bg-[#86f5f6]/30">
      {/* Official Isolated Header */}
      <header className="bg-zinc-950 border-b border-zinc-800 px-4 sm:px-6 py-4 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-white bg-zinc-900 border border-zinc-800">
              {currentTeam.code}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-white text-base">{currentTeam.name}</h1>
                <span className="text-xs font-mono font-medium text-zinc-400">
                  ({currentTeam.code})
                </span>
              </div>
              <span className="text-xs text-zinc-400 font-mono">Team Leader Portal • Logged In</span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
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
      <DarkToast message={toastMessage} />

      {/* Dynamic QR Pass Modal */}
      {selectedQrCandidate && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-[#86f5f6]/30 p-6 rounded-3xl max-w-sm w-full space-y-4 text-center relative shadow-2xl">
            <button
              onClick={() => setSelectedQrCandidate(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-2 bg-gradient-to-tr from-[#86f5f6] to-[#f5f8a9] rounded-xl w-fit mx-auto">
              <QrCode className="w-6 h-6 text-black" />
            </div>

            <div>
              <span className="text-xs text-[#86f5f6] font-mono font-bold uppercase">Official QR Pass</span>
              <h3 className="text-xl font-bold text-white mt-0.5">{formatCandidateNameWithPlace(selectedQrCandidate.name, selectedQrCandidate.place)}</h3>
              <span className="text-xs text-zinc-400 font-mono block">Chest No: <strong className="text-white">{selectedQrCandidate.chest_number}</strong></span>
            </div>

            <div className="bg-white p-4 rounded-2xl w-fit mx-auto shadow-inner">
              <QRCodeSVG
                value={selectedQrCandidate.chest_number}
                size={160}
                level="H"
                includeMargin={false}
              />
            </div>

            <span className="text-[0.625rem] text-zinc-500 font-mono block">
              Scan at venue entrance desk for instant invigilator check-in.
            </span>
          </div>
        </div>
      )}

      {/* Full-Screen Realtime Lock Overlay Modal */}
      {isPortalLocked && !isDismissedViewOnly && (
        <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-zinc-950 border border-rose-500/50 rounded-3xl p-6 sm:p-8 max-w-lg w-full text-center space-y-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center justify-center mx-auto text-rose-400">
              <Lock className="w-8 h-8 sm:w-10 sm:h-10 animate-pulse" />
            </div>
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
                DEADLINE REACHED
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight font-display">
                Time Up: Registrations are now closed.
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-sans">
                The registration deadline has passed and the portal has been locked by administration. No further candidate profiles or event assignments can be submitted or modified.
              </p>
            </div>

            <div className="p-4 bg-zinc-900/80 border border-zinc-800 rounded-xl text-left text-xs font-mono space-y-2 text-zinc-400">
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Portal Status:</span>
                <span className="text-rose-400 font-bold uppercase tracking-wider flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> Locked
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Team:</span>
                <span className="text-white font-bold">{currentTeam?.name || "Your Team"}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Total Enrolled Candidates:</span>
                <span className="text-[#86f5f6] font-bold">{myTeamCandidates.length}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsDismissedViewOnly(true)}
              className="w-full py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white text-xs font-mono font-bold border border-zinc-700 transition-colors flex items-center justify-center gap-2"
            >
              <Eye className="w-4 h-4 text-zinc-400" />
              View Candidate Directory (Read-Only)
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* System Data Entry Lock Banner */}
        {isPortalLocked && (
          <div className="bg-rose-950/40 border border-rose-500/40 rounded-2xl p-5 flex items-start gap-4 text-rose-200 animate-fadeIn font-mono shadow-2xl">
            <Lock className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-extrabold text-sm text-rose-300 flex items-center gap-2">
                <span>Time Up: Registrations are now closed.</span>
                <span className="bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[0.625rem] uppercase px-2.5 py-0.5 rounded-xl font-bold">
                  Portal Locked
                </span>
              </h3>
              <p className="text-xs text-rose-300/80 leading-relaxed font-sans">
                The registration deadline has passed. Candidate onboarding and competition event mapping are currently closed by system administration.
                All forms and event assignments have been locked.
              </p>
            </div>
          </div>
        )}

        {/* Two-Step Workflow Container */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 md:p-8 space-y-6 relative z-20">
          {/* Locked Form Overlay */}
          {isPortalLocked && (
            <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center animate-fadeIn rounded-2xl">
              <div className="bg-zinc-950/95 border border-rose-500/40 rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-4 shadow-2xl">
                <div className="w-14 h-14 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center justify-center mx-auto text-rose-400">
                  <Lock className="w-7 h-7 animate-pulse" />
                </div>
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.625rem] font-mono font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                    REGISTRATIONS CLOSED
                  </div>
                  <h3 className="text-xl font-black text-white tracking-tight">Time Up: Registrations are now closed.</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed font-sans">
                    Form submissions, candidate profile creation, and event assignments are disabled because the registration deadline has passed.
                  </p>
                </div>
              </div>
            </div>
          )}
          {/* Subtab Navigation Buttons */}
          <div className="flex bg-black p-1.5 rounded-2xl border border-zinc-800 w-full md:w-fit gap-2">
            <button
              onClick={() => setActiveWorkflowTab("register")}
              className={cn(
                "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 font-mono",
                activeWorkflowTab === "register"
                  ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <UserPlus className="w-4 h-4" /> Step 1: Register Candidate
            </button>

            <button
              onClick={() => setActiveWorkflowTab("assign")}
              className={cn(
                "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 font-mono",
                activeWorkflowTab === "assign"
                  ? "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <CalendarPlus className="w-4 h-4" /> Step 2: Assign Events
            </button>
          </div>

          {/* STEP 1: Candidate Onboarding Form */}
          {activeWorkflowTab === "register" && (
            <div className="space-y-6 max-w-2xl animate-fadeIn">
              <div>
                <h2 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                  Step 1: Register Candidate
                </h2>
              </div>

              <form onSubmit={handleRegisterCandidateSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-300 block font-mono">
                    Participant Full Name <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder={isPortalLocked ? "Registrations are closed" : "Type candidate's full name..."}
                      value={registerName}
                      disabled={isPortalLocked}
                      onChange={(e) => setRegisterName(e.target.value.toUpperCase())}
                      className={cn(
                        "w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2.5 text-xs font-semibold focus:border-[#86f5f6]/50 focus:outline-none transition-colors font-sans uppercase",
                        isPortalLocked && "opacity-50 cursor-not-allowed"
                      )}
                      required
                    />
                  </div>
                </div>

                {/* Candidate Place Input */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-300 block font-mono">
                    Place / Location <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder={isPortalLocked ? "Registrations are closed" : "Type candidate's place..."}
                      value={registerPlace}
                      disabled={isPortalLocked}
                      onChange={(e) => setRegisterPlace(e.target.value.toUpperCase())}
                      className={cn(
                        "w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-10 pr-4 py-2.5 text-xs font-semibold focus:border-[#86f5f6]/50 focus:outline-none transition-colors font-sans uppercase",
                        isPortalLocked && "opacity-50 cursor-not-allowed"
                      )}
                      required
                    />
                  </div>
                </div>

                {/* Conditional Zone Selection Logic based on Team Name */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-300 block font-mono">
                    Category Zone <span className="text-rose-400">*</span>
                  </label>

                  {/* Group 3 (METRIPHY, NOMOPHY, AXIOPHY): Hide dropdown completely & hardcode to Hi Zone */}
                  {activeGroup === 3 ? (
                    <div className="p-3 bg-[#86f5f6]/10 border border-[#86f5f6]/30 rounded-xl flex items-center justify-between font-mono">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#86f5f6]" />
                        <span className="text-xs text-white font-bold">
                          Category Zone: <strong className="text-[#86f5f6]">Hi Zone</strong>
                        </span>
                      </div>
                      <span className="text-[0.625rem] text-zinc-400">
                        Default for {currentTeam.name}
                      </span>
                    </div>
                  ) : activeGroup === 2 ? (
                    /* Group 2 (RADIPHY, DECIPHY, LOGIPHY): Only Hi Zone and D Zone */
                    <select
                      value={registerSection}
                      disabled={isPortalLocked}
                      onChange={(e) => setRegisterSection(e.target.value as "Hizone" | "Dzone")}
                      className={cn(
                        "w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:border-[#86f5f6]/50 focus:outline-none font-mono transition-colors",
                        isPortalLocked && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <option value="Hizone">Hi Zone</option>
                      <option value="Dzone">D Zone</option>
                    </select>
                  ) : (
                    /* Group 1 (NABLAX, MATRIX, SCALARX): Hi Zone, P Zone, D Zone */
                    <select
                      value={registerSection}
                      disabled={isPortalLocked}
                      onChange={(e) => setRegisterSection(e.target.value as "Hizone" | "Pzone" | "Dzone")}
                      className={cn(
                        "w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:border-[#86f5f6]/50 focus:outline-none font-mono transition-colors",
                        isPortalLocked && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <option value="Hizone">Hi Zone</option>
                      <option value="Pzone">P Zone</option>
                      <option value="Dzone">D Zone</option>
                    </select>
                  )}
                </div>

                <div className="p-4 bg-black rounded-xl border border-[#86f5f6]/30 space-y-2">
                  <span className="text-[0.625rem] font-black uppercase text-[#86f5f6] tracking-wider block font-mono">
                    Auto-Generated Smart Encoded Chest Number
                  </span>
                  <div className="text-3xl font-black font-mono text-white tracking-widest bg-zinc-900 p-3 rounded-xl border border-[#86f5f6]/30 text-center">
                    {previewChestNumber}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!registerName.trim() || isSubmitting || isPortalLocked}
                  className={cn(
                    "w-full py-4 rounded-xl font-extrabold text-sm transition-all shadow-lg flex items-center justify-center gap-2",
                    !registerName.trim() || isSubmitting || isPortalLocked
                      ? "bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800"
                      : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01]"
                  )}
                >
                  {isSubmitting ? (
                    <LoadingSpinner size="sm" color="black" />
                  ) : (
                    <UserPlus className="w-4 h-4 text-black" />
                  )}
                  <span>
                    {isPortalLocked
                      ? "Time Up: Registrations are Closed"
                      : "Create Candidate Profile & Issue Chest Number"}
                  </span>
                </button>
              </form>
            </div>
          )}

          {/* STEP 2: Event Assignment Form */}
          {activeWorkflowTab === "assign" && (
            <div className="space-y-6 max-w-2xl animate-fadeIn">
              <div>
                <h2 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9]">
                  Step 2: Assign Events
                </h2>
              </div>

              {/* Mode Toggle Tabs: Individual Assignment vs Group Assignment */}
              <div className="flex bg-black p-1 rounded-xl border border-zinc-800 w-full font-mono text-xs gap-1">
                <button
                  type="button"
                  disabled={isPortalLocked}
                  onClick={() => handleAssignModeChange("individual")}
                  className={cn(
                    "flex-1 py-2.5 rounded-lg font-bold transition-all flex items-center justify-center gap-2",
                    assignMode === "individual"
                      ? "bg-[#86f5f6] text-black shadow-md font-extrabold"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-900",
                    isPortalLocked && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <User className="w-3.5 h-3.5" /> Individual Assignment
                </button>

                <button
                  type="button"
                  disabled={isPortalLocked}
                  onClick={() => handleAssignModeChange("group")}
                  className={cn(
                    "flex-1 py-2.5 rounded-lg font-bold transition-all flex items-center justify-center gap-2",
                    assignMode === "group"
                      ? "bg-[#f5f8a9] text-black shadow-md font-extrabold"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-900",
                    isPortalLocked && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <UserPlus className="w-3.5 h-3.5" /> Group Assignment
                </button>
              </div>

              {myTeamCandidates.length === 0 ? (
                <div className="p-8 bg-black rounded-2xl border border-zinc-800 text-center space-y-3">
                  <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
                  <h3 className="font-bold text-white text-sm">No Candidates Onboarded Yet</h3>
                  <p className="text-xs text-zinc-400 max-w-md mx-auto">
                    You need to create at least one candidate profile in Step 1 before assigning events.
                  </p>
                  <button
                    onClick={() => setActiveWorkflowTab("register")}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-bold text-xs"
                  >
                    Go to Step 1: Register Candidate
                  </button>
                </div>
              ) : (
                <form onSubmit={handleAssignEventSubmit} className="space-y-5">
                  {/* MODE 1: INDIVIDUAL ASSIGNMENT */}
                  {assignMode === "individual" && (
                    <div className="space-y-5">
                      {/* Field 1: Select Candidate */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-zinc-300 block font-mono">
                            1. Select Candidate <span className="text-rose-400">*</span>
                          </label>
                          <span className="text-[0.625rem] font-mono font-bold text-zinc-400">
                            Assigned Individual Events: <strong className="text-[#86f5f6]">{candidateExistingIndividualRegs.length}/9</strong>
                            <span className="text-zinc-500 text-[0.5625rem] ml-1.5 font-normal">
                              (Stage: {candidateExistingStageRegs.length}/4 • Off-Stage: {candidateExistingOffStageOtherRegs.length}/4 • Upanyasam: {isCandidateAssignedUpanyasam ? "✓" : "Auto"})
                            </span>
                          </span>
                        </div>
                        <select
                          value={selectedCandidateIdForAssign}
                          disabled={isPortalLocked}
                          onChange={(e) => {
                            setSelectedCandidateIdForAssign(e.target.value);
                            setSelectedEventIdsForAssign([]);
                            setIsComboOpen(false);
                          }}
                          className={cn(
                            "w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-3 text-sm font-semibold focus:border-[#86f5f6]/50 focus:outline-none font-mono",
                            isPortalLocked && "opacity-50 cursor-not-allowed"
                          )}
                        >
                          {myTeamCandidates.map((c) => {
                            const optionLabel = c.place
                              ? `${c.name} ${c.place} ${c.chest_number}`
                              : `${c.name} ${c.chest_number}`;
                            return (
                              <option key={c.id} value={c.id}>
                                {optionLabel}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Field 2: Select Individual Events (Multi-Select, Max 9 Total) */}
                      <div className={cn("space-y-2 relative", isComboOpen ? "z-40" : "z-10")} ref={comboRef}>
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-zinc-300 block font-mono">
                            2. Select Individual Events ({getSectionLabel(assignSection)}) <span className="text-rose-400">*</span>
                          </label>
                          <span className="text-[0.625rem] font-mono font-bold text-zinc-400">
                            Selected New: <strong className="text-[#f5f8a9]">{selectedEventIdsForAssign.length}</strong> (Max {Math.max(0, 9 - candidateExistingIndividualRegs.length)} remaining)
                          </span>
                        </div>

                        {/* Custom Multi-Select ComboBox Trigger */}
                        <div
                          onClick={() => {
                            if (!isPortalLocked) setIsComboOpen((prev) => !prev);
                          }}
                          className={cn(
                            "bg-black border border-zinc-800 text-white rounded-xl px-4 py-3 text-sm font-semibold w-full flex items-center justify-between cursor-pointer hover:border-[#86f5f6]/50 transition-colors min-h-[48px]",
                            isPortalLocked && "opacity-50 cursor-not-allowed hover:border-zinc-800"
                          )}
                        >
                          {selectedEventIdsForAssign.length === 0 ? (
                            <span className="text-zinc-500 text-xs font-mono">
                              Click to select individual events (Up to 4 Stage + 4 Off-Stage)...
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5 items-center w-full pr-2">
                              {selectedEventIdsForAssign.map((id) => {
                                const evt = events.find((e) => e.id === id);
                                return (
                                  <span
                                    key={id}
                                    className="inline-flex items-center gap-1.5 bg-[#86f5f6]/10 border border-[#86f5f6]/30 text-[#86f5f6] px-2.5 py-1 rounded-lg text-xs font-mono font-bold"
                                  >
                                    <span>{evt?.name || id}</span>
                                    <X
                                      className="w-3 h-3 cursor-pointer hover:text-rose-400 transition-colors"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleEventSelection(id);
                                      }}
                                    />
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          <ChevronDown className={cn("w-4 h-4 text-zinc-400 shrink-0 transition-transform", isComboOpen && "rotate-180")} />
                        </div>

                        {/* Multi-Select ComboBox Dropdown Popover */}
                        {isComboOpen && (
                          <div className="absolute top-full left-0 mt-2 w-full bg-zinc-950/98 border border-zinc-700 rounded-xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] ring-1 ring-white/10 z-50 overflow-hidden font-mono backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-150">
                            <div className="p-2.5 border-b border-zinc-800 bg-zinc-900/70 flex items-center gap-2">
                              <Search className="w-3.5 h-3.5 text-zinc-400" />
                              <input
                                type="text"
                                placeholder={`Search ${getSectionLabel(assignSection)} individual events...`}
                                value={comboSearchQuery}
                                onChange={(e) => setComboSearchQuery(e.target.value)}
                                className="w-full bg-transparent text-xs text-white focus:outline-none"
                                autoFocus
                              />
                            </div>

                            <div className="p-2.5 bg-black/80 border-b border-zinc-800 text-[0.625rem] text-zinc-400 flex items-center justify-between">
                              <span>Click events to select/unselect</span>
                              <span className="font-bold text-[#86f5f6]">
                                {candidateExistingIndividualRegs.length + selectedEventIdsForAssign.length}/9 Individual Events Total
                              </span>
                            </div>

                            <div className="max-h-72 overflow-y-auto divide-y divide-zinc-900/80">
                              {filteredIndividualEventsForCombo.length === 0 ? (
                                <div className="p-3 text-xs text-zinc-500 text-center">
                                  No individual events match &quot;{comboSearchQuery}&quot; in {getSectionLabel(assignSection)}
                                </div>
                              ) : (
                                filteredIndividualEventsForCombo.map((evt) => {
                                  const isCandCampus = isHiZoneCampusCandidate(selectedCandidateForAssign, currentTeam);
                                  const isUpanyasam = isUpanyasamEvent(evt);
                                  const isMandatoryUpanyasam = isUpanyasam && isCandCampus;
                                  const isAlreadyAssigned = candidateExistingEventIds.has(evt.id) || isMandatoryUpanyasam;
                                  const isSelectedInBatch = selectedEventIdsForAssign.includes(evt.id);
                                  const maxPerTeam = evt.max_per_team || (evt.category === "Off-Stage" ? 3 : 2);
                                  const currentTeamCount = myTeamRegistrations.filter((r) => r.event_id === evt.id).length;
                                  const isQuotaFull = currentTeamCount >= maxPerTeam;

                                  const selectedStageCount = selectedEventIdsForAssign.filter((id) => {
                                    const e = events.find((item) => item.id === id);
                                    return e?.category === "Stage";
                                  }).length;

                                  const selectedOffStageCount = selectedEventIdsForAssign.filter((id) => {
                                    const e = events.find((item) => item.id === id);
                                    return e?.category === "Off-Stage" && !isUpanyasamEvent(e);
                                  }).length;

                                  // Strict Stage limit: Max 4
                                  const isStageLimitReached =
                                    evt.category === "Stage" &&
                                    !isSelectedInBatch &&
                                    (candidateExistingStageRegs.length >= 4 ||
                                      candidateExistingStageRegs.length + selectedStageCount >= 4);

                                  // Strict Off-Stage limit: Max 4
                                  const isOffStageLimitReached =
                                    evt.category === "Off-Stage" &&
                                    !isUpanyasam &&
                                    !isSelectedInBatch &&
                                    (candidateExistingOffStageOtherRegs.length >= 4 ||
                                      candidateExistingOffStageOtherRegs.length + selectedOffStageCount >= 4);

                                  // Total Individual Limit: Max 9
                                  const isTotalLimitReached =
                                    !isSelectedInBatch &&
                                    candidateExistingIndividualRegs.length + selectedEventIdsForAssign.length >= 9;

                                  const isDisabled =
                                    isAlreadyAssigned ||
                                    isMandatoryUpanyasam ||
                                    isQuotaFull ||
                                    isStageLimitReached ||
                                    isOffStageLimitReached ||
                                    isTotalLimitReached;

                                  return (
                                    <div
                                      key={evt.id}
                                      onClick={() => {
                                        if (isMandatoryUpanyasam) {
                                          showToast(`"Upanyasam" is mandatory and automatically included for Hi Zone Campus candidates.`);
                                          return;
                                        }
                                        if (isAlreadyAssigned) {
                                          showToast(`Candidate is already assigned to "${evt.name}"!`);
                                          return;
                                        }
                                        if (!isSelectedInBatch && isStageLimitReached) {
                                          showToast(`Maximum Stage events limit reached (4/4)! You cannot select more Stage events for this candidate.`);
                                          return;
                                        }
                                        if (!isSelectedInBatch && isOffStageLimitReached) {
                                          showToast(`Maximum Off-Stage events limit reached (4/4)! You cannot select more Off-Stage events for this candidate.`);
                                          return;
                                        }
                                        if (!isSelectedInBatch && isTotalLimitReached) {
                                          showToast(`Total individual events limit reached (9/9)! Cannot select more events.`);
                                          return;
                                        }
                                        if (!isSelectedInBatch && isQuotaFull) {
                                          showToast(`Team quota full for "${evt.name}" (Max: ${maxPerTeam} candidates per team).`);
                                          return;
                                        }
                                        toggleEventSelection(evt.id);
                                      }}
                                      className={cn(
                                        "px-4 py-2.5 text-xs flex items-center justify-between transition-colors select-none",
                                        (isAlreadyAssigned || isMandatoryUpanyasam) && "bg-zinc-900/40 text-zinc-500 cursor-not-allowed",
                                        isDisabled && !isAlreadyAssigned && !isMandatoryUpanyasam && "bg-zinc-900/20 text-zinc-500 cursor-not-allowed opacity-60",
                                        isSelectedInBatch && "bg-[#86f5f6]/10 text-[#86f5f6] cursor-pointer",
                                        !isDisabled && !isSelectedInBatch && "hover:bg-zinc-900 text-white cursor-pointer"
                                      )}
                                    >
                                      <div className="flex items-center gap-2.5">
                                        {isMandatoryUpanyasam ? (
                                          <CheckSquare className="w-4 h-4 text-[#86f5f6] shrink-0" />
                                        ) : isAlreadyAssigned ? (
                                          <CheckSquare className="w-4 h-4 text-zinc-600 shrink-0" />
                                        ) : isSelectedInBatch ? (
                                          <CheckSquare className="w-4 h-4 text-[#86f5f6] shrink-0" />
                                        ) : (
                                          <Square className="w-4 h-4 text-zinc-600 shrink-0" />
                                        )}
                                        <div>
                                          <span className="font-bold block flex items-center gap-1.5">
                                            {evt.name}
                                            {isMandatoryUpanyasam && (
                                              <span className="text-[0.5625rem] bg-[#86f5f6]/20 text-[#86f5f6] px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wider flex items-center gap-0.5 border border-[#86f5f6]/30">
                                                <Lock className="w-2.5 h-2.5" /> Mandatory
                                              </span>
                                            )}
                                          </span>
                                          <span className="text-[0.625rem] text-zinc-400">
                                            {isMandatoryUpanyasam
                                              ? "Off-Stage • Individual • Auto-Enrolled for Hi Zone Campus"
                                              : `${evt.category} • Individual • Max: ${maxPerTeam}/team`}
                                          </span>
                                        </div>
                                      </div>

                                      {isMandatoryUpanyasam ? (
                                        <span className="text-[0.625rem] font-bold text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/30 flex items-center gap-1 font-mono">
                                          <Lock className="w-2.5 h-2.5" /> Auto-Assigned
                                        </span>
                                      ) : isAlreadyAssigned ? (
                                        <span className="text-[0.625rem] font-bold text-zinc-500 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800 font-mono">
                                          Already Assigned
                                        </span>
                                      ) : isSelectedInBatch ? (
                                        <span className="text-[0.625rem] font-bold text-[#86f5f6] bg-[#86f5f6]/10 px-2 py-0.5 rounded border border-[#86f5f6]/30 font-mono">
                                          Selected
                                        </span>
                                      ) : isStageLimitReached ? (
                                        <span className="text-[0.625rem] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20 font-mono">
                                          Stage Max (4/4)
                                        </span>
                                      ) : isOffStageLimitReached ? (
                                        <span className="text-[0.625rem] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20 font-mono">
                                          Off-Stage Max (4/4)
                                        </span>
                                      ) : isTotalLimitReached ? (
                                        <span className="text-[0.625rem] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20 font-mono">
                                          Total Max (9/9)
                                        </span>
                                      ) : isQuotaFull ? (
                                        <span className="text-[0.625rem] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30 font-mono">
                                          Quota Full ({currentTeamCount}/{maxPerTeam})
                                        </span>
                                      ) : (
                                        <span className="text-[0.625rem] text-zinc-500 font-mono">
                                          {currentTeamCount}/{maxPerTeam} Used
                                        </span>
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={!selectedCandidateIdForAssign || selectedEventIdsForAssign.length === 0 || isSubmitting || isPortalLocked}
                        className={cn(
                          "w-full py-4 rounded-xl font-extrabold text-sm transition-all shadow-lg flex items-center justify-center gap-2",
                          !selectedCandidateIdForAssign || selectedEventIdsForAssign.length === 0 || isSubmitting || isPortalLocked
                            ? "bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800"
                            : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01]"
                        )}
                      >
                        {isSubmitting ? (
                          <LoadingSpinner size="sm" color="black" />
                        ) : (
                          <CalendarPlus className="w-4 h-4 text-black" />
                        )}
                        <span>
                          {isPortalLocked
                            ? "Time Up: Registrations are Closed"
                            : selectedEventIdsForAssign.length > 0
                              ? `Batch Map Candidate to ${selectedEventIdsForAssign.length} Selected Event(s)`
                              : "Select Events to Map"}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* MODE 2: GROUP ASSIGNMENT */}
                  {assignMode === "group" && (
                    <div className="space-y-5">
                      {/* Field 1: Select Group Event (Filtered for event_type === 'Group') */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-zinc-300 block font-mono">
                            1. Select Group Event ({getSectionLabel(assignSection)}) <span className="text-rose-400">*</span>
                          </label>
                          {isSelectedGroupEventAlreadyRegistered ? (
                            <span className="text-[0.625rem] font-mono font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/30">
                              Already Registered ({maxGroupsAllowed} {maxGroupsAllowed > 1 ? "Groups" : "Group"} Allowed)
                            </span>
                          ) : selectedGroupEventObj && (
                            <span className="text-[0.625rem] font-mono font-bold text-[#f5f8a9] bg-[#f5f8a9]/10 px-2 py-0.5 rounded border border-[#f5f8a9]/30">
                              {currentGroupsRegisteredCount > 0 ? `Registered: ${currentGroupsRegisteredCount}/${maxGroupsAllowed} Groups • ` : ""}Required: {groupSizeLimit} Members
                            </span>
                          )}
                        </div>

                        {groupEventsForAssignSection.length === 0 ? (
                          <div className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-xl text-xs text-zinc-400 font-mono">
                            No Group events available in {getSectionLabel(assignSection)}.
                          </div>
                        ) : (
                          <select
                            value={selectedEventForGroupAssignId}
                            disabled={isPortalLocked}
                            onChange={(e) => {
                              setSelectedEventForGroupAssignId(e.target.value);
                              setSelectedGroupCandidateIds([]);
                            }}
                            className={cn(
                              "w-full bg-black border border-zinc-800 text-white rounded-xl px-4 py-3 text-sm font-semibold focus:border-[#f5f8a9]/50 focus:outline-none font-mono",
                              isPortalLocked && "opacity-50 cursor-not-allowed"
                            )}
                          >
                            {groupEventsForAssignSection.map((evt) => {
                              const evtMaxGroups = Number(evt.max_per_team) || 1;
                              const evtGroupSize = evt.group_size != null ? Number(evt.group_size) : 2;
                              const registeredCandidates = myTeamRegistrations.filter((r) => r.event_id === evt.id).length;
                              const groupsRegistered = Math.floor(registeredCandidates / (evtGroupSize || 1));
                              const isQuotaFull = groupsRegistered >= evtMaxGroups;
                              return (
                                <option key={evt.id} value={evt.id}>
                                  {evt.category} - {evt.name} {isQuotaFull ? `(Already Registered - ${evtMaxGroups} ${evtMaxGroups > 1 ? "Groups" : "Group"} Max)` : groupsRegistered > 0 ? `(${groupsRegistered}/${evtMaxGroups} Groups Registered)` : ""}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </div>

                      {/* Field 2: Select Candidates for Group Event (Multi-Select, Max = groupSizeLimit) */}
                      <div className={cn("space-y-2 relative", isGroupCandidateComboOpen ? "z-40" : "z-10")} ref={groupCandidateComboRef}>
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-zinc-300 block font-mono">
                            2. Select Candidates for &quot;{selectedGroupEventObj?.name || 'Group Event'}&quot; <span className="text-rose-400">*</span>
                          </label>
                          <span className="text-[0.625rem] font-mono font-bold text-zinc-400">
                            Selected: <strong className="text-[#f5f8a9]">{selectedGroupCandidateIds.length}/{groupSizeLimit}</strong> Members
                          </span>
                        </div>

                        {/* Trigger Button for Group Candidates ComboBox */}
                        <div
                          onClick={() => {
                            if (!isPortalLocked) setIsGroupCandidateComboOpen((prev) => !prev);
                          }}
                          className={cn(
                            "bg-black border border-zinc-800 text-white rounded-xl px-4 py-3 text-sm font-semibold w-full flex items-center justify-between cursor-pointer hover:border-[#f5f8a9]/50 transition-colors min-h-[48px]",
                            isPortalLocked && "opacity-50 cursor-not-allowed hover:border-zinc-800"
                          )}
                        >
                          {selectedGroupCandidateIds.length === 0 ? (
                            <span className="text-zinc-500 text-xs font-mono">
                              Click to select group members (Exactly {groupSizeLimit} required)...
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5 items-center w-full pr-2">
                              {selectedGroupCandidateIds.map((candId) => {
                                const cand = myTeamCandidates.find((c) => c.id === candId);
                                const candLabel = cand?.place
                                  ? `${cand.name} ${cand.place} ${cand.chest_number}`
                                  : `${cand?.name || candId} ${cand?.chest_number || ""}`;
                                return (
                                  <span
                                    key={candId}
                                    className="inline-flex items-center gap-1.5 bg-[#f5f8a9]/10 border border-[#f5f8a9]/30 text-[#f5f8a9] px-2.5 py-1 rounded-lg text-xs font-mono font-bold"
                                  >
                                    <span>{candLabel}</span>
                                    <X
                                      className="w-3 h-3 cursor-pointer hover:text-rose-400 transition-colors"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleGroupCandidateSelection(candId);
                                      }}
                                    />
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          <ChevronDown className={cn("w-4 h-4 text-zinc-400 shrink-0 transition-transform", isGroupCandidateComboOpen && "rotate-180")} />
                        </div>

                        {/* Dropdown Popover for Group Candidates */}
                        {isGroupCandidateComboOpen && (
                          <div className="absolute top-full left-0 mt-2 w-full bg-zinc-950/98 border border-zinc-700 rounded-xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] ring-1 ring-white/10 z-50 overflow-hidden font-mono backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-150">
                            <div className="p-2.5 border-b border-zinc-800 bg-zinc-900/70 flex items-center gap-2">
                              <Search className="w-3.5 h-3.5 text-zinc-400" />
                              <input
                                type="text"
                                placeholder="Search candidate name, place or chest no..."
                                value={groupCandidateSearchQuery}
                                onChange={(e) => setGroupCandidateSearchQuery(e.target.value)}
                                className="w-full bg-transparent text-xs text-white focus:outline-none"
                                autoFocus
                              />
                            </div>

                            <div className="p-2.5 bg-black/80 border-b border-zinc-800 text-[0.625rem] text-zinc-400 flex items-center justify-between">
                              <span>Select exactly {groupSizeLimit} candidates</span>
                              <span className="font-bold text-[#f5f8a9]">
                                {selectedGroupCandidateIds.length}/{groupSizeLimit} Selected
                              </span>
                            </div>

                            <div className="max-h-72 overflow-y-auto divide-y divide-zinc-900/80">
                              {myTeamCandidates
                                .filter((c) => {
                                  if (!groupCandidateSearchQuery.trim()) return true;
                                  const q = groupCandidateSearchQuery.toLowerCase().trim();
                                  return (
                                    c.name.toLowerCase().includes(q) ||
                                    c.chest_number.toLowerCase().includes(q) ||
                                    (c.place && c.place.toLowerCase().includes(q))
                                  );
                                })
                                .map((c) => {
                                  const isAlreadyAssigned = myTeamRegistrations.some(
                                    (r) => r.event_id === selectedGroupEventObj?.id && r.candidate_id === c.id
                                  );
                                  const isSelected = selectedGroupCandidateIds.includes(c.id);
                                  const itemLabel = c.place
                                    ? `${c.name} ${c.place} ${c.chest_number}`
                                    : `${c.name} ${c.chest_number}`;

                                  return (
                                    <div
                                      key={c.id}
                                      onClick={() => toggleGroupCandidateSelection(c.id)}
                                      className={cn(
                                        "px-4 py-2.5 text-xs flex items-center justify-between cursor-pointer transition-colors",
                                        isAlreadyAssigned && "bg-zinc-900/40 text-zinc-500 cursor-not-allowed",
                                        isSelected && !isAlreadyAssigned && "bg-[#f5f8a9]/10 text-[#f5f8a9]",
                                        !isSelected && !isAlreadyAssigned && "hover:bg-black text-white"
                                      )}
                                    >
                                      <div className="flex items-center gap-2.5">
                                        {isAlreadyAssigned ? (
                                          <CheckSquare className="w-4 h-4 text-zinc-600 shrink-0" />
                                        ) : isSelected ? (
                                          <CheckSquare className="w-4 h-4 text-[#f5f8a9] shrink-0" />
                                        ) : (
                                          <Square className="w-4 h-4 text-zinc-600 shrink-0" />
                                        )}
                                        <div>
                                          <span className="font-bold block">{itemLabel}</span>
                                          {c.place && (
                                            <span className="text-[0.625rem] text-zinc-400 font-mono">Place: {c.place}</span>
                                          )}
                                        </div>
                                      </div>

                                      {isAlreadyAssigned ? (
                                        <span className="text-[0.625rem] font-bold text-zinc-500 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                                          Already in Group
                                        </span>
                                      ) : isSelected ? (
                                        <span className="text-[0.625rem] font-bold text-[#f5f8a9] bg-[#f5f8a9]/10 px-2 py-0.5 rounded border border-[#f5f8a9]/30">
                                          Selected
                                        </span>
                                      ) : null}
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={
                          !selectedGroupEventObj ||
                          selectedGroupCandidateIds.length !== groupSizeLimit ||
                          isSubmitting ||
                          isPortalLocked ||
                          isSelectedGroupEventAlreadyRegistered
                        }
                        className={cn(
                          "w-full py-4 rounded-xl font-extrabold text-sm transition-all shadow-lg flex items-center justify-center gap-2",
                          !selectedGroupEventObj ||
                            selectedGroupCandidateIds.length !== groupSizeLimit ||
                            isSubmitting ||
                            isPortalLocked ||
                            isSelectedGroupEventAlreadyRegistered
                            ? "bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800"
                            : "bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black hover:scale-[1.01]"
                        )}
                      >
                        {isSubmitting ? (
                          <LoadingSpinner size="sm" color="black" />
                        ) : (
                          <CalendarPlus className="w-4 h-4 text-black" />
                        )}
                        <span>
                          {isPortalLocked
                            ? "Time Up: Registrations are Closed"
                            : isSelectedGroupEventAlreadyRegistered
                              ? `Already Registered ("${selectedGroupEventObj?.name}") - ${maxGroupsAllowed} ${maxGroupsAllowed > 1 ? "Groups" : "Group"} Max`
                              : selectedGroupCandidateIds.length === groupSizeLimit
                                ? `Submit Group Registration (${selectedGroupCandidateIds.length}/${groupSizeLimit} Members)${maxGroupsAllowed > 1 ? ` - Group ${currentGroupsRegisteredCount + 1} of ${maxGroupsAllowed}` : ""}`
                                : `Select Exactly ${groupSizeLimit} Members (${selectedGroupCandidateIds.length}/${groupSizeLimit} Selected)`}
                        </span>
                      </button>
                    </div>
                  )}
                </form>
              )}
            </div>
          )}
        </div>

        {/* Candidate & Assigned Events Data Directory Table */}
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <User className="w-5 h-5 text-[#86f5f6]" /> {currentTeam.name} Candidates & Assigned Events
              </h3>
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
                <tr className="border-b border-zinc-800 bg-zinc-900/50 text-zinc-400 font-bold uppercase tracking-wider text-[0.6875rem]">
                  <th className="py-3.5 px-4">Chest Number</th>
                  <th className="py-3.5 px-4">Candidate Name</th>
                  <th className="py-3.5 px-4">Category Zone</th>
                  <th className="py-3.5 px-4">Assigned Events (Max 9 Individual)</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {candidatesDirectory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-2 py-4">
                        <User className="w-8 h-8 text-zinc-600 mb-1" />
                        <span className="font-semibold text-zinc-400 text-sm">No candidates onboarded yet</span>
                        <span className="text-xs text-zinc-500">
                          {searchFilter ? "Try adjusting your search filter." : "Use Step 1 above to register your team candidates."}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  candidatesDirectory.map((cand) => {
                    const indivCount = cand.mappedEvents.filter((e) => {
                      const evt = events.find((ev) => ev.id === e.eventId);
                      return !evt || (evt.event_type !== "Group" && !evt.is_group_event);
                    }).length;

                    return (
                      <tr key={cand.id} className={cn("hover:bg-zinc-900/40 transition-colors", editingCandidateId === cand.id && "bg-[#86f5f6]/5")}>
                        <td className="py-4 px-4 font-mono font-black text-sm text-[#86f5f6]">
                          {cand.chest_number || "COG4011"}
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-bold text-white text-sm block font-sans">{formatCandidateNameWithPlace(cand.name, cand.place)}</span>
                        </td>
                        <td className="py-4 px-4 font-mono text-xs text-zinc-300">
                          {getSectionLabel(cand.section)}
                        </td>
                        <td className="py-4 px-4 font-mono">
                          {editingCandidateId === cand.id ? (
                            <div className="space-y-2">
                              {cand.mappedEvents.length === 0 ? (
                                <span className="text-zinc-500 text-xs italic block">No events assigned yet</span>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {cand.mappedEvents.map((evt, index) => {
                                    const isUp = isUpanyasamEvent({ id: evt.eventId, name: evt.eventName });
                                    const isMandatoryUp = isUp && isHiZoneCampusCandidate(cand, currentTeam);
                                    return (
                                      <span
                                        key={`${evt.registrationId || evt.eventId}-${index}`}
                                        className={cn(
                                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[0.6875rem] border font-mono",
                                          isMandatoryUp
                                            ? "bg-[#86f5f6]/10 border-[#86f5f6]/30 text-[#86f5f6] font-bold"
                                            : "bg-zinc-900 border-zinc-800 text-zinc-200"
                                        )}
                                      >
                                        {isMandatoryUp && <Lock className="w-3 h-3 text-[#86f5f6]" />}
                                        <span>{evt.eventName}</span>
                                        {isMandatoryUp ? (
                                          <span className="text-[0.5625rem] bg-[#86f5f6]/20 text-[#86f5f6] px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">Auto</span>
                                        ) : (
                                          <button
                                            onClick={() => handleUnassignEvent(evt.registrationId, cand.name, evt.eventName, evt.eventId)}
                                            disabled={isPortalLocked}
                                            className={cn("text-zinc-500 hover:text-rose-400 transition-colors", isPortalLocked && "opacity-40 cursor-not-allowed")}
                                            title={isPortalLocked ? "Time Up: Registrations are now closed." : "Unassign Event"}
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        )}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                              <div className="flex items-center justify-between text-[0.625rem]">
                                <span className="text-zinc-500 font-mono">
                                  {cand.mappedEvents.length} Events ({indivCount}/9 Individual)
                                </span>
                                <button
                                  onClick={() => {
                                    if (isPortalLocked) {
                                      showToast("Time Up: Registrations are now closed.");
                                      return;
                                    }
                                    setSelectedCandidateIdForAssign(cand.id);
                                    setActiveWorkflowTab("assign");
                                  }}
                                  disabled={isPortalLocked}
                                  className={cn("text-[#86f5f6] font-bold hover:underline font-mono", isPortalLocked && "opacity-40 cursor-not-allowed")}
                                >
                                  + Map More Events
                                </button>
                              </div>
                            </div>
                          ) : cand.mappedEvents.length === 0 ? (
                            <span className="text-zinc-500 text-xs italic">No events assigned</span>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap gap-1.5 items-center">
                                {cand.mappedEvents.map((evt, index) => {
                                  const isUp = isUpanyasamEvent({ id: evt.eventId, name: evt.eventName });
                                  const isMandatoryUp = isUp && isHiZoneCampusCandidate(cand, currentTeam);
                                  return (
                                    <span
                                      key={`${evt.registrationId || evt.eventId}-${index}`}
                                      className={cn(
                                        "inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-lg border",
                                        isMandatoryUp
                                          ? "bg-[#86f5f6]/10 text-[#86f5f6] border-[#86f5f6]/30 font-bold"
                                          : "text-zinc-300 bg-zinc-900/60 border-zinc-800"
                                      )}
                                    >
                                      {isMandatoryUp && <Lock className="w-2.5 h-2.5 text-[#86f5f6]" />}
                                      <span>{evt.eventName}</span>
                                      {isMandatoryUp && <span className="text-[0.5625rem] text-[#86f5f6]/70 uppercase font-mono tracking-wider ml-0.5">(Auto)</span>}
                                    </span>
                                  );
                                })}
                              </div>
                              <span className="text-[0.625rem] text-zinc-500 block font-mono">
                                {cand.mappedEvents.length} Events ({indivCount}/9 Individual)
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-2 relative font-mono">
                            {editingCandidateId === cand.id ? (
                              <button
                                onClick={() => setEditingCandidateId(null)}
                                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#86f5f6] to-[#f5f8a9] text-black font-extrabold text-xs inline-flex items-center gap-1.5 shadow-md hover:scale-105 transition-all"
                                title="Save & Exit Edit Mode"
                              >
                                <Check className="w-4 h-4 text-black" />
                                <span>Done</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => setSelectedQrCandidate({ name: cand.name, chest_number: cand.chest_number, team_name: cand.team_name, team_color: cand.team_color, place: cand.place })}
                                  className="p-2 rounded-xl bg-[#86f5f6]/10 text-[#86f5f6] hover:bg-[#86f5f6]/20 border border-[#86f5f6]/30 transition-all text-xs font-semibold inline-flex items-center gap-1"
                                  title="View Dynamic QR Pass"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  <span>QR Pass</span>
                                </button>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (menuAnchor?.id === cand.id) {
                                      setMenuAnchor(null);
                                    } else {
                                      const rect = e.currentTarget.getBoundingClientRect();
                                      setMenuAnchor({
                                        id: cand.id,
                                        top: rect.bottom + 6,
                                        right: window.innerWidth - rect.right,
                                      });
                                    }
                                  }}
                                  className="p-2 rounded-xl bg-black hover:bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white transition-all flex items-center justify-center"
                                  title="More Options"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>
                              </>
                            )}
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

      {/* Floating 3-Dots Action Menu Portal */}
      {menuAnchor && typeof document !== "undefined" && createPortal(
        <>
          <div
            className="fixed inset-0 z-[98]"
            onClick={() => setMenuAnchor(null)}
          />
          <div
            style={{
              position: "fixed",
              top: `${menuAnchor.top}px`,
              right: `${menuAnchor.right}px`,
            }}
            className="z-[99] w-32 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl py-1 font-mono text-xs text-left"
          >
            <button
              onClick={() => {
                if (isPortalLocked) {
                  showToast("Time Up: Registrations are now closed.");
                  setMenuAnchor(null);
                  return;
                }
                const candId = menuAnchor.id;
                setMenuAnchor(null);
                setEditingCandidateId(candId);
              }}
              disabled={isPortalLocked}
              className={cn("w-full text-left px-3.5 py-2 text-zinc-300 hover:text-white hover:bg-zinc-900 flex items-center gap-2 font-medium transition-colors", isPortalLocked && "opacity-50 cursor-not-allowed")}
            >
              <Edit className="w-3.5 h-3.5 text-[#86f5f6]" />
              <span>Edit</span>
            </button>
            <button
              onClick={() => {
                if (isPortalLocked) {
                  showToast("Time Up: Registrations are now closed.");
                  setMenuAnchor(null);
                  return;
                }
                const candId = menuAnchor.id;
                const cand = candidatesDirectory.find((c) => c.id === candId);
                setMenuAnchor(null);
                if (cand) {
                  handleDeleteCandidateProfile(cand.id, cand.name);
                }
              }}
              disabled={isPortalLocked}
              className={cn("w-full text-left px-3.5 py-2 text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 flex items-center gap-2 font-medium transition-colors", isPortalLocked && "opacity-50 cursor-not-allowed")}
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Delete</span>
            </button>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}
