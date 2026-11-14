"use server";

import { createClient } from "@supabase/supabase-js";
import { AdminLogItem } from "@/lib/types";
import { assertRole } from "@/app/actions/authActions";

const ADMIN_LOGS_FALLBACK_SETTING_KEY = "admin_logs_history";

function getAdminClient() {
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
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
 * Pushes a new audit trail log to the admin_logs table,
 * with automatic fallback to system_settings if the table has not yet been migrated.
 */
export async function logAdminAction(
  action_type: string,
  description: string,
  details: Record<string, any> = {},
  admin_user_id: string = "admin"
): Promise<{ success: boolean; log?: AdminLogItem; error?: string }> {
  try {
    await assertRole(["admin"]);
    const supabase = getAdminClient();
    const newLogItem: AdminLogItem = {
      id: crypto.randomUUID(),
      action_type: action_type.toUpperCase().trim(),
      description: description.trim(),
      details: details || {},
      admin_user_id: admin_user_id || "admin",
      created_at: new Date().toISOString(),
    };

    // 1. Primary path: insert into public.admin_logs
    try {
      const { data, error } = await supabase
        .from("admin_logs")
        .insert({
          id: newLogItem.id,
          action_type: newLogItem.action_type,
          description: newLogItem.description,
          details: newLogItem.details,
          admin_user_id: newLogItem.admin_user_id,
          created_at: newLogItem.created_at,
        })
        .select()
        .maybeSingle();

      if (!error && data) {
        // Broadcast on realtime channel so all open drawers update instantly
        try {
          const channel = supabase.channel("admin-logs-realtime");
          await channel.send({
            type: "broadcast",
            event: "new_admin_log",
            payload: data,
          });
          supabase.removeChannel(channel);
        } catch {}

        return { success: true, log: data as AdminLogItem };
      }
    } catch (tableErr) {
      console.warn("[logAdminAction] Table insert error, falling back to system_settings:", tableErr);
    }

    // 2. Fallback path: store in system_settings
    try {
      const { data: settingData } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", ADMIN_LOGS_FALLBACK_SETTING_KEY)
        .maybeSingle();

      let currentLogs: AdminLogItem[] = [];
      if (settingData?.setting_value) {
        try {
          const parsed = JSON.parse(settingData.setting_value);
          if (Array.isArray(parsed)) currentLogs = parsed;
        } catch {}
      }

      // Prepend newest log and keep up to 200 items
      const updatedLogs = [newLogItem, ...currentLogs].slice(0, 200);

      await supabase.from("system_settings").upsert(
        {
          setting_key: ADMIN_LOGS_FALLBACK_SETTING_KEY,
          setting_value: JSON.stringify(updatedLogs),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "setting_key" }
      );

      // Broadcast fallback log
      try {
        const channel = supabase.channel("admin-logs-realtime");
        await channel.send({
          type: "broadcast",
          event: "new_admin_log",
          payload: newLogItem,
        });
        supabase.removeChannel(channel);
      } catch {}

      return { success: true, log: newLogItem };
    } catch (fallbackErr: any) {
      console.error("[logAdminAction] Fallback error:", fallbackErr);
      return { success: false, error: fallbackErr?.message || "Failed to persist admin log" };
    }
  } catch (err: any) {
    console.error("[logAdminAction] Unexpected error:", err);
    return { success: false, error: err?.message || "Unexpected logging error" };
  }
}

/**
 * Fetches recent administrative logs in chronological order (newest first).
 */
export async function fetchAdminLogsAction(limit: number = 50): Promise<AdminLogItem[]> {
  try {
    await assertRole(["admin"]);
    const supabase = getAdminClient();

    // 1. Try public.admin_logs table
    try {
      const { data, error } = await supabase
        .from("admin_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (!error && data) {
        return data as AdminLogItem[];
      }
    } catch {}

    // 2. Fallback to system_settings
    const { data: settingData } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", ADMIN_LOGS_FALLBACK_SETTING_KEY)
      .maybeSingle();

    if (settingData?.setting_value) {
      try {
        const parsed = JSON.parse(settingData.setting_value);
        if (Array.isArray(parsed)) {
          return parsed.slice(0, limit);
        }
      } catch {}
    }

    return [];
  } catch (err) {
    console.error("[fetchAdminLogsAction] Error fetching logs:", err);
    return [];
  }
}

/**
 * Clears all administrative logs from both admin_logs table and system_settings fallback.
 */
export async function clearAdminLogsAction(): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const supabase = getAdminClient();

    try {
      await supabase.from("admin_logs").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    } catch {}

    try {
      await supabase
        .from("system_settings")
        .delete()
        .eq("setting_key", ADMIN_LOGS_FALLBACK_SETTING_KEY);
    } catch {}

    // Broadcast clear event
    try {
      const channel = supabase.channel("admin-logs-realtime");
      await channel.send({
        type: "broadcast",
        event: "admin_logs_cleared",
        payload: {},
      });
      supabase.removeChannel(channel);
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[clearAdminLogsAction] Error clearing logs:", err);
    return { success: false, error: err?.message };
  }
}
