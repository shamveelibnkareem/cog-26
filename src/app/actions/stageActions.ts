"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { StageItem } from "@/lib/types";
import { assertRole } from "@/app/actions/authActions";

const ADMIN_STAGES_SETTING_KEY = "admin_stages";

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

export async function fetchStagesAction(): Promise<StageItem[]> {
  try {
    const adminSupabase = getAdminClient();

    try {
      const { data, error } = await adminSupabase.from("stages").select("*");
      if (!error && data && data.length > 0) {
        return data.map((d: any, i: number) => ({
          id: d.id,
          number: d.number ?? d.stage_number ?? i + 1,
          name: d.name ?? d.stage_name ?? `Stage ${i + 1}`,
          capacity: d.capacity
            ? String(d.capacity).includes("Seat")
              ? String(d.capacity)
              : `${d.capacity} Seats`
            : "-",
          mapLink: d.map_link ?? d.mapLink ?? "-",
        }));
      }
    } catch {}

    const { data: settingData, error: sErr } = await adminSupabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", ADMIN_STAGES_SETTING_KEY)
      .maybeSingle();

    if (!sErr && settingData?.setting_value) {
      try {
        const parsed = JSON.parse(settingData.setting_value);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
  } catch (err) {
    console.error("[Server Action Error] fetchStagesAction:", err);
  }
  return [];
}

export async function saveStageAction(
  stage: StageItem,
  oldStageName?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const adminSupabase = getAdminClient();

    try {
      await adminSupabase.from("stages").upsert({
        number: stage.number,
        name: stage.name,
        capacity: stage.capacity,
        map_link: stage.mapLink,
      });
    } catch {}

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
      return { success: false, error: upsertErr.message };
    }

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
    console.error("[Server Action Error] saveStageAction:", err);
    return { success: false, error: err?.message || "Failed to save stage" };
  }
}

export async function deleteStageAction(
  stageNumber: string | number,
  stageName: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const adminSupabase = getAdminClient();

    if (stageName) {
      try {
        await adminSupabase.from("stages").delete().eq("name", stageName);
      } catch {}
    }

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
            (s) => String(s.number) !== String(stageNumber) && s.name.toLowerCase() !== (stageName || "").toLowerCase()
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

    if (stageName) {
      try {
        await adminSupabase.from("events").update({ venue: "" }).eq("venue", stageName);
      } catch {}
    }

    try {
      revalidatePath("/admin");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] deleteStageAction:", err);
    return { success: false, error: err?.message || "Failed to delete stage" };
  }
}

export async function clearAllStagesAction(): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["admin"]);
    const adminSupabase = getAdminClient();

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

