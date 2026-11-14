"use server";

import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/app/actions/authActions";
import {
  createSignedRoleToken,
  verifySignedRoleToken,
} from "@/lib/auth";

const ANNOUNCE_COOKIE_NAME = "cog_announce_session";

function getAdminClient() {
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vsoeijxwqqiilhiwsgdf.supabase.co",
    serviceRoleKey,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

/**
 * Server Action: Verify the stage announcer password and issue an HMAC-signed
 * announce session cookie. Fails closed if ANNOUNCE_PASSWORD is not configured.
 */
export async function verifyAnnouncePasswordAction(
  password: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const expectedPassword = process.env.ANNOUNCE_PASSWORD;
    if (!expectedPassword) {
      return { success: false, error: "Announcer password not configured." };
    }
    if (!password || password.trim() !== expectedPassword.trim()) {
      return { success: false, error: "Incorrect stage announcer password. Please enter the valid credential." };
    }

    const cookieStore = await cookies();
    const token = await createSignedRoleToken("announce");
    cookieStore.set(ANNOUNCE_COOKIE_NAME, token, {
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });

    return { success: true };
  } catch (err: any) {
    console.error("[verifyAnnouncePasswordAction] Error:", err);
    return { success: false, error: err?.message || "Failed to authenticate" };
  }
}

/**
 * Server Action: Logout / Lock announcer session by clearing the cookie.
 */
export async function logoutAnnounceAction(): Promise<{ success: boolean }> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(ANNOUNCE_COOKIE_NAME);
    return { success: true };
  } catch (err) {
    console.error("[logoutAnnounceAction] Error:", err);
    return { success: false };
  }
}

/**
 * Server Action: Check if announcer session cookie is active and cryptographically valid.
 */
export async function checkAnnounceSessionAction(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ANNOUNCE_COOKIE_NAME)?.value;
    return (await verifySignedRoleToken(token)) === "announce";
  } catch {
    return false;
  }
}

/**
 * Server Action: Toggle the is_announced state of an event.
 * Syncs directly to the events table and mirrors to system_settings for instant cross-device resilience.
 */
export async function toggleEventAnnouncedStatusAction(
  eventId: string,
  isAnnounced: boolean
): Promise<{ success: boolean; is_announced: boolean; announced_at: string | null; error?: string }> {
  if (!eventId) {
    return { success: false, is_announced: false, announced_at: null, error: "Event ID is required" };
  }

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ANNOUNCE_COOKIE_NAME)?.value;
    const isAnnounceAuth = (await verifySignedRoleToken(token)) === "announce";
    if (!isAnnounceAuth) {
      await assertRole(["announce", "admin"]);
    }

    const announcedAt = isAnnounced ? new Date().toISOString() : null;
    const adminSupabase = getAdminClient();

    // 1. Direct update to events table
    try {
      const { error: eventUpdateErr } = await adminSupabase
        .from("events")
        .update({
          is_announced: isAnnounced,
          announced_at: announcedAt,
        } as any)
        .eq("id", eventId);

      if (eventUpdateErr) {
        console.warn("[toggleEventAnnouncedStatusAction] events table update note (column may need migration):", eventUpdateErr.message);
      }
    } catch (dbErr: any) {
      console.warn("[toggleEventAnnouncedStatusAction] events update exception:", dbErr?.message);
    }

    // 2. Mirror into system_settings for cross-device sync & fallback
    try {
      const settingKey = `event_announced_${eventId}`;
      await adminSupabase.from("system_settings").upsert(
        {
          setting_key: settingKey,
          setting_value: JSON.stringify({
            is_announced: isAnnounced,
            announced_at: announcedAt,
          }),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "setting_key" }
      );
    } catch (settingErr: any) {
      console.warn("[toggleEventAnnouncedStatusAction] system_settings update note:", settingErr?.message);
    }

    // 3. Revalidate paths
    try {
      revalidatePath("/announce");
      revalidatePath("/results");
    } catch {}

    return {
      success: true,
      is_announced: isAnnounced,
      announced_at: announcedAt,
    };
  } catch (err: any) {
    console.error("[toggleEventAnnouncedStatusAction] Failure:", err);
    return {
      success: false,
      is_announced: !isAnnounced,
      announced_at: null,
      error: err?.message || "Failed to update announced status",
    };
  }
}

/**
 * Server Action: Batch toggle announced status for multiple events
 */
export async function batchToggleAnnouncedStatusAction(
  eventIds: string[],
  isAnnounced: boolean
): Promise<{ success: boolean; error?: string }> {
  if (!eventIds || eventIds.length === 0) {
    return { success: true };
  }

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ANNOUNCE_COOKIE_NAME)?.value;
    const isAnnounceAuth = (await verifySignedRoleToken(token)) === "announce";
    if (!isAnnounceAuth) {
      await assertRole(["announce", "admin"]);
    }

    const announcedAt = isAnnounced ? new Date().toISOString() : null;
    const adminSupabase = getAdminClient();

    // Batch update events table
    try {
      await adminSupabase
        .from("events")
        .update({
          is_announced: isAnnounced,
          announced_at: announcedAt,
        } as any)
        .in("id", eventIds);
    } catch {}

    // Batch upsert system_settings
    try {
      const rows = eventIds.map((id) => ({
        setting_key: `event_announced_${id}`,
        setting_value: JSON.stringify({
          is_announced: isAnnounced,
          announced_at: announcedAt,
        }),
        updated_at: new Date().toISOString(),
      }));

      await adminSupabase.from("system_settings").upsert(rows, { onConflict: "setting_key" });
    } catch {}

    try {
      revalidatePath("/announce");
      revalidatePath("/results");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[batchToggleAnnouncedStatusAction] Error:", err);
    return { success: false, error: err?.message || "Failed to batch update announced status" };
  }
}
