export type Grade = 'A+' | 'A' | 'B' | 'C' | null;

export interface CalculationResult {
  marks: number;
  grade: Grade;
  gradePoints: number;
  rank: 1 | 2 | 3 | null;
  positionPoints: number;
  totalPoints: number;
}

/**
 * Determine letter grade from marks out of 100.
 * 90-100 = A+, 70-89 = A, 60-69 = B, 50-59 = C, <50 = No Grade
 */
export function calculateGrade(marks: number): Grade {
  const m = Number(marks) || 0;
  if (m >= 90) return 'A+';
  if (m >= 70) return 'A';
  if (m >= 60) return 'B';
  if (m >= 50) return 'C';
  return null;
}

/**
 * Calculate Grade Points based on letter grade and participant count (Individual vs Group).
 * Individual (Count = 1): A+=7, A=5, B=3, C=1
 * Group (Count > 1): A+=10, A=7, B=5, C=3
 */
export function getGradePoints(grade: Grade, participantCount: number): number {
  if (!grade) return 0;
  const isIndividual = participantCount === 1;

  if (isIndividual) {
    switch (grade) {
      case 'A+': return 7;
      case 'A': return 5;
      case 'B': return 3;
      case 'C': return 1;
      default: return 0;
    }
  } else {
    // Group event (participantCount > 1)
    switch (grade) {
      case 'A+': return 10;
      case 'A': return 7;
      case 'B': return 5;
      case 'C': return 3;
      default: return 0;
    }
  }
}

/**
 * Calculate Position Points based on rank (1st, 2nd, 3rd) and participant count.
 * Count = 1: 1st=3, 2nd=2, 3rd=1
 * Count = 2: 1st=5, 2nd=3, 3rd=2
 * Count = 3 or 4: 1st=10, 2nd=6, 3rd=4
 * Count >= 5: 1st=15, 2nd=10, 3rd=5
 */
export function getPositionPoints(rank: 1 | 2 | 3 | null, participantCount: number): number {
  if (!rank) return 0;

  if (participantCount === 1) {
    if (rank === 1) return 3;
    if (rank === 2) return 2;
    if (rank === 3) return 1;
  } else if (participantCount === 2) {
    if (rank === 1) return 5;
    if (rank === 2) return 3;
    if (rank === 3) return 2;
  } else if (participantCount === 3 || participantCount === 4) {
    if (rank === 1) return 10;
    if (rank === 2) return 6;
    if (rank === 3) return 4;
  } else if (participantCount >= 5) {
    if (rank === 1) return 15;
    if (rank === 2) return 10;
    if (rank === 3) return 5;
  }

  return 0;
}

/**
 * Helper to get candidate effective marks using complete score priority chain.
 */
export function getCandidateMarks(cand: any): number {
  if (typeof cand?.admin_override_score === "number" && !isNaN(cand.admin_override_score)) return cand.admin_override_score;
  if (typeof cand?.raw_judge_score === "number" && !isNaN(cand.raw_judge_score)) return cand.raw_judge_score;
  if (typeof cand?.marks_out_of_100 === "number" && !isNaN(cand.marks_out_of_100)) return cand.marks_out_of_100;
  if (typeof cand?.avg_score === "number" && !isNaN(cand.avg_score)) return cand.avg_score;
  return 0;
}

/**
 * Calculate complete result breakdown for a set of candidate evaluation marks.
 * Ranks candidates by marks descending, computes Grade Points + Position Points.
 */
export function calculateEventCandidatesResults<T extends { id: string; marks_out_of_100?: number; raw_judge_score?: number; admin_override_score?: number; avg_score?: number }>(
  candidates: T[],
  participantCount: number = 1
): Array<T & CalculationResult> {
  // Sort candidates by marks descending using full score fallback chain
  const sorted = [...candidates].sort((a, b) => getCandidateMarks(b) - getCandidateMarks(a));

  return sorted.map((cand, index) => {
    const marks = getCandidateMarks(cand);
    const grade = calculateGrade(marks);
    const gradePoints = getGradePoints(grade, participantCount);

    let rank: 1 | 2 | 3 | null = null;
    if (marks > 0 && index < 3) {
      rank = (index + 1) as 1 | 2 | 3;
    }

    const positionPoints = getPositionPoints(rank, participantCount);
    const totalPoints = gradePoints + positionPoints;

    return {
      ...cand,
      marks,
      grade,
      gradePoints,
      rank,
      positionPoints,
      totalPoints,
    };
  });
}
