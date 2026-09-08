export type GradeKey = 'A+' | 'A' | 'B' | 'C' | 'NO_GRADE';

export interface CandidateResultBreakdown {
  grade: GradeKey;
  gradePoints: number;
  positionPoints: number;
  totalPoints: number;
}

/**
 * Calculates the Grade Key based on the effective raw score (0 - 100).
 * - 90 - 100: A+
 * - 70 - 89: A
 * - 60 - 69: B
 * - 50 - 59: C
 * - < 50: NO_GRADE
 */
export function calculateGrade(score: number): GradeKey {
  if (score >= 90) return 'A+';
  if (score >= 70) return 'A';
  if (score >= 60) return 'B';
  if (score >= 50) return 'C';
  return 'NO_GRADE';
}

/**
 * Calculates Grade Points based on the grade and whether it's an Individual or Group event.
 * Individual Events:
 * - A+: 7, A: 5, B: 3, C: 1, NO_GRADE: 0
 * Group Events:
 * - A+: 10, A: 7, B: 5, C: 3, NO_GRADE: 0
 */
export function getGradePoints(grade: GradeKey, isGroupEvent: boolean): number {
  if (!isGroupEvent) {
    switch (grade) {
      case 'A+': return 7;
      case 'A': return 5;
      case 'B': return 3;
      case 'C': return 1;
      case 'NO_GRADE': default: return 0;
    }
  } else {
    switch (grade) {
      case 'A+': return 10;
      case 'A': return 7;
      case 'B': return 5;
      case 'C': return 3;
      case 'NO_GRADE': default: return 0;
    }
  }
}

/**
 * Calculates Positional Points awarded based on candidate rank (1st, 2nd, 3rd) and team/group size.
 * Group Size Matrix:
 * - Size 1 (Single): 1st = 3, 2nd = 2, 3rd = 1
 * - Size 2 (Duo):    1st = 5, 2nd = 3, 3rd = 2
 * - Size 3-4 (Small): 1st = 10, 2nd = 6, 3rd = 4
 * - Size 5+ (Large): 1st = 15, 2nd = 10, 3rd = 5
 */
export function getPositionPoints(rank: number, groupSize: number): number {
  if (rank < 1 || rank > 3) return 0;

  const size = Math.max(1, groupSize || 1);

  if (size === 1) {
    if (rank === 1) return 3;
    if (rank === 2) return 2;
    if (rank === 3) return 1;
  } else if (size === 2) {
    if (rank === 1) return 5;
    if (rank === 2) return 3;
    if (rank === 3) return 2;
  } else if (size >= 3 && size <= 4) {
    if (rank === 1) return 10;
    if (rank === 2) return 6;
    if (rank === 3) return 4;
  } else if (size >= 5) {
    if (rank === 1) return 15;
    if (rank === 2) return 10;
    if (rank === 3) return 5;
  }

  return 0;
}

/**
 * Comprehensive candidate result calculator.
 * Combines Grade Points and Positional Points to produce final Total Awarded Points.
 */
export function calculateCandidateResult(
  effectiveScore: number,
  rank: number,
  isGroupEvent: boolean = false,
  groupSize: number = 1,
  isAbsent: boolean = false
): CandidateResultBreakdown {
  if (isAbsent) {
    return {
      grade: 'NO_GRADE',
      gradePoints: 0,
      positionPoints: 0,
      totalPoints: 0,
    };
  }

  const grade = calculateGrade(effectiveScore);
  const gradePoints = getGradePoints(grade, isGroupEvent);
  const positionPoints = getPositionPoints(rank, groupSize);
  const totalPoints = gradePoints + positionPoints;

  return {
    grade,
    gradePoints,
    positionPoints,
    totalPoints,
  };
}
