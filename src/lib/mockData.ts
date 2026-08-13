export interface Team {
  id: string;
  name: string;
  code: string;
  color_hex: string;
  logo_symbol: string;
  total_points: number;
  gold_count: number;
  silver_count: number;
  bronze_count: number;
}

export interface Candidate {
  id: string;
  registration_no: string;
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
  team_name: string;
  event_id: string;
  event_name: string;
  category: string;
  certificate_type: 'first_place' | 'second_place' | 'third_place' | 'participation';
  certificate_number: string;
  issued_at: string;
}

export const INITIAL_TEAMS: Team[] = [
  {
    id: "team-ruby",
    name: "Ruby Lions",
    code: "RUBY",
    color_hex: "#EF4444",
    logo_symbol: "🦁",
    total_points: 142,
    gold_count: 5,
    silver_count: 3,
    bronze_count: 4,
  },
  {
    id: "team-emerald",
    name: "Emerald Dragons",
    code: "EMRLD",
    color_hex: "#10B981",
    logo_symbol: "🐉",
    total_points: 128,
    gold_count: 4,
    silver_count: 4,
    bronze_count: 2,
  },
  {
    id: "team-sapphire",
    name: "Sapphire Hawks",
    code: "SAPPH",
    color_hex: "#3B82F6",
    logo_symbol: "🦅",
    total_points: 115,
    gold_count: 3,
    silver_count: 5,
    bronze_count: 3,
  },
  {
    id: "team-topaz",
    name: "Topaz Titans",
    code: "TOPAZ",
    color_hex: "#F59E0B",
    logo_symbol: "⚡",
    total_points: 98,
    gold_count: 2,
    silver_count: 2,
    bronze_count: 5,
  },
];

export const INITIAL_EVENTS: CompetitionEvent[] = [
  {
    id: "evt-01",
    name: "Oil Painting Championship",
    category: "Fine Arts",
    venue: "Main Art Studio (Hall A)",
    scheduled_time: "2026-08-12T10:00:00Z",
    max_judges: 3,
    status: "completed",
    enrolled_count: 8,
  },
  {
    id: "evt-02",
    name: "Digital Character Design",
    category: "Digital Media",
    venue: "Computer Lab 2",
    scheduled_time: "2026-08-12T11:30:00Z",
    max_judges: 3,
    status: "live",
    enrolled_count: 10,
  },
  {
    id: "evt-03",
    name: "3D Clay Sculpture",
    category: "Sculpture & Craft",
    venue: "Sculpture Courtyard",
    scheduled_time: "2026-08-12T14:00:00Z",
    max_judges: 3,
    status: "live",
    enrolled_count: 6,
  },
  {
    id: "evt-04",
    name: "Charcoal Expressive Portrait",
    category: "Sketching",
    venue: "Studio B",
    scheduled_time: "2026-08-12T15:30:00Z",
    max_judges: 3,
    status: "pending",
    enrolled_count: 9,
  },
  {
    id: "evt-05",
    name: "Watercolor Impressionism",
    category: "Fine Arts",
    venue: "Gallery Terrace",
    scheduled_time: "2026-08-13T09:30:00Z",
    max_judges: 3,
    status: "pending",
    enrolled_count: 7,
  },
];

export const INITIAL_CANDIDATES: Candidate[] = [
  {
    id: "cand-101",
    registration_no: "ART-2026-001",
    name: "Aarav Sharma",
    team_id: "team-ruby",
    team_name: "Ruby Lions",
    team_color: "#EF4444",
    class_grade: "Grade 12-A",
    qr_hash: "qr_hash_aarav_sharma_001",
    total_points: 27,
  },
  {
    id: "cand-102",
    registration_no: "ART-2026-002",
    name: "Ananya Iyer",
    team_id: "team-emerald",
    team_name: "Emerald Dragons",
    team_color: "#10B981",
    class_grade: "Grade 11-B",
    qr_hash: "qr_hash_ananya_iyer_002",
    total_points: 24,
  },
  {
    id: "cand-103",
    registration_no: "ART-2026-003",
    name: "Rohan Verma",
    team_id: "team-sapphire",
    team_name: "Sapphire Hawks",
    team_color: "#3B82F6",
    class_grade: "Grade 12-C",
    qr_hash: "qr_hash_rohan_verma_003",
    total_points: 20,
  },
  {
    id: "cand-104",
    registration_no: "ART-2026-004",
    name: "Diya Patel",
    team_id: "team-topaz",
    team_name: "Topaz Titans",
    team_color: "#F59E0B",
    class_grade: "Grade 10-A",
    qr_hash: "qr_hash_diya_patel_004",
    total_points: 18,
  },
  {
    id: "cand-105",
    registration_no: "ART-2026-005",
    name: "Kavya Menon",
    team_id: "team-ruby",
    team_name: "Ruby Lions",
    team_color: "#EF4444",
    class_grade: "Grade 11-A",
    qr_hash: "qr_hash_kavya_menon_005",
    total_points: 17,
  },
  {
    id: "cand-106",
    registration_no: "ART-2026-006",
    name: "Vihaan Nair",
    team_id: "team-emerald",
    team_name: "Emerald Dragons",
    team_color: "#10B981",
    class_grade: "Grade 12-B",
    qr_hash: "qr_hash_vihaan_nair_006",
    total_points: 15,
  },
];

export const INITIAL_EVENT_CANDIDATES: EventCandidate[] = [
  // Oil Painting Championship (evt-01) - Completed
  {
    id: "ec-101",
    event_id: "evt-01",
    candidate_id: "cand-101",
    candidate_name: "Aarav Sharma",
    registration_no: "ART-2026-001",
    team_name: "Ruby Lions",
    team_color: "#EF4444",
    checkin_status: "checked_in",
    checked_in_at: "2026-08-12T09:45:00Z",
    rank: 1,
    points_awarded: 10,
    avg_score: 94.5,
  },
  {
    id: "ec-102",
    event_id: "evt-01",
    candidate_id: "cand-102",
    candidate_name: "Ananya Iyer",
    registration_no: "ART-2026-002",
    team_name: "Emerald Dragons",
    team_color: "#10B981",
    checkin_status: "checked_in",
    checked_in_at: "2026-08-12T09:50:00Z",
    rank: 2,
    points_awarded: 7,
    avg_score: 89.0,
  },
  {
    id: "ec-103",
    event_id: "evt-01",
    candidate_id: "cand-103",
    candidate_name: "Rohan Verma",
    registration_no: "ART-2026-003",
    team_name: "Sapphire Hawks",
    team_color: "#3B82F6",
    checkin_status: "checked_in",
    checked_in_at: "2026-08-12T09:52:00Z",
    rank: 3,
    points_awarded: 5,
    avg_score: 83.5,
  },
  {
    id: "ec-104",
    event_id: "evt-01",
    candidate_id: "cand-104",
    candidate_name: "Diya Patel",
    registration_no: "ART-2026-004",
    team_name: "Topaz Titans",
    team_color: "#F59E0B",
    checkin_status: "checked_in",
    checked_in_at: "2026-08-12T09:55:00Z",
    rank: null,
    points_awarded: 1,
    avg_score: 76.0,
  },

  // Digital Character Design (evt-02) - Live
  {
    id: "ec-201",
    event_id: "evt-02",
    candidate_id: "cand-102",
    candidate_name: "Ananya Iyer",
    registration_no: "ART-2026-002",
    team_name: "Emerald Dragons",
    team_color: "#10B981",
    checkin_status: "checked_in",
    checked_in_at: "2026-08-12T11:20:00Z",
    rank: null,
    points_awarded: 0,
  },
  {
    id: "ec-202",
    event_id: "evt-02",
    candidate_id: "cand-105",
    candidate_name: "Kavya Menon",
    registration_no: "ART-2026-005",
    team_name: "Ruby Lions",
    team_color: "#EF4444",
    checkin_status: "checked_in",
    checked_in_at: "2026-08-12T11:22:00Z",
    rank: null,
    points_awarded: 0,
  },
  {
    id: "ec-203",
    event_id: "evt-02",
    candidate_id: "cand-106",
    candidate_name: "Vihaan Nair",
    registration_no: "ART-2026-006",
    team_name: "Emerald Dragons",
    team_color: "#10B981",
    checkin_status: "pending",
    rank: null,
    points_awarded: 0,
  },
];

export const INITIAL_CERTIFICATES: Certificate[] = [
  {
    id: "cert-001",
    candidate_id: "cand-101",
    candidate_name: "Aarav Sharma",
    registration_no: "ART-2026-001",
    team_name: "Ruby Lions",
    event_id: "evt-01",
    event_name: "Oil Painting Championship",
    category: "Fine Arts",
    certificate_type: "first_place",
    certificate_number: "CERT-ART-2026-GOLD-01",
    issued_at: "2026-08-12T12:00:00Z",
  },
  {
    id: "cert-002",
    candidate_id: "cand-102",
    candidate_name: "Ananya Iyer",
    registration_no: "ART-2026-002",
    team_name: "Emerald Dragons",
    event_id: "evt-01",
    event_name: "Oil Painting Championship",
    category: "Fine Arts",
    certificate_type: "second_place",
    certificate_number: "CERT-ART-2026-SLVR-02",
    issued_at: "2026-08-12T12:00:00Z",
  },
  {
    id: "cert-003",
    candidate_id: "cand-103",
    candidate_name: "Rohan Verma",
    registration_no: "ART-2026-003",
    team_name: "Sapphire Hawks",
    event_id: "evt-01",
    event_name: "Oil Painting Championship",
    category: "Fine Arts",
    certificate_type: "third_place",
    certificate_number: "CERT-ART-2026-BRNZ-03",
    issued_at: "2026-08-12T12:00:00Z",
  },
];

export interface PrizeClaim {
  id: string;
  candidate_id: string;
  candidate_name: string;
  registration_no: string;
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
    candidate_id: "cand-101",
    candidate_name: "Aarav Sharma",
    registration_no: "ART-2026-001",
    team_name: "Ruby Lions",
    team_color: "#EF4444",
    total_points: 27,
    prize_tier: "Gold Champion Cup (25+ Pts)",
    status: "Achieved",
    updated_at: "2026-08-12T16:00:00Z",
  },
  {
    id: "prize-02",
    candidate_id: "cand-102",
    candidate_name: "Ananya Iyer",
    registration_no: "ART-2026-002",
    team_name: "Emerald Dragons",
    team_color: "#10B981",
    total_points: 24,
    prize_tier: "Silver Star (20+ Pts)",
    status: "Claimed",
    updated_at: "2026-08-12T15:30:00Z",
  },
  {
    id: "prize-03",
    candidate_id: "cand-103",
    candidate_name: "Rohan Verma",
    registration_no: "ART-2026-003",
    team_name: "Sapphire Hawks",
    team_color: "#3B82F6",
    total_points: 20,
    prize_tier: "Silver Star (20+ Pts)",
    status: "Achieved",
    updated_at: "2026-08-12T14:45:00Z",
  },
  {
    id: "prize-04",
    candidate_id: "cand-104",
    candidate_name: "Diya Patel",
    registration_no: "ART-2026-004",
    team_name: "Topaz Titans",
    team_color: "#F59E0B",
    total_points: 18,
    prize_tier: "Bronze Medalist (15+ Pts)",
    status: "Claimed",
    updated_at: "2026-08-12T13:15:00Z",
  },
  {
    id: "prize-05",
    candidate_id: "cand-105",
    candidate_name: "Kavya Menon",
    registration_no: "ART-2026-005",
    team_name: "Ruby Lions",
    team_color: "#EF4444",
    total_points: 17,
    prize_tier: "Bronze Medalist (15+ Pts)",
    status: "Pending",
    updated_at: "2026-08-12T12:00:00Z",
  },
  {
    id: "prize-06",
    candidate_id: "cand-106",
    candidate_name: "Vihaan Nair",
    registration_no: "ART-2026-006",
    team_name: "Emerald Dragons",
    team_color: "#10B981",
    total_points: 15,
    prize_tier: "Bronze Medalist (15+ Pts)",
    status: "Pending",
    updated_at: "2026-08-12T11:00:00Z",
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


