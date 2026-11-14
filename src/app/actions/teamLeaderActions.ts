"use server";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { EventCandidate, getTeamThemeColor } from "@/lib/types";
import { getOrAssignSecretCode } from "@/lib/supabaseData";
import { assertRole } from "@/app/actions/authActions";

export interface EnrollCandidatePayload {
  id?: string;
  event_id: string;
  candidate_id: string;
  candidate_name: string;
  chest_number: string;
  team_name: string;
  team_color?: string;
  section?: string;
  secret_code?: string;
}

export interface EnrollCandidateResult {
  success: boolean;
  data?: EventCandidate;
  error?: string;
}

/**
 * Server Action: Enroll candidate into a competition event.
 * Performs strict error checking against Supabase and triggers Next.js path revalidation.
 */
export async function enrollCandidateServerAction(
  payload: EnrollCandidatePayload
): Promise<EnrollCandidateResult> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !anonKey || supabaseUrl.includes("your-supabase-project-ref")) {
      return {
        success: false,
        error: "Supabase database environment variables are not configured.",
      };
    }

    // Authorization guard: only a verified team leader (or admin) may enroll candidates
    await assertRole(["teamleader"]);

    // Use Service Role Key client if available to bypass RLS restrictions on server side,
    // otherwise fallback to anon key server client.
    let supabase: any;
    if (serviceRoleKey && !serviceRoleKey.includes("your-supabase")) {
      supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    } else {
      const cookieStore = await cookies();
      supabase = createServerClient(supabaseUrl, anonKey, {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Ignore cookie write errors when called from Server Component / Action
            }
          },
        },
      });
    }

    // Fail-Safe Server Security Guard: Verify global portal lock status
    const { data: lockRow, error: lockErr } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", "is_tl_portal_locked")
      .maybeSingle();

    if (!lockErr && lockRow) {
      const isLocked =
        String(lockRow.setting_value).trim().toLowerCase() === "true" ||
        lockRow.setting_value === true;
      if (isLocked) {
        console.warn("[enrollCandidateServerAction]: Registration blocked because portal is locked.");
        return {
          success: false,
          error: "Registrations are closed.",
        };
      }
    }

    // Generate clean UUID id for event_candidate row if not valid
    const isUuid = payload.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.id);
    const rowId = isUuid ? payload.id : crypto.randomUUID();

    // Generate or reuse blind judging secret_code (Code Letter) if not passed explicitly
    let secretCode = payload.secret_code ? payload.secret_code.replace(/^Code\s*/i, "").trim() : undefined;
    if (!secretCode) {
      try {
        secretCode = await getOrAssignSecretCode(supabase, payload.event_id, payload.team_name, payload.secret_code);
        if (secretCode) {
          secretCode = secretCode.replace(/^Code\s*/i, "").trim();
        }
      } catch (scErr) {
        console.warn("[enrollCandidateServerAction Code Letter Warning]:", scErr);
      }
    }

    // Check for duplicate registration in event_candidates
    let checkQuery = supabase
      .from("event_candidates")
      .select("id, candidate_name, event_id, secret_code, chest_number, candidate_id")
      .eq("event_id", payload.event_id);

    if (payload.candidate_id && payload.chest_number && payload.chest_number !== "COG4011") {
      checkQuery = checkQuery.or(`candidate_id.eq.${payload.candidate_id},chest_number.eq.${payload.chest_number}`);
    } else if (payload.chest_number && payload.chest_number !== "COG4011") {
      checkQuery = checkQuery.eq("chest_number", payload.chest_number);
    } else if (payload.candidate_id) {
      checkQuery = checkQuery.eq("candidate_id", payload.candidate_id);
    } else {
      checkQuery = checkQuery
        .eq("candidate_name", payload.candidate_name)
        .ilike("team_name", payload.team_name);
    }

    const { data: existingRows, error: checkError } = await checkQuery;
    if (checkError) {
      console.error("[enrollCandidateServerAction Check Error]:", checkError);
    }

    if (existingRows && existingRows.length > 0) {
      const existingCode = existingRows[0].secret_code ? String(existingRows[0].secret_code).replace(/^Code\s*/i, "").trim() : secretCode;
      return {
        success: true,
        data: {
          id: String(existingRows[0].id),
          event_id: payload.event_id,
          candidate_id: payload.candidate_id,
          candidate_name: payload.candidate_name,
          chest_number: payload.chest_number || existingRows[0].chest_number || "COG4011",
          team_name: payload.team_name,
          team_color: payload.team_color || getTeamThemeColor(payload.team_name),
          checkin_status: "pending",
          points_awarded: 0,
          section: (payload.section || "Hizone") as any,
          secret_code: existingCode,
        },
      };
    }

    const insertPayload: Record<string, any> = {
      id: rowId,
      event_id: payload.event_id,
      candidate_id: payload.candidate_id,
      candidate_name: payload.candidate_name,
      team_name: payload.team_name,
      team_color: payload.team_color || getTeamThemeColor(payload.team_name),
      checkin_status: "pending",
      checked_in_at: null,
      rank: null,
      points_awarded: 0,
      avg_score: null,
      chest_number: payload.chest_number || "COG4011",
      section: payload.section || "Hizone",
      secret_code: secretCode ? secretCode.replace(/^Code\s*/i, "").trim() : null,
    };

    let { data, error } = await supabase
      .from("event_candidates")
      .insert([insertPayload])
      .select("id, event_id, candidate_id, candidate_name, team_name, team_color, checkin_status, checked_in_at, rank, points_awarded, avg_score, chest_number, section, created_at, publication_status, status, grade, grade_points, position_points, total_calculated_points, marks_out_of_100")
      .single();

    // If Supabase fails because secret_code column is not in schema cache, fallback to insert without secret_code
    if (error && (error.message?.includes("secret_code") || error.details?.includes("secret_code") || error.code === "PGRST204")) {
      console.warn("[enrollCandidateServerAction]: Retrying insert without secret_code due to missing DB column / schema cache.");
      delete insertPayload.secret_code;
      const retryRes = await supabase
        .from("event_candidates")
        .insert([insertPayload])
        .select("id, event_id, candidate_id, candidate_name, team_name, team_color, checkin_status, checked_in_at, rank, points_awarded, avg_score, chest_number, section, created_at, publication_status, status, grade, grade_points, position_points, total_calculated_points, marks_out_of_100")
        .single();
      data = retryRes.data;
      error = retryRes.error;
    }

    if (error) {
      const errorMsg = error.message || error.details || error.hint || error.code || JSON.stringify(error);
      console.error("[enrollCandidateServerAction Insert Error]:", errorMsg, error);
      return {
        success: false,
        error: `Supabase insert failed: ${errorMsg}`,
      };
    }

    // Revalidate paths across all portals so Team Leader and Zone Desk receive fresh data
    try {
      revalidatePath("/teamleader");
      revalidatePath("/admin/zone-desk");
      revalidatePath("/checkin");
      revalidatePath("/invigilator");
      revalidatePath("/results");
    } catch (revalErr) {
      console.warn("[enrollCandidateServerAction Revalidate Warning]:", revalErr);
    }

    const createdReg: EventCandidate = {
      id: String(data.id),
      event_id: data.event_id,
      candidate_id: data.candidate_id,
      candidate_name: data.candidate_name,
      chest_number: data.chest_number || payload.chest_number || "COG4011",
      team_name: data.team_name,
      team_color: data.team_color,
      checkin_status: data.checkin_status || "pending",
      points_awarded: data.points_awarded || 0,
      section: data.section || payload.section || "Hizone",
      secret_code: data.secret_code || payload.secret_code,
    };

    return {
      success: true,
      data: createdReg,
    };
  } catch (err: any) {
    const message = err?.message || JSON.stringify(err);
    console.error("[enrollCandidateServerAction Exception]:", message, err);
    return {
      success: false,
      error: `Server action error: ${message}`,
    };
  }
}

/**
 * Server Action: Unassign candidate from event.
 */
export async function unassignCandidateServerAction(
  registrationId: string,
  chestNumber?: string,
  candidateId?: string,
  eventId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !anonKey || supabaseUrl.includes("your-supabase-project-ref")) {
      return { success: true };
    }

    // Authorization guard: only a verified team leader (or admin) may unassign candidates
    await assertRole(["teamleader"]);

    let supabase: any;
    if (serviceRoleKey && !serviceRoleKey.includes("your-supabase")) {
      supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    } else {
      const cookieStore = await cookies();
      supabase = createServerClient(supabaseUrl, anonKey, {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {}
          },
        },
      });
    }

    // Fail-Safe Server Security Guard: Verify global portal lock status
    const { data: lockRow, error: lockErr } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", "is_tl_portal_locked")
      .maybeSingle();

    if (!lockErr && lockRow) {
      const isLocked =
        String(lockRow.setting_value).trim().toLowerCase() === "true" ||
        lockRow.setting_value === true;
      if (isLocked) {
        console.warn("[unassignCandidateServerAction]: Unassign blocked because portal is locked.");
        return {
          success: false,
          error: "Registrations are closed.",
        };
      }
    }

    const isIntegerId = /^\d+$/.test(String(registrationId));
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(registrationId));

    let deleteQuery = supabase.from("event_candidates").delete();
    if (eventId && (candidateId || chestNumber)) {
      deleteQuery = deleteQuery.eq("event_id", eventId);
      if (candidateId && chestNumber) {
        deleteQuery = deleteQuery.or(`candidate_id.eq.${candidateId},chest_number.eq.${chestNumber}`);
      } else if (candidateId) {
        deleteQuery = deleteQuery.eq("candidate_id", candidateId);
      } else if (chestNumber) {
        deleteQuery = deleteQuery.eq("chest_number", chestNumber);
      }
    } else if (isIntegerId) {
      deleteQuery = deleteQuery.eq("id", Number(registrationId));
    } else if (isUuid) {
      deleteQuery = deleteQuery.eq("id", String(registrationId));
    } else if (chestNumber) {
      deleteQuery = deleteQuery.eq("chest_number", chestNumber);
    } else {
      deleteQuery = deleteQuery.eq("id", String(registrationId));
    }

    const { error } = await deleteQuery;
    if (error) {
      console.error("[unassignCandidateServerAction Delete Error]:", error);
      return { success: false, error: error.message };
    }

    try {
      revalidatePath("/teamleader");
      revalidatePath("/admin/zone-desk");
      revalidatePath("/checkin");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[unassignCandidateServerAction Exception]:", err);
    return { success: false, error: err?.message || "Failed to unassign candidate" };
  }
}
