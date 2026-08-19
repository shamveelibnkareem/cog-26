export type EventBucket = 'HI_ZONE_CAMPUS' | 'HI_ZONE_INTER' | 'D_ZONE' | 'P_ZONE' | 'GENERAL';
export type ZoneTab = 'OVERALL' | 'HI_ZONE_CAMPUS' | 'HI_ZONE_INTER' | 'D_ZONE' | 'P_ZONE';

export interface ZonePoints {
  HI_ZONE_CAMPUS: number;
  HI_ZONE_INTER: number;
  D_ZONE: number;
  P_ZONE: number;
}

export interface Team {
  id: string;
  name: string;
  code: string;
  houseCode: string;
  passcode: string;
  team_index: number;
  color_hex: string;
  logo_symbol: string;
  zone: string;
  participating_zones: ZoneTab[];
  zone_points: ZonePoints;
  total_points: number;
  gold_count: number;
  silver_count: number;
  bronze_count: number;
}

export interface Candidate {
  id: string;
  registration_no: string;
  chest_number?: string;
  name: string;
  team_id: string;
  team_name: string;
  team_color: string;
  class_grade: string;
  qr_hash: string;
  total_points: number;
}

export interface CompetitionEvent {
  id: string;
  name: string;
  category: string;
  bucket: EventBucket;
  venue: string;
  scheduled_time: string;
  max_judges: number;
  status: 'pending' | 'live' | 'completed';
  enrolled_count: number;
}

export interface EventCandidate {
  id: string;
  event_id: string;
  candidate_id: string;
  candidate_name: string;
  registration_no: string;
  team_name: string;
  team_color: string;
  checkin_status: 'pending' | 'checked_in';
  checked_in_at?: string;
  rank?: 1 | 2 | 3 | null;
  points_awarded: number;
  avg_score?: number;
  chest_number?: string;
  section?: 'Hizone' | 'Pzone' | 'Dzone';
}

export interface JudgeScore {
  id: string;
  event_id: string;
  candidate_id: string;
  judge_name: string;
  points_awarded: number;
  criteria: {
    creativity: number;
    technique: number;
    presentation: number;
  };
  feedback?: string;
  created_at: string;
}

export interface Certificate {
  id: string;
  candidate_id: string;
  candidate_name: string;
  registration_no: string;
  chest_number?: string;
  team_name: string;
  event_id: string;
  event_name: string;
  category: string;
  certificate_type: 'first_place' | 'second_place' | 'third_place' | 'participation';
  certificate_number: string;
  issued_at: string;
}

// Compute Overall points: Aggregate from Hi Zone Campus, D Zone, P Zone
export function computeOverallPoints(zp: ZonePoints): number {
  return zp.HI_ZONE_CAMPUS + zp.D_ZONE + zp.P_ZONE;
}

// Crucial Overall Leaderboard Logic: ONLY Bagdad, Khurasan, Qurthuba participate in Overall Leaderboard
export const OVERALL_TEAM_IDS = ["team-bagdad", "team-khurasan", "team-qurthuba"];

export function isOverallTeam(team: Team): boolean {
  return OVERALL_TEAM_IDS.includes(team.id);
}

export function getFilteredTeamsByTab(teams: Team[], tab: ZoneTab): Team[] {
  switch (tab) {
    case 'OVERALL':
      // Crucial Overall Leaderboard Logic: ONLY Bagdad, Khurasan, Qurthuba
      return teams.filter((t) => OVERALL_TEAM_IDS.includes(t.id));
    case 'HI_ZONE_CAMPUS':
      return teams.filter((t) => t.participating_zones.includes('HI_ZONE_CAMPUS'));
    case 'HI_ZONE_INTER':
      return teams.filter((t) => t.participating_zones.includes('HI_ZONE_INTER'));
    case 'D_ZONE':
      return teams.filter((t) => t.participating_zones.includes('D_ZONE'));
    case 'P_ZONE':
      return teams.filter((t) => t.participating_zones.includes('P_ZONE'));
    default:
      return teams;
  }
}

export function getTeamScoreForTab(team: Team, tab: ZoneTab): number {
  switch (tab) {
    case 'HI_ZONE_CAMPUS':
      return team.zone_points.HI_ZONE_CAMPUS;
    case 'HI_ZONE_INTER':
      return team.zone_points.HI_ZONE_INTER;
    case 'D_ZONE':
      return team.zone_points.D_ZONE;
    case 'P_ZONE':
      return team.zone_points.P_ZONE;
    case 'OVERALL':
    default:
      return computeOverallPoints(team.zone_points);
  }
}

export const INITIAL_TEAMS: Team[] = [
  // --- OVERALL PARTICIPATING TEAMS (Participate in Hi Zone Campus, D Zone, P Zone) ---
  {
    id: "team-bagdad",
    name: "Bagdad",
    code: "BAG",
    houseCode: "BAG",
    passcode: "BAG001",
    team_index: 1,
    color_hex: "#3B82F6",
    logo_symbol: "BAG",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"],
    zone_points: { HI_ZONE_CAMPUS: 45, HI_ZONE_INTER: 0, D_ZONE: 42, P_ZONE: 35 },
    total_points: 122,
    gold_count: 5,
    silver_count: 4,
    bronze_count: 3,
  },
  {
    id: "team-khurasan",
    name: "Khurasan",
    code: "KHU",
    houseCode: "KHU",
    passcode: "KHU001",
    team_index: 2,
    color_hex: "#10B981",
    logo_symbol: "KHU",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"],
    zone_points: { HI_ZONE_CAMPUS: 40, HI_ZONE_INTER: 0, D_ZONE: 38, P_ZONE: 38 },
    total_points: 116,
    gold_count: 4,
    silver_count: 4,
    bronze_count: 3,
  },
  {
    id: "team-qurthuba",
    name: "Qurthuba",
    code: "QUR",
    houseCode: "QUR",
    passcode: "QUR001",
    team_index: 3,
    color_hex: "#EF4444",
    logo_symbol: "QUR",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"],
    zone_points: { HI_ZONE_CAMPUS: 42, HI_ZONE_INTER: 0, D_ZONE: 35, P_ZONE: 40 },
    total_points: 117,
    gold_count: 4,
    silver_count: 5,
    bronze_count: 2,
  },

  // --- HI ZONE INTER CAMPUS TEAMS ---
  {
    id: "team-dimashq",
    name: "Dimashq",
    code: "DIM",
    houseCode: "DIM",
    passcode: "DIM001",
    team_index: 4,
    color_hex: "#EC4899",
    logo_symbol: "DIM",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_INTER"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 48, D_ZONE: 0, P_ZONE: 0 },
    total_points: 48,
    gold_count: 2,
    silver_count: 2,
    bronze_count: 1,
  },
  {
    id: "team-misr",
    name: "Misr",
    code: "MIS",
    houseCode: "MIS",
    passcode: "MIS001",
    team_index: 5,
    color_hex: "#F59E0B",
    logo_symbol: "MIS",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_INTER"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 44, D_ZONE: 0, P_ZONE: 0 },
    total_points: 44,
    gold_count: 2,
    silver_count: 1,
    bronze_count: 2,
  },
  {
    id: "team-andalus",
    name: "Andalus",
    code: "AND",
    houseCode: "AND",
    passcode: "AND001",
    team_index: 6,
    color_hex: "#8B5CF6",
    logo_symbol: "AND",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_INTER"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 40, D_ZONE: 0, P_ZONE: 0 },
    total_points: 40,
    gold_count: 1,
    silver_count: 3,
    bronze_count: 1,
  },
  {
    id: "team-ifriqiya",
    name: "Ifriqiya",
    code: "IFR",
    houseCode: "IFR",
    passcode: "IFR001",
    team_index: 7,
    color_hex: "#06B6D4",
    logo_symbol: "IFR",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_INTER"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 36, D_ZONE: 0, P_ZONE: 0 },
    total_points: 36,
    gold_count: 1,
    silver_count: 2,
    bronze_count: 1,
  },
  {
    id: "team-mawarannahr",
    name: "Mawarannahr",
    code: "MAW",
    houseCode: "MAW",
    passcode: "MAW001",
    team_index: 8,
    color_hex: "#14B8A6",
    logo_symbol: "MAW",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_INTER"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 32, D_ZONE: 0, P_ZONE: 0 },
    total_points: 32,
    gold_count: 1,
    silver_count: 1,
    bronze_count: 2,
  },
  {
    id: "team-bukhara",
    name: "Bukhara",
    code: "BUK",
    houseCode: "BUK",
    passcode: "BUK001",
    team_index: 9,
    color_hex: "#6366F1",
    logo_symbol: "BUK",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_INTER"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 28, D_ZONE: 0, P_ZONE: 0 },
    total_points: 28,
    gold_count: 0,
    silver_count: 2,
    bronze_count: 2,
  },
  {
    id: "team-sindh",
    name: "Sindh",
    code: "SIN",
    houseCode: "SIN",
    passcode: "SIN001",
    team_index: 10,
    color_hex: "#F43F5E",
    logo_symbol: "SIN",
    zone: "HI_ZONE",
    participating_zones: ["HI_ZONE_INTER"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 24, D_ZONE: 0, P_ZONE: 0 },
    total_points: 24,
    gold_count: 0,
    silver_count: 1,
    bronze_count: 2,
  },

  // --- D ZONE SPECIFIC TEAMS ---
  {
    id: "team-rayy",
    name: "Rayy",
    code: "RAY",
    houseCode: "RAY",
    passcode: "RAY001",
    team_index: 1,
    color_hex: "#34D399",
    logo_symbol: "RAY",
    zone: "D_ZONE",
    participating_zones: ["D_ZONE"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 36, P_ZONE: 0 },
    total_points: 36,
    gold_count: 1,
    silver_count: 2,
    bronze_count: 1,
  },
  {
    id: "team-fustat",
    name: "Fustat",
    code: "FUS",
    houseCode: "FUS",
    passcode: "FUS001",
    team_index: 2,
    color_hex: "#FBBF24",
    logo_symbol: "FUS",
    zone: "D_ZONE",
    participating_zones: ["D_ZONE"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 30, P_ZONE: 0 },
    total_points: 30,
    gold_count: 1,
    silver_count: 1,
    bronze_count: 1,
  },
  {
    id: "team-samarqand",
    name: "Samarqand",
    code: "SAM",
    houseCode: "SAM",
    passcode: "SAM001",
    team_index: 3,
    color_hex: "#A78BFA",
    logo_symbol: "SAM",
    zone: "D_ZONE",
    participating_zones: ["D_ZONE"],
    zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 26, P_ZONE: 0 },
    total_points: 26,
    gold_count: 0,
    silver_count: 1,
    bronze_count: 2,
  },
];

export const INITIAL_EVENTS: CompetitionEvent[] = [
  {
    id: "evt-01",
    name: "Oil Painting Championship",
    category: "Fine Arts",
    bucket: "HI_ZONE_CAMPUS",
    venue: "Main Art Studio (Hall A)",
    scheduled_time: "2026-08-12T10:00:00Z",
    max_judges: 3,
    status: "completed",
    enrolled_count: 14,
  },
  {
    id: "evt-02",
    name: "Digital Character Design",
    category: "Digital Media",
    bucket: "HI_ZONE_INTER",
    venue: "Computer Lab 2",
    scheduled_time: "2026-08-12T11:30:00Z",
    max_judges: 3,
    status: "live",
    enrolled_count: 18,
  },
  {
    id: "evt-03",
    name: "3D Clay Sculpture",
    category: "Sculpture & Craft",
    bucket: "D_ZONE",
    venue: "Sculpture Courtyard",
    scheduled_time: "2026-08-12T14:00:00Z",
    max_judges: 3,
    status: "live",
    enrolled_count: 12,
  },
  {
    id: "evt-04",
    name: "Charcoal Expressive Portrait",
    category: "Sketching",
    bucket: "P_ZONE",
    venue: "Studio B",
    scheduled_time: "2026-08-12T15:30:00Z",
    max_judges: 3,
    status: "pending",
    enrolled_count: 16,
  },
  {
    id: "evt-05",
    name: "Watercolor Impressionism",
    category: "Fine Arts",
    bucket: "GENERAL",
    venue: "Gallery Terrace",
    scheduled_time: "2026-08-13T09:30:00Z",
    max_judges: 3,
    status: "pending",
    enrolled_count: 20,
  },
];

// Dynamically generate candidate records for each team with smart chest numbers
export const INITIAL_CANDIDATES: Candidate[] = [];

let studentCounter = 1;
INITIAL_TEAMS.forEach((team) => {
  const memberCount = team.participating_zones.includes("HI_ZONE_CAMPUS") ? 40 : 25;
  const zoneCode = team.zone === "HI_ZONE" ? "40" : team.zone === "D_ZONE" ? "50" : "60";

  for (let i = 1; i <= memberCount; i++) {
    const regNo = `ART-2026-${String(studentCounter).padStart(3, "0")}`;
    const chestNo = `COG${zoneCode}${team.team_index}${i}`;

    INITIAL_CANDIDATES.push({
      id: `cand-${studentCounter}`,
      registration_no: regNo,
      chest_number: chestNo,
      name: `Student ${studentCounter}`,
      team_id: team.id,
      team_name: team.name,
      team_color: team.color_hex,
      class_grade: `Grade ${10 + (studentCounter % 3)}-${String.fromCharCode(65 + (studentCounter % 4))}`,
      qr_hash: `qr_hash_student_${studentCounter}_${team.code.toLowerCase()}`,
      total_points: Math.floor(Math.random() * 25) + 5,
    });
    studentCounter++;
  }
});

export const INITIAL_EVENT_CANDIDATES: EventCandidate[] = [
  {
    id: "ec-101",
    event_id: "evt-01",
    candidate_id: "cand-1",
    candidate_name: "Student 1",
    registration_no: "ART-2026-001",
    team_name: "Bagdad",
    team_color: "#3B82F6",
    checkin_status: "checked_in",
    rank: 1,
    points_awarded: 10,
    avg_score: 9.8,
    chest_number: "COG4011",
    section: "Hizone",
  },
  {
    id: "ec-102",
    event_id: "evt-01",
    candidate_id: "cand-41",
    candidate_name: "Student 41",
    registration_no: "ART-2026-041",
    team_name: "Khurasan",
    team_color: "#10B981",
    checkin_status: "checked_in",
    rank: 2,
    points_awarded: 7,
    avg_score: 9.2,
    chest_number: "COG4021",
    section: "Hizone",
  },
  {
    id: "ec-103",
    event_id: "evt-01",
    candidate_id: "cand-81",
    candidate_name: "Student 81",
    registration_no: "ART-2026-081",
    team_name: "Qurthuba",
    team_color: "#EF4444",
    checkin_status: "checked_in",
    rank: 3,
    points_awarded: 5,
    avg_score: 8.7,
    chest_number: "COG4031",
    section: "Hizone",
  },
  {
    id: "ec-104",
    event_id: "evt-02",
    candidate_id: "cand-121",
    candidate_name: "Student 121",
    registration_no: "ART-2026-121",
    team_name: "Dimashq",
    team_color: "#EC4899",
    checkin_status: "checked_in",
    rank: 1,
    points_awarded: 10,
    avg_score: 9.5,
    chest_number: "COG4041",
    section: "Hizone",
  },
  {
    id: "ec-105",
    event_id: "evt-03",
    candidate_id: "cand-296",
    candidate_name: "Student 296",
    registration_no: "ART-2026-296",
    team_name: "Rayy",
    team_color: "#34D399",
    checkin_status: "pending",
    points_awarded: 0,
    chest_number: "COG5011",
    section: "Dzone",
  },
];

export const INITIAL_CERTIFICATES: Certificate[] = [
  {
    id: "cert-01",
    candidate_id: "cand-1",
    candidate_name: "Student 1",
    registration_no: "ART-2026-001",
    chest_number: "COG4011",
    team_name: "Bagdad",
    event_id: "evt-01",
    event_name: "Oil Painting Championship",
    category: "Fine Arts",
    certificate_type: "first_place",
    certificate_number: "CERT-2026-001",
    issued_at: "2026-08-12T16:30:00Z",
  },
  {
    id: "cert-02",
    candidate_id: "cand-41",
    candidate_name: "Student 41",
    registration_no: "ART-2026-041",
    chest_number: "COG4021",
    team_name: "Khurasan",
    event_id: "evt-01",
    event_name: "Oil Painting Championship",
    category: "Fine Arts",
    certificate_type: "second_place",
    certificate_number: "CERT-2026-002",
    issued_at: "2026-08-12T16:30:00Z",
  },
  {
    id: "cert-03",
    candidate_id: "cand-81",
    candidate_name: "Student 81",
    registration_no: "ART-2026-081",
    chest_number: "COG4031",
    team_name: "Qurthuba",
    event_id: "evt-01",
    event_name: "Oil Painting Championship",
    category: "Fine Arts",
    certificate_type: "third_place",
    certificate_number: "CERT-2026-003",
    issued_at: "2026-08-12T16:30:00Z",
  },
];

export interface PrizeClaim {
  id: string;
  candidate_id: string;
  candidate_name: string;
  registration_no: string;
  chest_number?: string;
  team_name: string;
  team_color: string;
  total_points: number;
  prize_tier: 'Bronze Medalist (15+ Pts)' | 'Silver Star (20+ Pts)' | 'Gold Champion Cup (25+ Pts)';
  status: 'Pending' | 'Achieved' | 'Claimed';
  updated_at?: string;
}

export const INITIAL_PRIZE_CLAIMS: PrizeClaim[] = [
  {
    id: "prize-01",
    candidate_id: "cand-1",
    candidate_name: "Student 1",
    registration_no: "ART-2026-001",
    chest_number: "COG4011",
    team_name: "Bagdad",
    team_color: "#3B82F6",
    total_points: 27,
    prize_tier: "Gold Champion Cup (25+ Pts)",
    status: "Achieved",
    updated_at: "2026-08-12T16:00:00Z",
  },
  {
    id: "prize-02",
    candidate_id: "cand-41",
    candidate_name: "Student 41",
    registration_no: "ART-2026-041",
    chest_number: "COG4021",
    team_name: "Khurasan",
    team_color: "#10B981",
    total_points: 24,
    prize_tier: "Silver Star (20+ Pts)",
    status: "Claimed",
    updated_at: "2026-08-12T15:30:00Z",
  },
  {
    id: "prize-03",
    candidate_id: "cand-81",
    candidate_name: "Student 81",
    registration_no: "ART-2026-081",
    chest_number: "COG4031",
    team_name: "Qurthuba",
    team_color: "#EF4444",
    total_points: 20,
    prize_tier: "Silver Star (20+ Pts)",
    status: "Achieved",
    updated_at: "2026-08-12T14:45:00Z",
  },
];

export interface MockUserCredential {
  role: 'admin' | 'judge' | 'invigilator' | 'prize-team';
  roleName: string;
  password: string;
  portalPath: string;
  description: string;
}

export const MOCK_USER_CREDENTIALS: Record<string, MockUserCredential> = {
  admin: {
    role: "admin",
    roleName: "Festival Admin",
    password: "admin123",
    portalPath: "/admin",
    description: "Director controls & manual publishing",
  },
  judge: {
    role: "judge",
    roleName: "Digital Judge",
    password: "judge123",
    portalPath: "/judge",
    description: "Tablet score entry & evaluation",
  },
  invigilator: {
    role: "invigilator",
    roleName: "Venue Invigilator",
    password: "invigilator123",
    portalPath: "/invigilator",
    description: "Desk check-in & QR pass scanner",
  },
  "prize-team": {
    role: "prize-team",
    roleName: "Prize & Ceremonies Team",
    password: "prize123",
    portalPath: "/prize-team",
    description: "Medal claims & winner logistics",
  },
};

export const STORAGE_KEY_REGISTRATIONS = "zone_desk_registrations_v1";

export function getZoneCode(zone: string): string {
  const z = (zone || "").toUpperCase();
  if (z.includes("HI") || z.includes("40")) return "40";
  if (z.includes("D") || z.includes("50")) return "50";
  if (z.includes("P") || z.includes("60")) return "60";
  return "40";
}

export function generateSmartChestNumber(
  zone: string,
  team: Team | string,
  existingRegistrations: EventCandidate[]
): string {
  const zoneCode = getZoneCode(zone);

  let teamObj: Team | undefined;
  if (typeof team === "string") {
    teamObj = INITIAL_TEAMS.find((t) => t.id === team || t.name === team);
  } else {
    teamObj = team;
  }

  const teamIndex = teamObj?.team_index ?? 1;
  const teamName = teamObj?.name;

  const teamRegistrations = existingRegistrations.filter((r) =>
    teamName ? r.team_name === teamName : true
  );

  const memberSeq = teamRegistrations.length + 1;
  return `COG${zoneCode}${teamIndex}${memberSeq}`;
}

export function generateGlobalChestNumber(existingRegistrations: EventCandidate[]): string {
  let maxSeq = 1000;

  existingRegistrations.forEach((r) => {
    if (r.chest_number && r.chest_number.toUpperCase().startsWith("COG-")) {
      const numStr = r.chest_number.toUpperCase().replace("COG-", "");
      const numVal = parseInt(numStr, 10);
      if (!isNaN(numVal) && numVal > maxSeq) {
        maxSeq = numVal;
      }
    }
  });

  const nextSeq = maxSeq + 1;
  return `COG-${nextSeq}`;
}

export function getEventsBySection(
  section: "Hizone" | "Pzone" | "Dzone",
  events: CompetitionEvent[]
): CompetitionEvent[] {
  switch (section) {
    case "Hizone":
      return events.filter(
        (e) => e.bucket === "HI_ZONE_CAMPUS" || e.bucket === "HI_ZONE_INTER" || e.bucket === "GENERAL"
      );
    case "Pzone":
      return events.filter((e) => e.bucket === "P_ZONE");
    case "Dzone":
      return events.filter((e) => e.bucket === "D_ZONE");
    default:
      return events;
  }
}

export function checkDuplicateNameRegistration(
  participantName: string,
  eventId: string,
  registrations: EventCandidate[]
): { isDuplicate: boolean; reason?: string } {
  const normalizedName = participantName.trim().toLowerCase();
  if (!normalizedName) return { isDuplicate: false };

  const duplicate = registrations.find(
    (r) => r.candidate_name.trim().toLowerCase() === normalizedName && r.event_id === eventId
  );

  if (duplicate) {
    return {
      isDuplicate: true,
      reason: `Participant "${duplicate.candidate_name}" is already registered for this event (Chest No: ${
        duplicate.chest_number || "assigned"
      }).`,
    };
  }

  return { isDuplicate: false };
}

export function getStoredRegistrations(): EventCandidate[] {
  if (typeof window === "undefined") return INITIAL_EVENT_CANDIDATES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_REGISTRATIONS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_REGISTRATIONS, JSON.stringify(INITIAL_EVENT_CANDIDATES));
      return INITIAL_EVENT_CANDIDATES;
    }
    return JSON.parse(raw) as EventCandidate[];
  } catch (err) {
    console.error("Error reading stored registrations:", err);
    return INITIAL_EVENT_CANDIDATES;
  }
}

export function saveStoredRegistrations(registrations: EventCandidate[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_REGISTRATIONS, JSON.stringify(registrations));
    window.dispatchEvent(new CustomEvent("zone_desk_update", { detail: registrations }));
  } catch (err) {
    console.error("Error saving registrations:", err);
  }
}
