import { createClient } from "@/lib/supabase/client";
import {
  Team,
  Candidate,
  CompetitionEvent,
  EventCandidate,
  Certificate,
  PrizeClaim,
} from "@/lib/types";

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

// Initial fallback seeds used solely for initial Supabase Postgres table seeding
const INITIAL_SEED_TEAMS: Team[] = [
  { id: "team-bagdad", name: "Bagdad", code: "BAG", houseCode: "BAG", passcode: "BAG001", team_index: 1, color_hex: "#3B82F6", logo_symbol: "BAG", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 45, HI_ZONE_INTER: 0, D_ZONE: 42, P_ZONE: 35 }, total_points: 122, gold_count: 5, silver_count: 4, bronze_count: 3 },
  { id: "team-khurasan", name: "Khurasan", code: "KHU", houseCode: "KHU", passcode: "KHU001", team_index: 2, color_hex: "#10B981", logo_symbol: "KHU", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 40, HI_ZONE_INTER: 0, D_ZONE: 38, P_ZONE: 38 }, total_points: 116, gold_count: 4, silver_count: 4, bronze_count: 3 },
  { id: "team-qurthuba", name: "Qurthuba", code: "QUR", houseCode: "QUR", passcode: "QUR001", team_index: 3, color_hex: "#EF4444", logo_symbol: "QUR", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 42, HI_ZONE_INTER: 0, D_ZONE: 35, P_ZONE: 40 }, total_points: 117, gold_count: 4, silver_count: 5, bronze_count: 2 },
  { id: "team-dimashq", name: "Dimashq", code: "DIM", houseCode: "DIM", passcode: "DIM001", team_index: 4, color_hex: "#EC4899", logo_symbol: "DIM", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 48, D_ZONE: 0, P_ZONE: 0 }, total_points: 48, gold_count: 2, silver_count: 2, bronze_count: 1 },
  { id: "team-misr", name: "Misr", code: "MIS", houseCode: "MIS", passcode: "MIS001", team_index: 5, color_hex: "#F59E0B", logo_symbol: "MIS", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 44, D_ZONE: 0, P_ZONE: 0 }, total_points: 44, gold_count: 2, silver_count: 1, bronze_count: 2 },
  { id: "team-andalus", name: "Andalus", code: "AND", houseCode: "AND", passcode: "AND001", team_index: 6, color_hex: "#8B5CF6", logo_symbol: "AND", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 40, D_ZONE: 0, P_ZONE: 0 }, total_points: 40, gold_count: 1, silver_count: 3, bronze_count: 1 },
  { id: "team-ifriqiya", name: "Ifriqiya", code: "IFR", houseCode: "IFR", passcode: "IFR001", team_index: 7, color_hex: "#06B6D4", logo_symbol: "IFR", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 36, D_ZONE: 0, P_ZONE: 0 }, total_points: 36, gold_count: 1, silver_count: 2, bronze_count: 1 },
  { id: "team-rayy", name: "Rayy", code: "RAY", houseCode: "RAY", passcode: "RAY001", team_index: 1, color_hex: "#34D399", logo_symbol: "RAY", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 36, P_ZONE: 0 }, total_points: 36, gold_count: 1, silver_count: 2, bronze_count: 1 },
  { id: "team-fustat", name: "Fustat", code: "FUS", houseCode: "FUS", passcode: "FUS001", team_index: 2, color_hex: "#FBBF24", logo_symbol: "FUS", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 30, P_ZONE: 0 }, total_points: 30, gold_count: 1, silver_count: 1, bronze_count: 1 },
  { id: "team-samarqand", name: "Samarqand", code: "SAM", houseCode: "SAM", passcode: "SAM001", team_index: 3, color_hex: "#A78BFA", logo_symbol: "SAM", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 26, P_ZONE: 0 }, total_points: 26, gold_count: 0, silver_count: 1, bronze_count: 2 }
];

const INITIAL_SEED_EVENTS: CompetitionEvent[] = [
  { id: "evt-01", name: "Oil Painting Championship", category: "Fine Arts", bucket: "HI_ZONE_CAMPUS", venue: "Main Art Studio (Hall A)", scheduled_time: "2026-08-12T10:00:00Z", max_judges: 3, status: "completed", enrolled_count: 14 },
  { id: "evt-02", name: "Digital Character Design", category: "Digital Media", bucket: "HI_ZONE_INTER", venue: "Computer Lab 2", scheduled_time: "2026-08-12T11:30:00Z", max_judges: 3, status: "live", enrolled_count: 18 },
  { id: "evt-03", name: "3D Clay Sculpture", category: "Sculpture & Craft", bucket: "D_ZONE", venue: "Sculpture Courtyard", scheduled_time: "2026-08-12T14:00:00Z", max_judges: 3, status: "live", enrolled_count: 12 },
  { id: "evt-04", name: "Charcoal Expressive Portrait", category: "Sketching", bucket: "P_ZONE", venue: "Studio B", scheduled_time: "2026-08-12T15:30:00Z", max_judges: 3, status: "pending", enrolled_count: 16 },
  { id: "evt-05", name: "Watercolor Impressionism", category: "Fine Arts", bucket: "GENERAL", venue: "Gallery Terrace", scheduled_time: "2026-08-13T09:30:00Z", max_judges: 3, status: "pending", enrolled_count: 20 }
];

const INITIAL_SEED_REGISTRATIONS: EventCandidate[] = [
  { id: "ec-101", event_id: "evt-01", candidate_id: "cand-1", candidate_name: "Student 1", chest_number: "COG4011", team_name: "Bagdad", team_color: "#3B82F6", checkin_status: "checked_in", rank: 1, points_awarded: 10, avg_score: 9.8, section: "Hizone" },
  { id: "ec-102", event_id: "evt-01", candidate_id: "cand-41", candidate_name: "Student 41", chest_number: "COG4021", team_name: "Khurasan", team_color: "#10B981", checkin_status: "checked_in", rank: 2, points_awarded: 7, avg_score: 9.2, section: "Hizone" },
  { id: "ec-103", event_id: "evt-01", candidate_id: "cand-81", candidate_name: "Student 81", chest_number: "COG4031", team_name: "Qurthuba", team_color: "#EF4444", checkin_status: "checked_in", rank: 3, points_awarded: 5, avg_score: 8.7, section: "Hizone" },
  { id: "ec-104", event_id: "evt-02", candidate_id: "cand-121", candidate_name: "Student 121", chest_number: "COG4041", team_name: "Dimashq", team_color: "#EC4899", checkin_status: "checked_in", rank: 1, points_awarded: 10, avg_score: 9.5, section: "Hizone" },
  { id: "ec-105", event_id: "evt-03", candidate_id: "cand-296", candidate_name: "Student 296", chest_number: "COG5011", team_name: "Rayy", team_color: "#34D399", checkin_status: "pending", points_awarded: 0, section: "Dzone" }
];

/**
 * Automatically seed initial data into Supabase if empty.
 */
export async function seedInitialSupabaseData(): Promise<void> {
  if (!isSupabaseConfigured()) return;

  try {
    const supabase = createClient();

    // Check if teams exist
    const { data: existingTeams } = await supabase.from("teams").select("id").limit(1);
    if (!existingTeams || existingTeams.length === 0) {
      console.log("Seeding initial teams into Supabase...");
      const teamsPayload = INITIAL_SEED_TEAMS.map((t) => ({
        name: t.name,
        code: t.code,
        house_code: t.houseCode,
        passcode: t.passcode,
        team_index: t.team_index,
        color_hex: t.color_hex,
        logo_symbol: t.logo_symbol,
        zone: t.zone,
        participating_zones: t.participating_zones,
        zone_points: t.zone_points,
        total_points: t.total_points,
        gold_count: t.gold_count,
        silver_count: t.silver_count,
        bronze_count: t.bronze_count,
      }));
      await supabase.from("teams").insert(teamsPayload);
    }

    // Check if events exist
    const { data: existingEvents } = await supabase.from("events").select("id").limit(1);
    if (!existingEvents || existingEvents.length === 0) {
      console.log("Seeding initial events into Supabase...");
      const eventsPayload = INITIAL_SEED_EVENTS.map((e) => ({
        name: e.name,
        category: e.category,
        bucket: e.bucket,
        venue: e.venue,
        scheduled_time: e.scheduled_time,
        max_judges: e.max_judges,
        status: e.status,
        enrolled_count: e.enrolled_count,
      }));
      await supabase.from("events").insert(eventsPayload);
    }

    // Check if event_candidates exist
    const { data: existingRegs } = await supabase.from("event_candidates").select("id").limit(1);
    if (!existingRegs || existingRegs.length === 0) {
      console.log("Seeding initial event candidates into Supabase...");
      const regsPayload = INITIAL_SEED_REGISTRATIONS.map((r) => ({
        event_id: r.event_id,
        candidate_id: r.candidate_id,
        candidate_name: r.candidate_name,
        team_name: r.team_name,
        team_color: r.team_color,
        checkin_status: r.checkin_status,
        checked_in_at: r.checked_in_at || null,
        rank: r.rank || null,
        points_awarded: r.points_awarded || 0,
        avg_score: r.avg_score || null,
        chest_number: r.chest_number || "COG4011",
        section: r.section || "Hizone",
      }));
      await supabase.from("event_candidates").insert(regsPayload);
    }
  } catch (err) {
    console.error("Error seeding initial data into Supabase:", err);
  }
}

/**
 * Fetch all registrations from Supabase `event_candidates` table.
 */
export async function fetchRegistrations(): Promise<EventCandidate[]> {
  if (!isSupabaseConfigured()) {
    return INITIAL_SEED_REGISTRATIONS;
  }

  try {
    const supabase = createClient();
    await seedInitialSupabaseData();

    const { data, error } = await supabase
      .from("event_candidates")
      .select("*")
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) {
      return INITIAL_SEED_REGISTRATIONS;
    }

    return data.map((item: any) => ({
      id: item.id,
      event_id: item.event_id,
      candidate_id: item.candidate_id || `cand-${item.id}`,
      candidate_name: item.candidate_name,
      team_name: item.team_name,
      team_color: item.team_color,
      checkin_status: item.checkin_status as "pending" | "checked_in",
      checked_in_at: item.checked_in_at || undefined,
      rank: item.rank || undefined,
      points_awarded: item.points_awarded || 0,
      avg_score: item.avg_score || undefined,
      chest_number: item.chest_number || "COG4011",
      section: item.section as "Hizone" | "Pzone" | "Dzone",
    }));
  } catch (err) {
    console.error("Unexpected error fetching registrations:", err);
    return INITIAL_SEED_REGISTRATIONS;
  }
}

/**
 * Fetch teams from Supabase `teams` table.
 */
export async function fetchTeams(): Promise<Team[]> {
  if (!isSupabaseConfigured()) return INITIAL_SEED_TEAMS;

  try {
    const supabase = createClient();
    await seedInitialSupabaseData();

    const { data, error } = await supabase.from("teams").select("*");
    if (error || !data || data.length === 0) return INITIAL_SEED_TEAMS;

    return data.map((t: any) => ({
      id: t.id,
      name: t.name,
      code: t.code,
      houseCode: t.house_code || t.code,
      passcode: t.passcode,
      team_index: t.team_index || 1,
      color_hex: t.color_hex,
      logo_symbol: t.logo_symbol || t.code || "TEAM",
      zone: t.zone,
      participating_zones: t.participating_zones || [],
      zone_points: t.zone_points || { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 },
      total_points: t.total_points || 0,
      gold_count: t.gold_count || 0,
      silver_count: t.silver_count || 0,
      bronze_count: t.bronze_count || 0,
    }));
  } catch (err) {
    console.error("Error fetching teams from Supabase:", err);
    return INITIAL_SEED_TEAMS;
  }
}

/**
 * Fetch events from Supabase `events` table.
 */
export async function fetchEvents(): Promise<CompetitionEvent[]> {
  if (!isSupabaseConfigured()) return INITIAL_SEED_EVENTS;

  try {
    const supabase = createClient();
    await seedInitialSupabaseData();

    const { data, error } = await supabase.from("events").select("*");
    if (error || !data || data.length === 0) return INITIAL_SEED_EVENTS;

    return data.map((e: any) => ({
      id: e.id,
      name: e.name,
      category: e.category,
      bucket: e.bucket,
      venue: e.venue,
      scheduled_time: e.scheduled_time,
      max_judges: e.max_judges,
      status: e.status,
      enrolled_count: e.enrolled_count,
    }));
  } catch (err) {
    console.error("Error fetching events from Supabase:", err);
    return INITIAL_SEED_EVENTS;
  }
}

/**
 * Fetch candidates from Supabase or derive from registrations.
 */
export async function fetchCandidates(): Promise<Candidate[]> {
  const registrations = await fetchRegistrations();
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
        class_grade: `Grade 11-A`,
        qr_hash: `qr_hash_${r.candidate_id}`,
        total_points: r.points_awarded || 10,
      });
    }
  });

  return Array.from(candidatesMap.values());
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
 * Fetch prize claims from Supabase `prize_claims` table or derive from top candidates.
 */
export async function fetchPrizeClaims(): Promise<PrizeClaim[]> {
  if (!isSupabaseConfigured()) {
    const registrations = await fetchRegistrations();
    const topRegs = registrations.filter((r) => r.points_awarded > 0);

    return topRegs.map((r, idx) => ({
      id: `prize-${idx + 1}`,
      candidate_id: r.candidate_id,
      candidate_name: r.candidate_name,
      chest_number: r.chest_number || "COG4011",
      team_name: r.team_name,
      team_color: r.team_color,
      total_points: r.points_awarded * 3 + 10,
      prize_tier: r.rank === 1 ? "Gold Champion Cup (25+ Pts)" : "Silver Star (20+ Pts)",
      status: r.rank === 1 ? "Achieved" : "Claimed",
      updated_at: new Date().toISOString(),
    }));
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase.from("prize_claims").select("*");
    if (error || !data || data.length === 0) {
      const registrations = await fetchRegistrations();
      const topRegs = registrations.filter((r) => r.points_awarded > 0);

      return topRegs.map((r, idx) => ({
        id: `prize-${idx + 1}`,
        candidate_id: r.candidate_id,
        candidate_name: r.candidate_name,
        chest_number: r.chest_number || "COG4011",
        team_name: r.team_name,
        team_color: r.team_color,
        total_points: r.points_awarded * 3 + 10,
        prize_tier: r.rank === 1 ? "Gold Champion Cup (25+ Pts)" : "Silver Star (20+ Pts)",
        status: r.rank === 1 ? "Achieved" : "Claimed",
        updated_at: new Date().toISOString(),
      }));
    }

    return data.map((item: any) => ({
      id: item.id,
      candidate_id: item.candidate_id,
      candidate_name: item.candidate_name,
      chest_number: item.chest_number || "COG4011",
      team_name: item.team_name,
      team_color: item.team_color,
      total_points: item.total_points || 0,
      prize_tier: item.prize_tier || "Achievement Award",
      status: item.status as "Achieved" | "Claimed",
      updated_at: item.updated_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error fetching prize claims from Supabase:", err);
    return [];
  }
}

/**
 * Insert or update a prize claim record in Supabase `prize_claims` table.
 */
export async function insertPrizeClaim(claim: PrizeClaim): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const generatedId =
      claim.id ||
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `prize-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`);

    const payload = {
      id: generatedId,
      candidate_id: claim.candidate_id || "cand-1",
      candidate_name: claim.candidate_name || "Candidate",
      chest_number: claim.chest_number || "COG4011",
      team_name: claim.team_name || "House",
      team_color: claim.team_color || "#3B82F6",
      total_points: claim.total_points || 0,
      prize_tier: claim.prize_tier || "Gold Champion Cup (25+ Pts)",
      status: claim.status || "Achieved",
      updated_at: claim.updated_at || new Date().toISOString(),
    };

    const { error } = await supabase.from("prize_claims").upsert([payload]);

    if (error) {
      const errorDetails = error.message || error.details || error.hint || JSON.stringify(error, null, 2);
      console.error("Failed to insert prize claim into Supabase:", errorDetails, error);
      return false;
    }
    return true;
  } catch (err: any) {
    const errMessage = err?.message || JSON.stringify(err);
    console.error("Error inserting prize claim:", errMessage, err);
    return false;
  }
}

/**
 * Insert a new registration into Supabase `event_candidates` table.
 */
export async function insertRegistration(reg: EventCandidate): Promise<EventCandidate> {
  if (!isSupabaseConfigured()) return reg;

  try {
    const supabase = createClient();
    const payload = {
      event_id: reg.event_id,
      candidate_id: reg.candidate_id || null,
      candidate_name: reg.candidate_name,
      team_name: reg.team_name,
      team_color: reg.team_color,
      checkin_status: reg.checkin_status,
      checked_in_at: reg.checked_in_at || null,
      rank: reg.rank || null,
      points_awarded: reg.points_awarded || 0,
      avg_score: reg.avg_score || null,
      chest_number: reg.chest_number,
      section: reg.section || "Hizone",
    };

    const { data, error } = await supabase
      .from("event_candidates")
      .insert([payload])
      .select("*")
      .single();

    if (error) {
      console.error("Supabase insert error:", error);
      return reg;
    }

    if (data) {
      return {
        ...reg,
        id: data.id,
      };
    }
  } catch (err) {
    console.error("Failed to insert registration into Supabase:", err);
  }

  return reg;
}

/**
 * Delete a registration from Supabase `event_candidates` table.
 */
export async function deleteRegistration(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("event_candidates")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Supabase delete error:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Failed to delete registration from Supabase:", err);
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
    return true;
  } catch (err) {
    console.error("Error updating event status:", err);
    return false;
  }
}

/**
 * Update checkin status for candidate in Supabase.
 */
export async function updateCheckinStatus(candidateId: string, eventId: string, status: 'checked_in' | 'pending' = 'checked_in'): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("event_candidates")
      .update({ checkin_status: status, checked_in_at: new Date().toISOString() })
      .eq("candidate_id", candidateId)
      .eq("event_id", eventId);

    if (error) {
      console.error("Failed to update checkin status:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Error updating checkin status:", err);
    return false;
  }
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
export async function updateTeamPoints(
  teamId: string,
  total_points: number,
  gold_count: number,
  silver_count: number,
  bronze_count: number,
  zone_points?: Record<string, number>
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const updatePayload: any = {
      total_points,
      gold_count,
      silver_count,
      bronze_count,
    };
    if (zone_points) {
      updatePayload.zone_points = zone_points;
    }

    const { error } = await supabase
      .from("teams")
      .update(updatePayload)
      .eq("id", teamId);

    if (error) {
      console.error("Failed to update team points in Supabase:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Error updating team points:", err);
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
  const channel = supabase
    .channel("realtime-event-candidates")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "event_candidates" },
      (payload) => {
        const item = payload.new;
        const reg: EventCandidate = {
          id: item.id,
          event_id: item.event_id,
          candidate_id: item.candidate_id || `cand-${item.id}`,
          candidate_name: item.candidate_name,
          team_name: item.team_name,
          team_color: item.team_color,
          checkin_status: item.checkin_status as "pending" | "checked_in",
          checked_in_at: item.checked_in_at || undefined,
          rank: item.rank || undefined,
          points_awarded: item.points_awarded || 0,
          avg_score: item.avg_score || undefined,
          chest_number: item.chest_number || "COG4011",
          section: item.section as "Hizone" | "Pzone" | "Dzone",
        };
        onInsert(reg);
      }
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "event_candidates" },
      (payload) => {
        if (payload.old && payload.old.id) {
          onDelete(payload.old.id);
        }
      }
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "event_candidates" },
      (payload) => {
        const item = payload.new;
        const reg: EventCandidate = {
          id: item.id,
          event_id: item.event_id,
          candidate_id: item.candidate_id || `cand-${item.id}`,
          candidate_name: item.candidate_name,
          team_name: item.team_name,
          team_color: item.team_color,
          checkin_status: item.checkin_status as "pending" | "checked_in",
          checked_in_at: item.checked_in_at || undefined,
          rank: item.rank || undefined,
          points_awarded: item.points_awarded || 0,
          avg_score: item.avg_score || undefined,
          chest_number: item.chest_number || "COG4011",
          section: item.section as "Hizone" | "Pzone" | "Dzone",
        };
        onUpdate(reg);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
