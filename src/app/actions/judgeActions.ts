"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

function getAdminSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Server Action: Submit raw judge scores for candidates with Service Role Key (RLS bypass).
 */
export async function submitJudgeRawScoresAction(
  eventId: string,
  scores: Array<{
    id?: string;
    candidate_id: string;
    chest_number?: string;
    rawScore: number;
    judgePanel?: number;
    isAbsent?: boolean;
  }>
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getAdminSupabaseClient();

    // 1. Fetch existing persisted judge scores for this event from system_settings
    let existingScoresMap: Record<string, any> = {};
    const { data: settingsData } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", `judge_scores_${eventId}`)
      .maybeSingle();

    if (settingsData?.setting_value) {
      try {
        existingScoresMap = JSON.parse(settingsData.setting_value);
      } catch {}
    }

    for (const item of scores) {
      const candId = item.candidate_id || item.id;
      if (!candId && !item.chest_number) continue;

      const isAbsent = item.isAbsent === true;
      const numScore = isAbsent ? 0 : (Number(item.rawScore) || 0);
      const judgePanel = item.judgePanel || 1;
      const cKey = item.id || item.candidate_id || item.chest_number || "";
      const existingCandScores =
        existingScoresMap[cKey] ||
        existingScoresMap[item.candidate_id] ||
        existingScoresMap[item.chest_number || ""] ||
        {};

      const marksMap: Record<string, number | null> = {
        mark_judge_1: existingCandScores.mark_judge_1 ?? null,
        mark_judge_2: existingCandScores.mark_judge_2 ?? null,
        mark_judge_3: existingCandScores.mark_judge_3 ?? null,
      };

      marksMap[`mark_judge_${judgePanel}`] = numScore;
      existingScoresMap[cKey] = {
        ...existingCandScores,
        ...marksMap,
        chest_number: item.chest_number,
        candidate_id: item.candidate_id,
        id: item.id,
      };

      // Calculate final mark average across all submitted valid judge marks
      const validMarks = Object.values(marksMap).filter(
        (s) => typeof s === "number" && s !== null && !isNaN(s as number)
      ) as number[];
      const avgScore = isAbsent
        ? 0
        : validMarks.length > 0
        ? Number((validMarks.reduce((a, b) => a + b, 0) / validMarks.length).toFixed(2))
        : numScore;

      // 1. Guaranteed update of native columns that exist on event_candidates table
      const baseUpdate: Record<string, any> = isAbsent
        ? {
            publication_status: "submitted",
            status: "ABSENT",
            checkin_status: "absent",
            avg_score: 0,
            raw_judge_score: 0,
            marks_out_of_100: 0,
          }
        : {
            publication_status: "submitted",
            status: "PENDING_ADMIN_APPROVAL",
            avg_score: avgScore,
            raw_judge_score: avgScore,
            marks_out_of_100: avgScore,
          };

      let baseQuery = supabase
        .from("event_candidates")
        .update(baseUpdate)
        .eq("event_id", eventId);

      // If not absent, ensure we don't accidentally revert someone who is already marked ABSENT
      if (!isAbsent) {
        baseQuery = baseQuery.neq("status", "ABSENT").neq("checkin_status", "absent");
      }

      if (item.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)) {
        baseQuery = baseQuery.eq("id", item.id);
      } else if (item.candidate_id) {
        baseQuery = baseQuery.eq("candidate_id", item.candidate_id);
      } else if (item.chest_number) {
        baseQuery = baseQuery.eq("chest_number", item.chest_number);
      } else {
        baseQuery = baseQuery.eq("candidate_id", candId);
      }

      await baseQuery;

      // 2. Also try updating extended columns (mark_judge_1..3, final_mark) if they exist
      try {
        const extendedUpdate: Record<string, any> = {
          final_mark: avgScore,
          ...marksMap,
        };
        let extQuery = supabase
          .from("event_candidates")
          .update(extendedUpdate)
          .eq("event_id", eventId);

        if (item.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)) {
          extQuery = extQuery.eq("id", item.id);
        } else if (item.candidate_id) {
          extQuery = extQuery.eq("candidate_id", item.candidate_id);
        } else if (item.chest_number) {
          extQuery = extQuery.eq("chest_number", item.chest_number);
        } else {
          extQuery = extQuery.eq("candidate_id", candId);
        }
        await extQuery;
      } catch {}
    }

    // Persist full candidate judge scores breakdown into system_settings
    await supabase.from("system_settings").upsert({
      setting_key: `judge_scores_${eventId}`,
      setting_value: JSON.stringify(existingScoresMap),
      updated_at: new Date().toISOString(),
    });

    if (scores.length > 0) {
      const panelsToSubmit = Array.from(
        new Set(scores.map((s) => Number(s.judgePanel) || 1))
      );

      // Directly update judge_status and locked_judges in system_settings
      let currentJudgeStatus: Record<string, any> = {};
      let currentLocks: number[] = [];

      const { data: statusRows } = await supabase
        .from("system_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          `judge_status_${eventId}`,
          `locked_judges_${eventId}`,
        ]);

      if (statusRows) {
        for (const row of statusRows) {
          try {
            if (row.setting_key === `judge_status_${eventId}`) {
              const parsed = JSON.parse(row.setting_value);
              currentJudgeStatus = { ...currentJudgeStatus, ...parsed };
            } else if (row.setting_key === `locked_judges_${eventId}`) {
              const parsed = JSON.parse(row.setting_value);
              if (Array.isArray(parsed)) currentLocks = Array.from(new Set([...currentLocks, ...parsed]));
            }
          } catch {}
        }
      }

      for (const p of panelsToSubmit) {
        currentJudgeStatus[String(p)] = {
          status: "submitted",
          updated_at: new Date().toISOString(),
        };
        if (!currentLocks.includes(p)) currentLocks.push(p);
      }

      // Ensure all statuses in currentJudgeStatus are normalized to lowercase
      Object.keys(currentJudgeStatus).forEach((k) => {
        if (currentJudgeStatus[k] && typeof currentJudgeStatus[k] === "object") {
          currentJudgeStatus[k].status = (currentJudgeStatus[k].status || "").toLowerCase().trim();
        }
      });

      // Atomic upsert into system_settings and events table
      await Promise.all([
        supabase.from("system_settings").upsert({
          setting_key: `judge_status_${eventId}`,
          setting_value: JSON.stringify(currentJudgeStatus),
          updated_at: new Date().toISOString(),
        }),
        supabase.from("system_settings").upsert({
          setting_key: `locked_judges_${eventId}`,
          setting_value: JSON.stringify(currentLocks),
          updated_at: new Date().toISOString(),
        }),
        supabase.from("events").update({
          judge_status: currentJudgeStatus,
          locked_judges: currentLocks,
        }).eq("id", eventId),
      ]);

      // Broadcast realtime event on shared channel
      try {
        const syncChannel = supabase.channel("cognizium-realtime-sync");
        await syncChannel.subscribe();
        await syncChannel.send({
          type: "broadcast",
          event: "judge_status_changed",
          payload: {
            eventId,
            judgePanels: panelsToSubmit,
            status: "submitted",
            judgeStatus: currentJudgeStatus,
          },
        });
        await supabase.removeChannel(syncChannel);
      } catch (e) {
        console.warn("Realtime broadcast error:", e);
      }

      // Check if ALL active judges have submitted
      const { data: evtRow } = await supabase
        .from("events")
        .select("max_judges, status")
        .eq("id", eventId)
        .maybeSingle();

      const maxJudges = Math.max(1, Math.min(3, Number(evtRow?.max_judges) || 1));
      const allJudgesSubmitted = Array.from({ length: maxJudges }, (_, i) => i + 1).every((p) => {
        const s = (currentJudgeStatus[String(p)]?.status || "").toLowerCase().trim();
        return s === "submitted" || s === "closed" || s === "completed";
      });

      if (allJudgesSubmitted) {
        const { error: evtErr } = await supabase
          .from("events")
          .update({
            status: "completed",
            publication_status: "submitted",
          })
          .eq("id", eventId);

        if (evtErr) {
          await supabase
            .from("events")
            .update({
              status: "SUBMITTED",
              publication_status: "submitted",
            })
            .eq("id", eventId);
        }

        await supabase
          .from("event_candidates")
          .update({
            status: "PENDING_ADMIN_APPROVAL",
            publication_status: "submitted",
          })
          .eq("event_id", eventId)
          .neq("status", "ABSENT")
          .neq("checkin_status", "absent");
      }
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/judge");
      revalidatePath(`/judge/${eventId}`);
      revalidatePath("/results");
      revalidatePath("/standings");
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] submitJudgeRawScoresAction failed:", err);
    return { success: false, error: err?.message || "Failed to submit judge scores" };
  }
}

/**
 * Server Action: Update judge slot presence/status.
 */
export async function setJudgeSlotStatusAction(
  eventId: string,
  panelNumber: number | string,
  status: "evaluating" | "submitted" | "available" | "ready" | "closed"
): Promise<{ success: boolean; error?: string }> {
  try {
    const pNum = Number(panelNumber) || 1;
    const supabase = getAdminSupabaseClient();
    await setJudgeSlotStatusInternal(supabase, eventId, pNum, status);

    try {
      revalidatePath("/admin");
      revalidatePath("/judge");
      revalidatePath(`/judge/${eventId}`);
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] setJudgeSlotStatusAction failed:", err);
    return { success: false, error: err?.message || "Failed to update slot status" };
  }
}

/**
 * Server Action: Explicitly Open or Close an individual judge panel slot (J1, J2, J3).
 * If isOpen is false, sets slot status to 'closed' and removes it from locked_judges.
 * If isOpen is true, removes 'closed' status and restores slot back to 'ready'/available.
 */
export async function toggleJudgePanelOpenStateAction(
  eventId: string,
  panelNumber: number | string,
  isOpen: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const pNum = Number(panelNumber) || 1;
    const status = isOpen ? "ready" : "closed";
    const supabase = getAdminSupabaseClient();
    await setJudgeSlotStatusInternal(supabase, eventId, pNum, status);

    try {
      revalidatePath("/admin");
      revalidatePath("/judge");
      revalidatePath(`/judge/${eventId}`);
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error("[Server Action Error] toggleJudgePanelOpenStateAction failed:", err);
    return { success: false, error: err?.message || "Failed to toggle panel open state" };
  }
}

async function setJudgeSlotStatusInternal(
  supabase: any,
  eventId: string,
  panelNumber: number,
  status: "evaluating" | "submitted" | "available" | "ready" | "closed"
) {
  let currentLocks: number[] = [];
  let currentStatusMap: Record<string, any> = {};

  const { data: settingsRows } = await supabase
    .from("system_settings")
    .select("setting_key, setting_value")
    .in("setting_key", [
      `judge_status_${eventId}`,
      `locked_judges_${eventId}`,
    ]);

  if (settingsRows) {
    for (const row of settingsRows) {
      try {
        if (row.setting_key === `judge_status_${eventId}`) {
          const parsed = JSON.parse(row.setting_value);
          currentStatusMap = { ...currentStatusMap, ...parsed };
        } else if (row.setting_key === `locked_judges_${eventId}`) {
          const parsed = JSON.parse(row.setting_value);
          if (Array.isArray(parsed)) currentLocks = Array.from(new Set([...currentLocks, ...parsed]));
        }
      } catch {}
    }
  }

  if (status === "evaluating") {
    if (!currentLocks.includes(panelNumber)) currentLocks.push(panelNumber);
    currentStatusMap[String(panelNumber)] = {
      status: "evaluating",
      updated_at: new Date().toISOString(),
    };
  } else if (status === "submitted") {
    if (!currentLocks.includes(panelNumber)) currentLocks.push(panelNumber);
    currentStatusMap[String(panelNumber)] = {
      status: "submitted",
      updated_at: new Date().toISOString(),
    };
  } else if (status === "closed") {
    currentLocks = currentLocks.filter((p) => p !== panelNumber);
    currentStatusMap[String(panelNumber)] = {
      status: "closed",
      updated_at: new Date().toISOString(),
    };
  } else {
    // "available" or "ready"
    currentLocks = currentLocks.filter((p) => p !== panelNumber);
    delete currentStatusMap[String(panelNumber)];
  }

  // Persist into system_settings and events table
  await Promise.all([
    supabase.from("system_settings").upsert({
      setting_key: `judge_status_${eventId}`,
      setting_value: JSON.stringify(currentStatusMap),
      updated_at: new Date().toISOString(),
    }),
    supabase.from("system_settings").upsert({
      setting_key: `locked_judges_${eventId}`,
      setting_value: JSON.stringify(currentLocks),
      updated_at: new Date().toISOString(),
    }),
    supabase.from("events").update({
      judge_status: currentStatusMap,
      locked_judges: currentLocks,
    }).eq("id", eventId),
  ]);

  // Broadcast realtime event on shared channel
  try {
    const syncChannel = supabase.channel("cognizium-realtime-sync");
    await syncChannel.subscribe();
    await syncChannel.send({
      type: "broadcast",
      event: "judge_status_changed",
      payload: {
        eventId,
        judgePanels: [panelNumber],
        status: status === "ready" ? "available" : status,
        judgeStatus: currentStatusMap,
        lockedJudges: currentLocks,
      },
    });
    await supabase.removeChannel(syncChannel);
  } catch (e) {
    console.warn("Realtime broadcast error in setJudgeSlotStatusInternal:", e);
  }
}
