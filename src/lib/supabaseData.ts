import { createClient } from "@/lib/supabase/client";
import {
  Team,
  Candidate,
  CompetitionEvent,
  EventCandidate,
  Certificate,
  PrizeClaim,
  ZonePoints,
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
  { id: "team-nablax", name: "NABLAX", code: "NAB", houseCode: "NAB", passcode: "NAB001", team_index: 1, color_hex: "#3B82F6", logo_symbol: "NAB", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 45, HI_ZONE_INTER: 0, D_ZONE: 42, P_ZONE: 35 }, total_points: 122, gold_count: 5, silver_count: 4, bronze_count: 3 },
  { id: "team-matrix", name: "MATRIX", code: "MAT", houseCode: "MAT", passcode: "MAT001", team_index: 2, color_hex: "#10B981", logo_symbol: "MAT", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 40, HI_ZONE_INTER: 0, D_ZONE: 38, P_ZONE: 38 }, total_points: 116, gold_count: 4, silver_count: 4, bronze_count: 3 },
  { id: "team-scalarx", name: "SCALARX", code: "SCA", houseCode: "SCA", passcode: "SCA001", team_index: 3, color_hex: "#EF4444", logo_symbol: "SCA", zone: "HI_ZONE", participating_zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"], zone_points: { HI_ZONE_CAMPUS: 42, HI_ZONE_INTER: 0, D_ZONE: 35, P_ZONE: 40 }, total_points: 117, gold_count: 4, silver_count: 5, bronze_count: 2 },
  { id: "team-deciphy", name: "DECIPHY", code: "DEC", houseCode: "DEC", passcode: "DEC001", team_index: 4, color_hex: "#EC4899", logo_symbol: "DEC", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 48, D_ZONE: 0, P_ZONE: 0 }, total_points: 48, gold_count: 2, silver_count: 2, bronze_count: 1 },
  { id: "team-axiophy", name: "AXIOPHY", code: "AXI", houseCode: "AXI", passcode: "AXI001", team_index: 5, color_hex: "#F59E0B", logo_symbol: "AXI", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 44, D_ZONE: 0, P_ZONE: 0 }, total_points: 44, gold_count: 2, silver_count: 1, bronze_count: 2 },
  { id: "team-ethophy", name: "ETHOPHY", code: "ETH", houseCode: "ETH", passcode: "ETH001", team_index: 6, color_hex: "#8B5CF6", logo_symbol: "ETH", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 40, D_ZONE: 0, P_ZONE: 0 }, total_points: 40, gold_count: 1, silver_count: 3, bronze_count: 1 },
  { id: "team-radiphy", name: "RADIPHY", code: "RAD", houseCode: "RAD", passcode: "RAD001", team_index: 7, color_hex: "#06B6D4", logo_symbol: "RAD", zone: "HI_ZONE", participating_zones: ["HI_ZONE_INTER"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 36, D_ZONE: 0, P_ZONE: 0 }, total_points: 36, gold_count: 1, silver_count: 2, bronze_count: 1 },
  { id: "team-nomophy", name: "NOMOPHY", code: "NOM", houseCode: "NOM", passcode: "NOM001", team_index: 1, color_hex: "#34D399", logo_symbol: "NOM", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 36, P_ZONE: 0 }, total_points: 36, gold_count: 1, silver_count: 2, bronze_count: 1 },
  { id: "team-logiphy", name: "LOGIPHY", code: "LOG", houseCode: "LOG", passcode: "LOG001", team_index: 2, color_hex: "#FBBF24", logo_symbol: "LOG", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 30, P_ZONE: 0 }, total_points: 30, gold_count: 1, silver_count: 1, bronze_count: 1 },
  { id: "team-metriphy", name: "METRIPHY", code: "MET", houseCode: "MET", passcode: "MET001", team_index: 3, color_hex: "#A78BFA", logo_symbol: "MET", zone: "D_ZONE", participating_zones: ["D_ZONE"], zone_points: { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 26, P_ZONE: 0 }, total_points: 26, gold_count: 0, silver_count: 1, bronze_count: 2 }
];

const INITIAL_SEED_EVENTS: CompetitionEvent[] = [
  { id: "evt-01", name: "Oil Painting Championship", category: "Fine Arts", bucket: "HI_ZONE_CAMPUS", venue: "Main Art Studio (Hall A)", scheduled_time: "2026-08-12T10:00:00Z", max_judges: 3, status: "completed", enrolled_count: 14 },
  { id: "evt-02", name: "Digital Character Design", category: "Digital Media", bucket: "HI_ZONE_INTER", venue: "Computer Lab 2", scheduled_time: "2026-08-12T11:30:00Z", max_judges: 3, status: "live", enrolled_count: 18 },
  { id: "evt-03", name: "3D Clay Sculpture", category: "Sculpture & Craft", bucket: "D_ZONE", venue: "Sculpture Courtyard", scheduled_time: "2026-08-12T14:00:00Z", max_judges: 3, status: "live", enrolled_count: 12 },
  { id: "evt-04", name: "Charcoal Expressive Portrait", category: "Sketching", bucket: "P_ZONE", venue: "Studio B", scheduled_time: "2026-08-12T15:30:00Z", max_judges: 3, status: "pending", enrolled_count: 16 },
  { id: "evt-05", name: "Watercolor Impressionism", category: "Fine Arts", bucket: "GENERAL", venue: "Gallery Terrace", scheduled_time: "2026-08-13T09:30:00Z", max_judges: 3, status: "pending", enrolled_count: 20 }
];

const INITIAL_SEED_REGISTRATIONS: EventCandidate[] = [
  { id: "ec-101", event_id: "evt-01", candidate_id: "cand-1", candidate_name: "Student 1", chest_number: "COG4011", team_name: "NABLAX", team_color: "#3B82F6", checkin_status: "checked_in", points_awarded: 0, section: "Hizone" },
  { id: "ec-102", event_id: "evt-01", candidate_id: "cand-41", candidate_name: "Student 41", chest_number: "COG4021", team_name: "MATRIX", team_color: "#10B981", checkin_status: "checked_in", points_awarded: 0, section: "Hizone" },
  { id: "ec-103", event_id: "evt-01", candidate_id: "cand-81", candidate_name: "Student 81", chest_number: "COG4031", team_name: "SCALARX", team_color: "#EF4444", checkin_status: "checked_in", points_awarded: 0, section: "Hizone" },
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
 * Fetch all registrations from Supabase `event_candidates` table.
 */
export async function fetchRegistrations(): Promise<EventCandidate[]> {
  if (!isSupabaseConfigured()) {
    return INITIAL_SEED_REGISTRATIONS;
  }

  try {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("event_candidates")
      .select("*")
      .order("created_at", { ascending: false });

    if (error || !data) {
      if (error) console.error("Error fetching registrations:", error);
      return [];
    }

    return data.map((item: any) => ({
      id: String(item.id),
      event_id: item.event_id,
      candidate_id: item.candidate_id || `cand-${item.id}`,
      candidate_name: item.candidate_name,
      team_name: item.team_name,
      team_color: item.team_color,
      checkin_status: item.checkin_status as "pending" | "checked_in",
      checked_in_at: item.checked_in_at || undefined,
      rank: item.rank || undefined,
      grade: item.grade || undefined,
      grade_points: item.grade_points || 0,
      position_points: item.position_points || 0,
      points_awarded: item.points_awarded || 0,
      marks_out_of_100: item.marks_out_of_100 || item.avg_score || undefined,
      status: item.status || "pending",
      avg_score: item.avg_score || item.marks_out_of_100 || undefined,
      chest_number: item.chest_number || "COG4011",
      section: item.section as "Hizone" | "Pzone" | "Dzone",
    }));
  } catch (err) {
    console.error("Unexpected error fetching registrations:", err);
    return [];
  }
}

/**
 * Fetch teams from Supabase `teams` table.
 */
export async function fetchTeams(): Promise<Team[]> {
  if (!isSupabaseConfigured()) return INITIAL_SEED_TEAMS;

  try {
    const supabase = createClient();

    const { data, error } = await supabase.from("teams").select("*");
    if (error || !data || data.length === 0) return INITIAL_SEED_TEAMS;

    return data.map((t: any) => {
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

      let zPoints = { HI_ZONE_CAMPUS: 0, HI_ZONE_INTER: 0, D_ZONE: 0, P_ZONE: 0 };
      if (typeof t.zone_points === "object" && t.zone_points !== null) {
        zPoints = {
          HI_ZONE_CAMPUS: Number(t.zone_points.HI_ZONE_CAMPUS) || 0,
          HI_ZONE_INTER: Number(t.zone_points.HI_ZONE_INTER) || 0,
          D_ZONE: Number(t.zone_points.D_ZONE) || 0,
          P_ZONE: Number(t.zone_points.P_ZONE) || 0,
        };
      }

      return {
        id: String(t.id),
        name: t.name || "",
        code: t.code || "",
        houseCode: t.house_code || t.code || "",
        passcode: t.passcode || "",
        team_index: Number(t.team_index) || 1,
        color_hex: t.color_hex || "#3B82F6",
        logo_symbol: t.logo_symbol || t.code || "TEAM",
        zone: t.zone || "",
        participating_zones: pZones,
        zone_points: zPoints,
        total_points: Number(t.total_points) || 0,
        gold_count: Number(t.gold_count) || 0,
        silver_count: Number(t.silver_count) || 0,
        bronze_count: Number(t.bronze_count) || 0,
      };
    });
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
      event_type: e.event_type || "Individual",
      participant_count: e.participant_count || 1,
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
      const errorDetails = error.message || error.details || error.hint || error.code || JSON.stringify(error, null, 2);
      console.error("Failed to insert prize claim into Supabase:", errorDetails, {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code,
      });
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
        const ids = candidates.map((c) => c.candidate_id).filter(Boolean);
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
export async function insertRegistration(reg: EventCandidate): Promise<EventCandidate> {
  if (!isSupabaseConfigured()) return reg;

  try {
    const supabase = createClient();
    
    // Check if reg.id is a valid UUID
    const isUuid = reg.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reg.id);
    const generatedId = isUuid
      ? reg.id
      : (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : undefined);

    const generatedCandId = reg.candidate_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reg.candidate_id)
      ? reg.candidate_id
      : (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `cand-${Date.now()}`);

    const payload: Record<string, any> = {
      event_id: reg.event_id,
      candidate_id: generatedCandId,
      candidate_name: reg.candidate_name,
      team_name: reg.team_name,
      team_color: reg.team_color || "#3B82F6",
      checkin_status: reg.checkin_status || "pending",
      checked_in_at: reg.checked_in_at || null,
      rank: reg.rank || null,
      points_awarded: reg.points_awarded || 0,
      avg_score: reg.avg_score || null,
      chest_number: reg.chest_number,
      section: reg.section || "Hizone",
    };

    if (generatedId) {
      payload.id = generatedId;
    }

    // Explicitly omit registration_no to match updated schema
    delete payload.registration_no;

    const { data, error } = await supabase
      .from("event_candidates")
      .insert([payload])
      .select("*")
      .single();

    if (error) {
      const errorDetails = error.message || error.details || error.hint || error.code || JSON.stringify(error, null, 2);
      console.error("Supabase insert error:", errorDetails, {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code,
      });
      return reg;
    }

    if (data) {
      return {
        ...reg,
        id: data.id,
      };
    }
  } catch (err: any) {
    const errMessage = err?.message || JSON.stringify(err);
    console.error("Failed to insert registration into Supabase:", errMessage, err);
  }

  return reg;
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

export interface CheckinVerificationResult {
  success: boolean;
  message: string;
  code: 'SUCCESS' | 'NOT_FOUND' | 'NOT_REGISTERED' | 'ALREADY_CHECKED_IN' | 'SERVER_ERROR';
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
  eventId?: string
): Promise<CheckinVerificationResult> {
  const cleanHash = (qrHash || "").trim();
  if (!cleanHash) {
    return {
      success: false,
      code: "NOT_FOUND",
      message: "Invalid QR - Code input is empty",
    };
  }

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();

      let candidateData: any = null;
      const { data: candRes } = await supabase
        .from("candidates")
        .select("*")
        .or(`qr_hash.eq.${cleanHash},chest_number.eq.${cleanHash},id.eq.${cleanHash}`)
        .maybeSingle();

      if (candRes) {
        candidateData = candRes;
      } else {
        const { data: regRes } = await supabase
          .from("event_candidates")
          .select("*")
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
        team_color: candidateData.team_color || "#3B82F6",
        qr_hash: candidateData.qr_hash || cleanHash,
      };

      let regQuery = supabase.from("event_candidates").select("*");
      if (eventId) {
        regQuery = regQuery.eq("event_id", eventId);
      }
      
      const { data: regsData } = await regQuery.or(
        `candidate_id.eq.${candidateObj.id},chest_number.eq.${candidateObj.chest_number}`
      );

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

      const checkinTime = new Date().toISOString();
      const { error: updateErr } = await supabase
        .from("event_candidates")
        .update({
          checkin_status: "checked_in",
          checked_in_at: checkinTime,
        })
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
  const matchingReg = registrations.find(
    (r) =>
      (r.candidate_id === matchedCand.id || r.chest_number === matchedCand.chest_number) &&
      (!eventId || r.event_id === eventId)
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
  zone_points?: Record<string, number> | ZonePoints
): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const supabase = createClient();
    const updatePayload: any = {
      total_points: Number(total_points) || 0,
    };
    if (zone_points) {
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
      (payload) => {
        const item = payload.new;
        if (!item) return;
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
        if (!item) return;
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
      .select("*")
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
      await supabase
        .from("event_candidates")
        .update({
          marks_out_of_100: marks,
          avg_score: marks,
          status: "PENDING_ADMIN_APPROVAL",
        })
        .eq("event_id", eventId)
        .eq("candidate_id", candidateId);
    }

    // Set event status to PENDING_ADMIN_APPROVAL
    await supabase
      .from("events")
      .update({ status: "PENDING_ADMIN_APPROVAL" })
      .eq("id", eventId);

    return true;
  } catch (err) {
    console.error("Error submitting judge marks:", err);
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

    for (const cand of candidateCalculatedResults) {
      await supabase
        .from("event_candidates")
        .update({
          rank: cand.rank,
          grade: cand.grade,
          grade_points: cand.grade_points,
          position_points: cand.position_points,
          points_awarded: cand.points_awarded,
          marks_out_of_100: cand.marks_out_of_100,
          avg_score: cand.marks_out_of_100,
          status: "PUBLISHED",
        })
        .eq("event_id", eventId)
        .eq("candidate_id", cand.candidate_id);
    }

    // Update event status to PUBLISHED
    await supabase
      .from("events")
      .update({ status: "PUBLISHED" })
      .eq("id", eventId);

    // Recalculate team totals from published registrations
    const { data: allPubCandidates } = await supabase
      .from("event_candidates")
      .select("team_name, points_awarded, section, status")
      .eq("status", "PUBLISHED");

    if (allPubCandidates) {
      const teamTotalsMap = new Map<string, { total: number; hizone: number; pzone: number; dzone: number }>();
      allPubCandidates.forEach((c) => {
        const name = c.team_name;
        if (!name) return;
        const current = teamTotalsMap.get(name) || { total: 0, hizone: 0, pzone: 0, dzone: 0 };
        current.total += Number(c.points_awarded) || 0;
        if (c.section === "Hizone") current.hizone += Number(c.points_awarded) || 0;
        else if (c.section === "Pzone") current.pzone += Number(c.points_awarded) || 0;
        else if (c.section === "Dzone") current.dzone += Number(c.points_awarded) || 0;
        teamTotalsMap.set(name, current);
      });

      for (const [teamName, totals] of teamTotalsMap.entries()) {
        const { data: teamRow } = await supabase.from("teams").select("id, zone_points").ilike("name", teamName).maybeSingle();
        if (teamRow) {
          const updatedZp = {
            ...(teamRow.zone_points || {}),
            HI_ZONE_CAMPUS: totals.hizone,
            P_ZONE: totals.pzone,
            D_ZONE: totals.dzone,
          };
          await updateTeamPoints(teamRow.id, totals.total, undefined, undefined, undefined, updatedZp);
        }
      }
    }

    return true;
  } catch (err) {
    console.error("Error publishing event results:", err);
    return false;
  }
}
