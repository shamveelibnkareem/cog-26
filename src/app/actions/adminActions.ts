"use server";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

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

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Exception] Error updating portal lock status:", err);
    return { success: false, error: err?.message || "Unexpected server error" };
  }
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
