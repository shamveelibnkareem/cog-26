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

export type SlotStatus = "available" | "evaluating" | "submitted";

export interface JudgeSlotState {
  status: SlotStatus;
  isLocked: boolean;
  canSelect: boolean;
}

export function evaluateSlotState(
  panelNumber: number,
  activeJudgePanel: number | null,
  judgeStatusMap: Record<string, { status: "evaluating" | "submitted" }>,
  lockedJudges: number[]
): JudgeSlotState {
  const panelStr = String(panelNumber);
  const statusEntry = judgeStatusMap[panelStr];
  const isLockedInArray = lockedJudges.includes(panelNumber);

  if (statusEntry?.status === "submitted") {
    return {
      status: "submitted",
      isLocked: true,
      canSelect: false,
    };
  }

  if (statusEntry?.status === "evaluating" || isLockedInArray) {
    // If locked by another device
    const isThisDevice = activeJudgePanel === panelNumber;
    return {
      status: "evaluating",
      isLocked: !isThisDevice,
      canSelect: isThisDevice,
    };
  }

  return {
    status: "available",
    isLocked: false,
    canSelect: true,
  };
}

// Self-executing assertions for quick validation
function runTests() {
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

  // J1 is submitted:
  const slotJ1Submitted = evaluateSlotState(1, 1, { "1": { status: "submitted" } }, [1]);
  if (slotJ1Submitted.canSelect !== false || slotJ1Submitted.status !== "submitted") {
    throw new Error("Test 3 Failed: Submitted slot should be locked");
  }

  // Test 4: Defaulting max_judges strictly to 1 when no active J2 or J3
  function computeEffectiveMaxJudges(rawJudges: any, judgeStatus: Record<string, any> = {}, locked: number[] = []): number {
    const hasActiveJ2OrJ3 = Boolean(judgeStatus["2"] || judgeStatus["3"] || locked.includes(2) || locked.includes(3));
    const parsed = Number(rawJudges);
    if (!parsed || (parsed === 3 && !hasActiveJ2OrJ3)) {
      return 1;
    }
    return Math.max(1, Math.min(3, parsed));
  }

  if (computeEffectiveMaxJudges(3, {}, []) !== 1) {
    throw new Error("Test 4 Failed: Legacy max_judges=3 without active J2/J3 must default to 1");
  }
  if (computeEffectiveMaxJudges(undefined, {}, []) !== 1) {
    throw new Error("Test 4 Failed: Undefined max_judges must default to 1");
  }
  if (computeEffectiveMaxJudges(2, {}, []) !== 2) {
    throw new Error("Test 4 Failed: Explicitly set max_judges=2 should remain 2");
  }
  if (computeEffectiveMaxJudges(3, { "2": { status: "evaluating" } }, []) !== 3) {
    throw new Error("Test 4 Failed: max_judges=3 with active J2 should remain 3");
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

  console.log("All Synchronized Multi-Judge Evaluation tests passed successfully!");
}

runTests();
