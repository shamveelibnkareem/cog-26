# Cognizium 2026 — Competition Status Routemap & Lifecycle State Machine

This document provides a comprehensive sitemap, state transition matrix, and architectural routemap detailing how a competition's lifecycle progresses from initial scheduling to public result commitment.

---

## 1. Lifecycle State Transition Diagram

The following Mermaid state diagram visualizes the forward workflow and reverse rollback actions across all 6 primary states:

```mermaid
stateDiagram-v2
    [*] --> Pending : Event Created / Enrolled

    state "1. Pending / Scheduled" as Pending
    state "2. Live / Judging in Progress" as Live
    state "3. Evaluated / Pending Approval" as Evaluated
    state "4. Approved / Ready to Stage" as Approved
    state "5. Staged / Publication Basket" as Staged
    state "6. Published / Completed" as Published

    Pending --> Live : Invigilator/Admin Unlocks Event
    Live --> Evaluated : All Assigned Judges Submit Marks
    Evaluated --> Approved : Admin Approves Result Breakdown
    Approved --> Staged : Admin Clicks 'Stage Result'
    Staged --> Published : Admin Clicks 'Publish Basket' & 'Publish Team Points'

    %% Reverse / Rollback Transitions
    Staged --> Approved : Admin Clicks 'Undo' (Unstage)
    Approved --> Evaluated : Admin Clicks 'Undo Approval'
    Published --> Approved : Admin Clicks 'Revoke Published Result'
    Evaluated --> Live : Admin Clicks 'Unlock Event'
    Live --> Pending : Admin Closes All Judge Slots
```

---

## 2. Comprehensive 6-State Workflow Matrix

| State | Display Label | Responsible Role | Key Trigger Action | Primary DB Updates (`events`) | Candidate DB Updates (`event_candidates`) | Team DB Updates (`teams`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Pending / Scheduled** | Admin / Invigilator | Initial event creation & candidate registration. | `status: 'pending'`, `publication_status: 'draft'` | `status: 'pending'`, `publication_status: 'draft'`, `checkin_status: 'pending'` | Unaffected |
| **2** | **Live / Judging in Progress** | Invigilator / Admin | Invigilator check-in & device slot activation. | `status: 'live'`, `judge_status[slot]: { status: 'evaluating' }` | `checkin_status: 'checked_in'`, `checked_in_at: ISO` | Unaffected |
| **3** | **Evaluated / Pending Approval** | Judge | All $N$ assigned judge panels submit candidate marks out of 100. | `status: 'completed'`, `publication_status: 'submitted'`, `judge_status[slot]: { status: 'closed' }` | `publication_status: 'submitted'`, `mark_judge_1/2/3: number`, `avg_score: number` | Unaffected |
| **4** | **Approved / Ready to Stage** | Admin | Admin audits score breakdown & clicks **Approve Result**. | `status: 'approved'`, `publication_status: 'approved'`, `approved_by: Admin`, `approved_at: ISO` | `status: 'approved'`, `publication_status: 'approved'`, `rank`, `grade`, `grade_points`, `position_points`, `points_awarded` | Unaffected (Committed DB total un-mutated) |
| **5** | **Staged / In Basket** | Admin | Admin clicks **Stage Result** to add item to Publication Basket ("Secret Standings"). | `status: 'staged'`, `publication_status: 'staged'` | `status: 'staged'`, `publication_status: 'staged'` | Live Preview math dynamically includes staged points in Admin ERP; public DB `published_score` untouched |
| **6** | **Published / Completed** | Admin | Admin clicks **Publish Basket to Public** & **Publish Team Points**. | `status: 'PUBLISHED'`, `publication_status: 'published'` | `status: 'published'`, `publication_status: 'published'` | `published_score = total_points`, public leaderboard updated |

---

## 3. Detailed State Breakdown

### State 1: Pending / Scheduled
* **Context**: The competition is configured in the schedule and candidate registrations are received.
* **User Roles**: Admin (Schedule Configuration) & Invigilator (Desk Setup).
* **Visibility**:
  * Public Portal: Visible in competition schedule / timetable, but results display "Awaiting Judging".
  * Admin Console: Listed in Competitions Directory under "Scheduled".
* **Database State**:
  * `events.status = 'pending'`
  * `events.publication_status = 'draft'`
  * `event_candidates.checkin_status = 'pending'`

---

### State 2: Live / Judging in Progress
* **Context**: The invigilator checks in competitors, assigns secret codes (e.g. Code A, Code B), and unlocks judge panel slots (Judge 1, Judge 2, Judge 3).
* **User Roles**: Invigilator & Admin.
* **Database State**:
  * `events.status = 'live'`
  * `events.locked_judges` array updated with active device slots.
  * `events.judge_status[panel_id]` set to `{ status: 'evaluating', device_id: '...' }`.
  * `event_candidates.checkin_status = 'checked_in'`, `checked_in_at = ISO timestamp`.
  * `event_candidates.secret_code = 'A'` (or assigned code letter).

---

### State 3: Evaluated / Pending Approval
* **Context**: All assigned judges (1 to 3 panels) complete their scoring out of 100 and submit their evaluations.
* **User Roles**: Judge.
* **Database State**:
  * `events.status = 'completed'` or `'submitted'`
  * `events.publication_status = 'submitted'`
  * `events.judge_status[panel_id].status = 'closed'`
  * `event_candidates.mark_judge_1`, `mark_judge_2`, `mark_judge_3` populated with raw numeric marks.
  * `event_candidates.avg_score` computed from active judge entries.
  * `event_candidates.status = 'PENDING_ADMIN_APPROVAL'`

---

### State 4: Approved / Ready to Stage
* **Context**: The Admin inspects the candidate marks breakdown, verifies rulebook calculations (Grade, Positional Points, Group multipliers), optionally enters administrative overrides, and approves the event.
* **User Roles**: Admin.
* **Database State**:
  * `events.status = 'approved'`
  * `events.publication_status = 'approved'`
  * `events.approved_by = 'Admin'`
  * `events.approved_at = ISO timestamp`
  * `event_candidates.status = 'approved'`
  * `event_candidates.publication_status = 'approved'`
  * Calculated fields populated: `rank` (1, 2, 3, null), `grade` ('A+', 'A', 'B', 'C', null), `grade_points`, `position_points`, `points_awarded`.

---

### State 5: Staged / In Basket ("Secret Table")
* **Context**: The Admin clicks **Stage Result** to queue the approved result into the **Publication Basket**. Staged events allow the admin team to view **Live Preview Math** (Secret Leaderboard) to inspect how overall team standings will shift across all staged + published events before making scores public.
* **User Roles**: Admin.
* **Visibility**:
  * Public Portal: Remains strictly hidden.
  * Admin Console: Listed in the Publication Basket as "STAGED".
* **Database State**:
  * `events.status = 'staged'`
  * `events.publication_status = 'staged'`
  * `event_candidates.status = 'staged'`
  * `event_candidates.publication_status = 'staged'`

---

### State 6: Published / Completed
* **Context**: The Admin clicks **Publish Basket to Public** (updating events and candidate registrations to `published`) and then clicks **Publish Team Points** (hard-committing aggregated team scores).
* **User Roles**: Admin.
* **Visibility**:
  * Public Portal: Instantly visible on `/results`, `/standings`, and the Student Portal (`/student/p/[id]`). Verified digital certificates become downloadable.
* **Database State**:
  * `events.status = 'PUBLISHED'`
  * `events.publication_status = 'published'`
  * `event_candidates.status = 'published'`
  * `event_candidates.publication_status = 'published'`
  * `teams.published_score = calculated_total_points`
  * `teams.total_points = calculated_total_points`

---

## 4. Reverse Actions & Rollback Workflows

To prevent human errors, Cognizium 2026 provides audited rollback mechanisms at every stage of the pipeline:

### 1. Undo Staging (Unstage Single Event)
* **Trigger**: Admin clicks **Undo** on an item in the Publication Basket.
* **Effect**: Moves the event from `staged` back to `approved`.
* **State Updates**:
  * `events.status = 'approved'`, `events.publication_status = 'approved'`
  * `event_candidates.status = 'approved'`, `event_candidates.publication_status = 'approved'`
  * Item is removed from the Publication Basket and returned to the "Approved Results Ready to Stage" grid.

### 2. Undo Approval (Revert to Pending)
* **Trigger**: Admin clicks **Undo Approval** or **Revert to Pending** on an approved event.
* **Effect**: Reverts the event back to Step 1 (Pending Admin Approval).
* **State Updates**:
  * `events.status = 'completed'`, `events.publication_status = 'submitted'`
  * `events.approved_by = null`, `events.approved_at = null`
  * `event_candidates.status = 'PENDING_ADMIN_APPROVAL'`, `event_candidates.publication_status = 'submitted'`
  * Approval is revoked, allowing admins or judges to re-evaluate marks.

### 3. Revoke Published Result
* **Trigger**: Admin clicks **Revoke Published Result** on a published event.
* **Effect**: Instantly hides the event from public leaderboards (`/results` and `/standings`) and returns it to `approved` state.
* **State Updates**:
  * `events.status = 'approved'`, `events.publication_status = 'approved'`
  * `event_candidates.status = 'approved'`, `event_candidates.publication_status = 'approved'`
  * Clicking **Publish Team Points** recalculates team scores without the revoked event.

### 4. Unlock Event / Reset Judge Slot
* **Trigger**: Admin clicks **Unlock Event** or **Reset Judge Slot** on a live/submitted event.
* **Effect**: Reopens judge panel slots (Judge 1, Judge 2, or Judge 3) for judging.
* **State Updates**:
  * `events.status = 'live'`
  * `events.judge_status[panel_id].status = 'evaluating'`
  * Allows judges to edit draft scores or correct accidental submissions.

---

## 5. Security & Decoupling Guarantees

1. **Strict Public Filtering**: The public API and client pages (`/results`, `/standings`, `/student`) query database tables filtering strictly by:
   `status = 'PUBLISHED' OR publication_status = 'published'`
   and ignore all draft, live, evaluated, approved, or staged data.
2. **Decoupled Team Scores**: `teams.published_score` is updated **only** during an explicit `publishTeamPointsServerAction` call. Staging or approving events never directly mutates public team point totals.
3. **Audit Trail**: All state transitions log full admin action telemetry (Action Type, Event ID, Category, Timestamp, Admin Session) to `admin_logs` and `system_settings`.
