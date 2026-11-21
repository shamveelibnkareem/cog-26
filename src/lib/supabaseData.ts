import { createClient as createBrowserSupabaseClient } from "@/lib/supabase/client";
import { createClient as createClientNative } from "@supabase/supabase-js";
import {
  togglePortalLockServerAction,
  fetchPortalLockStatusServerAction,
  saveLastPublishedTelemetryAction,
  fetchLastPublishedTelemetryAction,
  updateCheckinStatusServerAction,
  batchUpdateGroupCheckinStatusServerAction,
  finalizeEventAttendanceServerAction,
} from "@/app/actions/adminActions";
import {
  logAdminAction as logAdminActionServerAction,
  fetchAdminLogsAction,
  clearAdminLogsAction,
} from "@/app/actions/adminLogActions";
import {
  Team,
  Candidate,
  CompetitionEvent,
  EventCandidate,
  Certificate,
  PrizeClaim,
  ZonePoints,
  AdminLogItem,
  MediaAsset,
  getTeamThemeColor,
} from "@/lib/types";
import {
  calculateTeamTotalsFromCandidates,
  calculateLivePreviewPointsMap,
} from "@/lib/pointCalculator";

export const CANDIDATES_PUBLIC_SELECT =
  "id, name, team_id, team_name, team_color, class_grade, total_points, created_at, chest_number, chest_no, zone, place";

export const EVENT_CANDIDATES_PUBLIC_SELECT =
  "id, event_id, candidate_id, candidate_name, team_name, team_color, checkin_status, checked_in_at, rank, points_awarded, avg_score, chest_number, section, created_at, publication_status, status, grade, grade_points, position_points, total_calculated_points, marks_out_of_100";

let anonNativeClient: any = null;

export function createPublicAnonClient(): any {
  if (!anonNativeClient) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vsoeijxwqqiilhiwsgdf.supabase.co";
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_S8SqrnwrIgJa-EheFs6UmA_cdf1Ec8C";
    anonNativeClient = createClientNative(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return anonNativeClient;
}

export function createClient(): any {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vsoeijxwqqiilhiwsgdf.supabase.co";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_S8SqrnwrIgJa-EheFs6UmA_cdf1Ec8C";

  if (typeof window === "undefined") {
    const keyToUse = serviceKey || anonKey;
    return createClientNative(url, keyToUse, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return createBrowserSupabaseClient();
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
    key &&
    !url.includes("your-supabase-project-ref") &&
    !key.includes("your-supabase-anon-key")
  );
}

/**
 * Helper function to ensure an ID string matches a standard UUID RFC4122 v4 format.
 * If the input string is invalid or prefixed (e.g., 'prize-123'), generates a clean valid UUID.
 */
export function toUUID(id?: string): string {
  if (id) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
    if (isUuid) return id;
  }
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID();
    } catch {
      // Fallback
    }
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Initial fallback seeds used solely for initial Supabase Postgres table seeding
const INITIAL_SEED_TEAMS: Team[] = [
  { id: "team-nablax", name: "NABLAX", code: "NBL", houseCode: "NBL", passcode: "nablax@245", team_index: 1, color_hex: "#004900", logo_symbol: "NBL", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 },
  { id: "team-matrix", name: "MATRIX", code: "MTX", houseCode: "MTX", passcode: "matrix@134", team_index: 2, color_hex: "#630031", logo_symbol: "MTX", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 },
  { id: "team-scalarx", name: "SCALARX", code: "SCL", houseCode: "SCL", passcode: "scalarx@173", team_index: 3, color_hex: "#330055", logo_symbol: "SCL", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 },
  { id: "team-deciphy", name: "DECIPHY", code: "DEC", houseCode: "DEC", passcode: "deciphy@156", team_index: 4, color_hex: "#EC4899", logo_symbol: "DEC", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 },
  { id: "team-axiophy", name: "AXIOPHY", code: "AXI", houseCode: "AXI", passcode: "axiophy@194", team_index: 5, color_hex: "#F59E0B", logo_symbol: "AXI", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 },
  { id: "team-radiphy", name: "RADIPHY", code: "RAD", houseCode: "RAD", passcode: "radiphy@209", team_index: 6, color_hex: "#06B6D4", logo_symbol: "RAD", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 },
  { id: "team-nomophy", name: "NOMOPHY", code: "NOM", houseCode: "NOM", passcode: "nomophy@859", team_index: 1, color_hex: "#34D399", logo_symbol: "NOM", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 },
  { id: "team-logiphy", name: "LOGIPHY", code: "LOG", houseCode: "LOG", passcode: "logiphy@430", team_index: 2, color_hex: "#FBBF24", logo_symbol: "LOG", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 },
  { id: "team-metriphy", name: "METRIPHY", code: "MET", houseCode: "MET", passcode: "metriphy@296", team_index: 3, color_hex: "#A78BFA", logo_symbol: "MET", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 }, total_points: 0, gold_count: 0, silver_count: 0, bronze_count: 0 }
];

const INITIAL_SEED_EVENTS: CompetitionEvent[] = [
  // Stage Events
  { id: "evt-01", name: "ഖിറാഅത്ത്", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Main Auditorium", scheduled_time: "2026-08-12T09:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-02", name: "സ്വർഫ് ടെസ്റ്റ്", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Hall A", scheduled_time: "2026-08-12T09:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-03", name: "ഫിക്വസ്റ്റ്", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Hall B", scheduled_time: "2026-08-12T10:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, max_participants: 3, group_size: 1, participant_count: 1 },
  { id: "evt-04", name: "ഹിഫ്ളുൽ മുതൂൻ", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Main Auditorium", scheduled_time: "2026-08-12T10:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-05", name: "പ്രസംഗം മലയാളം", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Stage 1", scheduled_time: "2026-08-12T11:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-06", name: "പ്രസംഗം ഇംഗ്ലീഷ്", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Stage 2", scheduled_time: "2026-08-12T11:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-07", name: "പ്രസംഗം അറബി", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Stage 1", scheduled_time: "2026-08-12T12:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-08", name: "പോഡ്കാസ്റ്റ്", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Media Studio", scheduled_time: "2026-08-12T14:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 1, group_size: 2, participant_count: 2 },
  { id: "evt-09", name: "മാപ്പിളപ്പാട്ട്", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Main Stage", scheduled_time: "2026-08-12T14:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-10", name: "മദ്ഹ് ഗാനം", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Main Stage", scheduled_time: "2026-08-12T15:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-11", name: "സംഘഗാനം", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Main Stage", scheduled_time: "2026-08-12T15:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 1, group_size: 4, participant_count: 4 },
  { id: "evt-12", name: "ഖവാലി", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Open Amphitheatre", scheduled_time: "2026-08-12T16:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 1, group_size: 4, participant_count: 4 },
  { id: "evt-13", name: "ക്വിസ്സ്", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Seminar Hall", scheduled_time: "2026-08-12T16:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 2, group_size: 2, participant_count: 2 },
  { id: "evt-14", name: "മൗലിദ് വിസ്റ്റ", category: "Stage", bucket: "HI_ZONE_CAMPUS", venue: "Main Stage", scheduled_time: "2026-08-12T17:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 1, group_size: 3, participant_count: 3 },

  // Off-Stage Events
  { id: "evt-15", name: "ഉപന്യാസം", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Writing Hall 1", scheduled_time: "2026-08-13T09:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-16", name: "ആർട്ടിക്കിൾ", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Writing Hall 2", scheduled_time: "2026-08-13T09:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-17", name: "മഖാല", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Writing Hall 1", scheduled_time: "2026-08-13T09:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-18", name: "വിവർത്തനം (അറബി-മലയാളം)", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Translation Lab", scheduled_time: "2026-08-13T10:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-19", name: "വിവർത്തനം (ഇംഗ്ലീഷ്-മലയാളം)", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Translation Lab", scheduled_time: "2026-08-13T10:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-20", name: "കവിതാ രചന മലയാളം", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Creative Studio", scheduled_time: "2026-08-13T11:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-21", name: "കഥാ രചന മലയാളം", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Creative Studio", scheduled_time: "2026-08-13T11:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-22", name: "ഇൻതിബാഖ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Writing Hall 2", scheduled_time: "2026-08-13T12:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-23", name: "മുദ്രാവാക്യ രചന", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Writing Hall 1", scheduled_time: "2026-08-13T13:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-24", name: "പിക് തോട്ട് (മലയാളം)", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Art Studio", scheduled_time: "2026-08-13T13:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-25", name: "സോഷ്യൽ ട്വീറ്റ് (മലയാളം)", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Digital Media Lab", scheduled_time: "2026-08-13T14:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-26", name: "കലിഗ്രഫി", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Calligraphy Studio", scheduled_time: "2026-08-13T14:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-27", name: "സ്പോട്ട് മാഗസിൻ", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Publication Workshop", scheduled_time: "2026-08-13T15:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 1, group_size: 5, participant_count: 5 },
  { id: "evt-28", name: "ഹിവാർ", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Discussion Room A", scheduled_time: "2026-08-13T15:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-29", name: "പെൻസിൽ ഡ്രോയിങ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Fine Arts Studio", scheduled_time: "2026-08-13T16:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-30", name: "ബുക് ടെസ്റ്റ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Library Hall", scheduled_time: "2026-08-13T16:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-31", name: "പോസ്റ്റർ ഡിസൈനിംഗ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Design Studio", scheduled_time: "2026-08-14T09:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-32", name: "ഫീച്ചർ റൈറ്റിംഗ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Journalism Lab", scheduled_time: "2026-08-14T09:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-33", name: "കൊളാഷ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Craft Center", scheduled_time: "2026-08-14T10:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 1, group_size: 3, participant_count: 3 },
  { id: "evt-34", name: "വോളി വേഡ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Linguistics Room", scheduled_time: "2026-08-14T10:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 3, group_size: 1, participant_count: 1 },
  { id: "evt-35", name: "ആഡ് ക്രിയേഷൻ", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Media Studio", scheduled_time: "2026-08-14T11:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 1, group_size: 3, participant_count: 3 },
  { id: "evt-36", name: "ഇ-പോസ്റ്റർ", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Computer Lab 1", scheduled_time: "2026-08-14T11:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-37", name: "റീൽ മേക്കിംഗ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Digital Studio", scheduled_time: "2026-08-14T12:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Group", is_group_event: true, max_per_team: 1, group_size: 2, participant_count: 2 },
  { id: "evt-38", name: "എക്കോ ക്വസ്റ്റ് ഇംഗ്ലീഷ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Seminar Room 2", scheduled_time: "2026-08-14T14:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-39", name: "കവിത റിവ്യൂ (ഇംഗ്ലീഷ്)", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Writing Room 3", scheduled_time: "2026-08-14T14:30:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 },
  { id: "evt-40", name: "ഇംലാഅ്", category: "Off-Stage", bucket: "HI_ZONE_CAMPUS", venue: "Calligraphy Room", scheduled_time: "2026-08-14T15:00:00Z", max_judges: 1, status: "pending", enrolled_count: 0, event_type: "Individual", is_group_event: false, max_per_team: 2, group_size: 1, participant_count: 1 }
];

const INITIAL_SEED_REGISTRATIONS: EventCandidate[] = [
  { id: "ec-101", event_id: "evt-01", candidate_id: "cand-1", candidate_name: "Student 1", chest_number: "COG4011", team_name: "NABLAX", team_color: "#004900", checkin_status: "checked_in", points_awarded: 0, section: "Hizone" },
  { id: "ec-102", event_id: "evt-01", candidate_id: "cand-41", candidate_name: "Student 41", chest_number: "COG4021", team_name: "MATRIX", team_color: "#630031", checkin_status: "checked_in", points_awarded: 0, section: "Hizone" },
  { id: "ec-103", event_id: "evt-01", candidate_id: "cand-81", candidate_name: "Student 81", chest_number: "COG4031", team_name: "SCALARX", team_color: "#330055", checkin_status: "checked_in", points_awarded: 0, section: "Hizone" },
  { id: "ec-104", event_id: "evt-02", candidate_id: "cand-121", candidate_name: "Student 121", chest_number: "COG4041", team_name: "DECIPHY", team_color: "#EC4899", checkin_status: "checked_in", points_awarded: 0, section: "Hizone" },
  { id: "ec-105", event_id: "evt-03", candidate_id: "cand-296", candidate_name: "Student 296", chest_number: "COG5011", team_name: "NOMOPHY", team_color: "#34D399", checkin_status: "pending", points_awarded: 0, section: "Dzone" }
];

/**
 * Automatically seed initial data into Supabase if empty (DISABLED).
 */
export async function seedInitialSupabaseData(): Promise<void> {
  // Disabled: Automatic fallback seeding is disabled to prevent deleted candidates from re-appearing.
  return;
}

/**
 * Helper to generate sequential code letters for blind judging (0 -> A, 1 -> B, ..., 25 -> Z, 26 -> AA)
 */
export function getSecretCodeLetter(index: number): string {
  let code = "";
  let i = index;
  while (i >= 0) {
    code = String.fromCharCode(65 + (i % 26)) + code;
    i = Math.floor(i / 26) - 1;
  }
  return code;
}

/**
 * 32-bit FNV-1a hash function for strings to derive an integer seed from an event ID.
 */
export function hashStringToSeed(str: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Mulberry32 PRNG generator.
 * Fast, 32-bit state, produces high-quality uniform pseudo-random floats in [0, 1).
 */
export function createMulberry32PRNG(seed: number): () => number {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 15), (z | 1) >>> 0);
    z ^= z + Math.imul(z ^ (z >>> 7), (z | 61) >>> 0);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates shuffle using a seeded PRNG for deterministic randomness.
 * Guarantees that reload/re-render produces identical random code permutations for the same event,
 * while completely differentiating code assignments across different events to preserve blind anonymity.
 */
export function shuffleArrayWithSeed<T>(array: T[], seedStr: string): T[] {
  if (!array || array.length <= 1) return [...(array || [])];
  const seed = hashStringToSeed(seedStr || "cognizium_event_seed");
  const random = createMulberry32PRNG(seed);
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Generates and assigns shuffled blind judging Code Letters (A, B, ...) to candidates.
 * 1. Determines the total count of required sub-groups / candidates.
 * 2. Generates an exact sequential pool of Code Letters (e.g. ['A', 'B', 'C', ...]).
 * 3. Deterministically shuffles the pool using a Seeded PRNG keyed by `event_id` (so codes are completely
 *    randomized per event, but stay 100% stable across judge/invigilator page reloads).
 * 4. For group events (e.g. Quiz with multiple groups per team), all candidates of the same sub-group
 *    share the exact same shuffled Code Letter.
 */
export function generateCodeLetters<T extends Partial<EventCandidate>>(
  candidates: T[],
  event?: { id?: string; event_type?: string; is_group_event?: boolean; group_size?: number | string | null } | null
): T[] {
  if (!candidates || candidates.length === 0) return [];

  const isGroup = event ? (event.event_type === "Group" || event.is_group_event === true) : false;
  const groupSize = event?.group_size != null ? Math.max(1, Number(event.group_size)) : (isGroup ? 2 : 1);
  const eventSeed = event?.id || (candidates[0] as any)?.event_id || "cognizium_event_seed";

  // If Individual Event (groupSize === 1 or not a group event)
  if (!isGroup || groupSize <= 1) {
    const sorted = [...candidates].sort((a, b) => {
      const tA = (a as any).created_at ? new Date((a as any).created_at).getTime() : 0;
      const tB = (b as any).created_at ? new Date((b as any).created_at).getTime() : 0;
      if (tA !== tB) return tA - tB;
      return (a.chest_number || a.id || "").localeCompare(b.chest_number || b.id || "");
    });

    // 1. Generate exact pool of sequential Code Letters for candidate count
    const pool = Array.from({ length: sorted.length }, (_, i) => getSecretCodeLetter(i));

    // 2. Identify candidates who already have a valid secret_code while deduplicating:
    // CRITICAL PRIORITY: Candidates who are ALREADY CHECKED IN have 100% absolute priority to keep their code!
    const assignedCodes = new Set<string>();
    const candidateKeepsCode = new Map<string, string>();

    // Pass 1: Verified/checked-in candidates first
    sorted.forEach((cand) => {
      const key = cand.id || cand.candidate_id || (cand.chest_number ? `${cand.chest_number}_${cand.event_id}` : "");
      if (cand.checkin_status === "checked_in" && cand.secret_code) {
        const clean = String(cand.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
        if (clean && !assignedCodes.has(clean)) {
          assignedCodes.add(clean);
          if (key) candidateKeepsCode.set(key, clean);
        }
      }
    });

    // Pass 2: Remaining (pending/unverified) candidates only if not already claimed by a verified candidate
    sorted.forEach((cand) => {
      const key = cand.id || cand.candidate_id || (cand.chest_number ? `${cand.chest_number}_${cand.event_id}` : "");
      if (cand.checkin_status !== "checked_in" && cand.secret_code) {
        const clean = String(cand.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
        if (clean && !assignedCodes.has(clean)) {
          assignedCodes.add(clean);
          if (key) candidateKeepsCode.set(key, clean);
        }
      }
    });

    // 3. Determine remaining unassigned letters from the base pool
    const remainingPool = pool.filter((code) => !assignedCodes.has(code));

    // 4. Stable seeded random shuffle for remaining pool
    const shuffledRemaining = shuffleArrayWithSeed(remainingPool, eventSeed);
    let poolIdx = 0;

    const resultMap = new Map<string, T>();
    sorted.forEach((cand) => {
      const key = cand.id || cand.candidate_id || (cand.chest_number ? `${cand.chest_number}_${cand.event_id}` : Math.random().toString());
      let finalCode = candidateKeepsCode.get(key);

      if (!finalCode) {
        if (poolIdx < shuffledRemaining.length) {
          finalCode = shuffledRemaining[poolIdx++];
          assignedCodes.add(finalCode);
        } else {
          // Dynamic sequential fallback guaranteeing absolute uniqueness
          let nextIdx = 0;
          while (assignedCodes.has(getSecretCodeLetter(nextIdx))) {
            nextIdx++;
          }
          finalCode = getSecretCodeLetter(nextIdx);
          assignedCodes.add(finalCode);
        }
      }

      resultMap.set(key, {
        ...cand,
        secret_code: finalCode,
      });
    });

    return candidates.map((c) => {
      const key = c.id || c.candidate_id || (c.chest_number ? `${c.chest_number}_${c.event_id}` : "");
      return resultMap.get(key) || c;
    });
  }

  // Group Event: Sub-grouping by team and timestamp chunking
  // 1. Group candidates by team_name
  const teamMap = new Map<string, T[]>();
  candidates.forEach((cand) => {
    const teamKey = (cand.team_name || "Independent").trim().toLowerCase();
    if (!teamMap.has(teamKey)) {
      teamMap.set(teamKey, []);
    }
    teamMap.get(teamKey)!.push(cand);
  });

  // 2. Within each team, sort candidates chronologically by created_at and chunk by group_size
  interface SubGroup {
    teamName: string;
    teamColor?: string;
    candidates: T[];
    earliestTimestamp: number;
    fallbackKey: string;
  }

  const allSubGroups: SubGroup[] = [];

  teamMap.forEach((teamCands, teamKey) => {
    // 1. Primary grouping by secret_code
    const codeMap = new Map<string, T[]>();
    const unassignedCands: T[] = [];

    teamCands.forEach((cand) => {
      const cleanCode = (cand.secret_code || "").replace(/^Code\s*/i, "").trim().toUpperCase();
      if (cleanCode) {
        if (!codeMap.has(cleanCode)) {
          codeMap.set(cleanCode, []);
        }
        codeMap.get(cleanCode)!.push(cand);
      } else {
        unassignedCands.push(cand);
      }
    });

    // Fill incomplete coded groups from unassigned team candidates up to groupSize
    codeMap.forEach((cands) => {
      while (cands.length < groupSize && unassignedCands.length > 0) {
        cands.push(unassignedCands.shift()!);
      }
    });

    const teamChunks: { code?: string; candidates: T[]; earliestTime: number }[] = [];

    // Add coded groups sorted by secret_code
    const sortedCodedKeys = Array.from(codeMap.keys()).sort((a, b) => a.localeCompare(b));
    sortedCodedKeys.forEach((code) => {
      const cands = codeMap.get(code)!;
      cands.sort((a, b) => {
        const tA = (a as any).created_at ? new Date((a as any).created_at).getTime() : 0;
        const tB = (b as any).created_at ? new Date((b as any).created_at).getTime() : 0;
        if (tA !== tB) return tA - tB;
        return (a.chest_number || a.id || "").localeCompare(b.chest_number || b.id || "");
      });

      let earliest = Infinity;
      cands.forEach((c) => {
        const time = (c as any).created_at ? new Date((c as any).created_at).getTime() : 0;
        if (time > 0 && time < earliest) earliest = time;
      });
      if (earliest === Infinity) earliest = 0;

      teamChunks.push({
        code,
        candidates: cands,
        earliestTime: earliest,
      });
    });

    // Fallback: sort unassigned candidates chronologically by created_at and chunk by group_size
    unassignedCands.sort((a, b) => {
      const tA = (a as any).created_at ? new Date((a as any).created_at).getTime() : 0;
      const tB = (b as any).created_at ? new Date((b as any).created_at).getTime() : 0;
      if (tA !== tB) return tA - tB;
      return (a.chest_number || a.id || "").localeCompare(b.chest_number || b.id || "");
    });

    for (let i = 0; i < unassignedCands.length; i += groupSize) {
      const chunk = unassignedCands.slice(i, i + groupSize);
      let earliest = Infinity;
      chunk.forEach((c) => {
        const time = (c as any).created_at ? new Date((c as any).created_at).getTime() : 0;
        if (time > 0 && time < earliest) {
          earliest = time;
        }
      });
      if (earliest === Infinity) earliest = 0;

      teamChunks.push({
        candidates: chunk,
        earliestTime: earliest,
      });
    }

    teamChunks.forEach((item, idx) => {
      allSubGroups.push({
        teamName: item.candidates[0]?.team_name || teamKey,
        teamColor: item.candidates[0]?.team_color,
        candidates: item.candidates,
        earliestTimestamp: item.earliestTime,
        fallbackKey: item.code ? `${teamKey}_code_${item.code}` : `${teamKey}_chunk_${idx}`,
      });
    });
  });

  // 3. Sort all sub-groups globally across all teams by earliestTimestamp
  allSubGroups.sort((a, b) => {
    if (a.earliestTimestamp !== b.earliestTimestamp && a.earliestTimestamp > 0 && b.earliestTimestamp > 0) {
      return a.earliestTimestamp - b.earliestTimestamp;
    }
    if (a.earliestTimestamp > 0 && b.earliestTimestamp === 0) return -1;
    if (a.earliestTimestamp === 0 && b.earliestTimestamp > 0) return 1;
    return a.fallbackKey.localeCompare(b.fallbackKey);
  });

  // 4. Generate exact pool of sequential Code Letters for the total sub-group count
  const pool = Array.from({ length: allSubGroups.length }, (_, i) => getSecretCodeLetter(i));

  // 5. Identify existing secret_codes across sub-groups while deduplicating
  // CRITICAL PRIORITY: Sub-groups with verified/checked-in candidates have 100% absolute priority!
  const assignedGroupCodes = new Set<string>();
  const subGroupKeepsCode = new Map<number, string>();

  // Pass 1: Sub-groups with checked-in members first
  allSubGroups.forEach((subGroup, idx) => {
    const isCheckedIn = subGroup.candidates.some((c) => c.checkin_status === "checked_in");
    if (isCheckedIn) {
      const existing = subGroup.candidates.find((c) => c.checkin_status === "checked_in" && c.secret_code)?.secret_code ||
                       subGroup.candidates.find((c) => c.secret_code)?.secret_code;
      if (existing) {
        const clean = String(existing).replace(/^Code\s*/i, "").trim().toUpperCase();
        if (clean && !assignedGroupCodes.has(clean)) {
          assignedGroupCodes.add(clean);
          subGroupKeepsCode.set(idx, clean);
        }
      }
    }
  });

  // Pass 2: Remaining (pending) sub-groups
  allSubGroups.forEach((subGroup, idx) => {
    if (!subGroupKeepsCode.has(idx)) {
      const existing = subGroup.candidates.find((c) => c.secret_code)?.secret_code;
      if (existing) {
        const clean = String(existing).replace(/^Code\s*/i, "").trim().toUpperCase();
        if (clean && !assignedGroupCodes.has(clean)) {
          assignedGroupCodes.add(clean);
          subGroupKeepsCode.set(idx, clean);
        }
      }
    }
  });

  const remainingGroupPool = pool.filter((code) => !assignedGroupCodes.has(code));
  const shuffledRemainingGroup = shuffleArrayWithSeed(remainingGroupPool, eventSeed);
  let groupPoolIdx = 0;

  const resultMap = new Map<string, T>();

  allSubGroups.forEach((subGroup, subGroupIdx) => {
    let assignedCode = subGroupKeepsCode.get(subGroupIdx);

    if (!assignedCode) {
      if (groupPoolIdx < shuffledRemainingGroup.length) {
        assignedCode = shuffledRemainingGroup[groupPoolIdx++];
        assignedGroupCodes.add(assignedCode);
      } else {
        let nextIdx = 0;
        while (assignedGroupCodes.has(getSecretCodeLetter(nextIdx))) {
          nextIdx++;
        }
        assignedCode = getSecretCodeLetter(nextIdx);
        assignedGroupCodes.add(assignedCode);
      }
    }

    subGroup.candidates.forEach((cand) => {
      const key = cand.id || cand.candidate_id || (cand.chest_number ? `${cand.chest_number}_${cand.event_id}` : Math.random().toString());
      resultMap.set(key, {
        ...cand,
        secret_code: assignedCode,
      });
    });
  });

  return candidates.map((c) => {
    const key = c.id || c.candidate_id || (c.chest_number ? `${c.chest_number}_${c.event_id}` : "");
    return resultMap.get(key) || c;
  });
}

/**
 * Helper to get or assign secret_code (Code Letter) during registration or check-in.
 * Supports sub-group chunking for group events allowing multiple groups per team.
 * Stored as a raw letter string (e.g. 'A', 'B', 'AA').
 */
export async function getOrAssignSecretCode(
  supabase: any,
  eventId: string,
  teamName: string,
  existingSecretCode?: string
): Promise<string> {
  if (existingSecretCode && existingSecretCode.trim()) {
    return existingSecretCode.replace(/^Code\s*/i, "").trim().toUpperCase();
  }

  try {
    const { data: evt } = await supabase
      .from("events")
      .select("event_type, is_group_event, group_size")
      .eq("id", eventId)
      .maybeSingle();

    const isGroupEvent = evt?.event_type === "Group" || evt?.is_group_event === true;
    const groupSize = evt?.group_size != null ? Math.max(1, Number(evt.group_size)) : (isGroupEvent ? 2 : 1);

    if (isGroupEvent && teamName) {
      // Find existing teammates from the same team in this event, sorted chronologically
      const { data: teamTeammates } = await supabase
        .from("event_candidates")
        .select("secret_code, created_at")
        .eq("event_id", eventId)
        .ilike("team_name", teamName.trim())
        .order("created_at", { ascending: true });

      const count = teamTeammates ? teamTeammates.length : 0;
      const subGroupIndex = Math.floor(count / groupSize);
      const firstMemberInSubGroupIndex = subGroupIndex * groupSize;

      // If a teammate from the SAME sub-group chunk already has a secret_code, reuse it
      if (teamTeammates && count > firstMemberInSubGroupIndex) {
        const leaderOfSubGroup = teamTeammates[firstMemberInSubGroupIndex];
        if (leaderOfSubGroup?.secret_code) {
          return leaderOfSubGroup.secret_code.replace(/^Code\s*/i, "").trim().toUpperCase();
        }
      }
    }

    // Fetch all current candidates to accurately gather used codes
    const { data: allRegs } = await supabase
      .from("event_candidates")
      .select("id, secret_code")
      .eq("event_id", eventId);

    const usedCodes = new Set<string>();
    (allRegs || []).forEach((r: any) => {
      if (r.secret_code) {
        const clean = String(r.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
        if (clean) usedCodes.add(clean);
      }
    });

    const poolSize = Math.max((allRegs?.length || 0) + 1, 1);
    const pool = Array.from({ length: poolSize }, (_, i) => getSecretCodeLetter(i));
    const available = pool.filter((code) => !usedCodes.has(code));

    if (available.length > 0) {
      // Unbiased random choice from available letters
      const chosenIdx = Math.floor(Math.random() * available.length);
      return available[chosenIdx];
    }

    // Fallback: strictly next sequential unused letter
    let nextIdx = 0;
    while (usedCodes.has(getSecretCodeLetter(nextIdx))) {
      nextIdx++;
    }
    return getSecretCodeLetter(nextIdx);
  } catch (err) {
    console.error("Error in getOrAssignSecretCode:", err);
    return getSecretCodeLetter(0);
  }
}

// Module-level in-memory caches for resilient offline/transient-failure handling
let cachedRegistrations: EventCandidate[] = [];
let cachedEvents: CompetitionEvent[] = [];
let cachedTeams: Team[] = [];
let cachedCandidates: Candidate[] = [];

/**
 * Fetch all registrations from Supabase `event_candidates` table.
 */
export async function fetchRegistrations(): Promise<EventCandidate[]> {
  if (!isSupabaseConfigured()) {
    const eventCountMap = new Map<string, number>();
    return INITIAL_SEED_REGISTRATIONS.map((r) => {
      const idx = eventCountMap.get(r.event_id) || 0;
      eventCountMap.set(r.event_id, idx + 1);
      return {
        ...r,
        secret_code: r.secret_code || getSecretCodeLetter(idx),
      };
    });
  }

  try {
    let supabase = createClient();

    let candsRes: any = null;
    let settingsRes: any = null;
    let lastFetchError: any = null;

    // Retry up to 3 times with exponential backoff and JWT skew recovery
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const [cRes, sRes] = await Promise.all([
          supabase
            .from("event_candidates")
            .select(EVENT_CANDIDATES_PUBLIC_SELECT)
            .order("created_at", { ascending: false }),
          supabase
            .from("system_settings")
            .select("setting_key, setting_value")
            .ilike("setting_key", "judge_scores_%"),
        ]);

        if (!cRes.error && cRes.data) {
          candsRes = cRes;
          settingsRes = sRes;
          lastFetchError = null;
          break;
        }

        lastFetchError = cRes.error || new Error("No registration data returned");

        // Check if error is due to clock skew or JWT validation ("JWT issued at future")
        const errMsg = String(lastFetchError?.message || "").toLowerCase();
        if (errMsg.includes("future") || errMsg.includes("jwt") || lastFetchError?.code === "PGRST303" || lastFetchError?.code === "PGRST301") {
          // Switch to pure unauthenticated anonymous client that has no skewed session token
          supabase = createPublicAnonClient();
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
      } catch (err: any) {
        lastFetchError = err;
        const errMsg = String(err?.message || "").toLowerCase();
        if (errMsg.includes("future") || errMsg.includes("jwt")) {
          supabase = createPublicAnonClient();
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
      }

      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 250 * Math.pow(2, attempt)));
      }
    }

    const data = candsRes?.data;
    const error = lastFetchError;

    if (error || !data) {
      const errMsg = String(error?.message || "");
      const isSkew = errMsg.toLowerCase().includes("future") || errMsg.toLowerCase().includes("jwt");

      if (cachedRegistrations.length > 0) {
        console.warn(
          `[fetchRegistrations] ${isSkew ? "JWT clock skew" : "Network/fetch"} issue, returning cached registrations fallback:`,
          error?.message || (typeof error === "object" ? JSON.stringify(error) : String(error))
        );
        return cachedRegistrations;
      }

      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("cognizium_cached_registrations");
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) {
              cachedRegistrations = parsed;
              return parsed;
            }
          }
        } catch {}
      }

      if (error) {
        if (isSkew) {
          console.warn(
            "[fetchRegistrations] Clock skew detected (JWT issued at future). Using fallback data while clock syncs:",
            error?.message
          );
        } else {
          console.error(
            "Error fetching registrations:",
            error?.message || (typeof error === "object" ? JSON.stringify(error) : String(error))
          );
        }
      }
      return INITIAL_SEED_REGISTRATIONS && INITIAL_SEED_REGISTRATIONS.length > 0
        ? INITIAL_SEED_REGISTRATIONS
        : [];
    }

    const scoresSettingsMap = new Map<string, any>();
    if (settingsRes.data) {
      settingsRes.data.forEach((row: any) => {
        try {
          const evtId = row.setting_key.replace("judge_scores_", "");
          scoresSettingsMap.set(evtId, JSON.parse(row.setting_value));
        } catch {}
      });
    }

    const seenMap = new Map<string, EventCandidate>();

    data.forEach((item: any) => {
      const eventScores = scoresSettingsMap.get(item.event_id) || {};
      const cKey = item.id || item.candidate_id || item.chest_number || "";
      const candScores = eventScores[item.id] || eventScores[item.candidate_id] || eventScores[item.chest_number] || eventScores[cKey] || {};

      const j1 = typeof item.mark_judge_1 === "number" && !isNaN(item.mark_judge_1)
        ? item.mark_judge_1
        : typeof candScores.mark_judge_1 === "number"
        ? candScores.mark_judge_1
        : null;
      const j2 = typeof item.mark_judge_2 === "number" && !isNaN(item.mark_judge_2)
        ? item.mark_judge_2
        : typeof candScores.mark_judge_2 === "number"
        ? candScores.mark_judge_2
        : null;
      const j3 = typeof item.mark_judge_3 === "number" && !isNaN(item.mark_judge_3)
        ? item.mark_judge_3
        : typeof candScores.mark_judge_3 === "number"
        ? candScores.mark_judge_3
        : null;

      const validJudgeMarks = [j1, j2, j3].filter((m) => m !== null) as number[];
      const computedJudgeAvg = validJudgeMarks.length > 0
        ? Number((validJudgeMarks.reduce((a, b) => a + b, 0) / validJudgeMarks.length).toFixed(2))
        : null;

      const rawScore = typeof item.raw_judge_score === "number" && !isNaN(item.raw_judge_score) && item.raw_judge_score > 0
        ? item.raw_judge_score
        : typeof item.avg_score === "number" && !isNaN(item.avg_score) && item.avg_score > 0
        ? item.avg_score
        : typeof item.marks_out_of_100 === "number" && !isNaN(item.marks_out_of_100) && item.marks_out_of_100 > 0
        ? item.marks_out_of_100
        : (computedJudgeAvg ?? (typeof item.raw_judge_score === "number" ? item.raw_judge_score : typeof item.avg_score === "number" ? item.avg_score : typeof item.marks_out_of_100 === "number" ? item.marks_out_of_100 : undefined));

      const marks100 = computedJudgeAvg ?? (typeof item.marks_out_of_100 === "number" ? item.marks_out_of_100 : rawScore);
      const adminOverride = typeof item.admin_override_score === "number" ? item.admin_override_score : undefined;
      const avgScore = computedJudgeAvg ?? (typeof item.avg_score === "number" ? item.avg_score : rawScore);
      const finalMark = computedJudgeAvg ?? (typeof item.final_mark === "number" ? item.final_mark : avgScore);

      const reg: EventCandidate = {
        id: String(item.id),
        event_id: item.event_id,
        candidate_id: item.candidate_id || `cand-${item.id}`,
        candidate_name: item.candidate_name,
        team_name: item.team_name,
        team_color: item.team_color,
        checkin_status: (item.status === "ABSENT" || item.checkin_status === "absent") ? "absent" : (item.checkin_status as "pending" | "checked_in" | "absent" || "pending"),
        checked_in_at: item.checked_in_at || undefined,
        rank: item.rank || undefined,
        grade: item.grade || undefined,
        grade_points: item.grade_points || 0,
        position_points: item.position_points || 0,
        points_awarded: item.points_awarded || 0,
        total_calculated_points: item.total_calculated_points || item.points_awarded || 0,
        raw_judge_score: rawScore,
        admin_override_score: adminOverride,
        publication_status: item.publication_status || (item.status === "PUBLISHED" ? "published" : item.status === "PENDING_ADMIN_APPROVAL" ? "submitted" : "draft"),
        marks_out_of_100: marks100,
        status: item.status || "pending",
        avg_score: avgScore,
        chest_number: item.chest_number || "COG4011",
        section: item.section as "Hizone" | "Pzone" | "Dzone",
        secret_code: item.secret_code ? String(item.secret_code).replace(/^Code\s*/i, "").trim() : undefined,
        mark_judge_1: j1,
        mark_judge_2: j2,
        mark_judge_3: j3,
        final_mark: finalMark,
        created_at: item.created_at || undefined,
      };

      const chest = (reg.chest_number || "").trim().toUpperCase();
      const cName = (reg.candidate_name || "").trim().toLowerCase();
      const tName = (reg.team_name || "").trim().toLowerCase();
      const candKey = chest && chest !== "COG4011" ? chest : cName && tName ? `${cName}@${tName}` : reg.candidate_id;
      const uniqueEventKey = `${candKey}::${reg.event_id}`;

      const hasScore = (r: EventCandidate) =>
        (typeof r.mark_judge_1 === "number" && r.mark_judge_1 > 0) ||
        (typeof r.mark_judge_2 === "number" && r.mark_judge_2 > 0) ||
        (typeof r.mark_judge_3 === "number" && r.mark_judge_3 > 0) ||
        (typeof r.avg_score === "number" && r.avg_score > 0) ||
        (typeof r.raw_judge_score === "number" && r.raw_judge_score > 0) ||
        (typeof r.marks_out_of_100 === "number" && r.marks_out_of_100 > 0);

      const existing = seenMap.get(uniqueEventKey);
      if (!existing) {
        seenMap.set(uniqueEventKey, reg);
      } else {
        if (!hasScore(existing) && hasScore(reg)) {
          seenMap.set(uniqueEventKey, reg);
        } else if (hasScore(reg)) {
          seenMap.set(uniqueEventKey, {
            ...existing,
            ...reg,
            mark_judge_1: reg.mark_judge_1 ?? existing.mark_judge_1,
            mark_judge_2: reg.mark_judge_2 ?? existing.mark_judge_2,
            mark_judge_3: reg.mark_judge_3 ?? existing.mark_judge_3,
            avg_score: reg.avg_score ?? existing.avg_score,
            raw_judge_score: reg.raw_judge_score ?? existing.raw_judge_score,
            marks_out_of_100: reg.marks_out_of_100 ?? existing.marks_out_of_100,
            final_mark: reg.final_mark ?? existing.final_mark,
          });
        }
      }
    });

    const finalRegs = Array.from(seenMap.values());

    // Fetch event configurations to accurately identify group events and group_size
    let eventMap = new Map<string, any>();
    try {
      const { data: eventsList } = await supabase
        .from("events")
        .select("id, event_type, is_group_event, group_size");
      if (eventsList && eventsList.length > 0) {
        eventMap = new Map(eventsList.map((e: any) => [e.id, e]));
      }
    } catch {}

    // Pending candidates must have a NULL/undefined secret code until they draw.
    // Completely avoid synthetic code generation and background persistence updates.
    const processedRegs: EventCandidate[] = finalRegs.map((reg) => {
      if (reg.checkin_status !== "checked_in") {
        return {
          ...reg,
          secret_code: undefined,
        };
      }
      return reg;
    });

    if (processedRegs.length > 0) {
      cachedRegistrations = processedRegs;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("cognizium_cached_registrations", JSON.stringify(processedRegs));
        } catch {}
      }
    }

    return processedRegs;
  } catch (err: any) {
    if (cachedRegistrations.length > 0) {
      console.warn(
        "[fetchRegistrations] Unexpected error, returning cached registrations fallback:",
        err?.message || (typeof err === "object" ? JSON.stringify(err) : String(err))
      );
      return cachedRegistrations;
    }
    console.error(
      "Unexpected error fetching registrations:",
      err?.message || (typeof err === "object" ? JSON.stringify(err) : String(err))
    );
    return INITIAL_SEED_REGISTRATIONS && INITIAL_SEED_REGISTRATIONS.length > 0
      ? INITIAL_SEED_REGISTRATIONS
      : [];
  }
}

/**
 * Fetch registrations that are officially PUBLISHED for public view.
 * Prevents unapproved draft or submitted judge scores from leaking to public views.
 */
export async function fetchPublishedRegistrations(): Promise<EventCandidate[]> {
  const registrations = await fetchRegistrations();
  return registrations.filter(
    (ec) => ec.publication_status === "published" || ec.status === "PUBLISHED"
  );
}

/**
 * Fetch all enrolled events for a specific candidate from Supabase `event_candidates` table,
 * explicitly retrieving both Individual and Group event registrations linked by candidate_id, chest_number, or row id.
 */
export async function fetchCandidateEnrolledEvents(
  candidateId: string,
  chestNumber?: string
): Promise<EventCandidate[]> {
  const cleanChest = (chestNumber || "").trim();
  const cleanId = (candidateId || "").trim();

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      let query = supabase.from("event_candidates").select(EVENT_CANDIDATES_PUBLIC_SELECT);

      if (cleanId && cleanChest) {
        query = query.or(`candidate_id.eq.${cleanId},chest_number.eq.${cleanChest},id.eq.${cleanId},candidate_id.eq.${cleanChest}`);
      } else if (cleanId) {
        query = query.or(`candidate_id.eq.${cleanId},chest_number.eq.${cleanId},id.eq.${cleanId}`);
      } else if (cleanChest) {
        query = query.or(`chest_number.eq.${cleanChest},candidate_id.eq.${cleanChest}`);
      }

      const { data, error } = await query.order("created_at", { ascending: false });
      if (!error && data && data.length > 0) {
        return data as EventCandidate[];
      }
      if (error) {
        console.warn("[fetchCandidateEnrolledEvents] Query error:", error.message);
      }
    } catch (err) {
      console.warn("[fetchCandidateEnrolledEvents] Error fetching candidate events:", err);
    }
  }

  // Fallback to in-memory filter across registrations
  const allRegs = await fetchRegistrations();
  const lowerChest = cleanChest.toLowerCase();
  const lowerId = cleanId.toLowerCase();

  return allRegs.filter((ec) => {
    const ecCandId = (ec.candidate_id || "").trim().toLowerCase();
    const ecChest = (ec.chest_number || "").trim().toLowerCase();
    const ecRowId = (ec.id || "").trim().toLowerCase();

    return (
      (lowerId && (ecCandId === lowerId || ecRowId === lowerId || ecChest === lowerId)) ||
      (lowerChest && (ecChest === lowerChest || ecCandId === lowerChest))
    );
  });
}

/**
 * Fetch events that are strictly PUBLISHED for public view.
 * Excludes LIVE, PENDING, and COMPLETED (unapproved) events from public payloads.
 */
export async function fetchPublishedEvents(): Promise<CompetitionEvent[]> {
  const events = await fetchEvents();
  const published = events.filter(
    (e) => e.status === "PUBLISHED" || e.publication_status === "published"
  );
  return published
    .sort((a, b) => {
      if (a.publish_sequence != null && b.publish_sequence != null) {
        return a.publish_sequence - b.publish_sequence;
      }
      if (a.publish_sequence != null) return -1;
      if (b.publish_sequence != null) return 1;
      return a.name.localeCompare(b.name);
    })
    .map((e, idx) => ({
      ...e,
      publish_sequence: e.publish_sequence ?? (idx + 1),
    }));
}

/**
 * Fetch teams from Supabase `teams` table.
 */
export async function fetchTeams(): Promise<Team[]> {
  if (!isSupabaseConfigured()) return INITIAL_SEED_TEAMS;

  try {
    let supabaseClient = createClient();

    let data: any = null;
    let error: any = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await supabaseClient
          .from("teams")
          .select("id, name, code, team_index, color_hex, logo_symbol, logo_url, zone, participating_zones, zone_points, total_points, created_at, published_score");
        if (!res.error && res.data && res.data.length > 0) {
          data = res.data;
          error = null;
          break;
        }
        error = res.error;
        const errMsg = String(res.error?.message || "").toLowerCase();
        if (errMsg.includes("future") || errMsg.includes("jwt") || res.error?.code === "PGRST303") {
          supabaseClient = createPublicAnonClient();
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
      } catch (err: any) {
        error = err;
        const errMsg = String(err?.message || "").toLowerCase();
        if (errMsg.includes("future") || errMsg.includes("jwt")) {
          supabaseClient = createPublicAnonClient();
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
      }
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 250 * Math.pow(2, attempt)));
      }
    }

    if (error || !data || data.length === 0) {
      if (cachedTeams.length > 0) return cachedTeams;
      return INITIAL_SEED_TEAMS;
    }

    const mappedTeams = data.map((t: any) => {
      let pZones: any[] = [];
      if (Array.isArray(t.participating_zones)) {
        pZones = t.participating_zones;
      } else if (typeof t.participating_zones === "string") {
        try {
          pZones = JSON.parse(t.participating_zones);
        } catch {
          pZones = t.participating_zones.replace(/[{}]/g, "").split(",").map((s: string) => s.trim());
        }
      }

      let zPoints = { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0, GENERAL: 0 };
      if (typeof t.zone_points === "object" && t.zone_points !== null) {
        zPoints = {
          HI_ZONE_CAMPUS: Number(t.zone_points.HI_ZONE_CAMPUS) || 0,
          HI_ZONE_INTER: Number(t.zone_points.HI_ZONE_INTER) || 0,
          D_ZONE: Number(t.zone_points.D_ZONE) || 0,
          P_ZONE: Number(t.zone_points.P_ZONE) || 0,
          GENERAL: Number(t.zone_points.GENERAL) || 0,
        };
      }

      return {
        id: String(t.id),
        name: t.name || "",
        code: t.code || "",
        houseCode: t.house_code || t.code || "",
        passcode: t.passcode || "",
        team_index: Number(t.team_index) || 1,
        color_hex: t.color_hex || getTeamThemeColor(t.name),
        logo_symbol: t.logo_symbol || t.code || "TEAM",
        zone: t.zone || "",
        participating_zones: pZones,
        zone_points: zPoints,
        total_points: Number(t.total_points) || 0,
        published_score: typeof t.published_score === "number" ? t.published_score : Number(t.total_points) || 0,
        gold_count: Number(t.gold_count) || 0,
        silver_count: Number(t.silver_count) || 0,
        bronze_count: Number(t.bronze_count) || 0,
      };
    });

    if (mappedTeams.length > 0) {
      cachedTeams = mappedTeams;
    }
    return mappedTeams;
  } catch (err) {
    if (cachedTeams.length > 0) {
      console.warn("[fetchTeams] Error fetching teams, returning cached teams:", err);
      return cachedTeams;
    }
    console.error("Error fetching teams from Supabase:", err);
    return INITIAL_SEED_TEAMS;
  }
}

/**
 * Fetch events from Supabase `events` table with dynamic enrolled candidate count.
 */
export async function fetchEvents(): Promise<CompetitionEvent[]> {
  if (!isSupabaseConfigured()) {
    const regs = INITIAL_SEED_REGISTRATIONS;
    const countsMap = new Map<string, number>();
    regs.forEach((r) => {
      if (r.event_id) countsMap.set(r.event_id, (countsMap.get(r.event_id) || 0) + 1);
    });

    return INITIAL_SEED_EVENTS.map((e) => ({
      ...e,
      enrolled_count: countsMap.get(e.id) ?? e.enrolled_count ?? 0,
    }));
  }

  try {
    let supabase = createClient();
    let eventsRes: any = null;
    let candsRes: any = null;
    let settingsRes: any = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const [eRes, cRes, sRes] = await Promise.all([
          supabase.from("events").select("id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, created_at, publication_status, is_group_event, group_size, event_type, participant_count, max_per_team, publish_sequence"),
          supabase.from("event_candidates").select("event_id"),
          supabase
            .from("system_settings")
            .select("setting_key, setting_value")
            .or("setting_key.ilike.judge_status_%,setting_key.ilike.locked_judges_%,setting_key.ilike.event_schedule_%,setting_key.ilike.attendance_%,setting_key.ilike.event_announced_%"),
        ]);

        if (!eRes.error && eRes.data && eRes.data.length > 0) {
          eventsRes = eRes;
          candsRes = cRes;
          settingsRes = sRes;
          break;
        }

        const errMsg = String(eRes.error?.message || "").toLowerCase();
        if (errMsg.includes("future") || errMsg.includes("jwt") || eRes.error?.code === "PGRST303") {
          supabase = createPublicAnonClient();
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
      } catch (err: any) {
        const errMsg = String(err?.message || "").toLowerCase();
        if (errMsg.includes("future") || errMsg.includes("jwt")) {
          supabase = createPublicAnonClient();
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
      }

      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 250 * Math.pow(2, attempt)));
      }
    }

    if (!eventsRes || eventsRes.error || !eventsRes.data || eventsRes.data.length === 0) {
      if (cachedEvents.length > 0) return cachedEvents;
      return INITIAL_SEED_EVENTS;
    }

    const settingsMap = new Map<string, any>();
    if (settingsRes.data) {
      settingsRes.data.forEach((s: any) => {
        try {
          settingsMap.set(s.setting_key, JSON.parse(s.setting_value));
        } catch {}
      });
    }

    const countsMap = new Map<string, number>();
    if (candsRes.data) {
      candsRes.data.forEach((c: any) => {
        if (c.event_id) {
          countsMap.set(c.event_id, (countsMap.get(c.event_id) || 0) + 1);
        }
      });
    }

    const mappedEvents = eventsRes.data.map((e: any) => {
      const realTimeCount = countsMap.get(e.id) ?? Number(e.enrolled_count) ?? 0;
      const persistedStatus = settingsMap.get(`judge_status_${e.id}`);
      const persistedLocks = settingsMap.get(`locked_judges_${e.id}`);
      const persistedSchedule = settingsMap.get(`event_schedule_${e.id}`);
      const persistedAttendance =
        settingsMap.get(`attendance_finalized_${e.id}`) ||
        settingsMap.get(`attendance_locked_${e.id}`);
      const persistedAnnounced = settingsMap.get(`event_announced_${e.id}`);

      const jStatus = {
        ...(e.judge_status && typeof e.judge_status === "object" ? e.judge_status : {}),
        ...(persistedStatus && typeof persistedStatus === "object" ? persistedStatus : {}),
      };

      let lockedList: any[] = [];
      if (Array.isArray(e.locked_judges)) {
        lockedList = e.locked_judges;
      } else if (typeof e.locked_judges === "string" && e.locked_judges.trim()) {
        try {
          const parsed = JSON.parse(e.locked_judges);
          if (Array.isArray(parsed)) lockedList = parsed;
        } catch {}
      }

      const locks = Array.from(new Set([
        ...lockedList,
        ...(Array.isArray(persistedLocks) ? persistedLocks : []),
      ]));

      const parsedNum = Number(e.max_judges);
      const effectiveMaxJudges = Math.max(1, Math.min(3, parsedNum || 1));

      const startTime = e.start_time || persistedSchedule?.start_time || e.scheduled_time || null;
      const endTime = e.end_time || persistedSchedule?.end_time || null;
      const venueName = e.venue_name || persistedSchedule?.venue_name || e.venue || "";

      return {
        id: e.id,
        name: e.name,
        category: e.category,
        bucket: e.bucket,
        venue: venueName || e.venue || "",
        venue_name: venueName || e.venue || "",
        scheduled_time: startTime || e.scheduled_time,
        start_time: startTime,
        end_time: endTime,
        max_judges: effectiveMaxJudges,
        status: e.status,
        enrolled_count: realTimeCount,
        event_type: e.event_type || "Individual",
        is_group_event: e.is_group_event ?? (e.event_type === "Group"),
        participant_count: e.participant_count || (e.event_type === "Group" ? Number(e.group_size) || 2 : 1),
        group_size: Number(e.group_size) || (e.event_type === "Group" ? 4 : 1),
        max_per_team: Number(e.max_per_team) || (e.event_type === "Group" ? 1 : (e.category === "Off-Stage" ? 3 : 2)),
        max_participants: e.event_type === "Group"
          ? (Number(e.group_size) || 2) * (Number(e.max_per_team) || 1)
          : (Number(e.max_per_team) || (e.category === "Off-Stage" ? 3 : 2)),
        publish_sequence: typeof e.publish_sequence === "number" ? e.publish_sequence : typeof e.publish_sequence === "string" ? parseInt(e.publish_sequence, 10) : undefined,
        publication_status: e.publication_status,
        locked_judges: locks,
        judge_status: jStatus,
        j1_remarks: e.j1_remarks || jStatus["1"]?.remarks || null,
        j2_remarks: e.j2_remarks || jStatus["2"]?.remarks || null,
        j3_remarks: e.j3_remarks || jStatus["3"]?.remarks || null,
        judge_1_remarks: e.judge_1_remarks || e.j1_remarks || jStatus["1"]?.remarks || null,
        judge_2_remarks: e.judge_2_remarks || e.j2_remarks || jStatus["2"]?.remarks || null,
        judge_3_remarks: e.judge_3_remarks || e.j3_remarks || jStatus["3"]?.remarks || null,
        attendance_finalized: Boolean(e.attendance_finalized || persistedAttendance?.finalized),
        attendance_finalized_at:
          e.attendance_finalized_at ||
          persistedAttendance?.finalized_at ||
          null,
        is_announced: Boolean(e.is_announced || persistedAnnounced?.is_announced),
        announced_at:
          e.announced_at ||
          persistedAnnounced?.announced_at ||
          null,
      };
    });

    if (mappedEvents.length > 0) {
      cachedEvents = mappedEvents;
    }
    return mappedEvents;
  } catch (err) {
    if (cachedEvents.length > 0) {
      console.warn("[fetchEvents] Error fetching events, returning cached events:", err);
      return cachedEvents;
    }
    console.error("Error fetching events from Supabase:", err);
    return INITIAL_SEED_EVENTS;
  }
}

/**
 * Fetch candidates from Supabase or derive from registrations.
 */
export async function fetchCandidates(): Promise<Candidate[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase.from("candidates").select(CANDIDATES_PUBLIC_SELECT);
      if (!error && data && data.length > 0) {
        const mappedCandidates = data.map((c: any) => ({
          id: String(c.id),
          chest_number: c.chest_no || c.chest_number || `COG4011`,
          name: c.name,
          team_id: c.team_id || `team-${(c.team_name || "").toLowerCase()}`,
          team_name: c.team_name || "House",
          team_color: c.team_color || getTeamThemeColor(c.team_name),
          class_grade: c.class_grade || undefined,
          qr_hash: c.qr_hash || `qr_hash_${c.id}`,
          total_points: c.total_points || 0,
          section: (c.zone || c.section || "Hizone") as "Hizone" | "Pzone" | "Dzone",
          place: c.place || undefined,
          bio: c.bio || undefined,
          instagram_url: c.instagram_url || undefined,
          linkedin_url: c.linkedin_url || undefined,
          portfolio_url: c.portfolio_url || undefined,
          github_url: c.github_url || undefined,
          twitter_url: c.twitter_url || undefined,
        }));
        if (mappedCandidates.length > 0) {
          cachedCandidates = mappedCandidates;
        }
        return mappedCandidates;
      }
    } catch (err) {
      if (cachedCandidates.length > 0) {
        console.warn("[fetchCandidates] Error fetching candidates, returning cached candidates:", err);
        return cachedCandidates;
      }
      console.error("Error fetching candidates from Supabase:", err);
    }
  }

  // Fallback: derive from registrations
  const registrations = await fetchRegistrations();
  if (registrations.length === 0 && cachedCandidates.length > 0) {
    return cachedCandidates;
  }
  const candidatesMap = new Map<string, Candidate>();

  registrations.forEach((r, idx) => {
    if (!candidatesMap.has(r.candidate_id)) {
      candidatesMap.set(r.candidate_id, {
        id: r.candidate_id,
        chest_number: r.chest_number || `COG40${idx + 1}1`,
        name: r.candidate_name,
        team_id: `team-${r.team_name.toLowerCase()}`,
        team_name: r.team_name,
        team_color: r.team_color,
        class_grade: undefined,
        qr_hash: `qr_hash_${r.candidate_id}`,
        total_points: r.points_awarded || 0,
        section: r.section || "Hizone",
      });
    }
  });

  const derivedCandidates = Array.from(candidatesMap.values());
  if (derivedCandidates.length > 0) {
    cachedCandidates = derivedCandidates;
  }
  return derivedCandidates;
}

/**
 * Insert a new base candidate profile into Supabase `candidates` table.
 * 
 * SCHEMA NOTE: Remember to manually add a 'place' column (Type: text, nullable)
 * to the 'candidates' table in your Supabase dashboard if it doesn't exist yet.
 */
export async function insertCandidate(cand: {
  id?: string;
  name: string;
  chest_number: string;
  team_name: string;
  team_color?: string;
  class_grade?: string;
  section?: "Hizone" | "Pzone" | "Dzone";
  place?: string;
}): Promise<Candidate> {
  const formattedName = cand.name.trim().toUpperCase();
  const formattedPlace = cand.place && cand.place.trim() ? cand.place.trim().toUpperCase() : undefined;

  const generatedId =
    cand.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cand.id)
      ? cand.id
      : typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `cand-${Date.now()}`;

  const newCand: Candidate = {
    id: generatedId,
    chest_number: cand.chest_number,
    name: formattedName,
    team_id: `team-${cand.team_name.toLowerCase()}`,
    team_name: cand.team_name,
    team_color: cand.team_color || getTeamThemeColor(cand.team_name),
    class_grade: cand.class_grade || undefined,
    qr_hash: `qr_hash_${generatedId}`,
    total_points: 0,
    section: cand.section || "Hizone",
    place: formattedPlace,
  };

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const payload: Record<string, any> = {
        name: formattedName,
        chest_no: cand.chest_number,
        team_name: cand.team_name,
        team_color: cand.team_color || getTeamThemeColor(cand.team_name),
        class_grade: cand.class_grade || null,
        zone: cand.section || "Hizone",
        place: formattedPlace || null,
      };

      // Only pass id in payload if it is a valid UUID
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(generatedId)) {
        payload.id = generatedId;
      }

      const { data, error } = await supabase
        .from("candidates")
        .insert([payload])
        .select(CANDIDATES_PUBLIC_SELECT);

      if (error) {
        console.error(
          "[Supabase Insert Error]:",
          error.message,
          error.details,
          error.hint,
          error.code
        );
      } else if (data && data[0]) {
        if (data[0].id) newCand.id = String(data[0].id);
        if (data[0].chest_no || data[0].chest_number) {
          newCand.chest_number = String(data[0].chest_no || data[0].chest_number);
        }
      }
    } catch (err: any) {
      console.error(
        "[Supabase Insert Exception]:",
        err?.message || err?.details || err
      );
    }
  }

  return newCand;
}

/**
 * Delete a candidate profile and all their event assignments from Supabase.
 */
export async function deleteCandidate(candidateId: string, chestNumber?: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    let query1 = supabase.from("event_candidates").delete();
    if (chestNumber && candidateId) {
      query1 = query1.or(`candidate_id.eq.${candidateId},chest_number.eq.${chestNumber}`);
    } else if (chestNumber) {
      query1 = query1.eq("chest_number", chestNumber);
    } else {
      query1 = query1.eq("candidate_id", candidateId);
    }

    const { error: err1 } = await query1;
    if (err1) {
      console.error(
        "[Supabase Delete Error (event_candidates)]:",
        err1.message,
        err1.details,
        err1.hint,
        err1.code
      );
    }

    let query2 = supabase.from("candidates").delete();
    if (chestNumber && candidateId) {
      query2 = query2.or(`id.eq.${candidateId},chest_no.eq.${chestNumber},chest_number.eq.${chestNumber}`);
    } else if (chestNumber) {
      query2 = query2.or(`chest_no.eq.${chestNumber},chest_number.eq.${chestNumber}`);
    } else {
      query2 = query2.eq("id", candidateId);
    }

    const { error: err2 } = await query2;
    if (err2) {
      console.error(
        "[Supabase Delete Error (candidates)]:",
        err2.message,
        err2.details,
        err2.hint,
        err2.code
      );
    }
    return true;
  } catch (err: any) {
    console.error("Error deleting candidate:", err?.message || err);
    return false;
  }
}

/**
 * Update candidate profile and sync across candidates and event_candidates tables.
 */
export async function updateCandidate(
  _candidateId?: string,
  _chestNumber?: string,
  _updates?: any
): Promise<boolean> {
  console.warn(
    "[updateCandidate] Client-side candidate profile writes are retired. All candidate registration data is managed externally."
  );
  return false;
}

/**
 * Fetch certificates from Supabase or derive from winner registrations.
 */
export async function fetchCertificates(): Promise<Certificate[]> {
  const registrations = await fetchRegistrations();
  const events = await fetchEvents();
  const eventMap = new Map(events.map((e) => [e.id, e]));

  const winners = registrations.filter((r) => r.rank && r.rank <= 3);
  return winners.map((w, idx) => {
    const evt = eventMap.get(w.event_id);
    return {
      id: `cert-${idx + 1}`,
      candidate_id: w.candidate_id,
      candidate_name: w.candidate_name,
      chest_number: w.chest_number || "COG4011",
      team_name: w.team_name,
      event_id: w.event_id,
      event_name: evt?.name || "Art Competition",
      category: evt?.category || "Fine Arts",
      certificate_type: w.rank === 1 ? "first_place" : w.rank === 2 ? "second_place" : "third_place",
      certificate_number: `CERT-2026-00${idx + 1}`,
      issued_at: new Date().toISOString(),
    };
  });
}

/**
 * Fetch prize claims strictly from Supabase `prize_claims` table.
 * Force Clean: Returns an absolute empty array `[]` if the database table is empty.
 * Absolutely no mock fallbacks, synthetic candidates, or derived arrays.
 */
export async function fetchPrizeClaims(): Promise<PrizeClaim[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("prize_claims")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error || !data || data.length === 0) {
      return [];
    }

    return data.map((item: any) => ({
      id: String(item.id),
      candidate_id: item.candidate_id || item.id,
      candidate_name: item.candidate_name || "Candidate",
      chest_number: item.chest_number || "",
      team_name: item.team_name || "Team",
      team_color: item.team_color || getTeamThemeColor(item.team_name),
      total_points: Number(item.total_points) || 0,
      prize_tier: item.prize_tier || "3rd Place Award (15+ Pts)",
      status: (item.status as "Pending" | "Achieved" | "Claimed") || "Pending",
      updated_at: item.updated_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error fetching prize claims from Supabase:", err);
    return [];
  }
}

/**
 * Force Clean: Completely purge/delete all prize claims from Supabase `prize_claims` table.
 * Ensures a 100% clean slate for production.
 */
export async function truncatePrizeClaims(): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("prize_claims")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");

    if (error) {
      console.warn("Direct delete on prize_claims failed, attempting reset_prize_claims RPC:", error);
      const { error: rpcErr } = await supabase.rpc("reset_prize_claims");
      if (rpcErr) {
        console.error("Failed to reset prize_claims via RPC:", rpcErr);
        return false;
      }
    }
    return true;
  } catch (err) {
    console.error("Error truncating prize claims:", err);
    return false;
  }
}

/**
 * Insert or update a prize claim record in Supabase `prize_claims` table.
 */
export async function insertPrizeClaim(claim: Partial<PrizeClaim>): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const validId = toUUID(claim.id);

    const payload: Record<string, any> = {
      id: validId,
      candidate_id: claim.candidate_id || "",
      candidate_name: claim.candidate_name || "Candidate",
      chest_number: claim.chest_number || "",
      team_name: claim.team_name || "Team",
      team_color: claim.team_color || getTeamThemeColor(claim.team_name),
      total_points: Number(claim.total_points) || 0,
      prize_tier: claim.prize_tier || "3rd Place Award (15+ Pts)",
      status: claim.status || "Pending",
      updated_at: claim.updated_at || new Date().toISOString(),
    };

    const { error } = await supabase.from("prize_claims").upsert([payload]);

    if (error) {
      // Retry without explicit id so Postgres gen_random_uuid() can auto-assign
      delete payload.id;
      const { error: retryErr } = await supabase.from("prize_claims").insert([payload]);

      if (retryErr) {
        const errorDetails = retryErr.message || retryErr.details || retryErr.hint || retryErr.code || JSON.stringify(retryErr, null, 2);
        console.error("Failed to insert prize claim into Supabase:", errorDetails, {
          message: retryErr.message,
          details: retryErr.details,
          hint: retryErr.hint,
          code: retryErr.code,
        });
        return false;
      }
    }
    return true;
  } catch (err: any) {
    console.error("Error inserting prize claim into Supabase:", err?.message || err);
    return false;
  }
}

/**
 * Delete prize claims for candidates of a specific event from Supabase `prize_claims` table.
 */
export async function deletePrizeClaimsByEvent(eventId: string, candidateIds?: string[]): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    if (candidateIds && candidateIds.length > 0) {
      const { error } = await supabase
        .from("prize_claims")
        .delete()
        .in("candidate_id", candidateIds);

      if (error) {
        console.error("Failed to delete prize claims by candidate IDs:", error);
      }
    } else {
      // Fetch candidates for this event first
      const { data: candidates } = await supabase
        .from("event_candidates")
        .select("candidate_id")
        .eq("event_id", eventId);

      if (candidates && candidates.length > 0) {
        const ids = (candidates as any[]).map((c) => c.candidate_id).filter(Boolean);
        if (ids.length > 0) {
          await supabase.from("prize_claims").delete().in("candidate_id", ids);
        }
      }
    }
    return true;
  } catch (err: any) {
    console.error("Error deleting prize claims by event:", err);
    return false;
  }
}

/**
 * Insert a new registration into Supabase `event_candidates` table.
 */
export async function insertRegistration(reg: EventCandidate): Promise<{ success: boolean; data?: EventCandidate; error?: string }> {
  if (!isSupabaseConfigured()) return { success: true, data: reg };

  try {
    const supabase = createClient();
    
    // Check if reg.id is a valid UUID
    const isUuid = reg.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reg.id);
    const generatedId = isUuid
      ? reg.id
      : (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : undefined);

    const generatedCandId = reg.candidate_id
      ? String(reg.candidate_id)
      : (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `cand-${Date.now()}`);

    // Strict pre-check: prevent duplicate event assignments for the same candidate
    let checkQuery = supabase
      .from("event_candidates")
      .select("id")
      .eq("event_id", reg.event_id);

    if (reg.chest_number && reg.chest_number !== "COG4011") {
      checkQuery = checkQuery.eq("chest_number", reg.chest_number);
    } else if (generatedCandId) {
      checkQuery = checkQuery.eq("candidate_id", generatedCandId);
    } else {
      checkQuery = checkQuery.eq("candidate_name", reg.candidate_name).ilike("team_name", reg.team_name);
    }

    const { data: existingRows } = await checkQuery;
    if (existingRows && existingRows.length > 0) {
      console.warn(`[insertRegistration] Skip duplicate insert for candidate "${reg.candidate_name}" in event "${reg.event_id}".`);
      return {
        success: true,
        data: {
          ...reg,
          id: String(existingRows[0].id),
        },
      };
    }

    // Generate or reuse team secret_code if not provided
    let secretCode = reg.secret_code ? String(reg.secret_code).replace(/^Code\s*/i, "").trim() : undefined;
    if (!secretCode) {
      secretCode = await getOrAssignSecretCode(supabase, reg.event_id, reg.team_name, reg.secret_code);
    }
    if (secretCode) {
      secretCode = secretCode.replace(/^Code\s*/i, "").trim();
    }

    const payload: Record<string, any> = {
      event_id: reg.event_id,
      candidate_id: generatedCandId,
      candidate_name: reg.candidate_name,
      team_name: reg.team_name,
      team_color: reg.team_color || getTeamThemeColor(reg.team_name),
      checkin_status: reg.checkin_status || "pending",
      checked_in_at: reg.checked_in_at || null,
      rank: reg.rank || null,
      points_awarded: reg.points_awarded || 0,
      avg_score: reg.avg_score || null,
      chest_number: reg.chest_number || "COG4011",
      section: reg.section || "Hizone",
      secret_code: secretCode || null,
    };

    if (generatedId) {
      payload.id = generatedId;
    }

    // Explicitly omit registration_no to match updated schema
    delete payload.registration_no;

    let { data, error } = await supabase
      .from("event_candidates")
      .insert([payload])
      .select(EVENT_CANDIDATES_PUBLIC_SELECT)
      .single();

    if (error && (error.message?.includes("secret_code") || error.details?.includes("secret_code") || error.code === "PGRST204")) {
      console.warn("[insertRegistration]: Retrying insert without secret_code due to missing DB column / schema cache.");
      delete payload.secret_code;
      const retryRes = await supabase
        .from("event_candidates")
        .insert([payload])
        .select(EVENT_CANDIDATES_PUBLIC_SELECT)
        .single();
      data = retryRes.data;
      error = retryRes.error;
    }

    if (error) {
      const errorDetails = error.message || error.details || error.hint || error.code || JSON.stringify(error, null, 2);
      console.error("Supabase insert error:", errorDetails, {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code,
      });
      return {
        success: false,
        error: `Supabase insert error: ${error.message || errorDetails}`,
      };
    }

    if (data) {
      return {
        success: true,
        data: {
          ...reg,
          id: String(data.id),
        },
      };
    }
  } catch (err: any) {
    const errMessage = err?.message || JSON.stringify(err);
    console.error("Failed to insert registration into Supabase:", errMessage, err);
    return {
      success: false,
      error: `Exception inserting registration: ${errMessage}`,
    };
  }

  return {
    success: false,
    error: "Unknown error during registration insert",
  };
}

/**
 * Delete a registration from Supabase `event_candidates` table.
 */
export async function deleteRegistration(id: string, chestNumber?: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    let error: any = null;

    const isIntegerId = /^\d+$/.test(String(id));
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id));

    if (isIntegerId) {
      const { error: err } = await supabase
        .from("event_candidates")
        .delete()
        .eq("id", Number(id));
      error = err;
    } else if (isUuid) {
      const { error: err } = await supabase
        .from("event_candidates")
        .delete()
        .eq("id", String(id));
      error = err;
    } else if (chestNumber) {
      const { error: err } = await supabase
        .from("event_candidates")
        .delete()
        .eq("chest_number", chestNumber);
      error = err;
    } else {
      const { error: err } = await supabase
        .from("event_candidates")
        .delete()
        .eq("id", String(id));
      error = err;
    }

    if (error && chestNumber) {
      const { error: fallbackErr } = await supabase
        .from("event_candidates")
        .delete()
        .eq("chest_number", chestNumber);
      if (!fallbackErr) return true;
    }

    if (error) {
      const errorMsg =
        error.message || error.details || error.hint || error.code || JSON.stringify(error, null, 2);
      console.error("Supabase delete error:", errorMsg, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return false;
    }
    return true;
  } catch (err: any) {
    const errMessage = err?.message || JSON.stringify(err);
    console.error("Failed to delete registration from Supabase:", errMessage, err);
    return false;
  }
}

/**
 * Update event status in Supabase.
 */
export async function updateEventStatus(eventId: string, status: 'pending' | 'live' | 'completed'): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("events")
      .update({ status })
      .eq("id", eventId);

    if (error) {
      console.error("Failed to update event status:", error);
      return false;
    }

    try {
      const syncChannel = supabase.channel("cognizium-status-broadcast");
      await syncChannel.subscribe();
      await syncChannel.send({
        type: "broadcast",
        event: "event_status_changed",
        payload: {
          id: eventId,
          eventId,
          status,
        },
      });
      supabase.removeChannel(syncChannel);
    } catch {}

    return true;
  } catch (err) {
    console.error("Error updating event status:", err);
    return false;
  }
}

/**
 * Update checkin status for candidate in Supabase.
 */
export async function updateCheckinStatus(
  candidateId: string,
  eventId: string,
  status: 'checked_in' | 'pending' | 'absent' = 'checked_in',
  registrationId?: string,
  assignedCodeLetter?: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  // 1. Primary path: Server Action using Service Role Key (bypasses RLS and client clock skew)
  try {
    const sActionRes = await updateCheckinStatusServerAction(
      candidateId,
      eventId,
      status,
      registrationId,
      assignedCodeLetter
    );
    if (sActionRes.success) {
      return true;
    }
    console.warn("[updateCheckinStatus] Server Action warning, attempting direct client fallback:", sActionRes.error);
  } catch (saErr: any) {
    console.warn("[updateCheckinStatus] Server Action call error, attempting direct client fallback:", saErr?.message || saErr);
  }

  // 2. Resilient Client Fallback with clock skew recovery
  try {
    let supabase = createClient();

    // Query candidate details to check existing team_name and secret_code
    let query = supabase
      .from("event_candidates")
      .select(EVENT_CANDIDATES_PUBLIC_SELECT)
      .eq("event_id", eventId);

    if (registrationId) {
      query = query.eq("id", registrationId);
    } else {
      query = query.eq("candidate_id", candidateId);
    }

    let { data: currentReg, error: fetchErr } = await query.maybeSingle();

    if (fetchErr) {
      const errMsg = String(fetchErr?.message || "").toLowerCase();
      if (errMsg.includes("future") || errMsg.includes("jwt") || fetchErr?.code === "PGRST303") {
        supabase = createPublicAnonClient();
        const retryRes = await query.maybeSingle();
        currentReg = retryRes.data;
      }
    }

    let secretCode = assignedCodeLetter && assignedCodeLetter.trim()
      ? assignedCodeLetter.replace(/^Code\s*/i, "").trim().toUpperCase()
      : currentReg?.secret_code
      ? String(currentReg.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase()
      : undefined;

    // Only fallback to getOrAssignSecretCode if no letter was provided from client or record
    if (status === "checked_in" && currentReg && !secretCode) {
      secretCode = await getOrAssignSecretCode(supabase, eventId, currentReg.team_name, currentReg.secret_code);
    }
    if (secretCode) {
      secretCode = secretCode.replace(/^Code\s*/i, "").trim().toUpperCase();
    }

    const checkinTime = new Date().toISOString();
    const updatePayload: Record<string, any> = {
      checkin_status: status,
      checked_in_at: status === "checked_in" ? checkinTime : null,
    };
    if (status === "checked_in") {
      if (secretCode) {
        updatePayload.secret_code = secretCode;
      }
    } else {
      updatePayload.secret_code = null;
    }

    let updateQuery = supabase
      .from("event_candidates")
      .update(updatePayload)
      .eq("event_id", eventId);

    if (registrationId) {
      updateQuery = updateQuery.eq("id", registrationId);
    } else {
      updateQuery = updateQuery.eq("candidate_id", candidateId);
    }

    let { error } = await updateQuery;

    // Retry with pure unauthenticated client if clock skew occurred
    if (error) {
      const errMsg = String(error?.message || "").toLowerCase();
      if (errMsg.includes("future") || errMsg.includes("jwt") || error?.code === "PGRST303") {
        const anonClient = createPublicAnonClient();
        let retryUpdate = anonClient
          .from("event_candidates")
          .update(updatePayload)
          .eq("event_id", eventId);
        if (registrationId) {
          retryUpdate = retryUpdate.eq("id", registrationId);
        } else {
          retryUpdate = retryUpdate.eq("candidate_id", candidateId);
        }
        const retryRes = await retryUpdate;
        error = retryRes.error;
      }
    }

    if (error) {
      const formattedError =
        error?.message ||
        error?.details ||
        error?.hint ||
        (typeof error === "object" ? JSON.stringify(error) : String(error));
      console.error("Failed to update checkin status:", formattedError);
      return false;
    }

    // If Group Event, ensure teammates in the same sub-group chunk share the same secret_code
    if (status === "checked_in" && currentReg?.team_name && secretCode) {
      try {
        const { data: evt } = await supabase
          .from("events")
          .select("event_type, is_group_event, group_size")
          .eq("id", eventId)
          .maybeSingle();

        if (evt?.event_type === "Group" || evt?.is_group_event === true) {
          const groupSize = evt.group_size != null ? Math.max(1, Number(evt.group_size)) : 2;
          const { data: teamRegs } = await supabase
            .from("event_candidates")
            .select("id, created_at")
            .eq("event_id", eventId)
            .ilike("team_name", currentReg.team_name.trim())
            .order("created_at", { ascending: true });

          if (teamRegs && teamRegs.length > 0) {
            const currentIdx = teamRegs.findIndex((r: any) => r.id === currentReg.id);
            if (currentIdx !== -1) {
              const subGroupIdx = Math.floor(currentIdx / groupSize);
              const subGroupMemberIds = teamRegs
                .slice(subGroupIdx * groupSize, (subGroupIdx + 1) * groupSize)
                .map((r: any) => r.id);

              await supabase
                .from("event_candidates")
                .update({ secret_code: secretCode })
                .in("id", subGroupMemberIds);
            }
          }
        }
      } catch (_) {}
    }

    // Broadcast check-in notification for immediate cross-panel synchronization
    try {
      const broadcastChannel = supabase.channel(`event-checkin-sync-${eventId}`);
      await broadcastChannel.send({
        type: "broadcast",
        event: "candidate_checked_in",
        payload: {
          eventId,
          candidateId,
          registrationId,
          status,
          secret_code: secretCode,
          checked_in_at: checkinTime,
        },
      });
      supabase.removeChannel(broadcastChannel);
    } catch (_) {}

    return true;
  } catch (err: any) {
    const formatted = err?.message || (typeof err === "object" ? JSON.stringify(err) : String(err));
    console.error("Error updating checkin status:", formatted);
    return false;
  }
}

/**
 * Batch update check-in status and assigned code letter for all candidates in a group.
 */
export async function batchUpdateGroupCheckinStatus(
  eventId: string,
  registrationIds: string[],
  assignedCodeLetter: string,
  candidateIds?: string[]
): Promise<boolean> {
  if (!isSupabaseConfigured() || (!registrationIds?.length && !candidateIds?.length)) return true;

  // 1. Primary path: Server Action using Service Role Key
  try {
    const sActionRes = await batchUpdateGroupCheckinStatusServerAction(
      eventId,
      registrationIds,
      assignedCodeLetter,
      candidateIds
    );
    if (sActionRes.success) {
      return true;
    }
    console.warn("[batchUpdateGroupCheckinStatus] Server action warning, trying fallback:", sActionRes.error);
  } catch (saErr: any) {
    console.warn("[batchUpdateGroupCheckinStatus] Server action call error, trying fallback:", saErr?.message || saErr);
  }

  // 2. Direct client fallback
  try {
    let supabase = createClient();
    const cleanCode = (assignedCodeLetter || "").replace(/^Code\s*/i, "").trim().toUpperCase();
    const checkinTime = new Date().toISOString();

    let query = supabase
      .from("event_candidates")
      .update({
        checkin_status: "checked_in",
        checked_in_at: checkinTime,
        secret_code: cleanCode,
      })
      .eq("event_id", eventId);

    if (registrationIds && registrationIds.length > 0 && candidateIds && candidateIds.length > 0) {
      query = query.or(`id.in.(${registrationIds.join(",")}),candidate_id.in.(${candidateIds.join(",")})`);
    } else if (registrationIds && registrationIds.length > 0) {
      query = query.in("id", registrationIds);
    } else if (candidateIds && candidateIds.length > 0) {
      query = query.in("candidate_id", candidateIds);
    }

    let { error } = await query;

    if (error) {
      const errMsg = String(error?.message || "").toLowerCase();
      if (errMsg.includes("future") || errMsg.includes("jwt") || error?.code === "PGRST303") {
        supabase = createPublicAnonClient();
        let retryQuery = supabase
          .from("event_candidates")
          .update({
            checkin_status: "checked_in",
            checked_in_at: checkinTime,
            secret_code: cleanCode,
          })
          .eq("event_id", eventId);

        if (registrationIds && registrationIds.length > 0 && candidateIds && candidateIds.length > 0) {
          retryQuery = retryQuery.or(`id.in.(${registrationIds.join(",")}),candidate_id.in.(${candidateIds.join(",")})`);
        } else if (registrationIds && registrationIds.length > 0) {
          retryQuery = retryQuery.in("id", registrationIds);
        } else if (candidateIds && candidateIds.length > 0) {
          retryQuery = retryQuery.in("candidate_id", candidateIds);
        }

        const retryRes = await retryQuery;
        error = retryRes.error;
      }
    }

    if (error) {
      console.error("Failed to batch update group checkin status:", error);
      return false;
    }

    // Broadcast update
    try {
      const channel = supabase.channel(`event-checkin-sync-${eventId}`);
      await channel.send({
        type: "broadcast",
        event: "group_checked_in",
        payload: {
          eventId,
          registrationIds,
          candidateIds: candidateIds || [],
          status: "checked_in",
          checked_in_at: checkinTime,
          secret_code: cleanCode,
        },
      });
      supabase.removeChannel(channel);
    } catch (_) {}

    return true;
  } catch (err) {
    console.error("Error in batchUpdateGroupCheckinStatus fallback:", err);
    return false;
  }
}


/**
 * Finalizes attendance for an event.
 * Automatically marks all unverified / pending candidates with status 'ABSENT',
 * zeroes their scores, and stores the attendance lock in system_settings.
 */
export async function finalizeEventAttendance(
  eventId: string,
  absentCandidateIds: string[] = []
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  // 1. Primary path: Server Action using Service Role Key (bypasses RLS and client clock skew)
  try {
    const sActionRes = await finalizeEventAttendanceServerAction(eventId, absentCandidateIds);
    if (sActionRes.success) {
      return true;
    }
    console.warn("[finalizeEventAttendance] Server Action warning, attempting direct client fallback:", sActionRes.error);
  } catch (saErr: any) {
    console.warn("[finalizeEventAttendance] Server Action call error, attempting direct client fallback:", saErr?.message || saErr);
  }

  // 2. Direct client fallback
  try {
    const supabase = createClient();
    const now = new Date().toISOString();

    const absentPayload: Record<string, any> = {
      status: "ABSENT",
      raw_judge_score: 0,
      marks_out_of_100: 0,
      avg_score: 0,
      points_awarded: 0,
      grade: null,
      grade_points: 0,
      position_points: 0,
      total_calculated_points: 0,
    };

    // 1. Mark all candidates for this event who are not checked_in as ABSENT
    await supabase
      .from("event_candidates")
      .update(absentPayload)
      .eq("event_id", eventId)
      .neq("checkin_status", "checked_in");

    // Also explicitly target by candidate_id and row id if provided
    if (absentCandidateIds && absentCandidateIds.length > 0) {
      await supabase
        .from("event_candidates")
        .update(absentPayload)
        .eq("event_id", eventId)
        .in("candidate_id", absentCandidateIds);

      await supabase
        .from("event_candidates")
        .update(absentPayload)
        .eq("event_id", eventId)
        .in("id", absentCandidateIds);
    }

    // Try updating checkin_status: 'absent' if the schema enum supports it
    try {
      await supabase
        .from("event_candidates")
        .update({ checkin_status: "absent" })
        .eq("event_id", eventId)
        .eq("status", "ABSENT");
    } catch {}

    // Find all absent candidate IDs for the setting record & broadcast
    const { data: absentRows } = await supabase
      .from("event_candidates")
      .select("candidate_id, id")
      .eq("event_id", eventId)
      .or("status.eq.ABSENT,checkin_status.eq.absent");

    const effectiveAbsentIds = Array.from(
      new Set([
        ...absentCandidateIds,
        ...(absentRows || []).map((r: any) => r.candidate_id).filter(Boolean),
        ...(absentRows || []).map((r: any) => r.id).filter(Boolean),
      ])
    );

    // 2. Persist in events table: update status to 'live' if currently pending
    try {
      const { data: currentEvt } = await supabase
        .from("events")
        .select("status")
        .eq("id", eventId)
        .maybeSingle();

      const currSt = (currentEvt?.status || "").toLowerCase();
      if (currSt === "pending" || !currSt) {
        await supabase
          .from("events")
          .update({ status: "live" })
          .eq("id", eventId);
      }
    } catch (errEvt) {
      console.warn("Could not update event status in finalizeEventAttendance:", errEvt);
    }

    // 3. Persist attendance finalization flag in system_settings
    const settingKey = `attendance_finalized_${eventId}`;
    const settingVal = JSON.stringify({
      finalized: true,
      finalized_at: now,
      absent_candidate_ids: effectiveAbsentIds,
      total_absent: effectiveAbsentIds.length,
    });

    const { error: errSettings } = await supabase
      .from("system_settings")
      .upsert(
        {
          setting_key: settingKey,
          setting_value: settingVal,
          updated_at: now,
        },
        { onConflict: "setting_key" }
      );

    if (errSettings) {
      console.warn("Could not upsert attendance_finalized in system_settings:", errSettings);
    }

    // Broadcast attendance finalized event for real-time synchronization with Judge panels & Invigilator desks
    try {
      const syncChannel = supabase.channel("cognizium-realtime-sync");
      await syncChannel.subscribe();
      await syncChannel.send({
        type: "broadcast",
        event: "attendance_finalized",
        payload: {
          eventId,
          finalized: true,
          absent_candidate_ids: effectiveAbsentIds,
        },
      });
      await supabase.removeChannel(syncChannel);
    } catch (e) {
      console.warn("Realtime broadcast error in finalizeEventAttendance:", e);
    }

    return true;
  } catch (err) {
    console.error("Failed to finalize event attendance:", err);
    return false;
  }
}

/**
 * Fetches attendance lock status for a given event.
 * Checks both:
 * 1. Event status in `events` table (ONGOING, LIVE, COMPLETED indicate attendance has finalized).
 * 2. `attendance_finalized_${eventId}` flag in `system_settings`.
 * 3. Candidate roster checkin status in `event_candidates` (presence of ABSENT candidates).
 */
export async function fetchEventAttendanceLock(
  eventId: string
): Promise<{ finalized: boolean; finalized_at?: string; absent_candidate_ids?: string[] }> {
  if (!isSupabaseConfigured()) return { finalized: false };

  try {
    const supabase = createClient();

    // 1. Check event record in events table
    let eventData: any = null;
    try {
      const { data, error } = await supabase
        .from("events")
        .select("id, status")
        .eq("id", eventId)
        .maybeSingle();

      if (!error && data) {
        eventData = data;
      } else {
        const { data: fbData } = await supabase
          .from("events")
          .select("id, status")
          .eq("id", eventId)
          .maybeSingle();
        eventData = fbData;
      }
    } catch {
      const { data: fbData } = await supabase
        .from("events")
        .select("id, status")
        .eq("id", eventId)
        .maybeSingle();
      eventData = fbData;
    }

    const st = (eventData?.status || "").toLowerCase();
    const isEventStatusFinalized = Boolean((eventData as any)?.attendance_finalized) || st === "completed";

    // 2. Check setting record in system_settings (check both finalized and locked keys)
    const { data: settingDataList } = await supabase
      .from("system_settings")
      .select("setting_key, setting_value")
      .or(`setting_key.eq.attendance_finalized_${eventId},setting_key.eq.attendance_locked_${eventId}`);

    let isSettingFinalized = false;
    let settingFinalizedAt: string | undefined = undefined;
    let absentCandidateIds: string[] = [];

    if (settingDataList && settingDataList.length > 0) {
      for (const row of settingDataList) {
        if (row.setting_value) {
          try {
            const parsed = JSON.parse(row.setting_value);
            if (parsed.finalized) {
              isSettingFinalized = true;
              settingFinalizedAt = parsed.finalized_at || settingFinalizedAt;
              absentCandidateIds = parsed.absent_candidate_ids || absentCandidateIds;
              break;
            }
          } catch {}
        }
      }
    }

    const isFinalized = isEventStatusFinalized || isSettingFinalized;

    // If finalized, ensure all unverified candidates in Supabase event_candidates are marked ABSENT
    if (isFinalized) {
      try {
        const { data: unverified } = await supabase
          .from("event_candidates")
          .select("candidate_id, id")
          .eq("event_id", eventId)
          .neq("checkin_status", "checked_in")
          .neq("status", "ABSENT");

        if (unverified && unverified.length > 0) {
          await supabase
            .from("event_candidates")
            .update({
              status: "ABSENT",
              raw_judge_score: 0,
              marks_out_of_100: 0,
              avg_score: 0,
              points_awarded: 0,
              grade: null,
              grade_points: 0,
              position_points: 0,
              total_calculated_points: 0,
            })
            .eq("event_id", eventId)
            .neq("checkin_status", "checked_in");

          const unverifiedIds = unverified.map((u: any) => u.candidate_id || u.id).filter(Boolean);
          absentCandidateIds = Array.from(new Set([...absentCandidateIds, ...unverifiedIds]));
        }
      } catch (e) {
        console.warn("Could not auto-sync absentees in fetchEventAttendanceLock:", e);
      }
    }

    // If finalized by event status but missing from system_settings, backfill asynchronously
    if (isFinalized && !isSettingFinalized) {
      (async () => {
        try {
          await supabase.from("system_settings").upsert(
            {
              setting_key: `attendance_finalized_${eventId}`,
              setting_value: JSON.stringify({
                finalized: true,
                finalized_at: settingFinalizedAt || new Date().toISOString(),
                absent_candidate_ids: absentCandidateIds,
                total_absent: absentCandidateIds.length,
              }),
              updated_at: new Date().toISOString(),
            },
            { onConflict: "setting_key" }
          );
        } catch {}
      })();
    }

    return {
      finalized: isFinalized,
      finalized_at: settingFinalizedAt || (isFinalized ? new Date().toISOString() : undefined),
      absent_candidate_ids: absentCandidateIds,
    };
  } catch (err) {
    console.error("Error fetching event attendance lock:", err);
    return { finalized: false };
  }
}

export interface CheckinVerificationResult {
  success: boolean;
  message: string;
  code: 'SUCCESS' | 'NOT_FOUND' | 'NOT_REGISTERED' | 'ALREADY_CHECKED_IN' | 'SERVER_ERROR' | 'ATTENDANCE_FINALIZED';
  candidate?: {
    id: string;
    name: string;
    chest_number: string;
    team_name: string;
    team_color?: string;
    qr_hash?: string;
  };
  registration?: EventCandidate;
}

/**
 * Verify scanned candidate QR hash / ID against Supabase candidates & event_candidates.
 */
export async function verifyAndCheckinCandidate(
  qrHash: string,
  eventId: string
): Promise<CheckinVerificationResult> {
  const cleanHash = (qrHash || "").trim();
  if (!cleanHash) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "Invalid QR - Code input is empty",
    };
  }

  // M3: QR injection guard — only allow alphanumeric, dash, underscore, colon characters
  if (!/^[A-Za-z0-9\-_:]{1,128}$/.test(cleanHash)) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "Invalid QR format.",
    };
  }

  // M2: eventId is required — never check into an unspecified event
  if (!eventId || !eventId.trim()) {
    return {
      success: false,
      code: "SERVER_ERROR",
      message: "event_id is required for check-in.",
    };
  }

  const trimmedEventId = eventId.trim();

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();

      let candidateData: any = null;
      const { data: candRes } = await supabase
        .from("candidates")
        .select(CANDIDATES_PUBLIC_SELECT)
        .or(`qr_hash.eq.${cleanHash},chest_number.eq.${cleanHash},id.eq.${cleanHash}`)
        .maybeSingle();

      if (candRes) {
        candidateData = candRes;
      } else {
        const { data: regRes } = await supabase
          .from("event_candidates")
          .select(EVENT_CANDIDATES_PUBLIC_SELECT)
          .or(`chest_number.eq.${cleanHash},candidate_id.eq.${cleanHash},id.eq.${cleanHash}`)
          .limit(1);

        if (regRes && regRes.length > 0) {
          const item = regRes[0];
          candidateData = {
            id: item.candidate_id || item.id,
            name: item.candidate_name,
            chest_number: item.chest_number,
            team_name: item.team_name,
            team_color: item.team_color,
            qr_hash: cleanHash,
          };
        }
      }

      if (!candidateData) {
        return {
          success: false,
          code: "NOT_FOUND",
          message: `Invalid QR Pass - Candidate not found ("${cleanHash}")`,
        };
      }

      const candidateObj = {
        id: String(candidateData.id),
        name: candidateData.name || candidateData.candidate_name,
        chest_number: candidateData.chest_number || "COG4011",
        team_name: candidateData.team_name || "House",
        team_color: candidateData.team_color || getTeamThemeColor(candidateData.team_name),
        qr_hash: candidateData.qr_hash || cleanHash,
      };

      // M2: strictly scope to the specific event — never match across events
      const { data: regsData } = await supabase
        .from("event_candidates")
        .select(EVENT_CANDIDATES_PUBLIC_SELECT)
        .eq("event_id", trimmedEventId)
        .or(`candidate_id.eq.${candidateObj.id},chest_number.eq.${candidateObj.chest_number}`);

      if (!regsData || regsData.length === 0) {
        return {
          success: false,
          code: "NOT_REGISTERED",
          message: `${candidateObj.name} (Chest: ${candidateObj.chest_number}) is not registered for this hall event`,
          candidate: candidateObj,
        };
      }

      const matchingReg = regsData[0];

      if (matchingReg.checkin_status === "checked_in") {
        return {
          success: false,
          code: "ALREADY_CHECKED_IN",
          message: `${candidateObj.name} (Chest: ${candidateObj.chest_number}) is Already Checked In!`,
          candidate: candidateObj,
          registration: {
            id: matchingReg.id,
            event_id: matchingReg.event_id,
            candidate_id: matchingReg.candidate_id,
            candidate_name: matchingReg.candidate_name,
            chest_number: matchingReg.chest_number,
            team_name: matchingReg.team_name,
            team_color: matchingReg.team_color,
            checkin_status: "checked_in",
            checked_in_at: matchingReg.checked_in_at,
            points_awarded: matchingReg.points_awarded || 0,
            section: matchingReg.section,
          },
        };
      }

      // M1: Reject check-in if attendance has been finalized for this event
      const { data: attendanceSettings } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", `attendance_finalized_${trimmedEventId}`)
        .maybeSingle();
      if (attendanceSettings?.setting_value) {
        try {
          const parsed = JSON.parse(attendanceSettings.setting_value);
          if (parsed && parsed.finalized === true) {
            return {
              success: false,
              code: "ATTENDANCE_FINALIZED",
              message: "Attendance is finalized for this event. Check-in is closed.",
              candidate: candidateObj,
            };
          }
        } catch {}
      }

      const checkinTime = new Date().toISOString();
      let secretCode = matchingReg.secret_code ? String(matchingReg.secret_code).replace(/^Code\s*/i, "").trim() : undefined;
      if (!secretCode) {
        secretCode = await getOrAssignSecretCode(supabase, matchingReg.event_id, matchingReg.team_name, matchingReg.secret_code);
      }
      if (secretCode) {
        secretCode = secretCode.replace(/^Code\s*/i, "").trim();
      }

      const updatePayload: Record<string, any> = {
        checkin_status: "checked_in",
        checked_in_at: checkinTime,
      };
      if (secretCode) {
        updatePayload.secret_code = secretCode;
      }

      const { error: updateErr } = await supabase
        .from("event_candidates")
        .update(updatePayload)
        .eq("id", matchingReg.id);

      if (updateErr) {
        console.error("Error updating checkin status in Supabase:", updateErr);
        return {
          success: false,
          code: "SERVER_ERROR",
          message: "Failed to update check-in status in database",
          candidate: candidateObj,
        };
      }

      // Sync secret_code to teammates in the same sub-group chunk for Group events
      if (secretCode && matchingReg.team_name) {
        const { data: evt } = await supabase
          .from("events")
          .select("event_type, is_group_event, group_size")
          .eq("id", matchingReg.event_id)
          .maybeSingle();

        if (evt?.event_type === "Group" || evt?.is_group_event === true) {
          const groupSize = evt.group_size != null ? Math.max(1, Number(evt.group_size)) : 2;
          const { data: teamRegs } = await supabase
            .from("event_candidates")
            .select("id, created_at")
            .eq("event_id", matchingReg.event_id)
            .ilike("team_name", matchingReg.team_name.trim())
            .order("created_at", { ascending: true });

          if (teamRegs && teamRegs.length > 0) {
            const currentIdx = teamRegs.findIndex((r: any) => r.id === matchingReg.id);
            if (currentIdx !== -1) {
              const subGroupIdx = Math.floor(currentIdx / groupSize);
              const subGroupMemberIds = teamRegs
                .slice(subGroupIdx * groupSize, (subGroupIdx + 1) * groupSize)
                .map((r: any) => r.id);

              await supabase
                .from("event_candidates")
                .update({ secret_code: secretCode })
                .in("id", subGroupMemberIds);
            }
          }
        }
      }

      return {
        success: true,
        code: "SUCCESS",
        message: `Successfully Verified & Checked In ${candidateObj.name}!`,
        candidate: candidateObj,
        registration: {
          id: matchingReg.id,
          event_id: matchingReg.event_id,
          candidate_id: matchingReg.candidate_id,
          candidate_name: matchingReg.candidate_name,
          chest_number: matchingReg.chest_number,
          team_name: matchingReg.team_name,
          team_color: matchingReg.team_color,
          checkin_status: "checked_in",
          checked_in_at: checkinTime,
          points_awarded: matchingReg.points_awarded || 0,
          section: matchingReg.section,
        },
      };
    } catch (err: any) {
      console.error("Error verifying candidate in Supabase:", err);
    }
  }

  const candidates = await fetchCandidates();
  const matchedCand = candidates.find(
    (c) =>
      c.qr_hash === cleanHash ||
      c.chest_number.toLowerCase() === cleanHash.toLowerCase() ||
      c.id === cleanHash ||
      `qr_hash_${c.id}` === cleanHash
  );

  if (!matchedCand) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: `Invalid QR Pass - Candidate not found ("${cleanHash}")`,
    };
  }

  const registrations = await fetchRegistrations();
  // M2 (offline fallback): strictly scope to the specific event
  const matchingReg = registrations.find(
    (r) =>
      (r.candidate_id === matchedCand.id || r.chest_number === matchedCand.chest_number) &&
      r.event_id === trimmedEventId
  );

  if (!matchingReg) {
    return {
      success: false,
      code: "NOT_REGISTERED",
      message: `${matchedCand.name} (${matchedCand.chest_number}) is not registered for this hall event`,
      candidate: matchedCand,
    };
  }

  if (matchingReg.checkin_status === "checked_in") {
    return {
      success: false,
      code: "ALREADY_CHECKED_IN",
      message: `${matchedCand.name} (${matchedCand.chest_number}) is Already Checked In!`,
      candidate: matchedCand,
      registration: matchingReg,
    };
  }

  matchingReg.checkin_status = "checked_in";
  matchingReg.checked_in_at = new Date().toISOString();

  return {
    success: true,
    code: "SUCCESS",
    message: `Successfully Verified & Checked In ${matchedCand.name}!`,
    candidate: matchedCand,
    registration: matchingReg,
  };
}

/**
 * Update prize status in Supabase.
 */
export async function updatePrizeStatus(claimId: string, status: 'Achieved' | 'Claimed'): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("prize_claims")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", claimId);

    if (error) {
      console.error("Failed to update prize status:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Error updating prize status:", err);
    return false;
  }
}

/**
 * Update candidate score / rank in Supabase.
 */
export async function updateCandidateScore(
  eventId: string,
  candidateId: string,
  rank?: number,
  points_awarded?: number,
  avg_score?: number
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("event_candidates")
      .update({ rank, points_awarded, avg_score })
      .eq("event_id", eventId)
      .eq("candidate_id", candidateId);

    if (error) {
      console.error("Failed to update candidate score:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Error updating candidate score:", err);
    return false;
  }
}

/**
 * Update team points and medal counts in Supabase `teams` table.
 */
/**
 * Update team points in Supabase `teams` table.
 */
export async function updateTeamPoints(
  teamId: string,
  total_points: number,
  gold_count?: number,
  silver_count?: number,
  bronze_count?: number,
  zone_points?: Record<string, number> | ZonePoints,
  published_score?: number
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    // Try authoritative server action with service role key first (bypasses RLS)
    try {
      const { updateTeamZonePointsServerAction } = await import("@/app/actions/adminActions");
      const res = await updateTeamZonePointsServerAction(
        teamId,
        typeof total_points === "number" ? total_points : (Number(total_points) || 0),
        zone_points,
        published_score
      );
      if (res && res.success) {
        return true;
      }
    } catch {
      // Fallback to direct client
    }

    let supabase = createClient();
    if (typeof window === "undefined" && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      supabase = createClientNative(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } }
      );
    }
    const updatePayload: any = {
      total_points: typeof total_points === "number" ? total_points : (Number(total_points) || 0),
      published_score: typeof published_score === "number" ? published_score : (Number(total_points) || 0),
    };
    if (zone_points !== undefined) {
      updatePayload.zone_points = zone_points;
    }

    const isIntegerId = /^\d+$/.test(String(teamId));
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(teamId));

    let error: any = null;

    if (isIntegerId) {
      const { error: err } = await supabase
        .from("teams")
        .update(updatePayload)
        .eq("id", Number(teamId));
      error = err;
    } else if (isUuid) {
      const { error: err } = await supabase
        .from("teams")
        .update(updatePayload)
        .eq("id", String(teamId));
      error = err;
    } else {
      const { error: err } = await supabase
        .from("teams")
        .update(updatePayload)
        .eq("id", String(teamId));

      if (err) {
        const cleanName = String(teamId).replace("team-", "").toLowerCase();
        const { error: nameErr } = await supabase
          .from("teams")
          .update(updatePayload)
          .ilike("name", cleanName);
        error = nameErr;
      } else {
        error = err;
      }
    }

    if (error) {
      const errorMsg = error.message || error.details || error.hint || error.code || JSON.stringify(error, null, 2);
      console.error("Failed to update team points in Supabase:", errorMsg, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return false;
    }
    return true;
  } catch (err: any) {
    const errMessage = err?.message || JSON.stringify(err);
    console.error("Error updating team points:", errMessage, err);
    return false;
  }
}

/**
 * Subscribe to real-time changes on Supabase `event_candidates` table.
 */
export function subscribeToRegistrations(
  onInsert: (reg: EventCandidate) => void,
  onDelete: (id: string) => void,
  onUpdate: (reg: EventCandidate) => void
): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }

  const supabase = createClient();
  const channelId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const channelName = `realtime-event-candidates-${channelId}`;

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "event_candidates" },
      (payload: any) => {
        const item = payload.new;
        if (!item) return;
        const j1 = typeof item.mark_judge_1 === "number" && !isNaN(item.mark_judge_1) ? item.mark_judge_1 : null;
        const j2 = typeof item.mark_judge_2 === "number" && !isNaN(item.mark_judge_2) ? item.mark_judge_2 : null;
        const j3 = typeof item.mark_judge_3 === "number" && !isNaN(item.mark_judge_3) ? item.mark_judge_3 : null;
        const validJudgeMarks = [j1, j2, j3].filter((m) => m !== null) as number[];
        const calcAvg = validJudgeMarks.length > 0
          ? Number((validJudgeMarks.reduce((a, b) => a + b, 0) / validJudgeMarks.length).toFixed(2))
          : null;

        const reg: EventCandidate = {
          id: item.id,
          event_id: item.event_id,
          candidate_id: item.candidate_id || `cand-${item.id}`,
          candidate_name: item.candidate_name,
          team_name: item.team_name,
          team_color: item.team_color,
          checkin_status: (item.status === "ABSENT" || item.checkin_status === "absent") ? "absent" : (item.checkin_status as "pending" | "checked_in" | "absent" || "pending"),
          checked_in_at: item.checked_in_at || undefined,
          rank: item.rank || undefined,
          grade: item.grade || undefined,
          grade_points: item.grade_points || 0,
          position_points: item.position_points || 0,
          points_awarded: item.points_awarded || 0,
          total_calculated_points: item.total_calculated_points || item.points_awarded || 0,
          raw_judge_score: typeof item.raw_judge_score === "number" ? item.raw_judge_score : (calcAvg ?? undefined),
          admin_override_score: typeof item.admin_override_score === "number" ? item.admin_override_score : undefined,
          publication_status: item.publication_status || (item.status === "PUBLISHED" ? "published" : item.status === "PENDING_ADMIN_APPROVAL" ? "submitted" : "draft"),
          marks_out_of_100: typeof item.marks_out_of_100 === "number" ? item.marks_out_of_100 : (calcAvg ?? undefined),
          status: item.status || "pending",
          avg_score: typeof item.avg_score === "number" ? item.avg_score : (calcAvg ?? undefined),
          chest_number: item.chest_number || "COG4011",
          section: item.section as "Hizone" | "Pzone" | "Dzone",
          secret_code: item.secret_code ? String(item.secret_code).replace(/^Code\s*/i, "").trim() : undefined,
          mark_judge_1: j1,
          mark_judge_2: j2,
          mark_judge_3: j3,
          final_mark: typeof item.final_mark === "number" ? item.final_mark : (typeof item.avg_score === "number" ? item.avg_score : calcAvg),
        };
        onInsert(reg);
      }
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "event_candidates" },
      (payload: any) => {
        if (payload.old && payload.old.id) {
          onDelete(payload.old.id);
        }
      }
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "event_candidates" },
      (payload: any) => {
        const item = payload.new;
        if (!item) return;
        const j1 = typeof item.mark_judge_1 === "number" && !isNaN(item.mark_judge_1) ? item.mark_judge_1 : null;
        const j2 = typeof item.mark_judge_2 === "number" && !isNaN(item.mark_judge_2) ? item.mark_judge_2 : null;
        const j3 = typeof item.mark_judge_3 === "number" && !isNaN(item.mark_judge_3) ? item.mark_judge_3 : null;
        const validJudgeMarks = [j1, j2, j3].filter((m) => m !== null) as number[];
        const calcAvg = validJudgeMarks.length > 0
          ? Number((validJudgeMarks.reduce((a, b) => a + b, 0) / validJudgeMarks.length).toFixed(2))
          : null;

        const reg: EventCandidate = {
          id: item.id,
          event_id: item.event_id,
          candidate_id: item.candidate_id || `cand-${item.id}`,
          candidate_name: item.candidate_name,
          team_name: item.team_name,
          team_color: item.team_color,
          checkin_status: (item.status === "ABSENT" || item.checkin_status === "absent") ? "absent" : (item.checkin_status as "pending" | "checked_in" | "absent" || "pending"),
          checked_in_at: item.checked_in_at || undefined,
          rank: item.rank || undefined,
          grade: item.grade || undefined,
          grade_points: item.grade_points || 0,
          position_points: item.position_points || 0,
          points_awarded: item.points_awarded || 0,
          total_calculated_points: item.total_calculated_points || item.points_awarded || 0,
          raw_judge_score: typeof item.raw_judge_score === "number" ? item.raw_judge_score : (calcAvg ?? undefined),
          admin_override_score: typeof item.admin_override_score === "number" ? item.admin_override_score : undefined,
          publication_status: item.publication_status || (item.status === "PUBLISHED" ? "published" : item.status === "PENDING_ADMIN_APPROVAL" ? "submitted" : "draft"),
          marks_out_of_100: typeof item.marks_out_of_100 === "number" ? item.marks_out_of_100 : (calcAvg ?? undefined),
          status: item.status || "pending",
          avg_score: typeof item.avg_score === "number" ? item.avg_score : (calcAvg ?? undefined),
          chest_number: item.chest_number || "COG4011",
          section: item.section as "Hizone" | "Pzone" | "Dzone",
          secret_code: item.secret_code ? String(item.secret_code).replace(/^Code\s*/i, "").trim() : undefined,
          mark_judge_1: j1,
          mark_judge_2: j2,
          mark_judge_3: j3,
          final_mark: typeof item.final_mark === "number" ? item.final_mark : (typeof item.avg_score === "number" ? item.avg_score : calcAvg),
        };
        onUpdate(reg);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribe to real-time changes on Supabase `candidates` table.
 */
export function subscribeToCandidates(
  onInsert: (cand: Candidate) => void,
  onDelete: (id: string) => void,
  onUpdate: (cand: Candidate) => void
): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }

  const supabase = createClient();
  const channelId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const channelName = `realtime-candidates-${channelId}`;

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "candidates" },
      (payload: any) => {
        const c = payload.new;
        if (!c) return;
        const cand: Candidate = {
          id: String(c.id),
          chest_number: c.chest_no || c.chest_number || `COG4011`,
          name: c.name,
          team_id: c.team_id || `team-${(c.team_name || "").toLowerCase()}`,
          team_name: c.team_name || "House",
          team_color: c.team_color || getTeamThemeColor(c.team_name),
          class_grade: c.class_grade || undefined,
          qr_hash: c.qr_hash || `qr_hash_${c.id}`,
          total_points: c.total_points || 0,
          section: (c.zone || c.section || "Hizone") as "Hizone" | "Pzone" | "Dzone",
          place: c.place || undefined,
        };
        onInsert(cand);
      }
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "candidates" },
      (payload: any) => {
        if (payload.old && payload.old.id) {
          onDelete(String(payload.old.id));
        }
      }
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "candidates" },
      (payload: any) => {
        const c = payload.new;
        if (!c) return;
        const cand: Candidate = {
          id: String(c.id),
          chest_number: c.chest_no || c.chest_number || `COG4011`,
          name: c.name,
          team_id: c.team_id || `team-${(c.team_name || "").toLowerCase()}`,
          team_name: c.team_name || "House",
          team_color: c.team_color || getTeamThemeColor(c.team_name),
          class_grade: c.class_grade || undefined,
          qr_hash: c.qr_hash || `qr_hash_${c.id}`,
          total_points: c.total_points || 0,
          section: (c.zone || c.section || "Hizone") as "Hizone" | "Pzone" | "Dzone",
          place: c.place || undefined,
        };
        onUpdate(cand);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Insert a new competition event into Supabase `events` table.
 */
export async function insertEvent(event: CompetitionEvent): Promise<CompetitionEvent> {
  if (!isSupabaseConfigured()) return event;

  try {
    const supabase = createClient();
    const generatedId =
      event.id ||
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `evt-${Date.now()}`);

    const payload = {
      id: generatedId,
      name: event.name,
      category: event.category || "General",
      bucket: event.bucket || "GENERAL",
      venue: event.venue || "Main Hall",
      scheduled_time: event.scheduled_time || new Date().toISOString(),
      max_judges: event.max_judges || 3,
      status: event.status || "pending",
      enrolled_count: event.enrolled_count || 0,
      event_type: event.event_type || "Individual",
      participant_count: event.participant_count || 1,
    };

    const { data, error } = await supabase
      .from("events")
      .insert([payload])
      .select("id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, created_at, publication_status, is_group_event, group_size, event_type, participant_count, max_per_team, publish_sequence")
      .single();

    if (error) {
      console.error("Failed to insert event into Supabase:", error);
      return event;
    }

    if (data) {
      return {
        ...event,
        id: data.id,
      };
    }
  } catch (err) {
    console.error("Error inserting event into Supabase:", err);
  }

  return event;
}

/**
 * Update dynamic max judges count for an event in Supabase `events` table (clamped 1 to 3).
 */
export async function updateEventMaxJudges(eventId: string, maxJudges: number): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;
  try {
    const supabase = createClient();
    const clamped = Math.max(1, Math.min(3, maxJudges));
    const { error } = await supabase
      .from("events")
      .update({ max_judges: clamped })
      .eq("id", eventId);
    if (error) {
      console.error("Failed to update max_judges:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Error updating max_judges:", err);
    return false;
  }
}

/**
 * Update a judge slot status ('evaluating', 'submitted', 'available') in Supabase events table.
 * Synchronizes both `judge_status` JSONB and `locked_judges` array.
 */
export async function setJudgeSlotStatus(
  eventId: string,
  panelNumber: number,
  status: 'evaluating' | 'submitted' | 'available'
): Promise<boolean> {
  if (typeof window !== "undefined") {
    try {
      const { setJudgeSlotStatusAction } = await import("@/app/actions/judgeActions");
      const res = await setJudgeSlotStatusAction(eventId, panelNumber, status);
      if (res?.success) return true;
    } catch (e) {
      console.warn("setJudgeSlotStatusAction fallback to direct:", e);
    }
  }

  if (!isSupabaseConfigured()) return true;
  try {
    const supabase = createClient();

    // 1. Fetch current locks & status from system_settings
    let currentLocks: number[] = [];
    let currentStatusMap: Record<string, any> = {};

    const { data: settingsRows } = await supabase
      .from("system_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [
        `judge_status_${eventId}`,
        `locked_judges_${eventId}`,
      ]);

    if (settingsRows) {
      for (const row of settingsRows) {
        try {
          if (row.setting_key === `judge_status_${eventId}`) {
            const parsed = JSON.parse(row.setting_value);
            currentStatusMap = { ...currentStatusMap, ...parsed };
          } else if (row.setting_key === `locked_judges_${eventId}`) {
            const parsed = JSON.parse(row.setting_value);
            if (Array.isArray(parsed)) currentLocks = Array.from(new Set([...currentLocks, ...parsed]));
          }
        } catch {}
      }
    }

    if (status === "evaluating") {
      if (!currentLocks.includes(panelNumber)) currentLocks.push(panelNumber);
      currentStatusMap[String(panelNumber)] = {
        status: "evaluating",
        updated_at: new Date().toISOString(),
      };
    } else if (status === "submitted") {
      if (!currentLocks.includes(panelNumber)) currentLocks.push(panelNumber);
      currentStatusMap[String(panelNumber)] = {
        status: "submitted",
        updated_at: new Date().toISOString(),
      };
    } else {
      // available: release lock
      currentLocks = currentLocks.filter((p) => p !== panelNumber);
      delete currentStatusMap[String(panelNumber)];
    }

    const eventSlotUpdates: Record<string, any> = {
      judge_status: currentStatusMap,
      locked_judges: currentLocks,
    };
    if (status === "submitted") {
      eventSlotUpdates[`j${panelNumber}_status`] = "SUBMITTED";
      eventSlotUpdates[`judge_${panelNumber}_status`] = "SUBMITTED";
    } else if (status === "available") {
      eventSlotUpdates[`j${panelNumber}_status`] = null;
      eventSlotUpdates[`judge_${panelNumber}_status`] = null;
    }

    // Persist into system_settings and events table (preserve overall event status unchanged)
    await Promise.all([
      supabase.from("system_settings").upsert({
        setting_key: `judge_status_${eventId}`,
        setting_value: JSON.stringify(currentStatusMap),
        updated_at: new Date().toISOString(),
      }),
      supabase.from("system_settings").upsert({
        setting_key: `locked_judges_${eventId}`,
        setting_value: JSON.stringify(currentLocks),
        updated_at: new Date().toISOString(),
      }),
      supabase.from("events").update(eventSlotUpdates).eq("id", eventId),
    ]);

    return true;
  } catch (err) {
    console.error("Error updating judge slot status:", err);
    return false;
  }
}

/**
 * Lock a judge slot (1, 2, 3) in Supabase events table for real-time tablet presence.
 */
export async function lockJudgeSlot(eventId: string, panelNumber: number): Promise<boolean> {
  return setJudgeSlotStatus(eventId, panelNumber, "evaluating");
}

/**
 * Release a locked judge slot when judge leaves or changes slot.
 */
export async function releaseJudgeSlot(eventId: string, panelNumber: number): Promise<boolean> {
  return setJudgeSlotStatus(eventId, panelNumber, "available");
}

/**
 * Subscribe to real-time updates for an event's judge configuration and slot statuses.
 */
export function subscribeToEventJudgeUpdates(eventId: string, onChange: (event: any) => void): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }
  try {
    const supabase = createClient();
    const channelName = `realtime-event-judges-${eventId}-${Date.now()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events", filter: `id=eq.${eventId}` },
        async (payload: any) => {
          if (payload.new) {
            // Merge latest persisted judge_status & locks from system_settings
            const { data: settingRows } = await supabase
              .from("system_settings")
              .select("setting_key, setting_value")
              .in("setting_key", [`judge_status_${eventId}`, `locked_judges_${eventId}`]);

            let js = payload.new.judge_status;
            let lk = payload.new.locked_judges;
            if (settingRows) {
              for (const row of settingRows) {
                try {
                  if (row.setting_key === `judge_status_${eventId}`) js = JSON.parse(row.setting_value);
                  if (row.setting_key === `locked_judges_${eventId}`) lk = JSON.parse(row.setting_value);
                } catch {}
              }
            }
            onChange({ ...payload.new, judge_status: js, locked_judges: lk });
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_settings", filter: `setting_key=eq.judge_status_${eventId}` },
        async (payload: any) => {
          if (payload.new?.setting_value) {
            try {
              const js = JSON.parse(payload.new.setting_value);
              const { data: ev } = await supabase
                .from("events")
                .select("id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, created_at, publication_status, is_group_event, group_size, event_type, participant_count, max_per_team, publish_sequence")
                .eq("id", eventId)
                .maybeSingle();
              onChange({ ...(ev || {}), judge_status: js });
            } catch {}
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_settings", filter: `setting_key=eq.locked_judges_${eventId}` },
        async (payload: any) => {
          if (payload.new?.setting_value) {
            try {
              const lk = JSON.parse(payload.new.setting_value);
              const { data: ev } = await supabase
                .from("events")
                .select("id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, created_at, publication_status, is_group_event, group_size, event_type, participant_count, max_per_team, publish_sequence")
                .eq("id", eventId)
                .maybeSingle();
              onChange({ ...(ev || {}), locked_judges: lk });
            } catch {}
          }
        }
      )
      .on(
        "broadcast",
        { event: "judge_status_changed" },
        (payload: any) => {
          if (payload.payload?.eventId === eventId) {
            onChange({
              id: eventId,
              judge_status: payload.payload.judgeStatus,
              locked_judges: payload.payload.lockedJudges,
            });
          }
        }
      )
      .on(
        "broadcast",
        { event: "event_config_updated" },
        (payload: any) => {
          if (payload.payload?.eventId === eventId) {
            onChange({ id: eventId, ...payload.payload });
          }
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (e) {
        console.error("Error removing channel:", e);
      }
    };
  } catch (err) {
    console.error("Error creating event judge subscription:", err);
    return () => {};
  }
}

/**
 * Subscribe to real-time updates for all competition events in Supabase events table.
 * Used by Admin Console Results & Monitoring dashboard.
 */
export function subscribeToAllEventsUpdates(onChange: (updatedEvent?: any) => void): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }
  try {
    const supabase = createClient();
    const channelName = `cognizium-realtime-events-${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        (payload: any) => {
          onChange(payload.new || payload);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_settings" },
        (payload: any) => {
          if (
            payload.new?.setting_key?.startsWith("judge_status_") ||
            payload.new?.setting_key?.startsWith("judge_scores_") ||
            payload.new?.setting_key?.startsWith("locked_judges_") ||
            payload.new?.setting_key?.startsWith("attendance_locked_")
          ) {
            onChange(payload.new);
          }
        }
      )
      .on(
        "broadcast",
        { event: "judge_status_changed" },
        (payload: any) => {
          onChange(payload.payload || payload);
        }
      )
      .on(
        "broadcast",
        { event: "event_status_changed" },
        (payload: any) => {
          onChange(payload.payload || payload);
        }
      )
      .on(
        "broadcast",
        { event: "scores_submitted" },
        (payload: any) => {
          onChange(payload.payload || payload);
        }
      )
      .on(
        "broadcast",
        { event: "event_config_updated" },
        (payload: any) => {
          onChange(payload.payload || payload);
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (e) {
        console.error("Error removing all events channel:", e);
      }
    };
  } catch (err) {
    console.error("Error creating all events subscription:", err);
    return () => {};
  }
}

/**
 * Judge submits evaluation marks out of 100 for candidates.
 * Updates candidates and event status to PENDING_ADMIN_APPROVAL (NOT published publicly yet).
 */
export async function submitJudgeMarks(
  eventId: string,
  candidateMarksMap: Record<string, number>
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    for (const [candidateId, marks] of Object.entries(candidateMarksMap)) {
      const numScore = Number(marks) || 0;
      await supabase
        .from("event_candidates")
        .update({
          raw_judge_score: numScore,
          marks_out_of_100: numScore,
          avg_score: numScore,
          publication_status: "submitted",
          status: "PENDING_ADMIN_APPROVAL",
        })
        .eq("event_id", eventId)
        .eq("candidate_id", candidateId);
    }

    // Strictly DO NOT update events status! Event status in events table remains 'live' until Admin approves & publishes.

    return true;
  } catch (err) {
    console.error("Error submitting judge marks:", err);
    return false;
  }
}

/**
 * Submit raw judge scores for individual judge panels (Judge 1, 2, 3, etc.) concurrently.
 */
export async function submitJudgeRawScores(
  eventId: string,
  scores: Array<{ id?: string; candidate_id: string; chest_number?: string; rawScore: number; judgePanel?: number; isAbsent?: boolean }>,
  remarks?: string
): Promise<boolean> {
  if (typeof window !== "undefined") {
    try {
      const { submitJudgeRawScoresAction } = await import("@/app/actions/judgeActions");
      const res = await submitJudgeRawScoresAction(eventId, scores, remarks);
      if (res?.success) return true;
    } catch (e) {
      console.warn("submitJudgeRawScoresAction fallback to direct:", e);
    }
  }

  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    // 1. Fetch existing persisted judge scores for this event from system_settings
    let existingScoresMap: Record<string, any> = {};
    const { data: settingsData } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", `judge_scores_${eventId}`)
      .maybeSingle();

    if (settingsData?.setting_value) {
      try {
        existingScoresMap = JSON.parse(settingsData.setting_value);
      } catch {}
    }

    for (const item of scores) {
      const candId = item.candidate_id || item.id;
      if (!candId && !item.chest_number) continue;

      const isAbsent = item.isAbsent === true;
      const numScore = isAbsent ? 0 : (Number(item.rawScore) || 0);
      const judgePanel = item.judgePanel || 1;
      const cKey = item.id || item.candidate_id || item.chest_number || "";
      const existingCandScores = existingScoresMap[cKey] || existingScoresMap[item.candidate_id] || existingScoresMap[item.chest_number || ""] || {};

      const marksMap: Record<string, number | null> = {
        mark_judge_1: existingCandScores.mark_judge_1 ?? null,
        mark_judge_2: existingCandScores.mark_judge_2 ?? null,
        mark_judge_3: existingCandScores.mark_judge_3 ?? null,
      };

      marksMap[`mark_judge_${judgePanel}`] = numScore;
      existingScoresMap[cKey] = {
        ...existingCandScores,
        ...marksMap,
        chest_number: item.chest_number,
        candidate_id: item.candidate_id,
        id: item.id,
      };

      // Calculate final mark average across all submitted valid judge marks
      const validMarks = Object.values(marksMap).filter((s) => typeof s === "number" && s !== null && !isNaN(s as number)) as number[];
      const avgScore = isAbsent
        ? 0
        : validMarks.length > 0
        ? Number((validMarks.reduce((a, b) => a + b, 0) / validMarks.length).toFixed(2))
        : numScore;

      // 1. Guaranteed update of native columns that exist on event_candidates table
      const baseUpdate: Record<string, any> = isAbsent
        ? {
            publication_status: "submitted",
            status: "ABSENT",
            checkin_status: "absent",
            avg_score: 0,
            raw_judge_score: 0,
            marks_out_of_100: 0,
          }
        : {
            publication_status: "submitted",
            status: "PENDING_ADMIN_APPROVAL",
            avg_score: avgScore,
            raw_judge_score: avgScore,
            marks_out_of_100: avgScore,
          };

      let baseQuery = supabase
        .from("event_candidates")
        .update(baseUpdate)
        .eq("event_id", eventId);

      // If not absent, ensure we don't accidentally overwrite candidates already marked ABSENT
      if (!isAbsent) {
        baseQuery = baseQuery.neq("status", "ABSENT").neq("checkin_status", "absent");
      }

      if (item.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)) {
        baseQuery = baseQuery.eq("id", item.id);
      } else if (item.candidate_id) {
        baseQuery = baseQuery.eq("candidate_id", item.candidate_id);
      } else if (item.chest_number) {
        baseQuery = baseQuery.eq("chest_number", item.chest_number);
      } else {
        baseQuery = baseQuery.eq("candidate_id", candId);
      }

      await baseQuery;

      // 2. Also try updating extended columns (mark_judge_1..3, final_mark) if they exist
      try {
        const extendedUpdate: Record<string, any> = {
          final_mark: avgScore,
          ...marksMap,
        };
        let extQuery = supabase
          .from("event_candidates")
          .update(extendedUpdate)
          .eq("event_id", eventId);

        if (item.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)) {
          extQuery = extQuery.eq("id", item.id);
        } else if (item.candidate_id) {
          extQuery = extQuery.eq("candidate_id", item.candidate_id);
        } else if (item.chest_number) {
          extQuery = extQuery.eq("chest_number", item.chest_number);
        } else {
          extQuery = extQuery.eq("candidate_id", candId);
        }
        await extQuery;
      } catch {}
    }

    // Persist full candidate judge scores breakdown into system_settings
    await supabase.from("system_settings").upsert({
      setting_key: `judge_scores_${eventId}`,
      setting_value: JSON.stringify(existingScoresMap),
      updated_at: new Date().toISOString(),
    });

    if (scores.length > 0) {
      const panel = scores[0]?.judgePanel || 1;
      await setJudgeSlotStatus(eventId, panel, "submitted");

      // Check if ALL active judges have submitted
      const [evtRes, settingRes] = await Promise.all([
        supabase.from("events").select("max_judges, status").eq("id", eventId).maybeSingle(),
        supabase.from("system_settings").select("setting_value").eq("setting_key", `judge_status_${eventId}`).maybeSingle(),
      ]);

      let currentJudgeStatus: Record<string, any> = {};
      if (settingRes.data?.setting_value) {
        try {
          const parsed = JSON.parse(settingRes.data.setting_value);
          currentJudgeStatus = { ...currentJudgeStatus, ...parsed };
        } catch {}
      }

      // Broadcast on shared channel
      try {
        const syncChannel = supabase.channel("cognizium-realtime-sync");
        await syncChannel.subscribe();
        await syncChannel.send({
          type: "broadcast",
          event: "judge_status_changed",
          payload: {
            eventId,
            judgePanels: [panel],
            status: "submitted",
            judgeStatus: currentJudgeStatus,
          },
        });
        await supabase.removeChannel(syncChannel);
      } catch {}

      const maxJudges = Math.max(1, Math.min(3, Number(evtRes.data?.max_judges) || 1));
      const allJudgesSubmitted = Array.from({ length: maxJudges }, (_, i) => i + 1).every((p) => {
        const s = (currentJudgeStatus[String(p)]?.status || "").toLowerCase().trim();
        return s === "submitted" || s === "closed" || s === "completed";
      });

      // When all judges submit, mark candidate entries as PENDING_ADMIN_APPROVAL for the Admin Console,
      // but STRICTLY PRESERVE the overall competition status (e.g., 'live' / 'ongoing') unchanged until Admin approves.
      if (allJudgesSubmitted) {
        await supabase
          .from("event_candidates")
          .update({
            status: "PENDING_ADMIN_APPROVAL",
            publication_status: "submitted",
          })
          .eq("event_id", eventId)
          .neq("status", "ABSENT")
          .neq("checkin_status", "absent");
      }
    }

    return true;
  } catch (err) {
    console.error("Error submitting judge raw scores:", err);
    return false;
  }
}

/**
 * Admin publishes event results, calculated grades, ranks, position points, and updates team standings.
 */
export async function publishEventResults(
  eventId: string,
  candidateCalculatedResults: Array<{
    candidate_id: string;
    rank: 1 | 2 | 3 | null;
    grade: 'A+' | 'A' | 'B' | 'C' | null;
    grade_points: number;
    position_points: number;
    points_awarded: number;
    marks_out_of_100: number;
  }>
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    // 1. Update candidate results in event_candidates
    for (const cand of candidateCalculatedResults) {
      const updateFields: any = {
        rank: cand.rank,
        grade: cand.grade,
        grade_points: cand.grade_points,
        position_points: cand.position_points,
        points_awarded: cand.points_awarded,
        marks_out_of_100: cand.marks_out_of_100,
        avg_score: cand.marks_out_of_100,
        status: "PUBLISHED",
        publication_status: "published",
      };

      // Tier 1: Match by row id
      const { error: err1, data } = await supabase
        .from("event_candidates")
        .update(updateFields)
        .eq("id", cand.candidate_id)
        .select("id");

      if (!err1 && data && data.length > 0) continue;

      // Tier 2: Match by event_id + candidate_id
      const { error: err2 } = await supabase
        .from("event_candidates")
        .update(updateFields)
        .eq("event_id", eventId)
        .eq("candidate_id", cand.candidate_id);

      if (err2) {
        console.error("[Supabase Error] Candidate result update failed:", err2.message || err2);
      }
    }

    // 2. Schema-resilient event status update with ENUM fallbacks
    let evtError: any = null;

    // Attempt A: Uppercase "PUBLISHED" with publication_status
    const { error: errA } = await supabase
      .from("events")
      .update({
        status: "PUBLISHED",
        publication_status: "published",
      })
      .eq("id", eventId);

    if (errA) {
      // Attempt B: Uppercase "PUBLISHED" status alone
      const { error: errB } = await supabase
        .from("events")
        .update({ status: "PUBLISHED" })
        .eq("id", eventId);

      if (errB) {
        // Attempt C: Lowercase "published" status alone (if Postgres ENUM was created with lowercase 'published')
        const { error: errC } = await supabase
          .from("events")
          .update({ status: "published" })
          .eq("id", eventId);

        if (errC) {
          // Attempt D: Set publication_status = "published" (if status column ENUM is strict)
          const { error: errD } = await supabase
            .from("events")
            .update({ publication_status: "published" })
            .eq("id", eventId);

          evtError = errD;
        }
      }
    }

    if (evtError) {
      const errorMsg = evtError.message || evtError.details || evtError.hint || evtError.code || JSON.stringify(evtError, null, 2);
      console.error("[Supabase Error] Event publish status update failed:", errorMsg, {
        code: evtError.code,
        message: evtError.message,
        details: evtError.details,
        hint: evtError.hint,
      });
      return false;
    }

    // 3. Upsert top 3 winners into prize_claims
    const topWinners = candidateCalculatedResults.filter((c) => c.rank && c.rank <= 3);
    const { data: eventRegs } = await supabase
      .from("event_candidates")
      .select(EVENT_CANDIDATES_PUBLIC_SELECT)
      .eq("event_id", eventId);

    if (eventRegs && topWinners.length > 0) {
      for (const winner of topWinners) {
        const reg = eventRegs.find((r: any) => r.candidate_id === winner.candidate_id || String(r.id) === winner.candidate_id);
        if (reg) {
          await insertPrizeClaim({
            candidate_id: winner.candidate_id,
            candidate_name: reg.candidate_name,
            chest_number: reg.chest_number || "",
            team_name: reg.team_name,
            team_color: reg.team_color,
            total_points: winner.points_awarded,
            prize_tier: winner.rank === 1 ? "1st Place Award (25+ Pts)" : winner.rank === 2 ? "2nd Place Award (20+ Pts)" : "3rd Place Award (15+ Pts)",
            status: "Achieved",
            updated_at: new Date().toISOString(),
          });
        }
      }
    }

    // 4. Decoupled Architecture:
    // Individual event publishing strictly DOES NOT mutate team points in the teams table.
    // Team leaderboard points are committed explicitly in batch by the Admin via "Publish Team Points".

    return true;
  } catch (err: any) {
    console.error("Error publishing event results:", err?.message || err);
    return false;
  }
}

/**
 * Stage an individual event's results into the Publication Basket.
 * Pre-calculates and persists marks/ranks with status='staged', publication_status='staged'.
 * Does not mutate public prize_claims or team points table.
 */
export async function stageEventResult(
  eventId: string,
  candidateCalculatedResults: Array<{
    candidate_id: string;
    rank: 1 | 2 | 3 | null;
    grade: 'A+' | 'A' | 'B' | 'C' | null;
    grade_points: number;
    position_points: number;
    points_awarded: number;
    marks_out_of_100: number;
  }>
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    // 1. Pre-save calculated scores with staged status
    for (const cand of candidateCalculatedResults) {
      const updateFields: any = {
        rank: cand.rank,
        grade: cand.grade,
        grade_points: cand.grade_points,
        position_points: cand.position_points,
        points_awarded: cand.points_awarded,
        marks_out_of_100: cand.marks_out_of_100,
        avg_score: cand.marks_out_of_100,
        status: "staged",
        publication_status: "staged",
      };

      const { error: err1, data } = await supabase
        .from("event_candidates")
        .update(updateFields)
        .eq("id", cand.candidate_id)
        .select("id");

      if (!err1 && data && data.length > 0) continue;

      await supabase
        .from("event_candidates")
        .update(updateFields)
        .eq("event_id", eventId)
        .eq("candidate_id", cand.candidate_id);
    }

    // 2. Set event status and publication_status to staged
    const { error: errEvt1 } = await supabase
      .from("events")
      .update({
        status: "staged",
        publication_status: "staged",
      })
      .eq("id", eventId);

    if (errEvt1) {
      await supabase
        .from("events")
        .update({
          publication_status: "staged",
        })
        .eq("id", eventId);
    }

    // STRICT DECOUPLING: Staging strictly does NOT mutate the teams table.
    return true;
  } catch (err: any) {
    console.error("Error staging event results:", err?.message || err);
    return false;
  }
}

/**
 * Unstage an event from the Publication Basket, reverting its status back to approved.
 */
export async function unstageEventResult(eventId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    // Revert candidates back to approved/submitted state
    await supabase
      .from("event_candidates")
      .update({
        status: "PENDING_ADMIN_APPROVAL",
        publication_status: "submitted",
      })
      .eq("event_id", eventId);

    // Revert event publication_status and status back to approved
    const { error: errEvtRev } = await supabase
      .from("events")
      .update({
        status: "completed",
        publication_status: "approved",
      })
      .eq("id", eventId);

    if (errEvtRev) {
      await supabase
        .from("events")
        .update({
          publication_status: "approved",
        })
        .eq("id", eventId);
    }

    // STRICT DECOUPLING: Unstaging strictly does NOT mutate the teams table.
    return true;
  } catch (err: any) {
    console.error("Error unstaging event result:", err?.message || err);
    return false;
  }
}

/**
 * Master Publish: Batch update all events in the Staging Basket to PUBLISHED state
 * and upsert top winners into prize_claims.
 */
export async function publishBasketResults(eventIds: string[]): Promise<boolean> {
  if (!isSupabaseConfigured() || eventIds.length === 0) return true;

  try {
    const supabase = createClient();

    for (const eventId of eventIds) {
      // 1. Promote event to PUBLISHED
      const { error: errA } = await supabase
        .from("events")
        .update({
          status: "PUBLISHED",
          publication_status: "published",
        })
        .eq("id", eventId);

      if (errA) {
        const { error: errB } = await supabase
          .from("events")
          .update({ status: "PUBLISHED" })
          .eq("id", eventId);
        if (errB) {
          await supabase
            .from("events")
            .update({ publication_status: "published" })
            .eq("id", eventId);
        }
      }

      // 2. Promote candidate entries to PUBLISHED
      await supabase
        .from("event_candidates")
        .update({
          status: "PUBLISHED",
          publication_status: "published",
        })
        .eq("event_id", eventId);

      // 3. Upsert top 3 winners into prize_claims
      const { data: topWinners } = await supabase
        .from("event_candidates")
        .select(EVENT_CANDIDATES_PUBLIC_SELECT)
        .eq("event_id", eventId)
        .in("rank", [1, 2, 3]);

      if (topWinners && topWinners.length > 0) {
        for (const reg of topWinners) {
          await insertPrizeClaim({
            candidate_id: reg.candidate_id || String(reg.id),
            candidate_name: reg.candidate_name,
            chest_number: reg.chest_number || "",
            team_name: reg.team_name,
            team_color: reg.team_color,
            total_points: Number(reg.points_awarded) || 0,
            prize_tier: reg.rank === 1 ? "1st Place Award (25+ Pts)" : reg.rank === 2 ? "2nd Place Award (20+ Pts)" : "3rd Place Award (15+ Pts)",
            status: "Achieved",
            updated_at: new Date().toISOString(),
          });
        }
      }
    }

    return true;
  } catch (err: any) {
    console.error("Error batch-publishing basket events:", err?.message || err);
    return false;
  }
}



/**
 * Admin updates an override score for a candidate in the Admin Publishing Portal.
 * Preserves the original `raw_judge_score` intact for audit purposes.
 */
export async function updateAdminScoreOverride(
  eventId: string,
  candidateId: string,
  overrideScore: number
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const fields = {
      admin_override_score: overrideScore,
      publication_status: "under_review",
    };

    // Tier 1: Match by row id
    let { error, data } = await supabase
      .from("event_candidates")
      .update(fields)
      .eq("id", candidateId)
      .select("id");

    if (!error && data && data.length > 0) return true;

    // Tier 2: Match by candidate_id + event_id
    ({ error, data } = await supabase
      .from("event_candidates")
      .update(fields)
      .eq("event_id", eventId)
      .eq("candidate_id", candidateId)
      .select("id"));

    if (!error && data && data.length > 0) return true;

    // Tier 3: Match by chest_number + event_id (only if non-default)
    if (candidateId && candidateId !== "COG4011") {
      await supabase
        .from("event_candidates")
        .update(fields)
        .eq("event_id", eventId)
        .eq("chest_number", candidateId);
    }

    return true;
  } catch (err: any) {
    console.error("Error updating admin score override:", err?.message || err);
    return false;
  }
}

/**
 * Recalculate team total and zone points strictly from currently PUBLISHED events
 * and synchronize the results directly into the Supabase `teams` table and telemetry.
 * Fully supports zero-sync: safely and cleanly resets all teams to 0 points when 0 events are published.
 */
export async function recalculateAndSyncTeamPoints(): Promise<{
  success: boolean;
  publishedEventsCount: number;
  teamsUpdated: number;
  error?: string;
}> {
  if (typeof window !== "undefined") {
    try {
      const { recalculateAndSyncTeamPointsAction } = await import("@/app/actions/adminActions");
      return await recalculateAndSyncTeamPointsAction();
    } catch (e: any) {
      console.warn("[recalculateAndSyncTeamPoints] Server action fallback to direct DB:", e);
    }
  }

  if (!isSupabaseConfigured()) {
    return { success: true, publishedEventsCount: 0, teamsUpdated: 0 };
  }

  try {
    let supabase = createClient();
    if (typeof window === "undefined" && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      supabase = createClientNative(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } }
      );
    }

    const [{ data: events, error: evtErr }, { data: registrations, error: regErr }, { data: teams, error: teamErr }] =
      await Promise.all([
        supabase.from("events").select("id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, created_at, publication_status, is_group_event, group_size, event_type, participant_count, max_per_team, publish_sequence"),
        supabase.from("event_candidates").select(EVENT_CANDIDATES_PUBLIC_SELECT),
        supabase.from("teams").select("id, name, code, team_index, color_hex, logo_symbol, logo_url, zone, participating_zones, zone_points, total_points, created_at, published_score"),
      ]);

    if (evtErr) throw evtErr;
    if (regErr) throw regErr;
    if (teamErr) throw teamErr;

    const allTeams = teams || [];
    const allCandidates = registrations || [];

    // 1. Promote any currently staged events in the basket to PUBLISHED so student scorecards/certificates are live
    const stagedEvents = (events || []).filter((e: any) => {
      const s = (e.status || "").toLowerCase();
      const ps = (e.publication_status || "").toLowerCase();
      return s === "staged" || ps === "staged";
    });

    if (stagedEvents.length > 0) {
      const stagedIds = stagedEvents.map((e: any) => e.id);
      await publishBasketResults(stagedIds);
    }

    // 2. Fetch fresh events and candidates after promotion
    const [{ data: freshEvts }, { data: freshCands }] = await Promise.all([
      supabase.from("events").select("id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, created_at, publication_status, is_group_event, group_size, event_type, participant_count, max_per_team, publish_sequence"),
      supabase.from("event_candidates").select(EVENT_CANDIDATES_PUBLIC_SELECT),
    ]);

    const activeEvents = freshEvts || events || [];
    const activeCandidates = freshCands || allCandidates;

    // 3. Filter strictly for published events
    const publishedEvents = activeEvents.filter((e: any) => {
      const s = (e.status || "").toLowerCase();
      const ps = (e.publication_status || "").toLowerCase();
      return (s === "published" || ps === "published") && s !== "staged" && ps !== "staged";
    });

    const pubCount = publishedEvents.length;

    // 4. Calculate points strictly across all published events
    const previewOverall = calculateLivePreviewPointsMap(publishedEvents, activeCandidates, allTeams, "overall").pointMap;
    const previewHiZone = calculateLivePreviewPointsMap(publishedEvents, activeCandidates, allTeams, "Hi zone").pointMap;
    const previewDZone = calculateLivePreviewPointsMap(publishedEvents, activeCandidates, allTeams, "D zone").pointMap;
    const previewPZone = calculateLivePreviewPointsMap(publishedEvents, activeCandidates, allTeams, "P zone").pointMap;

    let updatedCount = 0;
    for (const t of allTeams) {
      const key = t.name.toLowerCase();
      const idKey = t.id?.toLowerCase() || "";
      const total = previewOverall[key] ?? previewOverall[idKey] ?? 0;
      const hiZonePoints = previewHiZone[key] ?? previewHiZone[idKey] ?? 0;
      const dZonePoints = previewDZone[key] ?? previewDZone[idKey] ?? 0;
      const pZonePoints = previewPZone[key] ?? previewPZone[idKey] ?? 0;

      const updatedZp = {
        HI_ZONE_CAMPUS: hiZonePoints,
        HI_ZONE_INTER: (t.zone_points as any)?.HI_ZONE_INTER || hiZonePoints,
        D_ZONE: dZonePoints,
        P_ZONE: pZonePoints,
      };

      const ok = await updateTeamPoints(
        t.id || t.name,
        total,
        undefined,
        undefined,
        undefined,
        updatedZp,
        total
      );
      if (ok) updatedCount++;
    }

    // Persist updated telemetry to system_settings
    const nowIso = new Date().toISOString();
    await saveLastPublishedTelemetry(pubCount, nowIso);

    return {
      success: true,
      publishedEventsCount: pubCount,
      teamsUpdated: updatedCount,
    };
  } catch (err: any) {
    console.error("[recalculateAndSyncTeamPoints Error]:", err?.message || err);
    return {
      success: false,
      publishedEventsCount: 0,
      teamsUpdated: 0,
      error: err?.message || "Recalculation error",
    };
  }
}

export const publishTeamPoints = recalculateAndSyncTeamPoints;

/**
 * Admin revokes published event results in Supabase.
 * SAFE & NON-DESTRUCTIVE: Un-publishes results and sets event status to targetStatus ('completed' or 'live'),
 * while strictly PRESERVING all raw judge scores (raw_judge_score, marks_out_of_100, avg_score).
 * Deletes public prize_claims and automatically recalculates & synchronizes team standings from remaining published events.
 */
export async function revokeEventPublication(
  eventId: string,
  targetStatus: 'completed' | 'live' = 'completed'
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    // 1. SAFE candidate status update: Preserve raw_judge_score, marks_out_of_100, avg_score, admin_override_score!
    const targetPubStatus = targetStatus === "live" ? "draft" : "submitted";
    const targetCandStatus = targetStatus === "live" ? "pending" : "PENDING_ADMIN_APPROVAL";

    const { error: candErr } = await supabase
      .from("event_candidates")
      .update({
        publication_status: targetPubStatus,
        status: targetCandStatus,
        rank: null,
        grade: null,
        grade_points: 0,
        position_points: 0,
        points_awarded: 0,
        total_calculated_points: 0,
      })
      .eq("event_id", eventId);

    if (candErr) {
      console.error("[Supabase Error] Revoke candidate status failed:", candErr.message, candErr.details, candErr.hint);
    }

    // 2. Set event status to targetStatus ('completed' or 'live') in events table
    let evtErr: any = null;
    const { error: errA } = await supabase
      .from("events")
      .update({
        publication_status: targetPubStatus,
        status: targetStatus,
      })
      .eq("id", eventId);

    if (errA) {
      const { error: errB } = await supabase
        .from("events")
        .update({ status: targetStatus })
        .eq("id", eventId);

      evtErr = errB;
    }

    if (evtErr) {
      console.error("[Supabase Error] Revoke event status failed:", evtErr.message, evtErr.details, evtErr.hint);
    }

    // 3. Delete any prize claims generated for this event
    const { data: cands } = await supabase
      .from("event_candidates")
      .select("candidate_id")
      .eq("event_id", eventId);

    if (cands && cands.length > 0) {
      const candIds = cands.map((c: any) => c.candidate_id).filter(Boolean);
      if (candIds.length > 0) {
        await supabase.from("prize_claims").delete().in("candidate_id", candIds);
      }
    }

    // 4. Automatically recalculate and sync team points to reflect revoked event
    // Ensures revoked event points are immediately subtracted from public leaderboard
    const syncRes = await recalculateAndSyncTeamPoints();
    if (!syncRes.success) {
      console.warn("[Revoke Warning] recalculateAndSyncTeamPoints error:", syncRes.error);
    }

    return true;
  } catch (err: any) {
    console.error("[Supabase Exception] Revoke event publication failed:", err?.message || err);
    return false;
  }
}

/**
 * Admin unlocks an event for judging in Supabase.
 * Deep Reset:
 * 1. Safely revokes publication, clears ranks, and cleans up prize claims.
 * 2. Fetches event's current judge_status JSONB and locked_judges.
 * 3. Deep resets judge_status: for all assigned judge slots, if a judge's status is 'submitted',
 *    changes it back to 'evaluating' so judges can edit raw scores immediately.
 * 4. Atomically writes to Supabase events table with status: 'live', publication_status: 'draft',
 *    and updated judge_status JSONB, triggering real-time subscriptions across all active tablets.
 */
export async function unlockEventForJudging(eventId: string): Promise<boolean> {
  if (typeof window !== "undefined") {
    try {
      const { unlockEventServerAction } = await import("@/app/actions/adminActions");
      const res = await unlockEventServerAction(eventId);
      if (res?.success) return true;
    } catch (e) {
      console.warn("unlockEventServerAction fallback to direct:", e);
    }
  }

  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    // 1. Safe revoke & cleanup of any prize claims or published winner standings
    await revokeEventPublication(eventId, "live");

    // 2. Fetch current judge configuration from events and system_settings
    const [evtRes, settingRes] = await Promise.all([
      supabase.from("events").select("id, status, max_judges").eq("id", eventId).maybeSingle(),
      supabase.from("system_settings").select("setting_value").eq("setting_key", `judge_status_${eventId}`).maybeSingle(),
    ]);

    const maxJudges = Math.max(1, Math.min(3, Number(evtRes.data?.max_judges) || 1));
    let currentStatusMap: Record<string, any> = {};
    if (evtRes.data?.judge_status && typeof evtRes.data.judge_status === "object") {
      currentStatusMap = { ...evtRes.data.judge_status };
    }
    if (settingRes.data?.setting_value) {
      try {
        const parsed = JSON.parse(settingRes.data.setting_value);
        currentStatusMap = { ...currentStatusMap, ...parsed };
      } catch {}
    }

    const updatedJudgeStatus: Record<string, any> = { ...currentStatusMap };

    // Deep Reset: iterate through all active judge panels (1..maxJudges)
    const activePanelsList = Array.from({ length: maxJudges }, (_, i) => i + 1);
    for (let p = 1; p <= maxJudges; p++) {
      const key = String(p);
      updatedJudgeStatus[key] = {
        status: "evaluating",
        updated_at: new Date().toISOString(),
      };
    }

    // Also reset any existing keys in judge_status that are 'submitted' or 'closed'
    Object.keys(updatedJudgeStatus).forEach((k) => {
      if (updatedJudgeStatus[k]?.status === "submitted" || updatedJudgeStatus[k]?.status === "closed") {
        updatedJudgeStatus[k] = {
          ...updatedJudgeStatus[k],
          status: "evaluating",
          updated_at: new Date().toISOString(),
        };
      }
    });

    // 2. Persist into system_settings (guaranteed to succeed and trigger realtime)
    await Promise.all([
      supabase.from("system_settings").upsert({
        setting_key: `judge_status_${eventId}`,
        setting_value: JSON.stringify(updatedJudgeStatus),
        updated_at: new Date().toISOString(),
      }),
      supabase.from("system_settings").upsert({
        setting_key: `locked_judges_${eventId}`,
        setting_value: JSON.stringify(activePanelsList),
        updated_at: new Date().toISOString(),
      }),
    ]);

    // 3. Atomically update events table with status: 'live' (active judging) and reset specific judge status flags
    const comprehensiveUpdate: Record<string, any> = {
      status: "live",
      publication_status: "draft",
      judge_status: updatedJudgeStatus,
      locked_judges: activePanelsList,
      j1_status: "evaluating",
      j2_status: "evaluating",
      j3_status: "evaluating",
      judge_1_status: "evaluating",
      judge_2_status: "evaluating",
      judge_3_status: "evaluating",
      approved_by: null,
      approved_at: null,
    };

    const { error: fullEvtErr } = await supabase
      .from("events")
      .update(comprehensiveUpdate)
      .eq("id", eventId);

    if (fullEvtErr) {
      console.warn("[unlockEventForJudging] Retrying basic event update without legacy columns:", fullEvtErr.message);
      await supabase
        .from("events")
        .update({
          status: "live",
          publication_status: "draft",
          judge_status: updatedJudgeStatus,
          locked_judges: activePanelsList,
        })
        .eq("id", eventId);
    }

    // 4. Ensure candidate records are in pending / draft status and published points are reset
    await supabase
      .from("event_candidates")
      .update({
        status: "pending",
        publication_status: "draft",
        rank: null,
        grade: null,
        grade_points: 0,
        position_points: 0,
        points_awarded: 0,
        total_calculated_points: 0,
      })
      .eq("event_id", eventId);

    // 5. Broadcast Realtime Sync across all connected tablets & admin consoles
    try {
      const syncChannel = supabase.channel("cognizium-realtime-sync");
      await syncChannel.subscribe();
      await syncChannel.send({
        type: "broadcast",
        event: "judge_status_changed",
        payload: {
          eventId,
          judgePanels: activePanelsList,
          status: "evaluating",
          judgeStatus: updatedJudgeStatus,
          lockedJudges: activePanelsList,
        },
      });
      await syncChannel.send({
        type: "broadcast",
        event: "event_config_updated",
        payload: {
          eventId,
          status: "live",
          publication_status: "draft",
          judge_status: updatedJudgeStatus,
          locked_judges: activePanelsList,
        },
      });
      await supabase.removeChannel(syncChannel);
    } catch (realtimeErr) {
      console.warn("[unlockEventForJudging] Realtime broadcast notice:", realtimeErr);
    }

    return true;
  } catch (err: any) {
    console.error("[Supabase Exception] unlockEventForJudging failed:", err?.message || err);
    return false;
  }
}

/**
 * Admin completely resets an event from Publish Center / Results back to pending draft state.
 * Purges judge scores, locks, and wipes test candidate marks.
 */
export async function resetEventForJudging(eventId: string): Promise<boolean> {
  if (typeof window !== "undefined") {
    try {
      const { resetEventAction } = await import("@/app/actions/adminActions");
      const res = await resetEventAction(eventId);
      if (res?.success) return true;
    } catch (e) {
      console.warn("resetEventAction fallback to direct:", e);
    }
  }

  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    // 1. Reset event status to pending & draft
    await supabase
      .from("events")
      .update({
        status: "pending",
        publication_status: "draft",
      })
      .eq("id", eventId);

    // 2. Clear judge status, scores, and locks from system_settings
    await Promise.all([
      supabase.from("system_settings").upsert({
        setting_key: `judge_status_${eventId}`,
        setting_value: "{}",
        updated_at: new Date().toISOString(),
      }),
      supabase.from("system_settings").upsert({
        setting_key: `locked_judges_${eventId}`,
        setting_value: "[]",
        updated_at: new Date().toISOString(),
      }),
      supabase.from("system_settings").upsert({
        setting_key: `judge_scores_${eventId}`,
        setting_value: "{}",
        updated_at: new Date().toISOString(),
      }),
    ]);

    // 3. Wipe candidate marks in event_candidates
    await supabase
      .from("event_candidates")
      .update({
        avg_score: null,
        raw_judge_score: null,
        marks_out_of_100: null,
        points_awarded: 0,
        total_calculated_points: 0,
        rank: null,
        status: "pending",
        publication_status: "draft",
      })
      .eq("event_id", eventId);

    try {
      await supabase
        .from("event_candidates")
        .update({
          mark_judge_1: null,
          mark_judge_2: null,
          mark_judge_3: null,
          final_mark: null,
          grade: null,
          grade_points: 0,
          position_points: 0,
        })
        .eq("event_id", eventId);
    } catch {}

    // 4. Delete associated prize claims
    const { data: eventCands } = await supabase
      .from("event_candidates")
      .select("candidate_id")
      .eq("event_id", eventId);

    if (eventCands && eventCands.length > 0) {
      const candIds = eventCands.map((c: any) => c.candidate_id).filter(Boolean);
      if (candIds.length > 0) {
        await supabase.from("prize_claims").delete().in("candidate_id", candIds);
      }
    }

    return true;
  } catch (err: any) {
    console.error("[Supabase Exception] resetEventForJudging failed:", err?.message || err);
    return false;
  }
}

/**
 * Admin reverts an approved event back to Pending Approvals.
 * Sets status to 'completed', publication_status to 'submitted', and clears approved_by and approved_at.
 */
export async function revertEventApproval(eventId: string): Promise<boolean> {
  if (typeof window !== "undefined") {
    try {
      const { revertEventApprovalServerAction } = await import("@/app/actions/adminActions");
      const res = await revertEventApprovalServerAction(eventId);
      if (res?.success) return true;
    } catch (e) {
      console.warn("revertEventApprovalServerAction fallback to direct:", e);
    }
  }

  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    // 1. Try updating events with approved_by and approved_at set to null
    const { error: updateErr } = await supabase
      .from("events")
      .update({
        status: "completed",
        publication_status: "submitted",
        approved_by: null,
        approved_at: null,
      })
      .eq("id", eventId);

    if (updateErr) {
      console.warn("[revertEventApproval] Fallback without approved_by/approved_at:", updateErr.message);
      await supabase
        .from("events")
        .update({
          status: "completed",
          publication_status: "submitted",
        })
        .eq("id", eventId);
    }

    // 2. Ensure candidate records are in pending / submitted state
    await supabase
      .from("event_candidates")
      .update({
        publication_status: "submitted",
        status: "PENDING_ADMIN_APPROVAL",
      })
      .eq("event_id", eventId);

    return true;
  } catch (err: any) {
    console.error("[Supabase Exception] revertEventApproval failed:", err?.message || err);
    return false;
  }
}

/**
 * Admin approves an event to advance it to Publish Center.
 * Sets status to 'completed', publication_status to 'approved', approved_by, and approved_at.
 */
export async function approveEvent(eventId: string, approvedBy = "Admin"): Promise<boolean> {
  if (typeof window !== "undefined") {
    try {
      const { approveEventServerAction } = await import("@/app/actions/adminActions");
      const res = await approveEventServerAction(eventId, approvedBy);
      if (res?.success) return true;
    } catch (e) {
      console.warn("approveEventServerAction fallback to direct:", e);
    }
  }

  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();

    const { error: updateErr } = await supabase
      .from("events")
      .update({
        status: "completed",
        publication_status: "approved",
        approved_by: approvedBy,
        approved_at: new Date().toISOString(),
      })
      .eq("id", eventId);

    if (updateErr) {
      await supabase
        .from("events")
        .update({
          status: "completed",
          publication_status: "approved",
        })
        .eq("id", eventId);
    }

    return true;
  } catch (err: any) {
    console.error("[Supabase Exception] approveEvent failed:", err?.message || err);
    return false;
  }
}

/**
 * Cleanup Utility: Purge duplicate registration entries from Supabase `event_candidates` table.
 * Retains the earliest created record for each (candidate + event) combination.
 */
export async function cleanupDuplicateRegistrations(): Promise<{ deletedCount: number }> {
  if (!isSupabaseConfigured()) return { deletedCount: 0 };

  try {
    const supabase = createClient();
    const { data: allRegs, error } = await supabase
      .from("event_candidates")
      .select("id, event_id, candidate_id, chest_number, candidate_name, team_name, created_at")
      .order("created_at", { ascending: true });

    if (error || !allRegs || allRegs.length === 0) return { deletedCount: 0 };

    const seenMap = new Map<string, string>();
    const idsToDelete: string[] = [];

    for (const reg of allRegs) {
      const chest = (reg.chest_number || "").trim().toUpperCase();
      const candId = (reg.candidate_id || "").trim().toLowerCase();
      const cName = (reg.candidate_name || "").trim().toLowerCase();
      const tName = (reg.team_name || "").trim().toLowerCase();

      const candKey = chest && chest !== "COG4011" ? chest : cName && tName ? `${cName}@${tName}` : candId;
      const key = `${candKey}::${reg.event_id}`;

      if (seenMap.has(key)) {
        idsToDelete.push(String(reg.id));
      } else {
        seenMap.set(key, String(reg.id));
      }
    }

    if (idsToDelete.length > 0) {
      console.log(`[cleanupDuplicateRegistrations] Deleting ${idsToDelete.length} duplicate registration rows...`);
      for (const id of idsToDelete) {
        await supabase.from("event_candidates").delete().eq("id", id);
      }
    }

    return { deletedCount: idsToDelete.length };
  } catch (err) {
    console.error("Error running duplicate cleanup utility:", err);
    return { deletedCount: 0 };
  }
}

const PORTAL_LOCK_KEY = "is_tl_portal_locked";

/**
 * Fetch Team Leader Portal lock status from Supabase / localStorage.
 * 
 * SCHEMA NOTE: Remember to manually create table 'system_settings' (setting_key text primary key, setting_value text)
 * in your Supabase dashboard if it doesn't exist yet.
 */
export async function fetchPortalLockStatus(customClient?: any): Promise<boolean> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = customClient || createClient();

      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", PORTAL_LOCK_KEY)
        .maybeSingle();

      if (!error && data && data.setting_value !== undefined && data.setting_value !== null) {
        const isLocked = String(data.setting_value).trim() === "true" || data.setting_value === true;
        if (typeof window !== "undefined") {
          localStorage.setItem(PORTAL_LOCK_KEY, isLocked ? "true" : "false");
        }
        return isLocked;
      }
    } catch (err) {
      console.error("Error fetching portal lock status from Supabase:", err);
    }

    // High-reliability Server Action fallback (bypasses browser RLS / network quirks)
    try {
      const serverLocked = await fetchPortalLockStatusServerAction();
      if (typeof window !== "undefined") {
        localStorage.setItem(PORTAL_LOCK_KEY, serverLocked ? "true" : "false");
      }
      return serverLocked;
    } catch (sErr) {
      console.error("Error fetching portal lock status via Server Action:", sErr);
    }
  }

  if (typeof window !== "undefined") {
    const local = localStorage.getItem(PORTAL_LOCK_KEY);
    if (local !== null) {
      return local === "true";
    }
  }

  return false;
}

/**
 * Update Team Leader Portal lock status in Supabase & localStorage using Next.js Server Action.
 */
export async function updatePortalLockStatus(isLocked: boolean, customClient?: any): Promise<boolean> {
  if (typeof window !== "undefined") {
    localStorage.setItem(PORTAL_LOCK_KEY, isLocked ? "true" : "false");
  }

  if (isSupabaseConfigured()) {
    try {
      const res = await togglePortalLockServerAction(isLocked);
      if (!res.success && res.error) {
        console.error("Error updating portal lock status via Server Action:", res.error);
      }
    } catch (err) {
      console.error("Exception updating portal lock status:", err);
    }
  }

  return isLocked;
}


/**
 * Subscribe to real-time changes on Supabase `system_settings` table.
 */
export function subscribeToPortalLockStatus(onChange: (isLocked: boolean) => void, customClient?: any): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }

  const supabase = customClient || createClient();
  const channelName = "portal-lock-channel";

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "system_settings" },
      (payload: any) => {
        const newRow = payload.new as any;
        if (newRow && newRow.setting_key === PORTAL_LOCK_KEY) {
          const isLocked =
            String(newRow.setting_value).trim().toLowerCase() === "true" ||
            newRow.setting_value === true;
          if (typeof window !== "undefined") {
            localStorage.setItem(PORTAL_LOCK_KEY, isLocked ? "true" : "false");
          }
          onChange(isLocked);
        }
      }
    )
    .on(
      "broadcast",
      { event: "lock_change" },
      (payload: any) => {
        if (payload?.payload?.isLocked !== undefined) {
          const isLocked = Boolean(payload.payload.isLocked);
          if (typeof window !== "undefined") {
            localStorage.setItem(PORTAL_LOCK_KEY, isLocked ? "true" : "false");
          }
          onChange(isLocked);
        }
      }
    )
    .subscribe();

  // Active polling fallback every 3 seconds to guarantee strict sync even with network drops
  const intervalId = setInterval(async () => {
    try {
      const isLocked = await fetchPortalLockStatus(supabase);
      onChange(isLocked);
    } catch {}
  }, 3000);

  return () => {
    clearInterval(intervalId);
    try {
      supabase.removeChannel(channel);
    } catch (err) {
      console.error("Error removing realtime portal-lock-channel:", err);
    }
  };
}

const LAST_PUBLISHED_TELEMETRY_KEY = "last_published_team_points";

/**
 * Fetch Last Published Telemetry (timestamp & event count) from Supabase / localStorage.
 */
export async function fetchLastPublishedTelemetry(customClient?: any): Promise<{
  timestamp: string | null;
  eventCount: number;
}> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = customClient || createClient();
      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_value, updated_at")
        .eq("setting_key", LAST_PUBLISHED_TELEMETRY_KEY)
        .maybeSingle();

      if (!error && data && data.setting_value) {
        try {
          const parsed = JSON.parse(data.setting_value);
          const res = {
            timestamp: parsed.timestamp || data.updated_at || null,
            eventCount:
              typeof parsed.event_count === "number"
                ? parsed.event_count
                : typeof parsed.eventCount === "number"
                ? parsed.eventCount
                : 0,
          };
          if (typeof window !== "undefined") {
            localStorage.setItem(LAST_PUBLISHED_TELEMETRY_KEY, JSON.stringify(res));
          }
          return res;
        } catch {}
      }
    } catch (err) {
      console.error("Error fetching last published telemetry from Supabase:", err);
    }
  }

  if (typeof window !== "undefined") {
    try {
      const local = localStorage.getItem(LAST_PUBLISHED_TELEMETRY_KEY);
      if (local) {
        const parsed = JSON.parse(local);
        return {
          timestamp: parsed.timestamp || null,
          eventCount:
            typeof parsed.event_count === "number"
              ? parsed.event_count
              : typeof parsed.eventCount === "number"
              ? parsed.eventCount
              : 0,
        };
      }
    } catch {}
  }

  return { timestamp: null, eventCount: 0 };
}

/**
 * Save Last Published Telemetry (timestamp & event count) to Supabase & localStorage.
 */
export async function saveLastPublishedTelemetry(
  eventCount: number,
  timestamp?: string
): Promise<boolean> {
  const ts = timestamp || new Date().toISOString();
  const payload = { timestamp: ts, event_count: eventCount };

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(LAST_PUBLISHED_TELEMETRY_KEY, JSON.stringify(payload));
    } catch {}
  }

  try {
    const res = await saveLastPublishedTelemetryAction(eventCount, ts);
    return res.success;
  } catch (err) {
    console.error("Error saving last published telemetry via action:", err);
    return false;
  }
}

// Re-export individual standings calculation utility
export { calculateIndividualStandings } from "./pointCalculator";
export type { IndividualStanding } from "./pointCalculator";

/**
 * Persists an event's schedule (start_time, end_time, venue_name) into events table and system_settings.
 */
export async function updateEventScheduleInDb(
  eventId: string,
  schedule: {
    start_time?: string | null;
    end_time?: string | null;
    venue_name?: string | null;
  }
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const venue = (schedule.venue_name || "").trim();
    const startTime = schedule.start_time || null;
    const endTime = schedule.end_time || null;

    // 1. Try direct update on events table with new columns + legacy columns
    const fullPayload: Record<string, any> = {
      venue: venue,
      scheduled_time: startTime,
      start_time: startTime,
      end_time: endTime,
      venue_name: venue,
    };

    const { error: fullErr } = await supabase
      .from("events")
      .update(fullPayload)
      .eq("id", eventId);

    if (fullErr) {
      console.warn("[updateEventScheduleInDb] Full update fallback to basic columns:", fullErr.message);
      // Fallback update on basic native columns
      await supabase
        .from("events")
        .update({
          venue: venue,
          scheduled_time: startTime,
        })
        .eq("id", eventId);
    }

    // 2. Guaranteed persistence in system_settings for 100% reliability
    const schedulePayload = {
      start_time: startTime,
      end_time: endTime,
      venue_name: venue,
      updated_at: new Date().toISOString(),
    };

    await supabase.from("system_settings").upsert({
      setting_key: `event_schedule_${eventId}`,
      setting_value: JSON.stringify(schedulePayload),
      updated_at: new Date().toISOString(),
    });

    return true;
  } catch (err: any) {
    console.error("[updateEventScheduleInDb] Failed:", err?.message || err);
    return false;
  }
}

/**
 * Bulk updates schedules for multiple events.
 */
export async function bulkUpdateEventSchedulesInDb(
  schedules: Array<{
    eventId: string;
    start_time: string;
    end_time: string;
    venue_name: string;
  }>
): Promise<{ success: boolean; count: number }> {
  if (!isSupabaseConfigured()) return { success: true, count: schedules.length };

  let successCount = 0;
  for (const item of schedules) {
    const ok = await updateEventScheduleInDb(item.eventId, {
      start_time: item.start_time,
      end_time: item.end_time,
      venue_name: item.venue_name,
    });
    if (ok) successCount++;
  }

  return { success: successCount > 0, count: successCount };
}

/**
 * Log an administrative action to the audit trail.
 */
export async function logAdminAction(
  actionType: string,
  description: string,
  details: Record<string, any> = {},
  adminUserId: string = "admin"
): Promise<boolean> {
  try {
    const res = await logAdminActionServerAction(actionType, description, details, adminUserId);
    return Boolean(res?.success);
  } catch (err) {
    console.warn("[logAdminAction] Client call failed:", err);
    return false;
  }
}

/**
 * Fetch latest administrative logs.
 */
export async function fetchAdminLogs(limit: number = 50): Promise<AdminLogItem[]> {
  try {
    return await fetchAdminLogsAction(limit);
  } catch (err) {
    console.warn("[fetchAdminLogs] Error fetching logs:", err);
    return [];
  }
}

/**
 * Clear administrative logs.
 */
export async function clearAdminLogs(): Promise<boolean> {
  try {
    const res = await clearAdminLogsAction();
    return Boolean(res?.success);
  } catch (err) {
    console.warn("[clearAdminLogs] Error clearing logs:", err);
    return false;
  }
}

/**
 * Subscribe to realtime updates for administrative logs.
 */
export function subscribeToAdminLogs(
  onNewLog: (log: AdminLogItem) => void,
  onCleared?: () => void
): () => void {
  if (!isSupabaseConfigured()) return () => {};

  try {
    const supabase = createClient();
    const rand = Math.random().toString(36).substring(2, 8);
    const channelName = `admin-logs-realtime-${rand}`;

    const channel = supabase
      .channel(channelName)
      .on("broadcast", { event: "new_admin_log" }, (payload: any) => {
        if (payload?.payload) {
          onNewLog(payload.payload as AdminLogItem);
        }
      })
      .on("broadcast", { event: "admin_logs_cleared" }, () => {
        if (onCleared) onCleared();
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_logs" },
        (payload: any) => {
          if (payload?.new) {
            onNewLog(payload.new as AdminLogItem);
          }
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {}
    };
  } catch {
    return () => {};
  }
}

/**
 * Fetch latest published media assets from Supabase `media_assets` table.
 * Falls back to server action / system_settings if schema cache hasn't loaded media_assets yet.
 */
export async function fetchLatestMediaAssets(limit: number = 8): Promise<MediaAsset[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("media_assets")
      .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url, is_published, is_archived, display_order")
      .eq("is_published", true)
      .eq("is_archived", false)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(limit);

    if (!error && Array.isArray(data)) {
      return data as MediaAsset[];
    }

    // Fallback via server action with publishedOnly constraint
    const { fetchMediaAssetsServerAction } = await import("@/app/actions/mediaActions");
    const res = await fetchMediaAssetsServerAction({ publishedOnly: true });
    if (res.success && Array.isArray(res.data)) {
      return res.data.slice(0, limit);
    }
    return [];
  } catch (err) {
    console.warn("[fetchLatestMediaAssets] query exception, falling back to server action:", err);
    try {
      const { fetchMediaAssetsServerAction } = await import("@/app/actions/mediaActions");
      const res = await fetchMediaAssetsServerAction({ publishedOnly: true });
      if (res.success && Array.isArray(res.data)) {
        return res.data.slice(0, limit);
      }
    } catch {}
    return [];
  }
}

/**
 * Fetch the centrally configured Google Drive HD Folder URL for Supabase Gallery.
 * Used across the public gallery to resolve high-resolution original photo downloads.
 */
export async function fetchGalleryHdDriveFolderUrl(): Promise<string | null> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", "gallery_hd_drive_folder_url")
      .maybeSingle();

    if (!error && data?.setting_value) {
      const val = String(data.setting_value).trim();
      return val || null;
    }
  } catch (err) {
    console.warn("[fetchGalleryHdDriveFolderUrl] Client query notice:", err);
  }

  // Fallback to server action
  try {
    const { fetchGalleryHdDriveFolderUrlAction } = await import("@/app/actions/mediaActions");
    const res = await fetchGalleryHdDriveFolderUrlAction();
    if (res.success) {
      return res.url || null;
    }
  } catch {}

  return null;
}

/**
 * Subscribe to real-time additions, updates, or deletions of media assets.
 */
export function subscribeToMediaAssetsUpdates(onUpdate: () => void): () => void {
  try {
    const supabase = createClient();
    const rand = Math.random().toString(36).substring(2, 8);
    const channelName = `media-assets-realtime-${rand}`;

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "media_assets" },
        () => {
          onUpdate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_settings", filter: "setting_key=eq.festival_media_assets_store" },
        () => {
          onUpdate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_settings", filter: "setting_key=eq.gallery_hd_drive_folder_url" },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {}
    };
  } catch {
    return () => {};
  }
}

/**
 * Subscribe to real-time updates on the teams table (e.g. when Admin publishes team points).
 */
export function subscribeToTeamsUpdates(onUpdate: (payload?: any) => void): () => void {
  try {
    const supabase = createClient();
    const rand = Math.random().toString(36).substring(2, 8);
    const channelName = `teams-standings-realtime-${rand}`;

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "teams" },
        () => {
          onUpdate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_settings", filter: "setting_key=eq.last_published_telemetry" },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {}
    };
  } catch {
    return () => {};
  }
}

/**
 * Subscribe to real-time updates for stage announcer console (events & announcements).
 */
export function subscribeToAnnounceEventsUpdates(onUpdate: (payload?: any) => void): () => void {
  try {
    const supabase = createClient();
    const rand = Math.random().toString(36).substring(2, 8);
    const channelName = `announce-events-realtime-${rand}`;

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        () => {
          onUpdate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_settings" },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {}
    };
  } catch {
    return () => {};
  }
}


