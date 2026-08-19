import { createClient } from "@/lib/supabase/client";
import {
  EventCandidate,
  Team,
  CompetitionEvent,
  INITIAL_TEAMS,
  INITIAL_EVENTS,
  INITIAL_EVENT_CANDIDATES,
  getStoredRegistrations,
  saveStoredRegistrations,
} from "@/lib/mockData";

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
 * Automatically seed initial mock teams, events, and registrations into Supabase if empty.
 */
export async function seedInitialSupabaseData(): Promise<void> {
  if (!isSupabaseConfigured()) return;

  try {
    const supabase = createClient();

    // Check if teams exist
    const { data: existingTeams } = await supabase.from("teams").select("id").limit(1);
    if (!existingTeams || existingTeams.length === 0) {
      console.log("Seeding initial teams into Supabase...");
      const teamsPayload = INITIAL_TEAMS.map((t) => ({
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
      const eventsPayload = INITIAL_EVENTS.map((e) => ({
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
      const regsPayload = INITIAL_EVENT_CANDIDATES.map((r) => ({
        event_id: r.event_id,
        candidate_id: r.candidate_id,
        candidate_name: r.candidate_name,
        registration_no: r.registration_no,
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
 * Falls back to local storage cache if Supabase is unconfigured or offline.
 */
export async function fetchRegistrations(): Promise<EventCandidate[]> {
  if (!isSupabaseConfigured()) {
    console.warn("Supabase credentials not configured. Using local cache.");
    return getStoredRegistrations();
  }

  try {
    const supabase = createClient();
    
    // Seed initial data if tables are empty
    await seedInitialSupabaseData();

    const { data, error } = await supabase
      .from("event_candidates")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase fetch error, falling back to local state:", error);
      return getStoredRegistrations();
    }

    if (data && data.length > 0) {
      const mapped: EventCandidate[] = data.map((item: any) => ({
        id: item.id,
        event_id: item.event_id,
        candidate_id: item.candidate_id || `cand-${item.id}`,
        candidate_name: item.candidate_name,
        registration_no: item.registration_no,
        team_name: item.team_name,
        team_color: item.team_color,
        checkin_status: item.checkin_status as "pending" | "checked_in",
        checked_in_at: item.checked_in_at || undefined,
        rank: item.rank || undefined,
        points_awarded: item.points_awarded || 0,
        avg_score: item.avg_score || undefined,
        chest_number: item.chest_number,
        section: item.section as "Hizone" | "Pzone" | "Dzone",
      }));

      // Cache locally for offline availability
      saveStoredRegistrations(mapped);
      return mapped;
    }

    return getStoredRegistrations();
  } catch (err) {
    console.error("Unexpected error fetching registrations:", err);
    return getStoredRegistrations();
  }
}

/**
 * Fetch teams from Supabase `teams` table.
 */
export async function fetchTeams(): Promise<Team[]> {
  if (!isSupabaseConfigured()) return INITIAL_TEAMS;

  try {
    const supabase = createClient();
    const { data, error } = await supabase.from("teams").select("*");
    if (error || !data || data.length === 0) return INITIAL_TEAMS;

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
    return INITIAL_TEAMS;
  }
}

/**
 * Fetch events from Supabase `events` table.
 */
export async function fetchEvents(): Promise<CompetitionEvent[]> {
  if (!isSupabaseConfigured()) return INITIAL_EVENTS;

  try {
    const supabase = createClient();
    const { data, error } = await supabase.from("events").select("*");
    if (error || !data || data.length === 0) return INITIAL_EVENTS;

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
    return INITIAL_EVENTS;
  }
}

/**
 * Insert a new registration into Supabase `event_candidates` table.
 */
export async function insertRegistration(reg: EventCandidate): Promise<EventCandidate> {
  // Update local cache immediately
  const localList = getStoredRegistrations();
  const updatedLocal = [reg, ...localList.filter((r) => r.id !== reg.id)];
  saveStoredRegistrations(updatedLocal);

  if (!isSupabaseConfigured()) {
    return reg;
  }

  try {
    const supabase = createClient();
    const payload = {
      event_id: reg.event_id,
      candidate_id: reg.candidate_id || null,
      candidate_name: reg.candidate_name,
      registration_no: reg.registration_no,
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
  // Update local cache immediately
  const localList = getStoredRegistrations();
  const updatedLocal = localList.filter((r) => r.id !== id);
  saveStoredRegistrations(updatedLocal);

  if (!isSupabaseConfigured()) {
    return true;
  }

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
 * Subscribe to real-time changes on Supabase `event_candidates` table.
 */
export function subscribeToRegistrations(
  onInsert: (reg: EventCandidate) => void,
  onDelete: (id: string) => void,
  onUpdate: (reg: EventCandidate) => void
): () => void {
  if (!isSupabaseConfigured()) {
    // Listen to window custom events as local fallback
    const handleCustomUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<EventCandidate[]>;
      if (customEvent.detail && customEvent.detail.length > 0) {
        onInsert(customEvent.detail[0]);
      }
    };
    window.addEventListener("zone_desk_update", handleCustomUpdate);
    return () => window.removeEventListener("zone_desk_update", handleCustomUpdate);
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
          registration_no: item.registration_no,
          team_name: item.team_name,
          team_color: item.team_color,
          checkin_status: item.checkin_status as "pending" | "checked_in",
          checked_in_at: item.checked_in_at || undefined,
          rank: item.rank || undefined,
          points_awarded: item.points_awarded || 0,
          avg_score: item.avg_score || undefined,
          chest_number: item.chest_number,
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
          registration_no: item.registration_no,
          team_name: item.team_name,
          team_color: item.team_color,
          checkin_status: item.checkin_status as "pending" | "checked_in",
          checked_in_at: item.checked_in_at || undefined,
          rank: item.rank || undefined,
          points_awarded: item.points_awarded || 0,
          avg_score: item.avg_score || undefined,
          chest_number: item.chest_number,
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
