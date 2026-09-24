import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { StageItem } from "@/lib/types";
import { verifySignedRoleToken, ROLE_COOKIE_NAME } from "@/lib/auth";

export const dynamic = "force-dynamic";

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

async function isAuthorizedAdmin(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ROLE_COOKIE_NAME)?.value;
    const role = await verifySignedRoleToken(token);
    if (role === "admin") return true;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supabaseUrl && anonKey) {
      const ssrSupabase = createServerClient(supabaseUrl, anonKey, {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {},
        },
      });
      const { data: { user } } = await ssrSupabase.auth.getUser();
      if (user) return true;
    }
  } catch {}
  return false;
}

// GET: Fetch all stages
export async function GET() {
  try {
    const adminSupabase = getAdminClient();

    // 1. Check if 'stages' table exists
    try {
      const { data, error } = await adminSupabase.from("stages").select("*");
      if (!error && data && data.length > 0) {
        const stages = data.map((d: any, i: number) => ({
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
        return NextResponse.json({ success: true, stages });
      }
    } catch {}

    // 2. Fallback to system_settings 'admin_stages'
    const { data: settingData, error: sErr } = await adminSupabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", ADMIN_STAGES_SETTING_KEY)
      .maybeSingle();

    if (!sErr && settingData?.setting_value) {
      try {
        const parsed = JSON.parse(settingData.setting_value);
        if (Array.isArray(parsed)) {
          return NextResponse.json({ success: true, stages: parsed });
        }
      } catch {}
    }

    return NextResponse.json({ success: true, stages: [] });
  } catch (err: any) {
    console.error("[API Error] GET /api/admin/stages:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to fetch stages", stages: [] },
      { status: 500 }
    );
  }
}

// POST: Save or update stage
export async function POST(request: Request) {
  try {
    if (!(await isAuthorizedAdmin())) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Admin privileges required." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { stage, oldStageName } = body as { stage: StageItem; oldStageName?: string };

    if (!stage || !stage.name || stage.number === undefined || stage.number === "") {
      return NextResponse.json(
        { success: false, error: "Stage Name and Stage Number are required" },
        { status: 400 }
      );
    }

    const adminSupabase = getAdminClient();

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
      console.error("[API Error] Failed to update admin_stages:", upsertErr);
      return NextResponse.json({ success: false, error: upsertErr.message }, { status: 500 });
    }

    // 3. If renaming a stage, update venue in events table
    if (oldStageName && oldStageName.toLowerCase() !== stage.name.toLowerCase()) {
      try {
        await adminSupabase.from("events").update({ venue: stage.name }).eq("venue", oldStageName);
      } catch {}
    }

    return NextResponse.json({ success: true, stage });
  } catch (err: any) {
    console.error("[API Error] POST /api/admin/stages:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to save stage" },
      { status: 500 }
    );
  }
}

// DELETE: Remove stage or clear all
export async function DELETE(request: Request) {
  try {
    if (!(await isAuthorizedAdmin())) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Admin privileges required." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const adminSupabase = getAdminClient();

    if (body.clearAll) {
      try {
        await adminSupabase.from("stages").delete().neq("id", 0 as any);
      } catch {}
      try {
        await adminSupabase.from("events").update({ venue: "" }).not("id", "is", null);
      } catch {}
      try {
        await adminSupabase.from("system_settings").delete().eq("setting_key", ADMIN_STAGES_SETTING_KEY);
      } catch {}
      return NextResponse.json({ success: true });
    }

    const { stageNumber, stageName } = body as { stageNumber: string | number; stageName: string };

    if (!stageName && stageNumber === undefined) {
      return NextResponse.json(
        { success: false, error: "Stage Name or Number is required for deletion" },
        { status: 400 }
      );
    }

    // 1. Attempt deletion from 'stages' table if it exists
    if (stageName) {
      try {
        await adminSupabase.from("stages").delete().eq("name", stageName);
      } catch {}
    }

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

    // 3. Clear venue from events table where venue matches stageName
    if (stageName) {
      try {
        await adminSupabase.from("events").update({ venue: "" }).eq("venue", stageName);
      } catch {}
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[API Error] DELETE /api/admin/stages:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to delete stage" },
      { status: 500 }
    );
  }
}
