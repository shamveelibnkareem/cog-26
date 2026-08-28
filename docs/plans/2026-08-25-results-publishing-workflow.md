# Judges to Public Result Publishing Workflow & Point Aggregation Plan

> **For agentic workers:** Execute this plan task-by-task. Each task ends with an independently testable deliverable and verification check.

## Overview
Implement an audited, batch-published result publishing pipeline for the festival:
1. **Judge Input**: Judges input pristine raw scores out of 100 without seeing grades, with draft self-editing and a final confirmation dialog.
2. **Admin Verification & Audit Gate**: Admins review submitted event scores in an Admin Publishing Portal. Original judge raw scores are preserved for auditing, with an explicit `admin_override_score` field for adjustments.
3. **Automated Point Aggregation**: Auto-determine Grades (`A+`, `A`, `B`, `C`, `No Grade`), Grade Points (Individual vs Group), and Positional Points (Single, Duo, Small Group 3-4, Large Group 5+).
4. **Batch Publication**: Public leaderboards (`/standings` & `/results`) update **ONLY** when an Admin officially approves and publishes the event.

---

## User Review Required

> [!IMPORTANT]
> **Audit Integrity**: The judge's original submitted score is strictly preserved in `raw_judge_score`. Admin modifications set `admin_override_score`, keeping the original score intact for audits.

> [!IMPORTANT]
> **Batch Publishing Gate**: Public Leaderboard and Results pages will filter exclusively for `publication_status === 'published'` to eliminate live unverified leaks.

---

## Proposed File Changes

- `src/lib/resultsScoring.ts` - [NEW] Core business logic for Grade calculation, Individual/Group Grade points, dynamic Positional points by group size, and total candidate points.
- `src/lib/types.ts` - [MODIFY] Extend `EventCandidate` and `CompetitionEvent` interfaces with scoring & publication status fields.
- `src/lib/supabaseData.ts` - [MODIFY] Data access methods for submitting raw judge scores, admin overrides, batch publishing events, and filtering public queries.
- `src/app/judge/[eventId]/page.tsx` - [MODIFY] Update judge scoring UI for raw score entry (hiding grade letters), draft saving, and final submission confirmation modal.
- `src/app/admin/zone-desk/page.tsx` - [MODIFY] Add Admin Result Verification & Publishing Portal with score auditing, override options, and single-click Batch Publish trigger.
- `src/app/results/page.tsx` - [MODIFY] Filter public event results strictly by `publication_status === 'published'`.
- `src/app/standings/page.tsx` - [MODIFY] Aggregate team house leaderboard totals strictly from published event results.

---

## Detailed Task Breakdown

### Task 1: Results Scoring Engine (`src/lib/resultsScoring.ts`)
- [ ] **Step 1**: Create `src/lib/resultsScoring.ts` with TypeScript types and pure calculation functions:
  - `calculateGrade(score: number): GradeKey` ($90-100 \rightarrow \text{A+}, 70-89 \rightarrow \text{A}, 60-69 \rightarrow \text{B}, 50-59 \rightarrow \text{C}, <50 \rightarrow \text{NO\_GRADE}$)
  - `getGradePoints(grade: GradeKey, isGroupEvent: boolean): number` (Individual: A+=7, A=5, B=3, C=1; Group: A+=10, A=7, B=5, C=3)
  - `getPositionPoints(rank: number, groupSize: number): number` (Group Size 1: 5/3/1; Size 2: 7/5/3; Size 3-4: 10/7/5; Size 5+: 15/10/7)
  - `calculateCandidateResult(effectiveScore, rank, isGroupEvent, groupSize)` returning `{ grade, gradePoints, positionPoints, totalPoints }`
- [ ] **Step 2**: Add unit verification test suite for all grade boundaries and group size position matrix combinations.
- [ ] **Step 3**: Verify test calculations pass cleanly.

### Task 2: Data Schema & Supabase Operations (`src/lib/types.ts` & `src/lib/supabaseData.ts`)
- [ ] **Step 1**: Extend `EventCandidate` in `src/lib/types.ts`:
  - `raw_judge_score?: number`
  - `admin_override_score?: number`
  - `grade?: GradeKey`
  - `grade_points?: number`
  - `position_points?: number`
  - `total_calculated_points?: number`
  - `publication_status?: 'draft' | 'submitted' | 'under_review' | 'published'`
- [ ] **Step 2**: Extend `CompetitionEvent` in `src/lib/types.ts`:
  - `publication_status?: 'draft' | 'submitted' | 'published'`
  - `is_group_event?: boolean`
  - `group_size?: number`
- [ ] **Step 3**: Add `submitJudgeRawScores()`, `updateAdminScoreOverride()`, and `publishEventResults()` methods to `src/lib/supabaseData.ts`.
- [ ] **Step 4**: Update `fetchRegistrations()` and public team point aggregations to filter strictly by `publication_status === 'published'`.

### Task 3: Judge Scoring Console Redesign (`src/app/judge/[eventId]/page.tsx`)
- [ ] **Step 1**: Update judge console to display numeric raw score entry (0-100) with `+1`, `+5`, and `Undo` controls, hiding grade letters from judges.
- [ ] **Step 2**: Add draft saving capability so judges can edit pending candidate scores before final submission.
- [ ] **Step 3**: Implement a modal confirmation dialog when clicking **"Submit Event Results for Verification"**.
- [ ] **Step 4**: Verify judge score submission sets `raw_judge_score` and updates status to `'submitted'`.

### Task 4: Admin Result Verification & Publishing Portal (`src/app/admin/zone-desk/page.tsx`)
- [ ] **Step 1**: Add an **Event Results Verification & Publishing** tab/modal to the Admin Zone Desk portal.
- [ ] **Step 2**: Render candidate rows showing `raw_judge_score` (read-only audit display), calculated grade, grade points, position points, and an `admin_override_score` input.
- [ ] **Step 3**: Implement the **"Approve & Publish Results to Public"** action button.
- [ ] **Step 4**: Verify that publishing triggers `publishEventResults()` which updates candidate grades, position points, team house totals, and sets `publication_status = 'published'`.

### Task 5: Public Results & Leaderboard Filtering (`src/app/results/page.tsx` & `src/app/standings/page.tsx`)
- [ ] **Step 1**: Update `/results` page to strictly filter and display published events and candidate grades.
- [ ] **Step 2**: Update `/standings` page to compute house total points exclusively from published event results.
- [ ] **Step 3**: Verify end-to-end flow: Judge score submission $\rightarrow$ Admin audit/override $\rightarrow$ Batch Publish $\rightarrow$ Public Leaderboard update.

---

## Verification Plan

### Automated Tests & Static Checks
- Run `cmd /c "npm run build"` to verify TypeScript types, page routes, and Next.js build compilation.

### Manual End-to-End Walkthrough
1. **Judge Flow**: Log in as Judge, enter raw score out of 100 for candidates, verify grade letters are hidden, confirm via final modal.
2. **Admin Audit Flow**: Log in as Admin on `/admin/zone-desk`, verify original judge raw score is preserved, test entering an `admin_override_score`.
3. **Batch Publish Flow**: Click "Approve & Publish Results", verify event publication status changes to `published`.
4. **Public Verification**: Check `/standings` and `/results` to confirm public leaderboards update only after admin publishing.
