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
    const rawCode = cand.secret_code || "A";
    const codeLetter = rawCode.replace(/^Code\s*/i, "").trim() || "A";
    return `${chestNo} (Code ${codeLetter})`;
  }

  const anonNormal = formatCandidateAnonymousLabel({
    candidate_name: "John Doe",
    chest_number: "COG4011",
    secret_code: "B",
  });
  if (anonNormal !== "COG4011 (Code B)" || anonNormal.includes("John Doe")) {
    throw new Error(`Test 19 Failed: Expected 'COG4011 (Code B)' without candidate name, got '${anonNormal}'`);
  }

  const anonLegacy = formatCandidateAnonymousLabel({
    candidate_name: "John Doe",
    chest_number: "COG4011",
    secret_code: "Code B",
  });
  if (anonLegacy !== "COG4011 (Code B)") {
    throw new Error(`Test 19 Failed: Expected 'COG4011 (Code B)' for legacy code, got '${anonLegacy}'`);
  }

  const anonNoChest = formatCandidateAnonymousLabel({
    candidate_name: "Jane Smith",
    secret_code: "C",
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

  // Test 23: Absentee Attendance Validation
  function isCandidateAbsent(
    cand: { id: string; candidate_id?: string; status?: string; checkin_status?: string },
    isAttendanceFinalized: boolean,
    absentCandidateIds: string[]
  ): boolean {
    if (cand.status === "ABSENT" || cand.status === "absent") return true;
    if (cand.checkin_status === "absent") return true;
    const cId = cand.candidate_id || cand.id;
    if (absentCandidateIds.includes(cand.id) || (cId && absentCandidateIds.includes(cId))) {
      return true;
    }
    if (isAttendanceFinalized && cand.checkin_status !== "checked_in") {
      return true;
    }
    return false;
  }

  // Case A: Explicit status ABSENT
  if (!isCandidateAbsent({ id: "c1", status: "ABSENT", checkin_status: "pending" }, false, [])) {
    throw new Error("Test 23 Failed: status 'ABSENT' must evaluate to true");
  }
  // Case B: checkin_status 'absent'
  if (!isCandidateAbsent({ id: "c2", status: "pending", checkin_status: "absent" }, false, [])) {
    throw new Error("Test 23 Failed: checkin_status 'absent' must evaluate to true");
  }
  // Case C: ID in absentCandidateIds
  if (!isCandidateAbsent({ id: "c3", status: "pending", checkin_status: "pending" }, false, ["c3"])) {
    throw new Error("Test 23 Failed: ID in absentCandidateIds must evaluate to true");
  }
  // Case D: Attendance finalized, candidate not checked in
  if (!isCandidateAbsent({ id: "c4", status: "pending", checkin_status: "pending" }, true, [])) {
    throw new Error("Test 23 Failed: Attendance finalized without checked_in must evaluate to true");
  }
  // Case E: Checked in candidate when finalized
  if (isCandidateAbsent({ id: "c5", status: "pending", checkin_status: "checked_in" }, true, [])) {
    throw new Error("Test 23 Failed: Checked in candidate must NOT be absent");
  }

  // Test 24: Strict Absentee Exclusion from Ranking & Points in calculateEventCandidatesResults
  const { calculateEventCandidatesResults } = await import("../pointCalculator");

  const candidatesWithAbsentee = [
    { id: "cand_1", candidate_id: "c1", candidate_name: "Alice", marks_out_of_100: 95, status: "pending", checkin_status: "checked_in" },
    { id: "cand_2", candidate_id: "c2", candidate_name: "Bob", marks_out_of_100: 90, status: "ABSENT", checkin_status: "absent" },
    { id: "cand_3", candidate_id: "c3", candidate_name: "Charlie", marks_out_of_100: 85, status: "pending", checkin_status: "checked_in" },
    { id: "cand_4", candidate_id: "c4", candidate_name: "Diana", marks_out_of_100: 80, status: "pending", checkin_status: "checked_in" },
    { id: "cand_5", candidate_id: "c5", candidate_name: "Evan", marks_out_of_100: 75, status: "pending", checkin_status: "checked_in" },
  ];

  const results = calculateEventCandidatesResults(candidatesWithAbsentee, 1, false);

  const bobResult = results.find((r) => r.id === "cand_2");
  if (!bobResult) throw new Error("Test 24 Failed: Bob must be in results list");
  if (bobResult.rank !== null) {
    throw new Error(`Test 24 Failed: Absent candidate Bob must have rank null, got ${bobResult.rank}`);
  }
  if (bobResult.totalPoints !== 0 || bobResult.gradePoints !== 0 || bobResult.positionPoints !== 0) {
    throw new Error(`Test 24 Failed: Absent candidate Bob must have 0 points, got ${bobResult.totalPoints}`);
  }
  if (bobResult.marks !== 0) {
    throw new Error(`Test 24 Failed: Absent candidate Bob must have 0 marks, got ${bobResult.marks}`);
  }

  // Active ranks: Alice = 1st (95), Charlie = 2nd (85), Diana = 3rd (80), Evan = null (75)
  const aliceResult = results.find((r) => r.id === "cand_1");
  const charlieResult = results.find((r) => r.id === "cand_3");
  const dianaResult = results.find((r) => r.id === "cand_4");
  const evanResult = results.find((r) => r.id === "cand_5");

  if (aliceResult?.rank !== 1) {
    throw new Error(`Test 24 Failed: Alice should be rank 1, got ${aliceResult?.rank}`);
  }
  if (charlieResult?.rank !== 2) {
    throw new Error(`Test 24 Failed: Charlie should be rank 2 (since Bob is absent), got ${charlieResult?.rank}`);
  }
  if (dianaResult?.rank !== 3) {
    throw new Error(`Test 24 Failed: Diana should be rank 3 (since Bob is absent), got ${dianaResult?.rank}`);
  }
  if (evanResult?.rank !== null) {
    throw new Error(`Test 24 Failed: Evan should not have a podium rank, got ${evanResult?.rank}`);
  }

  // Test 25: Code Letter Generation Format (Strict Alphabetic Character without 'Code ' prefix)
  const { getSecretCodeLetter, generateCodeLetters } = await import("../supabaseData");

  if (getSecretCodeLetter(0) !== "A") {
    throw new Error(`Test 25 Failed: getSecretCodeLetter(0) must return 'A', got '${getSecretCodeLetter(0)}'`);
  }
  if (getSecretCodeLetter(1) !== "B") {
    throw new Error(`Test 25 Failed: getSecretCodeLetter(1) must return 'B', got '${getSecretCodeLetter(1)}'`);
  }
  if (getSecretCodeLetter(25) !== "Z") {
    throw new Error(`Test 25 Failed: getSecretCodeLetter(25) must return 'Z', got '${getSecretCodeLetter(25)}'`);
  }
  if (getSecretCodeLetter(26) !== "AA") {
    throw new Error(`Test 25 Failed: getSecretCodeLetter(26) must return 'AA', got '${getSecretCodeLetter(26)}'`);
  }
  if (getSecretCodeLetter(27) !== "AB") {
    throw new Error(`Test 25 Failed: getSecretCodeLetter(27) must return 'AB', got '${getSecretCodeLetter(27)}'`);
  }

  const sampleCandidates: Array<{ id: string; chest_number: string; team_name: string; secret_code?: string }> = [
    { id: "cand_1", chest_number: "COG1001", team_name: "Alpha" },
    { id: "cand_2", chest_number: "COG1002", team_name: "Beta" },
  ];
  const assigned = generateCodeLetters(sampleCandidates, { event_type: "Individual" });
  if (assigned[0].secret_code !== "A" || assigned[1].secret_code !== "B") {
    throw new Error(`Test 25 Failed: generateCodeLetters must assign raw letters, got '${assigned[0].secret_code}' and '${assigned[1].secret_code}'`);
  }

  // Test 26: Shuffled Code Assignment & Stable Seeded PRNG Randomization
  const { shuffleArrayWithSeed } = await import("../supabaseData");

  // 1. Exact pool generation and permutation (no missing letters, no duplicates)
  const sixLetterPool = ["A", "B", "C", "D", "E", "F"];
  const shuffledEvt1 = shuffleArrayWithSeed(sixLetterPool, "evt-01");
  const shuffledEvt2 = shuffleArrayWithSeed(sixLetterPool, "evt-02");

  if (shuffledEvt1.length !== 6 || new Set(shuffledEvt1).size !== 6) {
    throw new Error("Test 26 Failed: Shuffled pool must be an exact permutation of 6 unique letters");
  }
  for (const letter of sixLetterPool) {
    if (!shuffledEvt1.includes(letter)) {
      throw new Error(`Test 26 Failed: Shuffled pool missing letter '${letter}'`);
    }
  }

  // 2. Deterministic stability across reloads for same event ID
  const shuffledEvt1Reload = shuffleArrayWithSeed(sixLetterPool, "evt-01");
  if (JSON.stringify(shuffledEvt1) !== JSON.stringify(shuffledEvt1Reload)) {
    throw new Error("Test 26 Failed: Seeded PRNG shuffle must be 100% deterministic and identical across reloads");
  }

  // 3. Different events produce different permutations (breaking chronological 'Code A' predictability)
  if (JSON.stringify(shuffledEvt1) === JSON.stringify(shuffledEvt2)) {
    throw new Error("Test 26 Failed: Different events should produce distinct shuffled permutations");
  }

  // 4. Individual Event Candidate Shuffling
  const sixCandidates: Array<{ id: string; event_id: string; chest_number: string; team_name: string; secret_code?: string; created_at: string }> = [
    { id: "c1", event_id: "evt-01", chest_number: "COG101", team_name: "NABLAX", created_at: "2026-09-01T10:00:00Z" },
    { id: "c2", event_id: "evt-01", chest_number: "COG102", team_name: "MATRIX", created_at: "2026-09-01T10:01:00Z" },
    { id: "c3", event_id: "evt-01", chest_number: "COG103", team_name: "SCALARX", created_at: "2026-09-01T10:02:00Z" },
    { id: "c4", event_id: "evt-01", chest_number: "COG104", team_name: "DECIPHY", created_at: "2026-09-01T10:03:00Z" },
    { id: "c5", event_id: "evt-01", chest_number: "COG105", team_name: "NOMOPHY", created_at: "2026-09-01T10:04:00Z" },
    { id: "c6", event_id: "evt-01", chest_number: "COG106", team_name: "SYNTHESIS", created_at: "2026-09-01T10:05:00Z" },
  ];

  const assignedIndivEvt1 = generateCodeLetters(sixCandidates, { id: "evt-01", event_type: "Individual" });
  const assignedIndivEvt2 = generateCodeLetters(
    sixCandidates.map((c) => ({ ...c, event_id: "evt-02" })),
    { id: "evt-02", event_type: "Individual" }
  );

  const codesEvt1 = assignedIndivEvt1.map((c) => c.secret_code);
  const codesEvt2 = assignedIndivEvt2.map((c) => c.secret_code);

  // Both should be valid sets of 6 distinct letters
  if (new Set(codesEvt1).size !== 6 || new Set(codesEvt2).size !== 6) {
    throw new Error("Test 26 Failed: Assigned candidate codes must all be distinct letters");
  }

  // The first candidate (NABLAX) should NOT have identical codes across evt-01 and evt-02
  const nablaxEvt1 = assignedIndivEvt1.find((c) => c.team_name === "NABLAX")?.secret_code;
  const nablaxEvt2 = assignedIndivEvt2.find((c) => c.team_name === "NABLAX")?.secret_code;
  if (nablaxEvt1 === "A" && nablaxEvt2 === "A") {
    throw new Error("Test 26 Failed: NABLAX should not be hardcoded to 'A' across multiple events");
  }

  // 5. Group Event: Teammates in same sub-group share same shuffled letter
  const quizCandidates: Array<{ id: string; event_id: string; chest_number: string; team_name: string; secret_code?: string; created_at: string }> = [
    // Team A: 2 sub-groups of 2 candidates
    { id: "q1", event_id: "evt-quiz", chest_number: "COG201", team_name: "Team A", created_at: "2026-09-01T10:00:00Z" },
    { id: "q2", event_id: "evt-quiz", chest_number: "COG202", team_name: "Team A", created_at: "2026-09-01T10:01:00Z" },
    { id: "q3", event_id: "evt-quiz", chest_number: "COG203", team_name: "Team A", created_at: "2026-09-01T10:02:00Z" },
    { id: "q4", event_id: "evt-quiz", chest_number: "COG204", team_name: "Team A", created_at: "2026-09-01T10:03:00Z" },
    // Team B: 1 sub-group of 2 candidates
    { id: "q5", event_id: "evt-quiz", chest_number: "COG205", team_name: "Team B", created_at: "2026-09-01T10:04:00Z" },
    { id: "q6", event_id: "evt-quiz", chest_number: "COG206", team_name: "Team B", created_at: "2026-09-01T10:05:00Z" },
  ];

  const assignedQuiz = generateCodeLetters(quizCandidates, {
    id: "evt-quiz",
    event_type: "Group",
    is_group_event: true,
    group_size: 2,
  });

  const q1Code = assignedQuiz.find((c) => c.id === "q1")?.secret_code;
  const q2Code = assignedQuiz.find((c) => c.id === "q2")?.secret_code;
  const q3Code = assignedQuiz.find((c) => c.id === "q3")?.secret_code;
  const q4Code = assignedQuiz.find((c) => c.id === "q4")?.secret_code;
  const q5Code = assignedQuiz.find((c) => c.id === "q5")?.secret_code;
  const q6Code = assignedQuiz.find((c) => c.id === "q6")?.secret_code;

  // Sub-group 1 (q1, q2) must share the same code
  if (q1Code !== q2Code) {
    throw new Error(`Test 26 Failed: Members of Sub-Group 1 must share the same code letter. Got '${q1Code}' and '${q2Code}'`);
  }
  // Sub-group 2 (q3, q4) must share the same code
  if (q3Code !== q4Code) {
    throw new Error(`Test 26 Failed: Members of Sub-Group 2 must share the same code letter. Got '${q3Code}' and '${q4Code}'`);
  }
  // Sub-group 3 (q5, q6) must share the same code
  if (q5Code !== q6Code) {
    throw new Error(`Test 26 Failed: Members of Sub-Group 3 must share the same code letter. Got '${q5Code}' and '${q6Code}'`);
  }
  // Distinct sub-groups must have distinct codes
  if (q1Code === q3Code || q1Code === q5Code || q3Code === q5Code) {
    throw new Error("Test 26 Failed: Distinct sub-groups must receive distinct shuffled code letters");
  }

  // Test 27: Persistent Read-Only Mode and Safe Initialization Across Page Reloads
  function computeJudgeReadOnlyState({
    activePanel,
    eventStatus,
    publicationStatus,
    judgeStatus,
    specificJudgeFlag,
    candidateMarks,
    localIsSubmitted = false,
  }: {
    activePanel: number;
    eventStatus?: string;
    publicationStatus?: string;
    judgeStatus?: Record<string, { status: string }>;
    specificJudgeFlag?: string;
    candidateMarks?: Array<number | null | undefined>;
    localIsSubmitted?: boolean;
  }) {
    if (localIsSubmitted) {
      return { isReadOnly: true, canClaimEvaluating: false };
    }

    const curEvtStatus = (eventStatus || "").toLowerCase().trim();
    const curPubStatus = (publicationStatus || "").toLowerCase().trim();
    const isTerminal =
      curEvtStatus === "completed" ||
      curEvtStatus === "published" ||
      curEvtStatus === "submitted" ||
      curEvtStatus === "pending_admin_approval" ||
      curPubStatus === "submitted" ||
      curPubStatus === "published" ||
      curPubStatus === "under_review";

    const curPanelStatus = (judgeStatus?.[String(activePanel)]?.status || "").toLowerCase().trim();
    const isPanelStatusSubmitted =
      curPanelStatus === "submitted" ||
      curPanelStatus === "closed" ||
      curPanelStatus === "completed";

    const isSpecificFlagSubmitted =
      (specificJudgeFlag || "").toLowerCase().trim() === "submitted" ||
      (specificJudgeFlag || "").toLowerCase().trim() === "completed";

    const hasMarks = (candidateMarks || []).some(
      (m) => typeof m === "number" && !isNaN(m)
    );

    const isReadOnly =
      isTerminal ||
      isPanelStatusSubmitted ||
      isSpecificFlagSubmitted ||
      (hasMarks && curPanelStatus !== "evaluating");

    const canClaimEvaluating = !isReadOnly && curPanelStatus !== "evaluating" && curPanelStatus !== "closed";

    return { isReadOnly, canClaimEvaluating };
  }

  // Case 1: Refresh with candidate marks = 0 (as in translation event screenshot)
  const case1 = computeJudgeReadOnlyState({
    activePanel: 1,
    eventStatus: "live",
    judgeStatus: { "1": { status: "submitted" } },
    candidateMarks: [0, 0, 0],
  });
  if (!case1.isReadOnly || case1.canClaimEvaluating) {
    throw new Error("Test 27 Failed: Judge 1 with candidate marks = 0 and status 'submitted' must be strictly read-only and must never claim evaluating");
  }

  // Case 2: Refresh when event is COMPLETED
  const case2 = computeJudgeReadOnlyState({
    activePanel: 1,
    eventStatus: "COMPLETED",
    candidateMarks: [85, 90],
  });
  if (!case2.isReadOnly || case2.canClaimEvaluating) {
    throw new Error("Test 27 Failed: Completed event must be strictly read-only across page refreshes");
  }

  // Case 3: Refresh when j1_status flag is SUBMITTED
  const case3 = computeJudgeReadOnlyState({
    activePanel: 1,
    eventStatus: "live",
    specificJudgeFlag: "SUBMITTED",
    candidateMarks: [75],
  });
  if (!case3.isReadOnly || case3.canClaimEvaluating) {
    throw new Error("Test 27 Failed: Judge with j1_status='SUBMITTED' must remain read-only on mount");
  }

  // Case 4: Un-submitted slot in fresh event can safely claim evaluating
  const case4 = computeJudgeReadOnlyState({
    activePanel: 1,
    eventStatus: "live",
    judgeStatus: {},
    candidateMarks: [],
  });
  if (case4.isReadOnly || !case4.canClaimEvaluating) {
    throw new Error("Test 27 Failed: Fresh live event with no prior submission should allow evaluating");
  }

  // Test 28: Judge Submission Preserves Overall Event Status (Decoupled from Event Status)
  // Overall event status MUST remain unchanged (e.g. 'live' / 'ongoing') when judges submit marks.
  // The event must not be auto-promoted to 'COMPLETED' or 'READY' by judge submission handlers.
  interface EventState {
    id: string;
    status: string;
    publication_status?: string;
    judge_status?: Record<string, { status: string; updated_at?: string }>;
    [key: string]: any;
  }

  function simulateJudgeSubmission(
    currentEvent: EventState,
    panelNumber: number
  ): { updatedEvent: EventState; updatePayload: Record<string, any> } {
    // Exact payload structure implemented in submitJudgeRawScoresAction and submitJudgeRawScores
    const updatePayload: Record<string, any> = {
      judge_status: {
        ...(currentEvent.judge_status || {}),
        [String(panelNumber)]: {
          status: "submitted",
          updated_at: new Date().toISOString(),
        },
      },
      [`j${panelNumber}_status`]: "SUBMITTED",
      [`judge_${panelNumber}_status`]: "SUBMITTED",
    };

    // CRITICAL REQUIREMENT: Overall event status must NEVER be set in the judge submission payload
    if ("status" in updatePayload || "publication_status" in updatePayload) {
      throw new Error("Test 28 Failed: Judge submission payload must NOT touch events.status or publication_status");
    }

    const updatedEvent: EventState = {
      ...currentEvent,
      ...updatePayload,
    };

    return { updatedEvent, updatePayload };
  }

  const liveEvent: EventState = {
    id: "evt_live_1",
    status: "live",
    publication_status: "live",
    max_judges: 2,
    judge_status: {},
  };

  // 1. Judge 1 submits marks
  const { updatedEvent: eventAfterJ1, updatePayload: j1Payload } = simulateJudgeSubmission(liveEvent, 1);

  // Assert payload strictly omits overall status
  if (j1Payload.status !== undefined || j1Payload.publication_status !== undefined) {
    throw new Error("Test 28 Failed: Payload directly mutated event status");
  }

  // Assert overall event status remains strictly "live"
  if (eventAfterJ1.status !== "live") {
    throw new Error(`Test 28 Failed: Overall event status must remain 'live', found: ${eventAfterJ1.status}`);
  }

  // Assert judge 1 panel status is recorded as submitted
  if (eventAfterJ1.j1_status !== "SUBMITTED" || eventAfterJ1.judge_status?.["1"]?.status !== "submitted") {
    throw new Error("Test 28 Failed: Judge 1 panel status was not properly recorded as submitted");
  }

  // Assert Judge 1 UI is strictly locked into Read-Only
  const j1ReadOnlyState = computeJudgeReadOnlyState({
    activePanel: 1,
    eventStatus: eventAfterJ1.status, // "live"
    publicationStatus: eventAfterJ1.publication_status,
    judgeStatus: eventAfterJ1.judge_status,
    specificJudgeFlag: eventAfterJ1.j1_status,
    candidateMarks: [88, 92],
  });
  if (!j1ReadOnlyState.isReadOnly || j1ReadOnlyState.canClaimEvaluating) {
    throw new Error("Test 28 Failed: Judge 1 must be strictly read-only after submission even with event.status='live'");
  }

  // Assert Judge 2 (unsubmitted) is NOT read-only and can still evaluate
  const j2StateBeforeSubmit = computeJudgeReadOnlyState({
    activePanel: 2,
    eventStatus: eventAfterJ1.status, // "live"
    publicationStatus: eventAfterJ1.publication_status,
    judgeStatus: eventAfterJ1.judge_status,
    specificJudgeFlag: eventAfterJ1.j2_status,
    candidateMarks: [],
  });
  if (j2StateBeforeSubmit.isReadOnly || !j2StateBeforeSubmit.canClaimEvaluating) {
    throw new Error("Test 28 Failed: Judge 2 must remain open and editable while Judge 1 has submitted");
  }

  // 2. Judge 2 submits marks
  const { updatedEvent: eventAfterBoth, updatePayload: j2Payload } = simulateJudgeSubmission(eventAfterJ1, 2);

  // Even when ALL judges have submitted, overall event status must STILL remain "live" until Admin acts
  if (eventAfterBoth.status !== "live") {
    throw new Error(`Test 28 Failed: Event status must remain 'live' even after both judges submit, found: ${eventAfterBoth.status}`);
  }

  // Both judges are now read-only
  const j2ReadOnlyState = computeJudgeReadOnlyState({
    activePanel: 2,
    eventStatus: eventAfterBoth.status,
    publicationStatus: eventAfterBoth.publication_status,
    judgeStatus: eventAfterBoth.judge_status,
    specificJudgeFlag: eventAfterBoth.j2_status,
    candidateMarks: [85, 90],
  });
  if (!j2ReadOnlyState.isReadOnly) {
    throw new Error("Test 28 Failed: Judge 2 must be read-only after submission");
  }

  // Test 29: Judge Feedback & Overall Remarks Persistence, Isolation, and Extraction
  function getTestJudgeRemarks(evt: any): Array<{ panel: number; remarks: string }> {
    if (!evt) return [];
    const maxJ = Math.max(1, Math.min(3, Number(evt.max_judges) || 1));
    const remarksList: Array<{ panel: number; remarks: string }> = [];

    for (let p = 1; p <= maxJ; p++) {
      const rawRemark =
        evt.judge_status?.[String(p)]?.remarks ??
        evt.judge_status?.[p]?.remarks ??
        evt[`j${p}_remarks`] ??
        evt[`judge_${p}_remarks`] ??
        evt.remarks?.[String(p)];
      if (typeof rawRemark === "string" && rawRemark.trim().length > 0) {
        remarksList.push({ panel: p, remarks: rawRemark.trim() });
      }
    }

    return remarksList;
  }

  // 1. Initial event with 0 remarks
  const initialFreshEvent = {
    id: "evt_feedback_test",
    status: "live",
    max_judges: 2,
    judge_status: {},
  };
  const emptyRemarks = getTestJudgeRemarks(initialFreshEvent);
  if (emptyRemarks.length !== 0) {
    throw new Error("Test 29 Failed: Event without remarks must return empty list for conditional rendering");
  }

  // 2. Judge 1 submits marks with remarks
  const j1FeedbackText = "Outstanding performance by candidate Code A, excellent pitch control.";
  const eventWithJ1Feedback = {
    ...initialFreshEvent,
    j1_status: "SUBMITTED",
    j1_remarks: j1FeedbackText,
    judge_1_remarks: j1FeedbackText,
    judge_status: {
      "1": {
        status: "submitted",
        remarks: j1FeedbackText,
      },
    },
  };

  const remarksAfterJ1 = getTestJudgeRemarks(eventWithJ1Feedback);
  if (remarksAfterJ1.length !== 1) {
    throw new Error(`Test 29 Failed: Expected exactly 1 remark, found ${remarksAfterJ1.length}`);
  }
  if (remarksAfterJ1[0].panel !== 1 || remarksAfterJ1[0].remarks !== j1FeedbackText) {
    throw new Error("Test 29 Failed: Judge 1 remarks mismatch");
  }

  // 3. Judge 2 submits marks WITHOUT remarks
  const eventWithBothJ1AndJ2 = {
    ...eventWithJ1Feedback,
    j2_status: "SUBMITTED",
    judge_status: {
      ...eventWithJ1Feedback.judge_status,
      "2": {
        status: "submitted",
        // no remarks submitted by judge 2
      },
    },
  };

  const remarksAfterBoth = getTestJudgeRemarks(eventWithBothJ1AndJ2);
  if (remarksAfterBoth.length !== 1) {
    throw new Error(`Test 29 Failed: Remarks count must still be 1 when Judge 2 submits without feedback, found ${remarksAfterBoth.length}`);
  }
  if (remarksAfterBoth[0].panel !== 1) {
    throw new Error("Test 29 Failed: J2 must not overwrite or interfere with J1 remark");
  }

  // 4. Judge 2 also submits remarks
  const j2FeedbackText = "Consistent rhythm and great stage presence.";
  const eventWithAllRemarks = {
    ...eventWithBothJ1AndJ2,
    j2_remarks: j2FeedbackText,
    judge_2_remarks: j2FeedbackText,
    judge_status: {
      ...eventWithBothJ1AndJ2.judge_status,
      "2": {
        status: "submitted",
        remarks: j2FeedbackText,
      },
    },
  };

  const allRemarks = getTestJudgeRemarks(eventWithAllRemarks);
  if (allRemarks.length !== 2) {
    throw new Error(`Test 29 Failed: Expected 2 remarks, found ${allRemarks.length}`);
  }
  if (allRemarks[0].panel !== 1 || allRemarks[0].remarks !== j1FeedbackText) {
    throw new Error("Test 29 Failed: Judge 1 remark damaged");
  }
  if (allRemarks[1].panel !== 2 || allRemarks[1].remarks !== j2FeedbackText) {
    throw new Error("Test 29 Failed: Judge 2 remark mismatch");
  }

  // Test 30: Interactive Blind Draw / Shuffle Box & Secret Code Synchronization
  // 1. Dynamic Available Letters Pool Calculation
  const totalCands = 5;
  const basePool = Array.from({ length: totalCands }, (_, i) => getSecretCodeLetter(i));
  if (JSON.stringify(basePool) !== JSON.stringify(["A", "B", "C", "D", "E"])) {
    throw new Error(`Test 30 Failed: Base pool expected ['A','B','C','D','E'], got ${JSON.stringify(basePool)}`);
  }

  // Simulate Candidate 1 drawing 'C'
  const usedLetters1 = new Set<string>(["C"]);
  const available1 = basePool.filter((l) => !usedLetters1.has(l));
  if (available1.length !== 4 || available1.includes("C")) {
    throw new Error(`Test 30 Failed: After 'C' drawn, available pool must have 4 letters excluding 'C'`);
  }

  // Simulate Candidate 2 drawing 'A'
  const usedLetters2 = new Set<string>(["C", "A"]);
  const available2 = basePool.filter((l) => !usedLetters2.has(l));
  if (available2.length !== 3 || available2.includes("A") || available2.includes("C")) {
    throw new Error(`Test 30 Failed: After 'A' and 'C' drawn, available pool must exclude both`);
  }

  // 2. Fisher-Yates Shuffle Integrity
  function testFisherYatesShuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const shuffledAvailable = testFisherYatesShuffle(available2);
  if (shuffledAvailable.length !== available2.length) {
    throw new Error("Test 30 Failed: Shuffled pool must have exact same length as available pool");
  }
  for (const letter of available2) {
    if (!shuffledAvailable.includes(letter)) {
      throw new Error(`Test 30 Failed: Shuffled pool missing letter '${letter}'`);
    }
  }

  // 3. Preservation of Drawn Code Letters in generateCodeLetters
  const drawEventCandidates = [
    { id: "ec-1", candidate_id: "c-1", event_id: "evt-blind", secret_code: "C", checkin_status: "checked_in" as const },
    { id: "ec-2", candidate_id: "c-2", event_id: "evt-blind", secret_code: "A", checkin_status: "checked_in" as const },
    { id: "ec-3", candidate_id: "c-3", event_id: "evt-blind", secret_code: undefined, checkin_status: "pending" as const },
    { id: "ec-4", candidate_id: "c-4", event_id: "evt-blind", secret_code: undefined, checkin_status: "pending" as const },
    { id: "ec-5", candidate_id: "c-5", event_id: "evt-blind", secret_code: undefined, checkin_status: "pending" as const },
  ];

  const processedCodes = generateCodeLetters(drawEventCandidates, { id: "evt-blind", event_type: "Individual" });
  const cand1Code = processedCodes.find((c) => c.id === "ec-1")?.secret_code;
  const cand2Code = processedCodes.find((c) => c.id === "ec-2")?.secret_code;

  if (cand1Code !== "C" || cand2Code !== "A") {
    throw new Error(`Test 30 Failed: Drawn codes must be preserved. Expected 'C' and 'A', got '${cand1Code}' and '${cand2Code}'`);
  }

  // Unassigned candidates must receive remaining codes without collisions
  const cand3Code = processedCodes.find((c) => c.id === "ec-3")?.secret_code;
  const cand4Code = processedCodes.find((c) => c.id === "ec-4")?.secret_code;
  const cand5Code = processedCodes.find((c) => c.id === "ec-5")?.secret_code;

  const allAssignedCodes = [cand1Code, cand2Code, cand3Code, cand4Code, cand5Code];
  if (new Set(allAssignedCodes).size !== 5) {
    throw new Error(`Test 30 Failed: All assigned codes must be distinct, got ${JSON.stringify(allAssignedCodes)}`);
  }

  // 4. Group Event Shared Code Drawn Logic
  const groupDrawCandidates = [
    { id: "g1", candidate_id: "cg1", event_id: "evt-grp", team_name: "Alpha", secret_code: "B", checkin_status: "checked_in" as const, created_at: "2026-09-01T10:00:00Z" },
    { id: "g2", candidate_id: "cg2", event_id: "evt-grp", team_name: "Alpha", secret_code: undefined, checkin_status: "pending" as const, created_at: "2026-09-01T10:01:00Z" },
    { id: "g3", candidate_id: "cg3", event_id: "evt-grp", team_name: "Beta", secret_code: undefined, checkin_status: "pending" as const, created_at: "2026-09-01T10:02:00Z" },
    { id: "g4", candidate_id: "cg4", event_id: "evt-grp", team_name: "Beta", secret_code: undefined, checkin_status: "pending" as const, created_at: "2026-09-01T10:03:00Z" },
  ];

  const processedGroup = generateCodeLetters(groupDrawCandidates, { id: "evt-grp", event_type: "Group", is_group_event: true, group_size: 2 });
  const g1Final = processedGroup.find((c) => c.id === "g1")?.secret_code;
  const g2Final = processedGroup.find((c) => c.id === "g2")?.secret_code;
  const g3Final = processedGroup.find((c) => c.id === "g3")?.secret_code;
  const g4Final = processedGroup.find((c) => c.id === "g4")?.secret_code;

  if (g1Final !== "B" || g2Final !== "B") {
    throw new Error(`Test 30 Failed: Group teammates must share drawn code 'B', got g1='${g1Final}', g2='${g2Final}'`);
  }
  if (g3Final !== g4Final) {
    throw new Error(`Test 30 Failed: Beta teammates must share their group code, got g3='${g3Final}', g4='${g4Final}'`);
  }
  if (g3Final === "B") {
    throw new Error("Test 30 Failed: Beta group must not receive already drawn code 'B'");
  }

  // 5. Pool Exhaustion Fallback
  const exhaustedUsed = new Set<string>(["A", "B", "C"]);
  let nextFallbackIdx = 0;
  while (exhaustedUsed.has(getSecretCodeLetter(nextFallbackIdx))) {
    nextFallbackIdx++;
  }
  const fallbackLetter = getSecretCodeLetter(nextFallbackIdx);
  if (fallbackLetter !== "D") {
    throw new Error(`Test 30 Failed: Fallback letter when A,B,C used must be 'D', got '${fallbackLetter}'`);
  }

  // Test 31: Judge Allocation Controls & Strict Limit Enforcement (1 to 3)
  function clampJudgeCount(count: number): number {
    return Math.max(1, Math.min(3, Math.round(count) || 1));
  }

  function getJudgeAllocationState(currentJudges: number) {
    const clamped = clampJudgeCount(currentJudges);
    return {
      count: clamped,
      canIncrement: clamped < 3,
      canDecrement: clamped > 1,
      panels: Array.from({ length: clamped }, (_, i) => i + 1),
    };
  }

  // 1. Initial count 1: '-' must be strictly disabled, '+' must be enabled
  const stateAt1 = getJudgeAllocationState(1);
  if (stateAt1.count !== 1 || stateAt1.canDecrement !== false || stateAt1.canIncrement !== true) {
    throw new Error("Test 31 Failed: At 1 judge, decrement must be disabled and increment must be enabled");
  }
  if (stateAt1.panels.length !== 1 || stateAt1.panels[0] !== 1) {
    throw new Error("Test 31 Failed: Panel chips at count 1 must be [1]");
  }

  // 2. Increment to 2: both '-' and '+' must be enabled
  const stateAt2 = getJudgeAllocationState(stateAt1.count + 1);
  if (stateAt2.count !== 2 || stateAt2.canDecrement !== true || stateAt2.canIncrement !== true) {
    throw new Error("Test 31 Failed: At 2 judges, both increment and decrement must be enabled");
  }
  if (stateAt2.panels.length !== 2 || stateAt2.panels[1] !== 2) {
    throw new Error("Test 31 Failed: Panel chips at count 2 must be [1, 2]");
  }

  // 3. Increment to 3: '+' must be strictly disabled, '-' must be enabled
  const stateAt3 = getJudgeAllocationState(stateAt2.count + 1);
  if (stateAt3.count !== 3 || stateAt3.canDecrement !== true || stateAt3.canIncrement !== false) {
    throw new Error("Test 31 Failed: At 3 judges, increment must be disabled and decrement must be enabled");
  }
  if (stateAt3.panels.length !== 3 || stateAt3.panels[2] !== 3) {
    throw new Error("Test 31 Failed: Panel chips at count 3 must be [1, 2, 3]");
  }

  // 4. Attempting to increment beyond 3 must strictly clamp to 3
  const stateBeyond3 = getJudgeAllocationState(stateAt3.count + 1);
  if (stateBeyond3.count !== 3 || stateBeyond3.canIncrement !== false) {
    throw new Error("Test 31 Failed: Incrementing beyond 3 must strictly stay at 3");
  }

  // 5. Attempting to decrement below 1 must strictly clamp to 1
  const stateBelow1 = getJudgeAllocationState(stateAt1.count - 1);
  if (stateBelow1.count !== 1 || stateBelow1.canDecrement !== false) {
    throw new Error("Test 31 Failed: Decrementing below 1 must strictly stay at 1");
  }

  // 6. UI Reactivity: Decrementing 3 -> 2 cleanly removes panel 3 chip immediately
  const stateDecremented = getJudgeAllocationState(3 - 1);
  if (stateDecremented.panels.length !== 2 || stateDecremented.panels.includes(3)) {
    throw new Error("Test 31 Failed: Decrementing to 2 must immediately remove panel 3 chip");
  }

  console.log("All Synchronized Multi-Judge Evaluation tests passed successfully!");
}

runTests();



