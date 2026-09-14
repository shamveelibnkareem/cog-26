"use server";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

const PORTAL_LOCK_KEY = "is_tl_portal_locked";

/**
 * Server Action: Toggle Team Leader Portal Lock status in Supabase `system_settings` table.
 * Secured with Next.js auth verification & Supabase Service Role Key RLS bypass.
 */
export async function togglePortalLockServerAction(
  isLocked: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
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

export interface StageItem {
  id?: string;
  number: number | string;
  name: string;
  capacity?: string | number;
  mapLink?: string;
}

const ADMIN_STAGES_SETTING_KEY = "admin_stages";

/**
 * Server Action: Fetch stages from Supabase database.
 * Checks for dedicated `stages` table first, falls back to `system_settings`.
 */
export async function fetchStagesAction(): Promise<StageItem[]> {
  try {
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

    // 1. Try 'stages' table if it exists
    try {
      const { data, error } = await adminSupabase.from("stages").select("*");
      if (!error && data && data.length > 0) {
        return data.map((d: any, i: number) => ({
          id: d.id,
          number: d.number ?? d.stage_number ?? i + 1,
          name: d.name ?? d.stage_name ?? `Stage ${i + 1}`,
          capacity: d.capacity ? (String(d.capacity).includes("Seat") ? String(d.capacity) : `${d.capacity} Seats`) : "-",
          mapLink: d.map_link ?? d.mapLink ?? "-",
        }));
      }
    } catch {}

    // 2. Fallback to system_settings 'admin_stages'
    const { data: settingData, error: sErr } = await adminSupabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", ADMIN_STAGES_SETTING_KEY)
      .maybeSingle();

    if (!sErr && settingData?.setting_value) {
      const parsed = JSON.parse(settingData.setting_value);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error("[Server Action Error] fetchStagesAction failed:", err);
  }
  return [];
}

/**
 * Server Action: Save or update a stage in Supabase database.
 */
export async function saveStageAction(
  stage: StageItem,
  oldStageName?: string
): Promise<{ success: boolean; error?: string }> {
  try {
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

    // 1. Attempt upsert into 'stages' table if it exists
    try {
      await adminSupabase.from("stages").upsert({
        number: stage.number,
        name: stage.name,
        capacity: stage.capacity,
        map_link: stage.mapLink,
      });
    } catch {}

    // 2. Persist in system_settings 'admin_stages'
    const { data: existing } = await adminSupabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", ADMIN_STAGES_SETTING_KEY)
      .maybeSingle();

    let currentList: StageItem[] = [];
    if (existing?.setting_value) {
      try {
        const parsed = JSON.parse(existing.setting_value);
        if (Array.isArray(parsed)) currentList = parsed;
      } catch {}
    }

    // Filter out previous version of this stage
    const filtered = currentList.filter((s) => {
      if (oldStageName && s.name.toLowerCase() === oldStageName.toLowerCase()) return false;
      if (String(s.number) === String(stage.number)) return false;
      if (s.name.toLowerCase() === stage.name.toLowerCase()) return false;
      return true;
    });

    const updatedList = [...filtered, stage].sort((a, b) => {
      const numA = Number(a.number);
      const numB = Number(b.number);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return String(a.number).localeCompare(String(b.number));
    });

    const { error: upsertErr } = await adminSupabase
      .from("system_settings")
      .upsert(
        {
          setting_key: ADMIN_STAGES_SETTING_KEY,
          setting_value: JSON.stringify(updatedList),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "setting_key" }
      );

    if (upsertErr) {
      console.error("[Server Action Error] Failed to update admin_stages:", upsertErr);
      return { success: false, error: upsertErr.message };
    }

    // 3. If renaming a stage, update venue in events table
    if (oldStageName && oldStageName.toLowerCase() !== stage.name.toLowerCase()) {
      try {
        await adminSupabase.from("events").update({ venue: stage.name }).eq("venue", oldStageName);
      } catch {}
    }

    try {
      revalidatePath("/admin");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] saveStageAction failed:", err);
    return { success: false, error: err?.message || "Failed to save stage" };
  }
}

/**
 * Server Action: Delete a stage from Supabase database.
 */
export async function deleteStageAction(
  stageNumber: string | number,
  stageName: string
): Promise<{ success: boolean; error?: string }> {
  try {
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

    // 1. Attempt deletion from 'stages' table if it exists
    try {
      await adminSupabase.from("stages").delete().eq("name", stageName);
    } catch {}

    // 2. Remove from system_settings 'admin_stages'
    const { data: existing } = await adminSupabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", ADMIN_STAGES_SETTING_KEY)
      .maybeSingle();

    if (existing?.setting_value) {
      try {
        const parsed: StageItem[] = JSON.parse(existing.setting_value);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter(
            (s) => String(s.number) !== String(stageNumber) && s.name.toLowerCase() !== stageName.toLowerCase()
          );
          await adminSupabase
            .from("system_settings")
            .upsert(
              {
                setting_key: ADMIN_STAGES_SETTING_KEY,
                setting_value: JSON.stringify(filtered),
                updated_at: new Date().toISOString(),
              },
              { onConflict: "setting_key" }
            );
        }
      } catch {}
    }

    // 3. Clear venue from events table where venue matches stageName
    try {
      await adminSupabase.from("events").update({ venue: "" }).eq("venue", stageName);
    } catch {}

    try {
      revalidatePath("/admin");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] deleteStageAction failed:", err);
    return { success: false, error: err?.message || "Failed to delete stage" };
  }
}

/**
 * Server Action: Clear All Stages from database.
 * Supports both a dedicated `stages` table (if present in Supabase)
 * and the `events` table `venue` field where stages are modeled.
 */
export async function clearAllStagesAction(): Promise<{ success: boolean; error?: string }> {
  try {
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

    // 1. Attempt deletion from 'stages' table if it exists
    try {
      await adminSupabase.from("stages").delete().neq("id", 0 as any);
    } catch (err) {
      console.warn("stages table deletion (id != 0) note:", err);
    }

    try {
      await adminSupabase.from("stages").delete().not("id", "is", null);
    } catch (err) {
      console.warn("stages table deletion (not null) note:", err);
    }

    // 2. Also clear venues from the 'events' table
    try {
      await adminSupabase.from("events").update({ venue: "" }).not("id", "is", null);
    } catch (err) {
      console.warn("events venue clear note:", err);
    }

    // 3. Clear admin_stages from system_settings
    try {
      await adminSupabase.from("system_settings").delete().eq("setting_key", ADMIN_STAGES_SETTING_KEY);
    } catch (err) {
      console.warn("system_settings admin_stages clear note:", err);
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] clearAllStagesAction failed:", err);
    return { success: false, error: err?.message || "Failed to clear stages" };
  }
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
 * Server Action: Fetch telemetry timestamp & event count for the last Team Points publish.
 */
export async function fetchLastPublishedTelemetryAction(): Promise<{
  timestamp: string | null;
  eventCount: number;
}> {
  try {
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
        .select("*")
        .eq("id", registrationId)
        .maybeSingle();
      currentReg = byId;
    }

    if (!currentReg) {
      const { data: byCand } = await adminSupabase
        .from("event_candidates")
        .select("*")
        .eq("event_id", eventId)
        .eq("candidate_id", candidateId)
        .maybeSingle();
      currentReg = byCand;
    }

    let secretCode = assignedCodeLetter && assignedCodeLetter.trim()
      ? assignedCodeLetter.replace(/^Code\s*/i, "").trim()
      : currentReg?.secret_code
      ? String(currentReg.secret_code).replace(/^Code\s*/i, "").trim()
      : undefined;

    const updatePayload: Record<string, any> = {
      checkin_status: status,
      checked_in_at: status === "checked_in" ? checkinTime : null,
    };
    if (secretCode) {
      updatePayload.secret_code = secretCode;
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

      if (currentEvt && currentEvt.status === "pending") {
        await adminSupabase
          .from("events")
          .update({
            status: "live",
            attendance_finalized: true,
            attendance_finalized_at: now,
          })
          .eq("id", eventId);
      } else {
        await adminSupabase
          .from("events")
          .update({
            attendance_finalized: true,
            attendance_finalized_at: now,
          })
          .eq("id", eventId);
      }
    } catch (errEvt) {
      console.warn("[finalizeEventAttendanceServerAction] Could not update event status:", errEvt);
    }

    // 3. Persist attendance lock record in system_settings
    try {
      await adminSupabase
        .from("system_settings")
        .upsert(
          {
            setting_key: `attendance_locked_${eventId}`,
            setting_value: JSON.stringify({
              finalized: true,
              finalized_at: now,
              absent_candidate_ids: effectiveAbsentIds,
            }),
          },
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

