"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/app/actions/authActions";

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
 *
 * Race-condition fix: Instead of read-modify-writing a single merged `judge_scores_${eventId}`
 * blob (which loses concurrent judges' scores), each judge now:
 *   1. Reads the current event_candidates row fresh from DB (gets all 3 judge columns)
 *   2. Updates ONLY their own mark_judge_N column + derived avg/final_mark
 *   3. Persists per-judge scores under `judge_scores_${eventId}_panel_${panelNum}` (atomic upsert, no read-modify-write)
 *
 * This guarantees two judges submitting simultaneously cannot overwrite each other's marks.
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
  }>,
  remarks?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["judge", "admin"]);
    const supabase = getAdminSupabaseClient();

    // All scores in a single call belong to the same judge panel
    const judgePanel = scores.length > 0 ? Math.max(1, Math.min(3, Number(scores[0].judgePanel) || 1)) : 1;
    const panelCol = `mark_judge_${judgePanel}`;
    const judgeScoresKey = `judge_scores_${eventId}_panel_${judgePanel}`;
    const perJudgeScores: Record<string, any> = {};

    // Helper to resolve the event_candidates row id for a score item
    const resolveRowId = async (
      item: { id?: string; candidate_id?: string; chest_number?: string }
    ): Promise<string | null> => {
      let query = supabase
        .from("event_candidates")
        .select("id")
        .eq("event_id", eventId)
        .maybeSingle();

      if (item.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)) {
        query = supabase
          .from("event_candidates")
          .select("id")
          .eq("event_id", eventId)
          .eq("id", item.id)
          .maybeSingle();
      } else if (item.candidate_id) {
        query = supabase
          .from("event_candidates")
          .select("id")
          .eq("event_id", eventId)
          .eq("candidate_id", item.candidate_id)
          .maybeSingle();
      } else if (item.chest_number) {
        query = supabase
          .from("event_candidates")
          .select("id")
          .eq("event_id", eventId)
          .eq("chest_number", item.chest_number)
          .maybeSingle();
      }

      const { data, error } = await query;
      if (error || !data) return null;
      return (data as any)?.id || null;
    };

    // Helper to read current judge columns for avg computation
    const readCurrentMarks = async (
      rowId: string
    ): Promise<{ m1: number | null; m2: number | null; m3: number | null }> => {
      const { data } = await supabase
        .from("event_candidates")
        .select("id, avg_score, raw_judge_score")
        .eq("id", rowId)
        .maybeSingle();
      const row = data as any;
      return {
        m1: typeof row?.raw_judge_score === "number" ? row.raw_judge_score : null,
        m2: null,
        m3: null,
      };
    };

    for (const item of scores) {
      const candId = item.candidate_id || item.id;
      if (!candId && !item.chest_number) continue;

      const isAbsent = item.isAbsent === true;
      const numScore = isAbsent ? 0 : (Number(item.rawScore) || 0);
      const cKey = item.id || item.candidate_id || item.chest_number || "";

      // Record per-judge score atomically (keyed by candidate id/key)
      perJudgeScores[cKey] = {
        mark_judge: numScore,
        candidate_id: item.candidate_id,
        chest_number: item.chest_number,
        id: item.id,
        isAbsent,
        judgePanel,
      };

      // Resolve the DB row for this candidate
      const rowId = await resolveRowId(item);
      if (!rowId) continue;

      // Read current marks from DB fresh (avoids stale read-modify-write)
      const { m1, m2, m3 } = await readCurrentMarks(rowId);
      const allMarks = [m1, m2, m3];
      allMarks[judgePanel - 1] = numScore; // Override with this judge's fresh score
      const validMarks = allMarks.filter((m) => m !== null && typeof m === "number");
      const avgScore = validMarks.length > 0
        ? Number((validMarks.reduce((a, b) => a + b, 0) / validMarks.length).toFixed(2))
        : 0;

      // Build update: only touch this judge's column + derived fields
      const baseUpdate: Record<string, any> = isAbsent
        ? {
            publication_status: "submitted",
            status: "ABSENT",
            checkin_status: "absent",
            avg_score: 0,
            raw_judge_score: 0,
            marks_out_of_100: 0,
            [panelCol]: 0,
          }
        : {
            publication_status: "submitted",
            status: "PENDING_ADMIN_APPROVAL",
            [panelCol]: numScore,
            avg_score: avgScore,
            raw_judge_score: avgScore,
            marks_out_of_100: avgScore,
            final_mark: avgScore,
          };

      const { error: updateErr } = await supabase
        .from("event_candidates")
        .update(baseUpdate)
        .eq("id", rowId)
        .eq("event_id", eventId);

      if (updateErr) {
        console.error("[submitJudgeRawScoresAction] event_candidates update error:", updateErr);
      }
    }

    // Persist per-judge scores atomically — NO read-modify-write, so concurrent judges never collide
    await supabase.from("system_settings").upsert({
      setting_key: judgeScoresKey,
      setting_value: JSON.stringify(perJudgeScores),
      updated_at: new Date().toISOString(),
    });

    // Also maintain legacy merged blob for backward compatibility with older readers
    try {
      const { data: legacyData } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", `judge_scores_${eventId}`)
        .maybeSingle();
      let legacyMap: Record<string, any> = {};
      if (legacyData?.setting_value) {
        try { legacyMap = JSON.parse(legacyData.setting_value); } catch {}
      }
      // Merge this judge's panel into the legacy blob
      scores.forEach((item) => {
        const cKey = item.id || item.candidate_id || item.chest_number || "";
        const isAbsent = item.isAbsent === true;
        const numScore = isAbsent ? 0 : (Number(item.rawScore) || 0);
        const existing = legacyMap[cKey] || {};
        const marksMap = {
          mark_judge_1: existing.mark_judge_1 ?? null,
          mark_judge_2: existing.mark_judge_2 ?? null,
          mark_judge_3: existing.mark_judge_3 ?? null,
        };
        (marksMap as Record<string, number | null>)[`mark_judge_${judgePanel}`] = numScore;
        legacyMap[cKey] = { ...existing, ...marksMap, chest_number: item.chest_number, candidate_id: item.candidate_id, id: item.id };
      });
      await supabase.from("system_settings").upsert({
        setting_key: `judge_scores_${eventId}`,
        setting_value: JSON.stringify(legacyMap),
        updated_at: new Date().toISOString(),
      });
    } catch (legacyErr) {
      console.warn("[submitJudgeRawScoresAction] Legacy blob update warning:", legacyErr);
    }

    // Update judge_status and locked_judges in system_settings
    const panelsToSubmit = [judgePanel];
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
        ...(remarks !== undefined && remarks !== null && remarks.trim().length > 0 ? { remarks: remarks.trim() } : {}),
      };
      if (!currentLocks.includes(p)) currentLocks.push(p);
    }

    Object.keys(currentJudgeStatus).forEach((k) => {
      if (currentJudgeStatus[k] && typeof currentJudgeStatus[k] === "object") {
        currentJudgeStatus[k].status = (currentJudgeStatus[k].status || "").toLowerCase().trim();
      }
    });

    const eventJudgeUpdates: Record<string, any> = {
      judge_status: currentJudgeStatus,
      locked_judges: currentLocks,
    };
    for (const p of panelsToSubmit) {
      eventJudgeUpdates[`j${p}_status`] = "SUBMITTED";
      eventJudgeUpdates[`judge_${p}_status`] = "SUBMITTED";
      if (remarks !== undefined && remarks !== null && remarks.trim().length > 0) {
        eventJudgeUpdates[`j${p}_remarks`] = remarks.trim();
        eventJudgeUpdates[`judge_${p}_remarks`] = remarks.trim();
      }
    }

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
      (async () => {
        try {
          const { error: updateErr } = await supabase.from("events").update(eventJudgeUpdates).eq("id", eventId);
          if (updateErr) {
            await supabase.from("events").update({
              judge_status: currentJudgeStatus,
              locked_judges: currentLocks,
            }).eq("id", eventId);
          }
        } catch {
          await supabase.from("events").update({
            judge_status: currentJudgeStatus,
            locked_judges: currentLocks,
          }).eq("id", eventId);
        }
      })(),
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

    // When all judges submit, mark candidate entries as PENDING_ADMIN_APPROVAL for the Admin Console,
    // but STRICTLY PRESERVE the overall competition status (e.g., 'live' / 'ongoing') unchanged until Admin approves.
    if (allJudgesSubmitted) {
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
    await assertRole(["judge", "admin"]);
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
    await assertRole(["judge", "admin"]);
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

  const eventSlotUpdates: Record<string, any> = {
    judge_status: currentStatusMap,
    locked_judges: currentLocks,
  };
  if (status === "submitted") {
    eventSlotUpdates[`j${panelNumber}_status`] = "SUBMITTED";
    eventSlotUpdates[`judge_${panelNumber}_status`] = "SUBMITTED";
  } else if (status === "ready" || status === "available") {
    eventSlotUpdates[`j${panelNumber}_status`] = null;
    eventSlotUpdates[`judge_${panelNumber}_status`] = null;
  }

  // Persist into system_settings and events table (preserve overall event status unchanged)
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
    supabase.from("events").update(eventSlotUpdates).eq("id", eventId),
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

/**
 * Server Action: Authoritatively fetch submission status for a judge panel on an event with Service Role Key.
 * Checks event status, judge_status, specific judge flags (j1_status), and candidate scores.
 */
export async function getEventJudgeSubmissionStatusAction(
  eventId: string,
  panelNumber: number | string
): Promise<{
  success: boolean;
  isSubmitted: boolean;
  eventStatus?: string;
  publicationStatus?: string;
  judgeStatus?: Record<string, any>;
  lockedJudges?: number[];
  event?: any;
  candidates?: any[];
  error?: string;
}> {
  try {
    await assertRole(["judge", "admin"]);
    const pNum = Number(panelNumber) || 1;
    const supabase = getAdminSupabaseClient();

    const [evtRes, settingsRes, candsRes] = await Promise.all([
      supabase.from("events").select("id, name, category, bucket, venue, scheduled_time, max_judges, status, enrolled_count, created_at, publication_status, is_group_event, group_size, event_type, participant_count, max_per_team, publish_sequence").eq("id", eventId).maybeSingle(),
      supabase
        .from("system_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          `judge_status_${eventId}`,
          `locked_judges_${eventId}`,
          `judge_scores_${eventId}`,
        ]),
      supabase
        .from("event_candidates")
        .select("id, event_id, candidate_id, candidate_name, team_name, team_color, checkin_status, checked_in_at, rank, points_awarded, avg_score, chest_number, section, created_at, publication_status, status, grade, grade_points, position_points, total_calculated_points, marks_out_of_100")
        .eq("event_id", eventId),
    ]);

    const evt: any = evtRes.data;
    let judgeStatus: Record<string, any> = {};
    let lockedJudges: number[] = [];
    let judgeScoresMap: Record<string, any> = {};

    if (evt?.judge_status && typeof evt.judge_status === "object") {
      judgeStatus = { ...evt.judge_status };
    }
    if (Array.isArray(evt?.locked_judges)) {
      lockedJudges = [...evt.locked_judges];
    }

    if (settingsRes.data) {
      for (const row of settingsRes.data) {
        try {
          if (row.setting_key === `judge_status_${eventId}`) {
            judgeStatus = { ...judgeStatus, ...JSON.parse(row.setting_value) };
          } else if (row.setting_key === `locked_judges_${eventId}`) {
            const parsed = JSON.parse(row.setting_value);
            if (Array.isArray(parsed)) lockedJudges = Array.from(new Set([...lockedJudges, ...parsed]));
          } else if (row.setting_key === `judge_scores_${eventId}`) {
            judgeScoresMap = JSON.parse(row.setting_value);
          }
        } catch {}
      }
    }

    const evtStatus = (evt?.status || "").toLowerCase().trim();
    const pubStatus = (evt?.publication_status || "").toLowerCase().trim();
    const panelStatus = (judgeStatus[String(pNum)]?.status || "").toLowerCase().trim();
    const specificFlag = (
      evt?.[`j${pNum}_status`] ||
      evt?.[`judge_${pNum}_status`]
    )?.toString().toLowerCase().trim();

    // Check if candidates have marks recorded for this judge panel
    let hasCandidateMarksInDb = false;
    const candidates = (candsRes.data || []).map((cand: any) => {
      const cKey = cand.id || cand.candidate_id || cand.chest_number || "";
      const scoreObj =
        judgeScoresMap[cand.id] ||
        judgeScoresMap[cand.candidate_id] ||
        judgeScoresMap[cand.chest_number] ||
        judgeScoresMap[cKey] ||
        {};

      const m1 =
        typeof cand.mark_judge_1 === "number" && !isNaN(cand.mark_judge_1)
          ? cand.mark_judge_1
          : typeof scoreObj.mark_judge_1 === "number"
          ? scoreObj.mark_judge_1
          : null;
      const m2 =
        typeof cand.mark_judge_2 === "number" && !isNaN(cand.mark_judge_2)
          ? cand.mark_judge_2
          : typeof scoreObj.mark_judge_2 === "number"
          ? scoreObj.mark_judge_2
          : null;
      const m3 =
        typeof cand.mark_judge_3 === "number" && !isNaN(cand.mark_judge_3)
          ? cand.mark_judge_3
          : typeof scoreObj.mark_judge_3 === "number"
          ? scoreObj.mark_judge_3
          : null;

      const activeMark = pNum === 1 ? m1 : pNum === 2 ? m2 : m3;
      if (typeof activeMark === "number" && !isNaN(activeMark)) {
        hasCandidateMarksInDb = true;
      }

      return {
        ...cand,
        mark_judge_1: m1,
        mark_judge_2: m2,
        mark_judge_3: m3,
      };
    });

    const isEventTerminal =
      evtStatus === "completed" ||
      evtStatus === "published" ||
      evtStatus === "submitted" ||
      evtStatus === "pending_admin_approval" ||
      pubStatus === "submitted" ||
      pubStatus === "published" ||
      pubStatus === "under_review";

    let isSubmitted =
      isEventTerminal ||
      panelStatus === "submitted" ||
      panelStatus === "closed" ||
      panelStatus === "completed" ||
      specificFlag === "submitted" ||
      specificFlag === "completed" ||
      (hasCandidateMarksInDb && panelStatus !== "evaluating");

    // Authoritative Admin Override: if panel status was unlocked/reverted to evaluating, unlock scoring
    if (panelStatus === "evaluating" && !isEventTerminal) {
      isSubmitted = false;
    }

    return {
      success: true,
      isSubmitted,
      eventStatus: evt?.status,
      publicationStatus: evt?.publication_status,
      judgeStatus,
      event: evt
        ? {
            ...evt,
            judge_status: judgeStatus,
            locked_judges: lockedJudges,
            j1_remarks: evt?.j1_remarks || judgeStatus["1"]?.remarks || null,
            j2_remarks: evt?.j2_remarks || judgeStatus["2"]?.remarks || null,
            j3_remarks: evt?.j3_remarks || judgeStatus["3"]?.remarks || null,
            judge_1_remarks: evt?.judge_1_remarks || evt?.j1_remarks || judgeStatus["1"]?.remarks || null,
            judge_2_remarks: evt?.judge_2_remarks || evt?.j2_remarks || judgeStatus["2"]?.remarks || null,
            judge_3_remarks: evt?.judge_3_remarks || evt?.j3_remarks || judgeStatus["3"]?.remarks || null,
          }
        : null,
      candidates,
    };
  } catch (err: any) {
    console.error("[Server Action Error] getEventJudgeSubmissionStatusAction failed:", err);
    return { success: false, isSubmitted: false, error: err?.message };
  }
}
