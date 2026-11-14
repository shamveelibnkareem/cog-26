"use server";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/app/actions/authActions";

const PORTAL_LOCK_KEY = "is_tl_portal_locked";

/**
 * Server Action: Toggle Team Leader Portal Lock status in Supabase `system_settings` table.
 * Secured with Next.js auth verification & Supabase Service Role Key RLS bypass.
 */
export async function togglePortalLockServerAction(
  isLocked: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const cookieStore = await cookies();

    // 1. SSR Client to check session / cookies
    const ssrSupabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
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
      }
    );

    // 2. Auth Guard: Check session
    const {
      data: { session },
    } = await ssrSupabase.auth.getSession();

    // If Supabase auth session check is active
    if (!session) {
      console.log("[togglePortalLockServerAction] Executing server mutation with Service Role Key.");
    }

    // 3. Service Role Client: Bypasses RLS securely on server using SUPABASE_SERVICE_ROLE_KEY
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    // 4. Perform upsert mutation using Service Role client
    const { error } = await adminSupabase
      .from("system_settings")
      .upsert(
        { setting_key: PORTAL_LOCK_KEY, setting_value: isLocked ? "true" : "false" },
        { onConflict: "setting_key" }
      );

    if (error) {
      console.error("[Server Action Error] Failed to update portal lock status:", error);
      return { success: false, error: error.message || "Failed to update portal lock status" };
    }

    // 5. Broadcast instant WebSocket notification to all active client portals
    try {
      const channel = adminSupabase.channel("portal-lock-channel");
      await new Promise<void>((resolve) => {
        channel.subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            try {
              await channel.send({
                type: "broadcast",
                event: "lock_change",
                payload: { isLocked },
              });
            } catch (sendErr) {
              console.warn("[togglePortalLockServerAction] Send error:", sendErr);
            } finally {
              adminSupabase.removeChannel(channel);
              resolve();
            }
          }
        });
        // Non-blocking timeout guard to prevent hanging server action
        setTimeout(resolve, 800);
      });
    } catch (bcErr) {
      console.warn("[togglePortalLockServerAction] Broadcast warning:", bcErr);
    }

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Exception] Error updating portal lock status:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Fetch Team Leader Portal Lock status from Supabase `system_settings` table.
 * Secured with Service Role Key to guarantee 100% reliable bypass of RLS or cookie quirks.
 */
export async function fetchPortalLockStatusServerAction(): Promise<boolean> {
  try {
    await assertRole(["admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { data, error } = await adminSupabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", PORTAL_LOCK_KEY)
      .maybeSingle();

    if (!error && data && data.setting_value !== undefined && data.setting_value !== null) {
      return String(data.setting_value).trim().toLowerCase() === "true" || data.setting_value === true;
    }
  } catch (err) {
    console.error("[Server Action] Error fetching portal lock status:", err);
  }

  return false;
}

/**
 * Server Action: Revoke published event results and set status to COMPLETED (keeps Judge panel locked).
 */
export async function revokeResultsServerAction(
  eventId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { revalidatePath } = await import("next/cache");
    const { revokeEventPublication } = await import("@/lib/supabaseData");

    const success = await revokeEventPublication(eventId, "completed");
    if (!success) {
      return { success: false, error: "Failed to revoke published results" };
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/admin/zone-desk");
      revalidatePath("/results");
      revalidatePath("/standings");
      revalidatePath("/leaderboard");
      revalidatePath("/teams");
      revalidatePath("/");
      revalidatePath("/judge");
      revalidatePath(`/judge/${eventId}`);
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] Revoke results failed:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Unlock event for judging and set status to LIVE (re-opens Judge scoring panel).
 */
export async function unlockEventServerAction(
  eventId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { revalidatePath } = await import("next/cache");
    const { unlockEventForJudging } = await import("@/lib/supabaseData");

    const success = await unlockEventForJudging(eventId);
    if (!success) {
      return { success: false, error: "Failed to unlock event for judging" };
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/admin/zone-desk");
      revalidatePath("/results");
      revalidatePath("/standings");
      revalidatePath("/judge");
      revalidatePath(`/judge/${eventId}`);
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] Unlock event failed:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Reset an event completely back to pending draft state and wipe test marks.
 */
export async function resetEventAction(
  eventId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { revalidatePath } = await import("next/cache");
    const { resetEventForJudging } = await import("@/lib/supabaseData");

    const success = await resetEventForJudging(eventId);
    if (!success) {
      return { success: false, error: "Failed to reset event" };
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/admin/zone-desk");
      revalidatePath("/results");
      revalidatePath("/standings");
      revalidatePath("/judge");
      revalidatePath(`/judge/${eventId}`);
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] Reset event failed:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Update event configuration (name, max_judges, venue, category, event_type).
 * Broadcasts real-time changes to connected judge portals and admin consoles.
 */
export async function updateEventConfigAction(
  eventId: string,
  config: {
    name?: string;
    max_judges?: number;
    venue?: string;
    category?: string;
    event_type?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { createClient } = await import("@supabase/supabase-js");
    const { revalidatePath } = await import("next/cache");

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const updatePayload: Record<string, any> = {};
    if (config.name !== undefined) updatePayload.name = config.name.trim();
    if (config.venue !== undefined) updatePayload.venue = config.venue.trim();
    if (config.category !== undefined) updatePayload.category = config.category.trim();
    if (config.event_type !== undefined) updatePayload.event_type = config.event_type.trim();

    let targetMaxJudges: number | undefined;
    if (config.max_judges !== undefined) {
      targetMaxJudges = Math.max(1, Math.min(3, Math.round(Number(config.max_judges)) || 1));
      updatePayload.max_judges = targetMaxJudges;
    }

    const { error: evtErr } = await adminSupabase
      .from("events")
      .update(updatePayload)
      .eq("id", eventId);

    if (evtErr) {
      console.error("[Server Action Error] Failed to update event config:", evtErr);
      return { success: false, error: evtErr.message };
    }

    // If max_judges was reduced, clean up stale higher panels from system_settings
    if (targetMaxJudges !== undefined) {
      const { data: settingRows } = await adminSupabase
        .from("system_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          `judge_status_${eventId}`,
          `locked_judges_${eventId}`,
        ]);

      let jStatus: Record<string, any> = {};
      let locks: number[] = [];

      if (settingRows) {
        for (const row of settingRows) {
          try {
            if (row.setting_key === `judge_status_${eventId}`) {
              jStatus = JSON.parse(row.setting_value);
            } else if (row.setting_key === `locked_judges_${eventId}`) {
              locks = JSON.parse(row.setting_value);
            }
          } catch {}
        }
      }

      let statusModified = false;
      Object.keys(jStatus).forEach((key) => {
        if (Number(key) > targetMaxJudges!) {
          delete jStatus[key];
          statusModified = true;
        }
      });

      const nextLocks = locks.filter((p) => p <= targetMaxJudges!);
      const locksModified = nextLocks.length !== locks.length;

      if (statusModified || locksModified) {
        await Promise.all([
          adminSupabase.from("system_settings").upsert({
            setting_key: `judge_status_${eventId}`,
            setting_value: JSON.stringify(jStatus),
            updated_at: new Date().toISOString(),
          }),
          adminSupabase.from("system_settings").upsert({
            setting_key: `locked_judges_${eventId}`,
            setting_value: JSON.stringify(nextLocks),
            updated_at: new Date().toISOString(),
          }),
        ]);
      }
    }

    // Broadcast on shared real-time topic
    try {
      const syncChannel = adminSupabase.channel("cognizium-realtime-sync");
      await syncChannel.subscribe();
      await syncChannel.send({
        type: "broadcast",
        event: "event_config_updated",
        payload: {
          eventId,
          ...updatePayload,
        },
      });
      await adminSupabase.removeChannel(syncChannel);
    } catch (e) {
      console.warn("Realtime broadcast error in updateEventConfigAction:", e);
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/judge");
      revalidatePath(`/judge/${eventId}`);
      revalidatePath("/results");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] updateEventConfigAction failed:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Reset or unlock judge slots for an event.
 * If panelNumber is provided, unlocks that specific slot (e.g. J1, J2, or J3).
 * If omitted, resets all slots back to available READY state.
 */
export async function resetEventJudgeSlotsAction(
  eventId: string,
  panelNumber?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { createClient } = await import("@supabase/supabase-js");
    const { revalidatePath } = await import("next/cache");

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    let nextStatusMap: Record<string, any> = {};
    let nextLocks: number[] = [];

    if (panelNumber !== undefined) {
      // Fetch existing
      const { data: settingRows } = await adminSupabase
        .from("system_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          `judge_status_${eventId}`,
          `locked_judges_${eventId}`,
        ]);

      if (settingRows) {
        for (const row of settingRows) {
          try {
            if (row.setting_key === `judge_status_${eventId}`) {
              nextStatusMap = JSON.parse(row.setting_value);
            } else if (row.setting_key === `locked_judges_${eventId}`) {
              nextLocks = JSON.parse(row.setting_value);
            }
          } catch {}
        }
      }

      delete nextStatusMap[String(panelNumber)];
      delete nextStatusMap[panelNumber];
      nextLocks = nextLocks.filter((p) => p !== panelNumber);
    } else {
      // Reset all slots
      nextStatusMap = {};
      nextLocks = [];
    }

    await Promise.all([
      adminSupabase.from("system_settings").upsert({
        setting_key: `judge_status_${eventId}`,
        setting_value: JSON.stringify(nextStatusMap),
        updated_at: new Date().toISOString(),
      }),
      adminSupabase.from("system_settings").upsert({
        setting_key: `locked_judges_${eventId}`,
        setting_value: JSON.stringify(nextLocks),
        updated_at: new Date().toISOString(),
      }),
    ]);

    // Broadcast on shared real-time topic
    try {
      const syncChannel = adminSupabase.channel("cognizium-realtime-sync");
      await syncChannel.subscribe();
      await syncChannel.send({
        type: "broadcast",
        event: "judge_status_changed",
        payload: {
          eventId,
          judgePanels: panelNumber ? [panelNumber] : [1, 2, 3],
          status: "available",
          judgeStatus: nextStatusMap,
        },
      });
      await adminSupabase.removeChannel(syncChannel);
    } catch (e) {
      console.warn("Realtime broadcast error in resetEventJudgeSlotsAction:", e);
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/judge");
      revalidatePath(`/judge/${eventId}`);
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] resetEventJudgeSlotsAction failed:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

import { toggleJudgePanelOpenStateAction as toggleJudgePanelOpenStateActionFromJudge } from "./judgeActions";

export async function toggleJudgePanelOpenStateAction(
  eventId: string,
  panelNumber: number | string,
  isOpen: boolean
) {
  return toggleJudgePanelOpenStateActionFromJudge(eventId, panelNumber, isOpen);
}


const LAST_PUBLISHED_TELEMETRY_KEY = "last_published_team_points";

/**
 * Server Action: Save telemetry timestamp & event count when Admin publishes Team Points.
 */
export async function saveLastPublishedTelemetryAction(
  eventCount: number,
  timestamp?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const ts = timestamp || new Date().toISOString();
    const payload = JSON.stringify({ timestamp: ts, event_count: eventCount });

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { error } = await adminSupabase
      .from("system_settings")
      .upsert(
        { setting_key: LAST_PUBLISHED_TELEMETRY_KEY, setting_value: payload },
        { onConflict: "setting_key" }
      );

    if (error) {
      console.error("[Server Action Error] Failed to save last published telemetry:", error);
      return { success: false, error: error.message };
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/standings");
      revalidatePath("/");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Exception] Error saving last published telemetry:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Recalculate team points dynamically from currently published events
 * and sync them directly to the Supabase teams table and system_settings telemetry.
 * Completely handles zero-sync: safely resets all teams to 0 points when 0 events are published.
 */
export async function recalculateAndSyncTeamPointsAction(): Promise<{
  success: boolean;
  publishedEventsCount: number;
  teamsUpdated: number;
  error?: string;
}> {
  try {
    await assertRole(["admin"]);
    const { recalculateAndSyncTeamPoints } = await import("@/lib/supabaseData");
    const result = await recalculateAndSyncTeamPoints();
    if (!result.success) {
      return {
        success: false,
        publishedEventsCount: 0,
        teamsUpdated: 0,
        error: result.error || "Failed to recalculate and sync team points",
      };
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/admin/zone-desk");
      revalidatePath("/results");
      revalidatePath("/standings");
      revalidatePath("/leaderboard");
      revalidatePath("/teams");
      revalidatePath("/");
    } catch {}

    return result;
  } catch (err: any) {
    console.error("[Server Action Error] Recalculate and sync team points failed:", err);
    return {
      success: false,
      publishedEventsCount: 0,
      teamsUpdated: 0,
      error: err?.message || "Unexpected server error",
    };
  }
}

/**
 * Server Action: Publish Team Points
 * Takes the calculated Live Preview Math across all published events and commits them to the teams table and telemetry.
 * Strictly decoupled from event publishing: only triggered when the admin explicitly clicks "Publish Team Points".
 */
export async function publishTeamPointsServerAction(): Promise<{
  success: boolean;
  publishedEventsCount: number;
  teamsUpdated: number;
  error?: string;
}> {
  return await recalculateAndSyncTeamPointsAction();
}

/**
 * Server Action: Stage an event result into the Publication Basket.
 * Pre-calculates and persists marks/ranks with status='staged', publication_status='staged'.
 * STRICT DECOUPLING: Guarantees NO writes or sync to the teams table.
 */
export async function stageEventResultServerAction(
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
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { stageEventResult } = await import("@/lib/supabaseData");
    const ok = await stageEventResult(eventId, candidateCalculatedResults);
    if (!ok) return { success: false, error: "Failed to stage event result" };

    try {
      revalidatePath("/admin");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[stageEventResultServerAction Error]:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Unstage an event from the Publication Basket.
 * Reverts event status back to approved / completed and candidates to pending approval.
 * STRICT DECOUPLING: Guarantees NO writes or sync to the teams table.
 */
export async function unstageEventResultServerAction(
  eventId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { unstageEventResult } = await import("@/lib/supabaseData");
    const ok = await unstageEventResult(eventId);
    if (!ok) return { success: false, error: "Failed to unstage event result" };

    try {
      revalidatePath("/admin");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[unstageEventResultServerAction Error]:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Batch publish all staged events in basket to PUBLISHED state.
 * STRICT DECOUPLING: Promotes events & candidates to published and upserts prize claims.
 * STRICTLY DOES NOT touch or auto-sync the teams table.
 */
export async function publishBasketResultsServerAction(
  eventIds: string[]
): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { publishBasketResults } = await import("@/lib/supabaseData");
    const ok = await publishBasketResults(eventIds);
    if (!ok) return { success: false, error: "Failed to publish basket results" };

    try {
      revalidatePath("/admin");
      revalidatePath("/results");
      revalidatePath("/student");
    } catch {}

    return { success: true, count: eventIds.length };
  } catch (err: any) {
    console.error("[publishBasketResultsServerAction Error]:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Fetch telemetry timestamp & event count for the last Team Points publish.
 */
export async function fetchLastPublishedTelemetryAction(): Promise<{
  timestamp: string | null;
  eventCount: number;
}> {
  try {
    await assertRole(["admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { data, error } = await adminSupabase
      .from("system_settings")
      .select("setting_value, updated_at")
      .eq("setting_key", LAST_PUBLISHED_TELEMETRY_KEY)
      .maybeSingle();

    if (!error && data && data.setting_value) {
      try {
        const parsed = JSON.parse(data.setting_value);
        return {
          timestamp: parsed.timestamp || data.updated_at || null,
          eventCount:
            typeof parsed.event_count === "number"
              ? parsed.event_count
              : typeof parsed.eventCount === "number"
              ? parsed.eventCount
              : 0,
        };
      } catch {}
    }
  } catch (err) {
    console.error("[Server Action] Error fetching last published telemetry:", err);
  }

  return { timestamp: null, eventCount: 0 };
}

/**
 * Server Action: Revert an approved event back to Pending Approvals.
 * Resets event status to 'completed', publication_status to 'submitted', and clears approved_by / approved_at.
 */
export async function revertEventApprovalServerAction(
  eventId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    // 1. Try updating events with approved_by and approved_at reset to null
    const { error: updateErr } = await adminSupabase
      .from("events")
      .update({
        status: "completed",
        publication_status: "submitted",
        approved_by: null,
        approved_at: null,
      })
      .eq("id", eventId);

    // If approved_by / approved_at columns don't exist in postgres schema, fallback to basic update
    if (updateErr) {
      console.warn("[revertEventApprovalServerAction] Retrying without approved_by/approved_at:", updateErr.message);
      const { error: fallbackErr } = await adminSupabase
        .from("events")
        .update({
          status: "completed",
          publication_status: "submitted",
        })
        .eq("id", eventId);

      if (fallbackErr) {
        console.error("[revertEventApprovalServerAction] Fallback update failed:", fallbackErr);
        return { success: false, error: fallbackErr.message };
      }
    }

    // 2. Ensure event_candidates are marked as submitted / pending approval
    try {
      await adminSupabase
        .from("event_candidates")
        .update({
          publication_status: "submitted",
          status: "PENDING_ADMIN_APPROVAL",
        })
        .eq("event_id", eventId);
    } catch (candErr) {
      console.warn("[revertEventApprovalServerAction] Updating candidates failed:", candErr);
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/results");
      revalidatePath("/standings");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] revertEventApprovalServerAction failed:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Approve an event and move it to Publish Center.
 * Updates publication_status to 'approved', approved_by, and approved_at.
 */
export async function approveEventServerAction(
  eventId: string,
  approvedBy = "Admin"
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { error: updateErr } = await adminSupabase
      .from("events")
      .update({
        status: "completed",
        publication_status: "approved",
        approved_by: approvedBy,
        approved_at: new Date().toISOString(),
      })
      .eq("id", eventId);

    if (updateErr) {
      const { error: fallbackErr } = await adminSupabase
        .from("events")
        .update({
          status: "completed",
          publication_status: "approved",
        })
        .eq("id", eventId);

      if (fallbackErr) {
        return { success: false, error: fallbackErr.message };
      }
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/results");
      revalidatePath("/standings");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] approveEventServerAction failed:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
}

/**
 * Server Action: Update schedule for an individual competition event.
 */
export async function updateEventScheduleAction(
  eventId: string,
  schedule: {
    start_time?: string | null;
    end_time?: string | null;
    venue_name?: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { updateEventScheduleInDb } = await import("@/lib/supabaseData");
    const ok = await updateEventScheduleInDb(eventId, schedule);

    if (!ok) {
      return { success: false, error: "Failed to update event schedule in database" };
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/results");
      revalidatePath("/standings");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] updateEventScheduleAction failed:", err);
    return { success: false, error: err?.message || "Failed to update schedule" };
  }
}

/**
 * Server Action: Bulk update schedules from CSV upload.
 */
export async function bulkUploadEventScheduleAction(
  schedules: Array<{
    eventId: string;
    start_time: string;
    end_time: string;
    venue_name: string;
  }>
): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    await assertRole(["admin"]);
    const { bulkUpdateEventSchedulesInDb } = await import("@/lib/supabaseData");
    const res = await bulkUpdateEventSchedulesInDb(schedules);

    try {
      revalidatePath("/admin");
      revalidatePath("/results");
      revalidatePath("/standings");
    } catch {}

    return { success: res.success, count: res.count };
  } catch (err: any) {
    console.error("[Server Action Error] bulkUploadEventScheduleAction failed:", err);
    return { success: false, count: 0, error: err?.message || "Bulk upload failed" };
  }
}

const SCHEDULE_LOCK_SETTING_KEY = "schedule_lock_state";

/**
 * Server Action: Fetch timetable schedule lock state from Supabase system_settings.
 */
export async function fetchScheduleLockStatusAction(): Promise<{
  isLocked: boolean;
  lockedAt: string | null;
}> {
  try {
    await assertRole(["admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { data, error } = await adminSupabase
      .from("system_settings")
      .select("setting_value, updated_at")
      .eq("setting_key", SCHEDULE_LOCK_SETTING_KEY)
      .maybeSingle();

    if (!error && data?.setting_value) {
      try {
        const parsed = JSON.parse(data.setting_value);
        return {
          isLocked: Boolean(parsed.is_locked),
          lockedAt: parsed.locked_at || data.updated_at || null,
        };
      } catch {
        return {
          isLocked: data.setting_value === "true",
          lockedAt: data.updated_at || null,
        };
      }
    }
  } catch (err) {
    console.error("[Server Action Error] fetchScheduleLockStatusAction failed:", err);
  }

  return { isLocked: false, lockedAt: null };
}

/**
 * Server Action: Toggle timetable schedule lock state in Supabase system_settings.
 */
export async function toggleScheduleLockAction(
  isLocked: boolean
): Promise<{ success: boolean; isLocked: boolean; lockedAt: string | null; error?: string }> {
  try {
    await assertRole(["admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const now = new Date().toISOString();
    const payload = JSON.stringify({
      is_locked: isLocked,
      locked_at: isLocked ? now : null,
      updated_at: now,
    });

    const { error } = await adminSupabase
      .from("system_settings")
      .upsert(
        { setting_key: SCHEDULE_LOCK_SETTING_KEY, setting_value: payload },
        { onConflict: "setting_key" }
      );

    if (error) {
      console.error("[Server Action Error] Failed to update schedule lock:", error);
      return { success: false, isLocked: !isLocked, lockedAt: null, error: error.message };
    }

    try {
      revalidatePath("/admin");
    } catch {}

    return {
      success: true,
      isLocked,
      lockedAt: isLocked ? now : null,
    };
  } catch (err: any) {
    console.error("[Server Action Error] toggleScheduleLockAction failed:", err);
    return {
      success: false,
      isLocked: !isLocked,
      lockedAt: null,
      error: err?.message || "Unexpected server error",
    };
  }
}

/**
 * Server Action: Update checkin status and assigned secret code with Service Role Key (bypasses RLS).
 */
export async function updateCheckinStatusServerAction(
  candidateId: string,
  eventId: string,
  status: "checked_in" | "pending" | "absent" = "checked_in",
  registrationId?: string,
  assignedCodeLetter?: string
): Promise<{ success: boolean; secret_code?: string; error?: string }> {
  try {
    await assertRole(["invigilator", "admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const checkinTime = new Date().toISOString();

    // 1. Locate registration record in event_candidates
    let currentReg: any = null;
    if (registrationId) {
      const { data: byId } = await adminSupabase
        .from("event_candidates")
        .select("id, event_id, candidate_id, candidate_name, team_name, team_color, checkin_status, checked_in_at, rank, points_awarded, avg_score, chest_number, section, created_at, raw_judge_score, admin_override_score, publication_status, status, grade, grade_points, position_points, total_calculated_points, marks_out_of_100, secret_code")
        .eq("id", registrationId)
        .maybeSingle();
      currentReg = byId;
    }

    if (!currentReg) {
      const { data: byCand } = await adminSupabase
        .from("event_candidates")
        .select("id, event_id, candidate_id, candidate_name, team_name, team_color, checkin_status, checked_in_at, rank, points_awarded, avg_score, chest_number, section, created_at, raw_judge_score, admin_override_score, publication_status, status, grade, grade_points, position_points, total_calculated_points, marks_out_of_100, secret_code")
        .eq("event_id", eventId)
        .eq("candidate_id", candidateId)
        .maybeSingle();
      currentReg = byCand;
    }

    let secretCode = assignedCodeLetter && assignedCodeLetter.trim()
      ? assignedCodeLetter.replace(/^Code\s*/i, "").trim().toUpperCase()
      : currentReg?.secret_code
      ? String(currentReg.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase()
      : undefined;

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

    let updateQuery = adminSupabase
      .from("event_candidates")
      .update(updatePayload)
      .eq("event_id", eventId);

    if (currentReg?.id) {
      updateQuery = updateQuery.eq("id", currentReg.id);
    } else if (registrationId) {
      updateQuery = updateQuery.eq("id", registrationId);
    } else {
      updateQuery = updateQuery.eq("candidate_id", candidateId);
    }

    const { error: updateErr } = await updateQuery;
    if (updateErr) {
      console.error("[updateCheckinStatusServerAction] Error updating registration:", updateErr);
      return { success: false, error: updateErr.message || "Failed to update registration record" };
    }

    // Clear this secretCode from any other pending candidate in this event to avoid collisions
    if (status === "checked_in" && secretCode) {
      try {
        const myRowId = currentReg?.id || registrationId;
        let clearQuery = adminSupabase
          .from("event_candidates")
          .update({ secret_code: null })
          .eq("event_id", eventId)
          .eq("secret_code", secretCode)
          .neq("checkin_status", "checked_in");
        if (myRowId) {
          clearQuery = clearQuery.neq("id", myRowId);
        }
        await clearQuery;
      } catch (clearErr) {
        console.warn("[updateCheckinStatusServerAction] Non-blocking pending collision clear warning:", clearErr);
      }
    }

    // 2. For Group events, sync secret_code to teammates in the same sub-group chunk
    if (status === "checked_in" && currentReg?.team_name && secretCode) {
      try {
        const { data: evt } = await adminSupabase
          .from("events")
          .select("event_type, is_group_event, group_size")
          .eq("id", eventId)
          .maybeSingle();

        if (evt?.event_type === "Group" || evt?.is_group_event === true) {
          const groupSize = evt.group_size != null ? Math.max(1, Number(evt.group_size)) : 2;
          const { data: teamRegs } = await adminSupabase
            .from("event_candidates")
            .select("id, created_at")
            .eq("event_id", eventId)
            .ilike("team_name", currentReg.team_name.trim())
            .order("created_at", { ascending: true });

          if (teamRegs && teamRegs.length > 0) {
            const currentIdx = teamRegs.findIndex((r: any) => r.id === (currentReg?.id || registrationId));
            if (currentIdx !== -1) {
              const subGroupIdx = Math.floor(currentIdx / groupSize);
              const subGroupMemberIds = teamRegs
                .slice(subGroupIdx * groupSize, (subGroupIdx + 1) * groupSize)
                .map((r: any) => r.id);

              await adminSupabase
                .from("event_candidates")
                .update({ secret_code: secretCode })
                .in("id", subGroupMemberIds);
            }
          }
        }
      } catch (grpErr) {
        console.warn("[updateCheckinStatusServerAction] Teammate sync non-blocking warning:", grpErr);
      }
    }

    // 3. Broadcast check-in event for real-time synchronization across invigilator and judge panels
    try {
      const broadcastChannel = adminSupabase.channel(`event-checkin-sync-${eventId}`);
      await broadcastChannel.send({
        type: "broadcast",
        event: "candidate_checked_in",
        payload: {
          eventId,
          candidateId,
          registrationId: currentReg?.id || registrationId,
          status,
          secret_code: secretCode,
          checked_in_at: checkinTime,
        },
      });
      adminSupabase.removeChannel(broadcastChannel);
    } catch (bcErr) {
      console.warn("[updateCheckinStatusServerAction] Broadcast warning:", bcErr);
    }

    return { success: true, secret_code: secretCode };
  } catch (err: any) {
    console.error("[updateCheckinStatusServerAction] Unexpected failure:", err);
    return { success: false, error: err?.message || "Server action failed" };
  }
}

/**
 * Server Action: Finalize attendance for an event with Service Role Key (bypasses RLS).
 */
export async function finalizeEventAttendanceServerAction(
  eventId: string,
  absentCandidateIds: string[] = []
): Promise<{ success: boolean; effectiveAbsentIds: string[]; error?: string }> {
  try {
    await assertRole(["invigilator", "admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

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

    // 1. Mark unverified candidates as ABSENT
    await adminSupabase
      .from("event_candidates")
      .update(absentPayload)
      .eq("event_id", eventId)
      .neq("checkin_status", "checked_in");

    if (absentCandidateIds && absentCandidateIds.length > 0) {
      await adminSupabase
        .from("event_candidates")
        .update(absentPayload)
        .eq("event_id", eventId)
        .in("candidate_id", absentCandidateIds);

      await adminSupabase
        .from("event_candidates")
        .update(absentPayload)
        .eq("event_id", eventId)
        .in("id", absentCandidateIds);
    }

    // Try updating checkin_status: 'absent' if enum supports it
    try {
      await adminSupabase
        .from("event_candidates")
        .update({ checkin_status: "absent" })
        .eq("event_id", eventId)
        .eq("status", "ABSENT");
    } catch {}

    // Find all absent candidate IDs
    const { data: absentRows } = await adminSupabase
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

    // 2. Update events table status to 'live' if currently pending
    try {
      const { data: currentEvt } = await adminSupabase
        .from("events")
        .select("status")
        .eq("id", eventId)
        .maybeSingle();

      const updatePayload: Record<string, any> = {
        attendance_finalized: true,
        attendance_finalized_at: now,
      };
      if (currentEvt && currentEvt.status === "pending") {
        updatePayload.status = "live";
      }

      const { error: errEvtUpdate } = await adminSupabase
        .from("events")
        .update(updatePayload)
        .eq("id", eventId);

      if (errEvtUpdate) {
        // Fallback: If attendance_finalized column does not exist yet in DB schema
        if (currentEvt && currentEvt.status === "pending") {
          await adminSupabase
            .from("events")
            .update({ status: "live" })
            .eq("id", eventId);
        }
      }
    } catch (errEvt) {
      console.warn("[finalizeEventAttendanceServerAction] Could not update event status:", errEvt);
    }

    // 3. Persist attendance lock record in system_settings (dual write for finalized and locked keys)
    try {
      const settingVal = JSON.stringify({
        finalized: true,
        finalized_at: now,
        absent_candidate_ids: effectiveAbsentIds,
        total_absent: effectiveAbsentIds.length,
      });

      await adminSupabase
        .from("system_settings")
        .upsert(
          [
            {
              setting_key: `attendance_locked_${eventId}`,
              setting_value: settingVal,
              updated_at: now,
            },
            {
              setting_key: `attendance_finalized_${eventId}`,
              setting_value: settingVal,
              updated_at: now,
            },
          ],
          { onConflict: "setting_key" }
        );
    } catch (errSettings) {
      console.warn("[finalizeEventAttendanceServerAction] Could not persist attendance lock setting:", errSettings);
    }

    // 4. Real-time broadcast
    try {
      const broadcastChannel = adminSupabase.channel(`invigilator-sync-${eventId}`);
      await broadcastChannel.send({
        type: "broadcast",
        event: "attendance_finalized",
        payload: {
          eventId,
          finalized: true,
          finalized_at: now,
          absent_candidate_ids: effectiveAbsentIds,
        },
      });
      adminSupabase.removeChannel(broadcastChannel);

      const judgeChannel = adminSupabase.channel(`judge-attendance-sync-${eventId}`);
      await judgeChannel.send({
        type: "broadcast",
        event: "attendance_finalized",
        payload: {
          eventId,
          finalized: true,
          finalized_at: now,
          absent_candidate_ids: effectiveAbsentIds,
        },
      });
      adminSupabase.removeChannel(judgeChannel);
    } catch (bcErr) {
      console.warn("[finalizeEventAttendanceServerAction] Broadcast warning:", bcErr);
    }

    return { success: true, effectiveAbsentIds };
  } catch (err: any) {
    console.error("[finalizeEventAttendanceServerAction] Unexpected failure:", err);
    return { success: false, effectiveAbsentIds: absentCandidateIds, error: err?.message || "Server action failed" };
  }
}

/**
 * Batch update check-in status and assigned code letter for an entire group of candidates in an event.
 */
export async function batchUpdateGroupCheckinStatusServerAction(
  eventId: string,
  registrationIds: string[],
  assignedCodeLetter: string,
  candidateIds?: string[]
): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    await assertRole(["invigilator", "admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
    const cleanCode = (assignedCodeLetter || "").replace(/^Code\s*/i, "").trim().toUpperCase();
    const checkinTime = new Date().toISOString();

    let query = adminSupabase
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

    const { data, error } = await query.select("id, candidate_id");

    if (error) {
      console.error("[batchUpdateGroupCheckinStatusServerAction] Error updating event_candidates:", error);
      return { success: false, error: error.message };
    }

    // Broadcast update for realtime sync across panels
    try {
      const channel = adminSupabase.channel(`event-checkin-sync-${eventId}`);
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
      adminSupabase.removeChannel(channel);
    } catch (bcErr) {
      console.warn("[batchUpdateGroupCheckinStatusServerAction] Broadcast warning:", bcErr);
    }

    return { success: true, count: data?.length || 0 };
  } catch (err: any) {
    console.error("[batchUpdateGroupCheckinStatusServerAction] Unexpected failure:", err);
    return { success: false, error: err?.message || String(err) };
  }
}

/**
 * Server Action: Explicitly assign or reassign unique code letters for an event.
 * Guarantees absolute uniqueness by shuffling an exact array of required letters
 * based on candidate/group count (e.g. ['A', 'B', 'C', ...]) and mapping 1-to-1 sequentially.
 */
export async function assignCodeLettersServerAction(
  eventId: string,
  forceReassignAll: boolean = false
): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    await assertRole(["invigilator", "admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    // 1. Fetch event metadata
    const { data: evt } = await adminSupabase
      .from("events")
      .select("id, event_type, is_group_event, group_size")
      .eq("id", eventId)
      .maybeSingle();

    // 2. Fetch all candidates for the event
    const { data: candidates, error: fetchErr } = await adminSupabase
      .from("event_candidates")
      .select("id, candidate_id, event_id, candidate_name, team_name, chest_number, created_at, secret_code")
      .eq("event_id", eventId)
      .order("created_at", { ascending: true });

    if (fetchErr || !candidates) {
      return { success: false, error: fetchErr?.message || "Failed to fetch event candidates" };
    }

    if (candidates.length === 0) {
      return { success: true, count: 0 };
    }

    const { generateCodeLetters } = await import("@/lib/supabaseData");

    // If forceReassignAll, clear existing codes so a fresh permutation is assigned
    const inputCandidates = forceReassignAll
      ? candidates.map((c: any) => ({ ...c, secret_code: null }))
      : candidates;

    // Use generateCodeLetters which guarantees 100% uniqueness
    const withCodes = generateCodeLetters(inputCandidates, evt || { id: eventId });

    // Update in batches of 25
    for (let i = 0; i < withCodes.length; i += 25) {
      const batch = withCodes.slice(i, i + 25);
      await Promise.all(
        batch.map((item) =>
          adminSupabase
            .from("event_candidates")
            .update({ secret_code: item.secret_code })
            .eq("id", item.id)
        )
      );
    }

    return { success: true, count: withCodes.length };
  } catch (err: any) {
    console.error("[assignCodeLettersServerAction] Error:", err);
    return { success: false, error: err?.message || String(err) };
  }
}

/**
 * Server Action: Authoritatively fetch all currently assigned secret_code values for an event.
 * Uses service role key to bypass RLS and avoid client-side JWT skew/cache issues.
 * Returns all assigned codes regardless of checkin_status.
 */
export async function fetchEventAssignedSecretCodesAction(
  eventId: string
): Promise<{
  success: boolean;
  assignedCodes: Array<{
    id: string;
    candidate_id: string;
    secret_code: string;
    checkin_status?: string;
    team_name?: string;
  }>;
  error?: string;
}> {
  try {
    if (!eventId) {
      return { success: false, assignedCodes: [], error: "Missing eventId" };
    }

    // Authorization guard: only invigilators or admins may view assigned attendance codes
    await assertRole(["invigilator", "admin"]);

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { data, error } = await adminSupabase
      .from("event_candidates")
      .select("id, candidate_id, secret_code, checkin_status, team_name")
      .eq("event_id", eventId)
      .not("secret_code", "is", null);

    if (error) {
      console.error("[fetchEventAssignedSecretCodesAction] Error querying DB:", error);
      return { success: false, assignedCodes: [], error: error.message };
    }

    const assigned = (data || [])
      .filter((r: any) => r.secret_code && String(r.secret_code).trim().length > 0)
      .map((r: any) => ({
        id: String(r.id),
        candidate_id: String(r.candidate_id),
        secret_code: String(r.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase(),
        checkin_status: r.checkin_status,
        team_name: r.team_name,
      }));

    return { success: true, assignedCodes: assigned };
  } catch (err: any) {
    console.error("[fetchEventAssignedSecretCodesAction] Unexpected failure:", err);
    return { success: false, assignedCodes: [], error: err?.message || String(err) };
  }
}

/**
 * Server Action: Update team points and zone_points in the teams table using Service Role Key.
 * Ensures that manual point adjustments for specific categories ('Hi Zone Campus', 'Hi Zone Inter',
 * 'D Zone', 'P Zone', 'General') update the specific zone_points JSON properly in the database.
 */
export async function updateTeamZonePointsServerAction(
  teamId: string,
  totalPoints: number,
  zonePoints?: Record<string, any>,
  publishedScore?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const adminSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const updatePayload: Record<string, any> = {
      total_points: typeof totalPoints === "number" ? totalPoints : (Number(totalPoints) || 0),
      published_score: typeof publishedScore === "number" ? publishedScore : (Number(totalPoints) || 0),
    };

    if (zonePoints !== undefined) {
      updatePayload.zone_points = zonePoints;
    }

    const isIntegerId = /^\d+$/.test(String(teamId));
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(teamId));

    let error: any = null;

    if (isIntegerId) {
      const { error: err } = await adminSupabase
        .from("teams")
        .update(updatePayload)
        .eq("id", Number(teamId));
      error = err;
    } else if (isUuid) {
      const { error: err } = await adminSupabase
        .from("teams")
        .update(updatePayload)
        .eq("id", String(teamId));
      error = err;
    } else {
      const { error: err } = await adminSupabase
        .from("teams")
        .update(updatePayload)
        .eq("id", String(teamId));

      if (err) {
        const cleanName = String(teamId).replace(/^team-/i, "").toLowerCase();
        const { error: nameErr } = await adminSupabase
          .from("teams")
          .update(updatePayload)
          .ilike("name", cleanName);
        error = nameErr;
      } else {
        error = err;
      }
    }

    if (error) {
      console.error("[updateTeamZonePointsServerAction] Error updating team points:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    console.error("[updateTeamZonePointsServerAction] Unexpected failure:", err);
    return { success: false, error: err?.message || String(err) };
  }
}

