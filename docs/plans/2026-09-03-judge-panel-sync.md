# Synchronized Multi-Judge Evaluation Architecture Implementation Plan

> **For agentic workers:** Execute this plan task-by-task. Each task ends with an independently testable deliverable and verification check.

## User Review Required

> [!IMPORTANT]
> - **Default 1 Judge Slot**: By default, competition events will show exactly 1 Judge panel (J1). An **"Add Judge"** button allows dynamically expanding up to a maximum of 3 judges (J1, J2, J3) per event.
> - **Strict Slot Locking**: When a judge selects J1 and enters the evaluation screen, J1 is marked as `"evaluating"` (locked) in Supabase. Any other device viewing the gateway pop-up will see J1 with a red/amber **"Currently in Use"** badge and the button is strictly disabled/unclickable.
> - **Isolated Mark Grids**: In the Judge Portal, each judge panel ONLY renders their own mark input. Raw marks of other judges are strictly hidden to prevent bias or data leakage.
> - **Mathematical Average Calculation**: The final mark stored and displayed on the Admin Panel & Results table is the mathematical average of the submitted active judges' marks (e.g., J1 = 80, J2 = 90 -> Final Mark = 85.00).

## Proposed File Changes

- `supabase/migrations/09_add_judge_status_and_defaults.sql` - [NEW] Add `judge_status JSONB DEFAULT '{}'::jsonb` and migration for event judge configuration.
- `src/lib/types.ts` - [MODIFY] Extend `CompetitionEvent` with `judge_status` dictionary structure and active judge status types.
- `src/lib/supabaseData.ts` - [MODIFY] Add `setJudgeSlotStatus`, `updateEventMaxJudges`, `subscribeToEventJudgeUpdates`, and update `submitJudgeRawScores` with mathematical averaging and slot status updates.
- `src/lib/__tests__/judgeScoringSync.test.ts` - [NEW] Automated tests for slot locking logic, dynamic slot expansion up to 3, and mathematical average calculation.
- `src/app/judge/page.tsx` - [MODIFY] Add Pre-Evaluation Pop-up triggered by 'Start Judgement' with default 1 slot, dynamic 'Add Judge' up to 3, and real-time locked slot badges.
- `src/app/judge/[eventId]/EventScoringClient.tsx` - [MODIFY] Ensure isolated mark entry grid (only active judge input visible), individual submit button, live presence banner (`J1: Evaluating`, `J2: Submitted`), and clean slot release.
- `src/app/admin/AdminConsoleClient.tsx` - [MODIFY] Add real-time judge presence & submission status badges (`J1: Submitted`, `J2: Evaluating`) to the Results approvals and publish tables.

---

## Task Breakdown

### Task 1: Database Schema Migration & TypeScript Types
- [ ] Step 1: Create `supabase/migrations/09_add_judge_status_and_defaults.sql` adding `judge_status JSONB DEFAULT '{}'::jsonb` to `events` table.
- [ ] Step 2: Update `CompetitionEvent` interface in `src/lib/types.ts` with typed `judge_status?: Record<string, { status: 'evaluating' | 'submitted'; device_id?: string; updated_at?: string }>`.
- [ ] Step 3: Write test in `src/lib/__tests__/judgeScoringSync.test.ts` verifying default 1 slot, max 3 limit, and mathematical average calculation.
- [ ] Step 4: Run test to confirm expectations.

### Task 2: Supabase Data Layer (Real-time Status, Slot Locking & Mathematical Averaging)
- [ ] Step 1: In `src/lib/supabaseData.ts`, update `fetchEvents` to default `max_judges` to 1 if unset, and parse `judge_status`.
- [ ] Step 2: Implement `updateEventMaxJudges(eventId, count)` clamped between 1 and 3.
- [ ] Step 3: Implement `setJudgeSlotStatus(eventId, panelNumber, status)` managing `judge_status` and `locked_judges`.
- [ ] Step 4: Update `submitJudgeRawScores(eventId, scores)` to save scores, mark slot as `submitted`, and compute exact mathematical average of submitted marks.
- [ ] Step 5: Implement `subscribeToEventJudgeUpdates(eventId, callback)` for real-time Postgres changes.

### Task 3: Dynamic Pre-Evaluation Pop-up in Judge Dashboard (`/judge`)
- [ ] Step 1: In `src/app/judge/page.tsx`, intercept 'Start Judgement' button click to open the Pre-Evaluation Pop-up for that event.
- [ ] Step 2: Render exactly 1 slot (J1) by default; include **"Add Judge"** button at top right to add slots up to max 3.
- [ ] Step 3: For each slot, check `judge_status`:
  - If `evaluating`: display **"Currently in Use"** badge and disable button.
  - If `submitted`: display **"Submitted"** badge and disable button.
  - If available: display **"Available"** badge with active click handler.
- [ ] Step 4: When clicked, set slot status to `evaluating`, store active panel, and navigate to `/judge/[eventId]`.

### Task 4: Strict Input Isolation & Independent Submission in Evaluation Console (`/judge/[eventId]`)
- [ ] Step 1: In `EventScoringClient.tsx`, enforce that ONLY the active judge's input is visible and editable. No raw marks of other judges are displayed.
- [ ] Step 2: Provide an individual **"Submit Judge {activeJudgePanel} Marks"** button.
- [ ] Step 3: Display Live Status Tracking in the header: e.g. `Judges Assigned: 2 • J1: Evaluating (You) • J2: Submitted`.
- [ ] Step 4: Implement clean slot release when judge clicks "Back to Events" or leaves before submitting.

### Task 5: Admin Panel Live Status & Results Tabulation Matrix
- [ ] Step 1: In `src/app/admin/AdminConsoleClient.tsx`, display assigned judge count and status tags (`J1: Submitted`, `J2: Evaluating`) in the Results approval cards.
- [ ] Step 2: In the candidate breakdown, display the isolated marks of each active judge alongside the computed mathematical Average Mark.
- [ ] Step 3: Verify real-time updates when judges submit from their tablets.

### Task 6: Full Verification & Build
- [ ] Step 1: Run unit tests with `npm test` or ts-node execution.
- [ ] Step 2: Execute `npm run build` to verify clean production compilation without type errors or broken routes.
- [ ] Step 3: Verify user flows and generate walkthrough documentation.
