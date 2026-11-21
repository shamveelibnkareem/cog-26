import { GradeKey } from "./resultsScoring";

export type EventBucket = 'HI_ZONE_CAMPUS' | 'HI_ZONE_INTER' | 'D_ZONE' | 'P_ZONE' | 'GENERAL';
export type ZoneTab = 'OVERALL' | 'HI_ZONE_CAMPUS' | 'HI_ZONE_INTER' | 'D_ZONE' | 'P_ZONE' | 'GENERAL';

export interface ZonePoints {
  HI_ZONE_CAMPUS: number;
  HI_ZONE_INTER: number;
  D_ZONE: number;
  P_ZONE: number;
  GENERAL?: number;
}

export const GALLERY_HD_DRIVE_FOLDER_SETTING_KEY = "gallery_hd_drive_folder_url";

export const TEAM_THEME_COLORS: Record<string, string> = {
  SCALARX: "#330055",
  NABLAX: "#004900",
  MATRIX: "#630031",
  NOMOPHY: "#34D399",
  LOGIPHY: "#FBBF24",
  METRIPHY: "#A78BFA",
  DECIPHY: "#EC4899",
  AXIOPHY: "#F59E0B",
  RADIPHY: "#06B6D4",
};

export function getTeamThemeColor(teamName?: string | null, fallback: string = "#86f5f6"): string {
  if (!teamName) return fallback;
  const upper = teamName.trim().toUpperCase();
  return TEAM_THEME_COLORS[upper] || fallback;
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
  published_score?: number;
  gold_count: number;
  silver_count: number;
  bronze_count: number;
}

export interface Candidate {
  id: string;
  chest_number: string;
  name: string;
  team_id: string;
  team_name: string;
  team_color: string;
  class_grade?: string | undefined;
  qr_hash: string;
  total_points: number;
  section?: 'Hizone' | 'Pzone' | 'Dzone';
  place?: string | undefined;
  bio?: string | undefined;
  instagram_url?: string | undefined;
  linkedin_url?: string | undefined;
  portfolio_url?: string | undefined;
  github_url?: string | undefined;
  twitter_url?: string | undefined;
}

export interface CompetitionEvent {
  id: string;
  name: string;
  category: string;
  bucket: EventBucket;
  venue: string;
  scheduled_time: string;
  max_judges: number;
  status: 'pending' | 'live' | 'completed' | 'PENDING_ADMIN_APPROVAL' | 'SUBMITTED' | 'submitted' | 'approved' | 'APPROVED' | 'PUBLISHED' | 'published' | 'staged' | 'STAGED';
  enrolled_count: number;
  event_type?: 'Individual' | 'Group';
  participant_count?: number;
  max_per_team?: number;
  max_participants?: number;
  publication_status?: 'draft' | 'pending' | 'submitted' | 'under_review' | 'published' | 'approved' | 'APPROVED' | 'staged' | 'STAGED';
  publish_sequence?: number;
  is_group_event?: boolean;
  group_size?: number;
  locked_judges?: number[];
  judge_status?: Record<string, { status: 'evaluating' | 'submitted' | 'closed'; device_id?: string; updated_at?: string; remarks?: string }>;
  j1_remarks?: string | null;
  j2_remarks?: string | null;
  j3_remarks?: string | null;
  judge_1_remarks?: string | null;
  judge_2_remarks?: string | null;
  judge_3_remarks?: string | null;
  remarks?: Record<string, string>;
  attendance_finalized?: boolean;
  attendance_finalized_at?: string;
  approved_by?: string | null;
  approved_at?: string | null;
  start_time?: string;
  end_time?: string;
  venue_name?: string;
  is_announced?: boolean;
  announced_at?: string | null;
}

export interface EventCandidate {
  id: string;
  event_id: string;
  candidate_id: string;
  candidate_name: string;
  chest_number: string;
  team_name: string;
  team_color: string;
  checkin_status: 'pending' | 'checked_in' | 'absent';
  checked_in_at?: string;
  rank?: number | null;
  grade?: GradeKey | null;
  grade_points?: number;
  position_points?: number;
  total_calculated_points?: number;
  points_awarded: number;
  marks_out_of_100?: number;
  raw_judge_score?: number;
  admin_override_score?: number;
  publication_status?: 'draft' | 'pending' | 'submitted' | 'under_review' | 'published' | 'approved' | 'APPROVED' | 'staged' | 'STAGED';
  status?: 'pending' | 'PENDING_ADMIN_APPROVAL' | 'approved' | 'APPROVED' | 'PUBLISHED' | 'published' | 'ABSENT' | 'absent' | 'staged' | 'STAGED';
  avg_score?: number;
  section?: 'Hizone' | 'Pzone' | 'Dzone';
  secret_code?: string;
  place?: string;
  mark_judge_1?: number | null;
  mark_judge_2?: number | null;
  mark_judge_3?: number | null;
  final_mark?: number | null;
  created_at?: string;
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
  chest_number: string;
  team_name: string;
  event_id: string;
  event_name: string;
  category: string;
  certificate_type: 'first_place' | 'second_place' | 'third_place' | 'participation';
  certificate_number: string;
  issued_at: string;
}

export interface PrizeClaim {
  id: string;
  candidate_id: string;
  candidate_name: string;
  chest_number: string;
  team_name: string;
  team_color: string;
  total_points: number;
  prize_tier: '3rd Place Award (15+ Pts)' | '2nd Place Award (20+ Pts)' | '1st Place Award (25+ Pts)';
  status: 'Pending' | 'Achieved' | 'Claimed';
  updated_at?: string;
}

export interface MediaAsset {
  id: string;
  file_url: string;
  caption?: string | null;
  uploaded_by?: string | null;
  created_at: string;
  hd_drive_url?: string | null;
  is_published?: boolean;
  is_archived?: boolean;
  display_order?: number;
}

export type VideoPlatform = "youtube" | "instagram" | "other";
export type VideoMediaType = "video" | "reel" | "short";
export type VideoDestination = "beyond_the_frame" | "moments_in_motion";
export type VideoPublicationStatus = "draft" | "published" | "archived";

export interface VideoShowcaseItem {
  id: string;
  platform: VideoPlatform;
  media_type: VideoMediaType;
  original_url: string;
  platform_id: string; // YouTube video ID or Instagram shortcode
  destination: VideoDestination;
  title: string;
  description?: string | null;
  thumbnail_url: string;
  channel_name?: string | null;
  is_featured: boolean;
  display_order: number;
  status: VideoPublicationStatus;
  created_at: string;
  updated_at?: string;
}

export interface VideoSectionSettings {
  beyond_the_frame_enabled: boolean;
  beyond_the_frame_subtitle: string;
  hida_youtube_channel_url: string;
  moments_in_motion_enabled: boolean;
  moments_in_motion_subtitle: string;
  featured_video_id?: string | null;
}

export const DEFAULT_VIDEO_SECTION_SETTINGS: VideoSectionSettings = {
  beyond_the_frame_enabled: true,
  beyond_the_frame_subtitle: "Stories, visions, and moments from Cognizium.",
  hida_youtube_channel_url: "https://www.youtube.com/@hidaofficialkty",
  moments_in_motion_enabled: true,
  moments_in_motion_subtitle: "Fast pulses, short clips, and festival energy on the fly.",
  featured_video_id: null,
};

export interface AdminLogItem {
  id: string;
  action_type: string;
  description: string;
  details?: Record<string, any> | null;
  admin_user_id?: string | null;
  created_at: string;
}

export interface MockUserCredential {
  role: 'admin' | 'judge' | 'invigilator' | 'prize-team' | 'media';
  roleName: string;
  portalPath: string;
  description: string;
}

export const MOCK_USER_CREDENTIALS: Record<string, MockUserCredential> = {
  admin: {
    role: "admin",
    roleName: "Festival Admin",
    portalPath: "/admin",
    description: "Director controls & manual publishing",
  },
  judge: {
    role: "judge",
    roleName: "Digital Judge",
    portalPath: "/judge",
    description: "Tablet score entry & evaluation",
  },
  invigilator: {
    role: "invigilator",
    roleName: "Venue Invigilator",
    portalPath: "/invigilator",
    description: "Desk check-in & QR pass scanner",
  },
  "prize-team": {
    role: "prize-team",
    roleName: "Prize & Ceremonies Team",
    portalPath: "/prize-team",
    description: "Prize claims & winner logistics",
  },
  media: {
    role: "media",
    roleName: "Media Team",
    portalPath: "/media-console",
    description: "Event photography & festival media management",
  },
};

export const OVERALL_TEAM_IDS = ["team-nablax", "team-matrix", "team-scalarx"];

export function computeOverallPoints(zp: ZonePoints, team?: Team): number {
  if (!zp) return 0;

  if (team && isOverallTeam(team)) {
    // Overall Championship teams (NABLAX, MATRIX, SCALARX) participate in:
    // HI_ZONE_CAMPUS, D_ZONE, P_ZONE, and GENERAL — strictly excluding HI_ZONE_INTER
    return (
      (zp?.HI_ZONE_CAMPUS || 0) +
      (zp?.D_ZONE || 0) +
      (zp?.P_ZONE || 0) +
      (zp?.GENERAL || 0)
    );
  }

  return (
    (zp?.HI_ZONE_CAMPUS || 0) +
    (zp?.HI_ZONE_INTER || 0) +
    (zp?.D_ZONE || 0) +
    (zp?.P_ZONE || 0) +
    (zp?.GENERAL || 0)
  );
}

export function isOverallTeam(team: Team): boolean {
  if (!team) return false;
  const idStr = String(team.id || "").toLowerCase();
  const nameStr = String(team.name || "").toLowerCase();
  const codeStr = String(team.code || "").toLowerCase();
  const houseCodeStr = String(team.houseCode || "").toLowerCase();

  if (OVERALL_TEAM_IDS.includes(team.id)) return true;

  const overallNames = ["nablax", "matrix", "scalarx"];
  if (overallNames.some((n) => nameStr.includes(n) || idStr.includes(n))) {
    return true;
  }

  const overallCodes = ["nbl", "mtx", "scl"];
  if (overallCodes.some((c) => codeStr === c || houseCodeStr === c)) {
    return true;
  }

  if (
    Array.isArray(team.participating_zones) &&
    team.participating_zones.includes("HI_ZONE_CAMPUS") &&
    !team.participating_zones.includes("HI_ZONE_INTER")
  ) {
    return true;
  }

  return false;
}

export function getFilteredTeamsByTab(teams: Team[], tab: ZoneTab): Team[] {
  if (!teams || teams.length === 0) return [];

  if (tab === 'OVERALL') {
    return teams;
  }

  return teams.filter((t) => {
    if (!t) return false;

    // Normalize participating_zones
    let zones: string[] = [];
    if (Array.isArray(t.participating_zones)) {
      zones = t.participating_zones.map((z) => String(z).toUpperCase().trim());
    } else if (typeof t.participating_zones === 'string') {
      try {
        const parsed = JSON.parse(t.participating_zones);
        if (Array.isArray(parsed)) {
          zones = parsed.map((z) => String(z).toUpperCase().trim());
        }
      } catch {
        zones = (t.participating_zones as string)
          .replace(/[{}]/g, '')
          .split(',')
          .map((s) => s.toUpperCase().trim())
          .filter(Boolean);
      }
    }

    const targetTab = String(tab).toUpperCase().trim().replace(/\s+/g, '_');

    if (targetTab === 'GENERAL') {
      const nameUpper = String(t.name || '').toUpperCase().trim();
      const codeUpper = String(t.code || t.houseCode || '').toUpperCase().trim();
      return (
        nameUpper === 'NABLAX' ||
        nameUpper === 'MATRIX' ||
        nameUpper === 'SCALARX' ||
        nameUpper.includes('NABLAX') ||
        nameUpper.includes('MATRIX') ||
        nameUpper.includes('SCALARX') ||
        codeUpper === 'NBL' ||
        codeUpper === 'MTX' ||
        codeUpper === 'SCL'
      );
    }

    // Primary check: explicitly listed in participating_zones
    if (zones.length > 0) {
      return zones.includes(targetTab);
    }

    // Fallback if participating_zones array is empty/unset:
    const nameUpper = String(t.name || '').toUpperCase().trim();
    const codeUpper = String(t.code || t.houseCode || '').toUpperCase().trim();

    // Group 1 (Campus): NABLAX, MATRIX, SCALARX participate in HI_ZONE_CAMPUS, D_ZONE, P_ZONE
    const isGroup1 =
      nameUpper.includes('NABLAX') ||
      nameUpper.includes('MATRIX') ||
      nameUpper.includes('SCALARX') ||
      codeUpper === 'NBL' ||
      codeUpper === 'MTX' ||
      codeUpper === 'SCL';

    // Group 2 (Inter Campus): DECIPHY, AXIOPHY, RADIPHY participate in HI_ZONE_INTER
    const isGroup2 =
      nameUpper.includes('DECIPHY') ||
      nameUpper.includes('AXIOPHY') ||
      nameUpper.includes('RADIPHY') ||
      codeUpper === 'DEC' ||
      codeUpper === 'AXI' ||
      codeUpper === 'RAD';

    // Group 3 (D Zone): NOMOPHY, LOGIPHY, METRIPHY participate in D_ZONE
    const isGroup3 =
      nameUpper.includes('NOMOPHY') ||
      nameUpper.includes('LOGIPHY') ||
      nameUpper.includes('METRIPHY') ||
      codeUpper === 'NOM' ||
      codeUpper === 'LOG' ||
      codeUpper === 'MET';

    if (targetTab === 'HI_ZONE_CAMPUS') {
      return isGroup1;
    }
    if (targetTab === 'HI_ZONE_INTER') {
      return isGroup2;
    }
    if (targetTab === 'D_ZONE') {
      return isGroup1 || isGroup3;
    }
    if (targetTab === 'P_ZONE') {
      return isGroup1;
    }
    if (targetTab === 'GENERAL') {
      return isGroup1;
    }

    return false;
  });
}

export const filterTeamsByZone = getFilteredTeamsByTab;

export function getTeamScoreForTab(team: Team, tab: ZoneTab): number {
  if (!team) return 0;

  const pubScore = typeof team.published_score === "number" ? team.published_score : 0;
  const totScore = typeof team.total_points === "number" ? team.total_points : 0;
  const zoneSum = computeOverallPoints(team.zone_points, team);

  const overallScore = pubScore > 0 ? pubScore : (totScore > 0 ? totScore : zoneSum);

  if (tab === 'OVERALL') {
    return overallScore;
  }

  if (team.zone_points) {
    const zp = team.zone_points;
    if (tab === 'HI_ZONE_CAMPUS') return zp.HI_ZONE_CAMPUS ?? 0;
    if (tab === 'HI_ZONE_INTER') return zp.HI_ZONE_INTER ?? 0;
    if (tab === 'D_ZONE') return zp.D_ZONE ?? 0;
    if (tab === 'P_ZONE') return zp.P_ZONE ?? 0;
    if (tab === 'GENERAL') return zp.GENERAL ?? 0;
  }

  return 0;
}

export function getZoneCode(zone: string): string {
  const z = (zone || "").toUpperCase();
  if (z.includes("HI") || z.includes("40")) return "40";
  if (z.includes("D") || z.includes("50")) return "50";
  if (z.includes("P") || z.includes("60")) return "60";
  return "40";
}

const DEFAULT_TEAM_INDEX_MAP: Record<string, number> = {
  nablax: 1,
  matrix: 2,
  scalarx: 3,
  deciphy: 4,
  axiophy: 5,
  radiphy: 6,
  nomophy: 7,
  logiphy: 8,
  metriphy: 9,
};

export function getTeamIndex(team: Team | string | undefined, allTeams: Team[] = []): number {
  if (!team) return 1;

  let teamObj: Team | undefined;
  let teamNameStr = "";

  if (typeof team === "string") {
    teamNameStr = team;
    teamObj = allTeams.find(
      (t) => t.id.toLowerCase() === team.toLowerCase() || t.name.toLowerCase() === team.toLowerCase()
    );
  } else {
    teamObj = team;
    teamNameStr = team.name;
  }

  const nameKey = teamNameStr.toLowerCase().trim();
  if (DEFAULT_TEAM_INDEX_MAP[nameKey]) {
    return DEFAULT_TEAM_INDEX_MAP[nameKey];
  }

  if (teamObj && typeof teamObj.team_index === "number" && teamObj.team_index > 0) {
    return teamObj.team_index;
  }

  if (allTeams.length > 0) {
    const idx = allTeams.findIndex(
      (t) => t.id === teamObj?.id || t.name.toLowerCase() === nameKey
    );
    if (idx !== -1) return idx + 1;
  }

  return 1;
}

export function generateSmartChestNumber(
  zone: string,
  team: Team | string,
  existingItems: (EventCandidate | Candidate)[] = [],
  allTeams: Team[] = []
): string {
  const zoneCode = getZoneCode(zone);
  const teamIndex = getTeamIndex(team, allTeams);

  let teamName = "";
  if (typeof team === "string") {
    teamName = team.toLowerCase().trim();
  } else if (team && team.name) {
    teamName = team.name.toLowerCase().trim();
  }

  // Filter items matching this specific team
  const teamMembers = existingItems.filter((r) => {
    if (!r) return false;
    const rTeam = (r.team_name || "").toLowerCase().trim();
    if (teamName) {
      return rTeam === teamName;
    }
    return true;
  });

  // Find the highest existing numeric sequence for prefix COG + zoneCode + teamIndex
  const prefix = `COG${zoneCode}${teamIndex}`;
  let maxSeq = 0;

  for (const item of existingItems) {
    const chest = (item.chest_number || "").trim().toUpperCase();
    if (chest.startsWith(prefix)) {
      const seqStr = chest.substring(prefix.length);
      const seqNum = parseInt(seqStr, 10);
      if (!isNaN(seqNum) && seqNum > maxSeq) {
        maxSeq = seqNum;
      }
    }
  }

  const nextSeq = Math.max(maxSeq + 1, teamMembers.length + 1);
  return `${prefix}${nextSeq}`;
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

export interface StageItem {
  id?: string;
  number: number | string;
  name: string;
  capacity?: string | number;
  mapLink?: string;
}
