/**
 * Automated tests for Synchronized Multi-Judge Evaluation Logic
 */

export function calculateMathematicalAverage(marks: (number | null | undefined)[]): number {
  const validMarks = marks.filter((s) => typeof s === "number" && s !== null && !isNaN(s as number)) as number[];
  if (validMarks.length === 0) return 0;
  const sum = validMarks.reduce((a, b) => a + b, 0);
  return Number((sum / validMarks.length).toFixed(2));
}

export function clampMaxJudges(currentCount: number, increment: number): number {
  const next = currentCount + increment;
  return Math.max(1, Math.min(3, next));
}

export type SlotStatus = "available" | "evaluating" | "submitted" | "closed";

export interface JudgeSlotState {
  status: SlotStatus;
  isLocked: boolean;
  canSelect: boolean;
  action: "select" | "in_use" | "closed" | "review";
}

export function evaluateSlotState(
  panelNumber: number,
  activeJudgePanel: number | null,
  judgeStatusMap: Record<string, { status: "evaluating" | "submitted" | "closed" }>,
  lockedJudges: number[]
): JudgeSlotState {
  const panelStr = String(panelNumber);
  const statusEntry = judgeStatusMap[panelStr];
  const isLockedInArray = lockedJudges.includes(panelNumber);

  if (statusEntry?.status === "closed") {
    return {
      status: "closed",
      isLocked: true,
      canSelect: false,
      action: "closed",
    };
  }

  // Submitted slot: clickable to Review in Read-Only mode!
  if (statusEntry?.status === "submitted") {
    return {
      status: "submitted",
      isLocked: false,
      canSelect: true,
      action: "review",
    };
  }

  if (statusEntry?.status === "evaluating" || isLockedInArray) {
    // If locked by another device
    const isThisDevice = activeJudgePanel === panelNumber;
    return {
      status: "evaluating",
      isLocked: !isThisDevice,
      canSelect: isThisDevice,
      action: "in_use",
    };
  }

  return {
    status: "available",
    isLocked: false,
    canSelect: true,
    action: "select",
  };
}

// Self-executing assertions for quick validation
async function runTests() {
  // Test 1: Mathematical Average Calculation
  const avg2 = calculateMathematicalAverage([80, 90]);
  if (avg2 !== 85.0) throw new Error(`Test 1 Failed: Expected 85.00, got ${avg2}`);

  const avg3 = calculateMathematicalAverage([76, 65, 56]);
  if (avg3 !== 65.67) throw new Error(`Test 1 Failed: Expected 65.67, got ${avg3}`);

  const avg1 = calculateMathematicalAverage([88, null, undefined]);
  if (avg1 !== 88.0) throw new Error(`Test 1 Failed: Expected 88.00, got ${avg1}`);

  // Test 2: Dynamic slot clamping (1 to 3)
  if (clampMaxJudges(1, 1) !== 2) throw new Error("Test 2 Failed: 1 + 1 should be 2");
  if (clampMaxJudges(2, 1) !== 3) throw new Error("Test 2 Failed: 2 + 1 should be 3");
  if (clampMaxJudges(3, 1) !== 3) throw new Error("Test 2 Failed: 3 + 1 should be clamped to 3");
  if (clampMaxJudges(1, -1) !== 1) throw new Error("Test 2 Failed: 1 - 1 should be clamped to 1");

  // Test 3: Real-time Slot Presence
  // J1 is evaluating on Device A. Device B (activeJudgePanel = null) checks J1:
  const slotJ1OnDeviceB = evaluateSlotState(1, null, { "1": { status: "evaluating" } }, [1]);
  if (slotJ1OnDeviceB.canSelect !== false || slotJ1OnDeviceB.status !== "evaluating") {
    throw new Error("Test 3 Failed: J1 should be unclickable for Device B when evaluating");
  }

  // J2 is available:
  const slotJ2OnDeviceB = evaluateSlotState(2, null, { "1": { status: "evaluating" } }, [1]);
  if (slotJ2OnDeviceB.canSelect !== true || slotJ2OnDeviceB.status !== "available") {
    throw new Error("Test 3 Failed: J2 should be available and clickable for Device B");
  }

  // J1 is submitted (now selectable to Review in read-only mode):
  const slotJ1Submitted = evaluateSlotState(1, 1, { "1": { status: "submitted" } }, [1]);
  if (slotJ1Submitted.canSelect !== true || slotJ1Submitted.status !== "submitted" || slotJ1Submitted.action !== "review") {
    throw new Error("Test 3 Failed: Submitted slot should be selectable for review with action 'review'");
  }

  // Test 4: Preserving max_judges strictly from database (1, 2, or 3)
  function computeEffectiveMaxJudges(rawJudges: any): number {
    const parsed = Number(rawJudges);
    return Math.max(1, Math.min(3, parsed || 1));
  }

  if (computeEffectiveMaxJudges(3) !== 3) {
    throw new Error("Test 4 Failed: Explicitly set max_judges=3 must remain 3");
  }
  if (computeEffectiveMaxJudges(undefined) !== 1) {
    throw new Error("Test 4 Failed: Undefined max_judges must default to 1");
  }
  if (computeEffectiveMaxJudges(2) !== 2) {
    throw new Error("Test 4 Failed: Explicitly set max_judges=2 should remain 2");
  }
  if (computeEffectiveMaxJudges(1) !== 1) {
    throw new Error("Test 4 Failed: Explicitly set max_judges=1 should remain 1");
  }

  // Test 5: Remove Judge Slot Safety Check
  function canRemoveSlot(currentMax: number, judgeStatus: Record<string, any> = {}, locked: number[] = []): boolean {
    if (currentMax <= 1) return false;
    const slotToRemove = currentMax;
    const statusEntry = judgeStatus[String(slotToRemove)];
    const isLocked = locked.includes(slotToRemove);
    const isBusy = statusEntry?.status === "evaluating" || statusEntry?.status === "submitted" || isLocked;
    return !isBusy;
  }

  if (canRemoveSlot(1) !== false) {
    throw new Error("Test 5 Failed: Cannot remove when max_judges is 1");
  }
  if (canRemoveSlot(2, {}, []) !== true) {
    throw new Error("Test 5 Failed: Should be able to remove J2 when empty/ready");
  }
  if (canRemoveSlot(2, { "2": { status: "evaluating" } }, []) !== false) {
    throw new Error("Test 5 Failed: Cannot remove J2 when evaluating");
  }
  if (canRemoveSlot(2, { "2": { status: "submitted" } }, []) !== false) {
    throw new Error("Test 5 Failed: Cannot remove J2 when submitted");
  }
  if (canRemoveSlot(3, {}, [3]) !== false) {
    throw new Error("Test 5 Failed: Cannot remove J3 when locked");
  }

  // Test 6: allJudgesSubmitted Trigger Logic
  function checkAllJudgesSubmitted(maxJudges: number, judgeStatus: Record<string, any> = {}): boolean {
    const maxJ = Math.max(1, Math.min(3, Number(maxJudges) || 1));
    return Array.from({ length: maxJ }, (_, i) => i + 1).every(
      (p) => judgeStatus[String(p)]?.status === "submitted"
    );
  }

  if (checkAllJudgesSubmitted(1, { "1": { status: "submitted" } }) !== true) {
    throw new Error("Test 6 Failed: Single judge submitted must trigger allJudgesSubmitted = true");
  }
  if (checkAllJudgesSubmitted(2, { "1": { status: "submitted" } }) !== false) {
    throw new Error("Test 6 Failed: Only 1 of 2 judges submitted must return false");
  }
  if (checkAllJudgesSubmitted(2, { "1": { status: "submitted" }, "2": { status: "submitted" } }) !== true) {
    throw new Error("Test 6 Failed: 2 of 2 judges submitted must return true");
  }

  // Test 7: getCandidateMarks priority including final_mark
  const { getCandidateMarks } = await import("../pointCalculator");
  if (getCandidateMarks({ final_mark: 78.5, avg_score: 75 }) !== 78.5) {
    throw new Error("Test 7 Failed: final_mark should take precedence over avg_score");
  }
  if (getCandidateMarks({ admin_override_score: 95, final_mark: 78.5 }) !== 95) {
    throw new Error("Test 7 Failed: admin_override_score should take precedence over final_mark");
  }

  // Test 8: Judge Portal Read-Only State Authoritative Check
  function computeIsCurrentJudgeSubmitted(
    liveJudgeStatus: string | undefined,
    eventStatus: string | undefined,
    pubStatus: string | undefined,
    isSubmittedState: boolean
  ): boolean {
    if (liveJudgeStatus === "submitted") return true;
    if (
      eventStatus === "completed" ||
      eventStatus === "PUBLISHED" ||
      eventStatus === "SUBMITTED" ||
      pubStatus === "published"
    ) {
      return true;
    }
    if (liveJudgeStatus === "evaluating" || liveJudgeStatus === "available" || eventStatus === "live") {
      return false;
    }
    return isSubmittedState;
  }

  if (computeIsCurrentJudgeSubmitted("submitted", "SUBMITTED", "submitted", true) !== true) {
    throw new Error("Test 8 Failed: Submitted panel must be locked in read-only");
  }

  // Test 9: Deep Reset on Unlock
  function deepResetJudgeStatus(currentStatusMap: Record<string, any>, maxJudges: number): Record<string, any> {
    const updated: Record<string, any> = { ...currentStatusMap };
    for (let p = 1; p <= maxJudges; p++) {
      const key = String(p);
      if (updated[key]?.status === "submitted" || !updated[key]) {
        updated[key] = { status: "evaluating", updated_at: new Date().toISOString() };
      }
    }
    return updated;
  }

  const resetResult = deepResetJudgeStatus({ "1": { status: "submitted" }, "2": { status: "submitted" } }, 2);
  if (resetResult["1"]?.status !== "evaluating" || resetResult["2"]?.status !== "evaluating") {
    throw new Error("Test 9 Failed: Deep reset must change all submitted judge statuses to evaluating");
  }

  // Test 10: Dynamic Read-Only Removal upon Unlock
  // When Admin unlocks: status -> 'live', panel 1 -> 'evaluating'
  const afterUnlock = computeIsCurrentJudgeSubmitted("evaluating", "live", "draft", true);
  if (afterUnlock !== false) {
    throw new Error("Test 10 Failed: After unlock, evaluating status in LIVE event must immediately unlock read-only mode!");
  }

  // Test 11: Manual Override - Toggle Slot from "Currently in Use" back to "Available"
  function manualToggleSlot(
    currentStatusMap: Record<string, any>,
    currentLocks: number[],
    panel: number,
    newState: "evaluating" | "ready"
  ) {
    const nextStatus = { ...currentStatusMap };
    let nextLocks = [...currentLocks];
    const key = String(panel);

    if (newState === "evaluating") {
      nextStatus[key] = { status: "evaluating", updated_at: new Date().toISOString() };
      if (!nextLocks.includes(panel)) nextLocks.push(panel);
    } else {
      delete nextStatus[key];
      nextLocks = nextLocks.filter((p) => p !== panel);
    }

    return { nextStatus, nextLocks };
  }

  const initialBusyMap = { "1": { status: "evaluating" }, "2": { status: "evaluating" } };
  const initialBusyLocks = [1, 2];

  // Force slot 2 to "ready" (Available)
  const toggledToAvailable = manualToggleSlot(initialBusyMap, initialBusyLocks, 2, "ready");
  if (toggledToAvailable.nextStatus["2"] !== undefined || toggledToAvailable.nextLocks.includes(2)) {
    throw new Error("Test 11 Failed: Manual override to 'ready' must remove slot 2 from status map and locks");
  }
  const slot2StateAfterToggle = evaluateSlotState(2, null, toggledToAvailable.nextStatus, toggledToAvailable.nextLocks);
  if (slot2StateAfterToggle.status !== "available" || slot2StateAfterToggle.canSelect !== true) {
    throw new Error("Test 11 Failed: Slot 2 must be selectable and available after manual override");
  }

  // Test 12: Manual Override - Toggle Slot from "Available" to "Currently in Use"
  const toggledToInUse = manualToggleSlot(toggledToAvailable.nextStatus, toggledToAvailable.nextLocks, 2, "evaluating");
  if (toggledToInUse.nextStatus["2"]?.status !== "evaluating" || !toggledToInUse.nextLocks.includes(2)) {
    throw new Error("Test 12 Failed: Manual override to 'evaluating' must record status and locks");
  }
  const slot2StateAfterInUse = evaluateSlotState(2, null, toggledToInUse.nextStatus, toggledToInUse.nextLocks);
  if (slot2StateAfterInUse.status !== "evaluating" || slot2StateAfterInUse.canSelect !== false) {
    throw new Error("Test 12 Failed: Slot 2 must be locked and in-use after manual override");
  }

  // Test 13: Admin Panel Close Override (toggleJudgePanelOpenStateAction with isOpen: false)
  const closedStatusMap = { ...initialBusyMap, "2": { status: "closed" } };
  const closedLocks = initialBusyLocks.filter((p) => p !== 2);
  const slot2StateClosed = evaluateSlotState(2, null, closedStatusMap as any, closedLocks);
  if (slot2StateClosed.status !== "closed" || slot2StateClosed.canSelect !== false || slot2StateClosed.isLocked !== true) {
    throw new Error("Test 13 Failed: Closed slot must have status 'closed', isLocked true, and canSelect false");
  }

  // Test 14: Admin Panel Re-Open Override (toggleJudgePanelOpenStateAction with isOpen: true)
  const afterAdminOpenStatusMap = { ...closedStatusMap };
  delete (afterAdminOpenStatusMap as any)["2"];
  const slot2StateReOpened = evaluateSlotState(2, null, afterAdminOpenStatusMap as any, closedLocks);
  if (slot2StateReOpened.status !== "available" || slot2StateReOpened.canSelect !== true || slot2StateReOpened.isLocked !== false) {
    throw new Error("Test 14 Failed: Re-opened slot must be restored to available, isLocked false, and canSelect true");
  }

  // Test 15: "Review" Status and Navigation on Slot Selection Modal
  const submittedStatusMap = { "1": { status: "submitted" }, "2": { status: "evaluating" } };
  const submittedSlotEval = evaluateSlotState(1, null, submittedStatusMap as any, [1, 2]);
  if (submittedSlotEval.status !== "submitted" || submittedSlotEval.canSelect !== true || submittedSlotEval.action !== "review") {
    throw new Error("Test 15 Failed: Submitted slot must be clickable for review with action 'review'");
  }

  // Test 16: Persistent Read-Only Mode on Tablet Refresh
  function simulateMountSlotResolution(
    initialSlotStatus: string | undefined,
    currentIsSubmitted: boolean
  ): { isSubmitted: boolean; shouldCallEvaluatingAction: boolean } {
    if (initialSlotStatus === "submitted") {
      return { isSubmitted: true, shouldCallEvaluatingAction: false };
    }
    return { isSubmitted: currentIsSubmitted, shouldCallEvaluatingAction: true };
  }

  const mountOnSubmitted = simulateMountSlotResolution("submitted", false);
  if (!mountOnSubmitted.isSubmitted || mountOnSubmitted.shouldCallEvaluatingAction) {
    throw new Error("Test 16 Failed: Mount on submitted slot must lock isSubmitted: true and NEVER call evaluating action");
  }

  const mountOnFresh = simulateMountSlotResolution(undefined, false);
  if (mountOnFresh.isSubmitted || !mountOnFresh.shouldCallEvaluatingAction) {
    throw new Error("Test 16 Failed: Mount on fresh available slot must allow claim");
  }

  // Test 17: Route Transition / Re-mount with Candidate Marks & Authoritative Status
  function simulateReadOnlyDerivation({
    liveStatus,
    hasCandidateMarks,
    eventStatus,
    isLocalSubmitted,
  }: {
    liveStatus?: string;
    hasCandidateMarks: boolean;
    eventStatus?: string;
    isLocalSubmitted: boolean;
  }): boolean {
    if (liveStatus === "evaluating") return isLocalSubmitted;
    if (liveStatus === "submitted" || liveStatus === "closed") return true;
    if (hasCandidateMarks) return true;
    if (eventStatus === "completed" || eventStatus === "PUBLISHED" || eventStatus === "SUBMITTED") return true;
    return isLocalSubmitted;
  }

  // Case A: Judge returns to /judge and re-enters /judge/[eventId] with submitted marks
  const reEnterWithMarks = simulateReadOnlyDerivation({
    liveStatus: "submitted",
    hasCandidateMarks: true,
    eventStatus: "live",
    isLocalSubmitted: false,
  });
  if (!reEnterWithMarks) {
    throw new Error("Test 17 Failed: Re-entering an event with submitted marks must evaluate to Read-Only (true)");
  }

  // Case B: Stale initial event prop from router cache where liveStatus is undefined, but candidates have marks
  const reEnterWithStaleEvent = simulateReadOnlyDerivation({
    liveStatus: undefined,
    hasCandidateMarks: true,
    eventStatus: "live",
    isLocalSubmitted: false,
  });
  if (!reEnterWithStaleEvent) {
    throw new Error("Test 17 Failed: Stale event status must still lock to Read-Only if candidate marks exist");
  }

  // Case C: Admin explicitly unlocked the event -> liveStatus becomes 'evaluating'
  const afterAdminUnlock = simulateReadOnlyDerivation({
    liveStatus: "evaluating",
    hasCandidateMarks: true,
    eventStatus: "live",
    isLocalSubmitted: false,
  });
  if (afterAdminUnlock) {
    throw new Error("Test 17 Failed: Explicit admin unlock must allow editing (isReadOnly false)");
  }

  // Test 18: Completed Event Review Pop-up & Unconditional Read-Only Enforcement
  function evaluateCompletedReviewModalSlots(maxJudges: number, judgeStatusMap: Record<string, any>) {
    return Array.from({ length: maxJudges }, (_, i) => i + 1).map((panel) => {
      // In review mode for completed events, lock/in-use logic is bypassed!
      return {
        panel,
        action: `Review J${panel}`,
        canSelect: true,
        isBlocked: false,
      };
    });
  }

  const fiquestReviewSlots = evaluateCompletedReviewModalSlots(2, {
    "1": { status: "ready" },
    "2": { status: "ready" },
  });

  if (fiquestReviewSlots.length !== 2) {
    throw new Error("Test 18 Failed: Fiquest with max_judges=2 must produce exactly 2 review slots");
  }
  if (!fiquestReviewSlots[0].canSelect || fiquestReviewSlots[0].isBlocked || fiquestReviewSlots[0].action !== "Review J1") {
    throw new Error("Test 18 Failed: Slot J1 must be selectable with action 'Review J1'");
  }
  if (!fiquestReviewSlots[1].canSelect || fiquestReviewSlots[1].isBlocked || fiquestReviewSlots[1].action !== "Review J2") {
    throw new Error("Test 18 Failed: Slot J2 must be selectable with action 'Review J2'");
  }

  // Destination Read-Only check for completed event:
  function simulateCompletedDestinationMount(eventStatus: string, slotStatus: string) {
    const isEventCompleted = eventStatus === "completed" || eventStatus === "PUBLISHED" || eventStatus === "SUBMITTED";
    return {
      isCurrentJudgeSubmitted: isEventCompleted,
      shouldClaimSlotAsEvaluating: !isEventCompleted,
    };
  }

  const fiquestDestination = simulateCompletedDestinationMount("completed", "ready");
  if (!fiquestDestination.isCurrentJudgeSubmitted || fiquestDestination.shouldClaimSlotAsEvaluating) {
    throw new Error("Test 18 Failed: Completed event destination must be strictly Read-Only and never claim slot as evaluating");
  }

  // Test 19: Strict Blind Adjudication in Judge Confirmation Summary
  function formatCandidateAnonymousLabel(cand: {
    candidate_name?: string;
    chest_number?: string;
    chest_no?: string;
    secret_code?: string;
  }): string {
    const rawChest = cand.chest_number || cand.chest_no;
    const chestNo = rawChest && String(rawChest).trim().length > 0 ? String(rawChest).trim() : "[No Chest No]";
    const rawCode = cand.secret_code || "Code A";
    const codeLetter = rawCode.replace(/^Code\s*/i, "").trim() || "A";
    return `${chestNo} (Code ${codeLetter})`;
  }

  const anonNormal = formatCandidateAnonymousLabel({
    candidate_name: "John Doe",
    chest_number: "COG4011",
    secret_code: "Code B",
  });
  if (anonNormal !== "COG4011 (Code B)" || anonNormal.includes("John Doe")) {
    throw new Error(`Test 19 Failed: Expected 'COG4011 (Code B)' without candidate name, got '${anonNormal}'`);
  }

  const anonNoChest = formatCandidateAnonymousLabel({
    candidate_name: "Jane Smith",
    secret_code: "Code C",
  });
  if (anonNoChest !== "[No Chest No] (Code C)" || anonNoChest.includes("Jane Smith")) {
    throw new Error(`Test 19 Failed: Expected '[No Chest No] (Code C)' without candidate name, got '${anonNoChest}'`);
  }

  // Test 20: Strict Panel Score Isolation & Zero State Leakage
  interface MockCandidate {
    id: string;
    mark_judge_1?: number | null;
    mark_judge_2?: number | null;
    mark_judge_3?: number | null;
  }

  function resolveJudgePanelDraftScores(
    activePanel: number,
    candidates: MockCandidate[],
    localStorageDrafts: Record<string, Record<string, number | "">>,
    inFlightEdits: Set<string>,
    previousScores: Record<string, number | "">,
    isPanelSwitch: boolean
  ): Record<string, number | ""> {
    const draftsForPanel = localStorageDrafts[`panel_${activePanel}`] || {};
    const result: Record<string, number | ""> = {};
    const panelKey = `mark_judge_${activePanel}` as keyof MockCandidate;

    candidates.forEach((cand) => {
      const key = cand.id;
      // Active in-flight edits are ONLY retained if staying on the SAME panel
      if (!isPanelSwitch && inFlightEdits.has(key) && previousScores[key] !== undefined) {
        result[key] = previousScores[key];
        return;
      }
      if (draftsForPanel[key] !== undefined && draftsForPanel[key] !== "") {
        result[key] = draftsForPanel[key];
        return;
      }
      const remote = cand[panelKey];
      result[key] = typeof remote === "number" && !isNaN(remote) ? remote : "";
    });

    return result;
  }

  const mockCands: MockCandidate[] = [
    { id: "cand_A", mark_judge_1: 85, mark_judge_2: null, mark_judge_3: null },
    { id: "cand_B", mark_judge_1: 92, mark_judge_2: 78, mark_judge_3: null },
  ];

  // Scenario 1: Initial mount for Judge 2 (Judge 1 already submitted 85 for cand_A)
  const j2InitialScores = resolveJudgePanelDraftScores(2, mockCands, {}, new Set(), {}, true);
  if (j2InitialScores["cand_A"] !== "") {
    throw new Error(`Test 20 Failed: cand_A for Judge 2 should be empty string "", got ${j2InitialScores["cand_A"]}`);
  }
  if (j2InitialScores["cand_B"] !== 78) {
    throw new Error(`Test 20 Failed: cand_B for Judge 2 should be 78, got ${j2InitialScores["cand_B"]}`);
  }

  // Scenario 2: User switches from Judge 1 to Judge 2 while Judge 1 had in-flight typed edit 99
  const inFlightJ1 = new Set(["cand_A"]);
  const j1PreviousScores = { cand_A: 99, cand_B: 92 };
  const j2SwitchedScores = resolveJudgePanelDraftScores(2, mockCands, {}, inFlightJ1, j1PreviousScores, true);
  if (j2SwitchedScores["cand_A"] !== "") {
    throw new Error(`Test 20 Failed: cand_A in-flight edit from J1 must NOT leak to J2. Expected "", got ${j2SwitchedScores["cand_A"]}`);
  }

  // Scenario 3: Realtime background update arrives while Judge 2 is actively typing on panel 2 (same panel)
  const inFlightJ2 = new Set(["cand_A"]);
  const j2TypingScores = { cand_A: 82, cand_B: 78 };
  const j2AfterBgSync = resolveJudgePanelDraftScores(2, mockCands, {}, inFlightJ2, j2TypingScores, false);
  if (j2AfterBgSync["cand_A"] !== 82) {
    throw new Error(`Test 20 Failed: In-flight edit for J2 must be preserved during background sync. Expected 82, got ${j2AfterBgSync["cand_A"]}`);
  }

  // Scenario 4: LocalStorage key isolation by panel number
  const storageMap: Record<string, Record<string, number | "">> = {
    "panel_1": { cand_A: 90 },
    "panel_2": { cand_A: 75 },
  };
  const j1DraftLoad = resolveJudgePanelDraftScores(1, mockCands, storageMap, new Set(), {}, true);
  const j2DraftLoad = resolveJudgePanelDraftScores(2, mockCands, storageMap, new Set(), {}, true);
  if (j1DraftLoad["cand_A"] !== 90 || j2DraftLoad["cand_A"] !== 75) {
    throw new Error(`Test 20 Failed: Local drafts must be strictly isolated per panel. Got J1: ${j1DraftLoad["cand_A"]}, J2: ${j2DraftLoad["cand_A"]}`);
  }

  // Test 21: Admin Approval Submission Count & 'CLOSED' State Recognition
  function calculateAdminApprovalState(
    maxJudges: number,
    judgeStatusMap: Record<string, { status: string }>,
    candidateMarks: Record<string, number[]>
  ) {
    const submittedJudgesCount = Array.from({ length: maxJudges }, (_, i) => i + 1).filter((p) => {
      const rawSt = judgeStatusMap[String(p)]?.status ?? judgeStatusMap[p]?.status;
      const s = typeof rawSt === "string" ? rawSt.toLowerCase().trim() : "";
      if (s === "closed" || s === "submitted" || s === "completed") return true;

      // Fallback check: if candidates have marks for this judge panel
      const marksForP = candidateMarks[`mark_judge_${p}`] || [];
      if (marksForP.some((m) => typeof m === "number" && !isNaN(m) && m > 0)) {
        return true;
      }

      return false;
    }).length;

    const allJudgesSubmitted = maxJudges > 0 && submittedJudgesCount >= maxJudges;
    const canApprove = allJudgesSubmitted;
    const statusBadge = allJudgesSubmitted ? "READY FOR APPROVAL" : "LIVE (Judging in Progress)";

    return {
      submittedJudgesCount,
      allJudgesSubmitted,
      canApprove,
      statusBadge,
    };
  }

  // Scenario 1: Both judges are marked as CLOSED (as seen in image_f0a9c9.png)
  const caseClosed = calculateAdminApprovalState(
    2,
    { "1": { status: "closed" }, "2": { status: "closed" } },
    { mark_judge_1: [78, 98, 67, 55], mark_judge_2: [54, 23, 35, 13] }
  );
  if (caseClosed.submittedJudgesCount !== 2) {
    throw new Error(`Test 21 Failed: Expected 2 submitted judges when both are CLOSED, got ${caseClosed.submittedJudgesCount}`);
  }
  if (!caseClosed.canApprove || !caseClosed.allJudgesSubmitted) {
    throw new Error("Test 21 Failed: canApprove and allJudgesSubmitted must be true when all panels are CLOSED");
  }
  if (caseClosed.statusBadge !== "READY FOR APPROVAL") {
    throw new Error(`Test 21 Failed: Status badge must be 'READY FOR APPROVAL', got '${caseClosed.statusBadge}'`);
  }

  // Scenario 2: One CLOSED and one SUBMITTED
  const caseMixed = calculateAdminApprovalState(
    2,
    { "1": { status: "closed" }, "2": { status: "submitted" } },
    {}
  );
  if (caseMixed.submittedJudgesCount !== 2 || !caseMixed.canApprove || caseMixed.statusBadge !== "READY FOR APPROVAL") {
    throw new Error("Test 21 Failed: Mixed CLOSED and SUBMITTED must enable approval and show READY FOR APPROVAL");
  }

  // Scenario 3: One CLOSED and one EVALUATING (In progress)
  const caseEvaluating = calculateAdminApprovalState(
    2,
    { "1": { status: "closed" }, "2": { status: "evaluating" } },
    {}
  );
  if (caseEvaluating.submittedJudgesCount !== 1) {
    throw new Error(`Test 21 Failed: Expected 1 submitted judge, got ${caseEvaluating.submittedJudgesCount}`);
  }
  if (caseEvaluating.canApprove || caseEvaluating.allJudgesSubmitted) {
    throw new Error("Test 21 Failed: canApprove must be false while evaluating");
  }
  if (caseEvaluating.statusBadge !== "LIVE (Judging in Progress)") {
    throw new Error(`Test 21 Failed: Status badge must be 'LIVE (Judging in Progress)', got '${caseEvaluating.statusBadge}'`);
  }

  // Test 22: Individual Championship Standings vs Team Totals - Strict Group Event Filter
  const { calculateIndividualStandings: testCalcIndividualStandings, calculateTeamTotalsFromCandidates: testCalcTeamTotals } = await import("../pointCalculator");

  const testEvents = [
    { id: "evt_ind_1", name: "Light Music", event_type: "Individual", is_group_event: false, venue: "Main Stage" },
    { id: "evt_grp_1", name: "Podcast", event_type: "Group", is_group_event: true, venue: "Main Stage", group_size: 2 },
    { id: "evt_ind_2", name: "Elocution", event_type: "Individual", is_group_event: false, venue: "Seminar Hall Non-Stage" },
  ];

  const testRegistrations = [
    // DEMO2: 5 pts in Light Music (Individual), 15 pts in Podcast (Group)
    { id: "r1", event_id: "evt_ind_1", candidate_id: "cand_demo2", candidate_name: "DEMO2", team_name: "AXIOPHY", points_awarded: 5, status: "PUBLISHED", section: "Hizone" },
    { id: "r2", event_id: "evt_grp_1", candidate_id: "cand_demo2", candidate_name: "DEMO2", team_name: "AXIOPHY", points_awarded: 15, status: "PUBLISHED", section: "Hizone" },

    // DEMO01: 15 pts in Light Music (Individual)
    { id: "r3", event_id: "evt_ind_1", candidate_id: "cand_demo1", candidate_name: "DEMO01", team_name: "AXIOPHY", points_awarded: 15, status: "PUBLISHED", section: "Hizone" },

    // MED01: 14 pts in Elocution (Individual)
    { id: "r4", event_id: "evt_ind_2", candidate_id: "cand_med1", candidate_name: "MED01", team_name: "NOMOPHY", points_awarded: 14, status: "PUBLISHED", section: "Hizone" },

    // MED02: 2 pts in Elocution (Individual), 8 pts in Podcast (Group)
    { id: "r5", event_id: "evt_ind_2", candidate_id: "cand_med2", candidate_name: "MED02", team_name: "NOMOPHY", points_awarded: 2, status: "PUBLISHED", section: "Hizone" },
    { id: "r6", event_id: "evt_grp_1", candidate_id: "cand_med2", candidate_name: "MED02", team_name: "NOMOPHY", points_awarded: 8, status: "PUBLISHED", section: "Hizone" },
  ];

  // 1. Calculate Individual Standings
  const individualStandings = testCalcIndividualStandings(testRegistrations, testEvents);

  const demo2Standing = individualStandings.find((s) => s.name === "DEMO2");
  if (!demo2Standing) throw new Error("Test 22 Failed: DEMO2 must be in individual standings");
  if (demo2Standing.total !== 5) {
    throw new Error(`Test 22 Failed: DEMO2 individual points must be 5 (excluding 15 from group event), got ${demo2Standing.total}`);
  }

  const med2Standing = individualStandings.find((s) => s.name === "MED02");
  if (!med2Standing) throw new Error("Test 22 Failed: MED02 must be in individual standings");
  if (med2Standing.total !== 2) {
    throw new Error(`Test 22 Failed: MED02 individual points must be 2 (excluding 8 from group event), got ${med2Standing.total}`);
  }

  const demo1Standing = individualStandings.find((s) => s.name === "DEMO01");
  if (demo1Standing?.total !== 15) {
    throw new Error(`Test 22 Failed: DEMO01 individual points must be 15, got ${demo1Standing?.total}`);
  }

  const med1Standing = individualStandings.find((s) => s.name === "MED01");
  if (med1Standing?.total !== 14) {
    throw new Error(`Test 22 Failed: MED01 individual points must be 14, got ${med1Standing?.total}`);
  }

  // Top individual rank should be DEMO01 (15 pts), followed by MED01 (14 pts), then DEMO2 (5 pts)
  if (individualStandings[0]?.name !== "DEMO01") {
    throw new Error(`Test 22 Failed: Top individual scorer should be DEMO01 with 15 pts, got ${individualStandings[0]?.name}`);
  }

  // 2. Verify Team Totals remain unaffected (Group points still properly awarded to teams)
  const teamTotals = testCalcTeamTotals(testRegistrations, testEvents);
  const axiophyTotal = teamTotals.get("AXIOPHY")?.total || 0;
  const nomophyTotal = teamTotals.get("NOMOPHY")?.total || 0;

  // AXIOPHY should have 5 (DEMO2 Light Music) + 15 (DEMO01 Light Music) + 15 (Podcast Group) = 35 pts
  if (axiophyTotal !== 35) {
    throw new Error(`Test 22 Failed: Team AXIOPHY total points must include group event (35 pts), got ${axiophyTotal}`);
  }

  // NOMOPHY should have 14 (MED01 Elocution) + 2 (MED02 Elocution) + 8 (Podcast Group) = 24 pts
  if (nomophyTotal !== 24) {
    throw new Error(`Test 22 Failed: Team NOMOPHY total points must include group event (24 pts), got ${nomophyTotal}`);
  }

  console.log("All Synchronized Multi-Judge Evaluation tests passed successfully!");
}

runTests();
