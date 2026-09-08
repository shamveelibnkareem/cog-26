export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { fetchEvents, fetchRegistrations } from "@/lib/supabaseData";
import { EventScoringClient } from "./EventScoringClient";

export default async function EventScoringPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams?: Promise<{ panel?: string }>;
}) {
  const resolvedParams = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const eventId = resolvedParams.eventId;
  const queryPanel = resolvedSearch?.panel ? parseInt(resolvedSearch.panel, 10) : undefined;

  const [evts, regs, settingsRows] = await Promise.all([
    fetchEvents(),
    fetchRegistrations(),
    (async () => {
      try {
        const { createClient } = await import("@supabase/supabase-js");
        const serviceRoleKey =
          process.env.SUPABASE_SERVICE_ROLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          serviceRoleKey,
          { auth: { persistSession: false, autoRefreshToken: false } }
        );
        const { data } = await supabase
          .from("system_settings")
          .select("setting_key, setting_value")
          .in("setting_key", [
            `judge_status_${eventId}`,
            `locked_judges_${eventId}`,
            `attendance_finalized_${eventId}`,
            `judge_scores_${eventId}`,
          ]);
        return data || [];
      } catch {
        return [];
      }
    })(),
  ]);

  const foundEvt = evts.find((e) => e.id === eventId) || null;

  let initialAttendanceFinalized = false;
  let initialAbsentCandidateIds: string[] = [];
  let judgeScoresMap: Record<string, any> = {};

  if (foundEvt && settingsRows.length > 0) {
    let freshStatus = { ...(foundEvt.judge_status || {}) };
    let freshLocks = [...(foundEvt.locked_judges || [])];
    for (const row of settingsRows) {
      try {
        if (row.setting_key === `judge_status_${eventId}`) {
          freshStatus = { ...freshStatus, ...JSON.parse(row.setting_value) };
        } else if (row.setting_key === `locked_judges_${eventId}`) {
          freshLocks = Array.from(new Set([...freshLocks, ...JSON.parse(row.setting_value)]));
        } else if (row.setting_key === `attendance_finalized_${eventId}`) {
          const parsed = JSON.parse(row.setting_value);
          initialAttendanceFinalized = Boolean(parsed.finalized);
          initialAbsentCandidateIds = Array.isArray(parsed.absent_candidate_ids)
            ? parsed.absent_candidate_ids
            : [];
        } else if (row.setting_key === `judge_scores_${eventId}`) {
          judgeScoresMap = JSON.parse(row.setting_value);
        }
      } catch {}
    }
    foundEvt.judge_status = freshStatus;
    foundEvt.locked_judges = freshLocks;
  }

  // Route Guard: If event does not exist or is pending (not LIVE or completed/submitted/published), redirect back to judge dashboard
  const isLive = foundEvt?.status === "live";
  const isCompletedOrSubmitted =
    foundEvt?.status === "completed" ||
    foundEvt?.status === "PENDING_ADMIN_APPROVAL" ||
    foundEvt?.status === "PUBLISHED" ||
    foundEvt?.publication_status === "submitted" ||
    foundEvt?.publication_status === "published";

  if (!foundEvt || (!isLive && !isCompletedOrSubmitted)) {
    redirect("/judge");
  }

  const foundCands = regs
    .filter((ec) => ec.event_id === eventId)
    .map((cand) => {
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
          : (cand as any).mark_judge_1 ?? null;
      const m2 =
        typeof cand.mark_judge_2 === "number" && !isNaN(cand.mark_judge_2)
          ? cand.mark_judge_2
          : typeof scoreObj.mark_judge_2 === "number"
          ? scoreObj.mark_judge_2
          : (cand as any).mark_judge_2 ?? null;
      const m3 =
        typeof cand.mark_judge_3 === "number" && !isNaN(cand.mark_judge_3)
          ? cand.mark_judge_3
          : typeof scoreObj.mark_judge_3 === "number"
          ? scoreObj.mark_judge_3
          : (cand as any).mark_judge_3 ?? null;

      return {
        ...cand,
        mark_judge_1: m1,
        mark_judge_2: m2,
        mark_judge_3: m3,
      };
    });

  return (
    <EventScoringClient
      eventId={eventId}
      initialEvent={foundEvt}
      initialEventCandidates={foundCands}
      initialJudgePanel={queryPanel}
      initialAttendanceFinalized={initialAttendanceFinalized}
      initialAbsentCandidateIds={initialAbsentCandidateIds}
    />
  );
}
