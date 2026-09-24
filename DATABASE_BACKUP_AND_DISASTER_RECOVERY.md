# Cognizium 2026 Database Backup & Disaster Recovery Runbook

This document defines the comprehensive resilience architecture, database backup procedures, and disaster recovery (DR) protocols for the **Cognizium 2026** platform.

---

## 1. System Resilience Architecture Overview

The Cognizium 2026 system is designed with multi-tiered resilience and fail-safe persistence to prevent data loss and ensure uninterrupted operation across live festival venues:

```mermaid
flowchart TD
    Client["Next.js 15 Client (Admin / Judge / Invigilator / Team Leader)"]
    ActionLayer["Server Actions (try...catch with assertRole)"]
    PrimaryDB[("Supabase PostgreSQL (Primary Cloud Database)")]
    DualWrite[("system_settings Table (Dual-Write Persistent Mirror)")]
    RealtimeBroadcast["Supabase Realtime Broadcast & WebSocket Mesh"]
    OfflineCache["Client Memory & Local Snapshot State"]

    Client -->|1. Authenticated Mutation| ActionLayer
    ActionLayer -->|2. Primary Write| PrimaryDB
    ActionLayer -->|3. Dual-Write Mirror| DualWrite
    ActionLayer -->|4. Broadcast Sync| RealtimeBroadcast
    RealtimeBroadcast -->|5. Real-Time Push| Client
    PrimaryDB -.->|Fallback on Query Fail| DualWrite
    ActionLayer -.->|Graceful Fallback| OfflineCache
```

### Key Architectural Safeguards
1. **Dual-Write State Persistence**: Critical mutable states (e.g., `admin_stages`, `event_announced_<id>`, `is_tl_portal_locked`, `custom_scoring_rules`) are automatically mirrored to the `system_settings` table. Even if custom relational tables undergo maintenance or schema migrations, the platform falls back to JSON-serialized system settings.
2. **Server Action Isolation**: Every mutation is wrapped in a `try...catch...finally` block that catches underlying PostgreSQL exceptions, network timeouts, or RLS denials and returns `{ success: false, error: "..." }` rather than crashing the Next.js server runtime.
3. **Frontend Defensive State Locking**: Submit buttons and interactive triggers employ synchronous refs and reactive `isSubmitting`/`isFinalizing` states to guarantee zero duplicate submissions under network latency.
4. **Real-Time Mesh Synchronization**: State transitions (check-ins, blind draw results, scoring submissions, attendance finalizations) broadcast over Supabase Realtime channels with immediate local optimistic cache updates.

---

## 2. Automated Backups & Point-in-Time Recovery (PITR)

### 2.1 Supabase Cloud Automated Backups
Supabase manages automated physical and logical backups on the PostgreSQL infrastructure:
- **Daily Automated Backups**: Scheduled daily and retained according to the active tier (7 to 30 days retention).
- **Point-in-Time Recovery (PITR)**: Allows the database to be rolled back to any specific second (granularity up to 1 second) within the retention window.

### 2.2 Restoring from Supabase Dashboard
1. Navigate to the **Supabase Dashboard** -> **Database** -> **Backups**.
2. Select **Point in Time** or choose a scheduled **Daily Backup**.
3. Pick the target timestamp prior to the incident and initiate the restore.

---

## 3. Manual Backups (pg_dump CLI)

For festival admins performing offsite archives or milestone snapshots (e.g., pre-event, mid-day, post-event), standard `pg_dump` tools should be used.

### 3.1 Prerequisites
Ensure the PostgreSQL client tools (`pg_dump`, `pg_restore`, `psql`) are installed locally.

### 3.2 Full Database Binary Dump (Recommended)
This produces a compressed, custom-format archive (`.dump`) containing all schemas, tables, and data:

```bash
# Set your Supabase Database Password
export PGPASSWORD="<YOUR_SUPABASE_DB_PASSWORD>"

# Run pg_dump in Custom compressed format (-F c) with blobs (-b) and verbose logs (-v)
pg_dump -h db.vsoeijxwqqiilhiwsgdf.supabase.co \
        -p 5432 \
        -U postgres \
        -d postgres \
        -F c -b -v \
        -f "cognizium_26_backup_$(date +%Y%m%d_%H%M%S).dump"
```

### 3.3 Plain SQL Dump (Human-Readable)
To inspect raw SQL statements or quickly re-run individual table insertions:

```bash
pg_dump -h db.vsoeijxwqqiilhiwsgdf.supabase.co \
        -p 5432 \
        -U postgres \
        -d postgres \
        --no-owner --no-privileges \
        -f "cognizium_26_backup_$(date +%Y%m%d_%H%M%S).sql"
```

### 3.4 Table-Specific Snapshots
To back up only critical tournament tables:

```bash
pg_dump -h db.vsoeijxwqqiilhiwsgdf.supabase.co \
        -p 5432 \
        -U postgres \
        -d postgres \
        -t events \
        -t event_candidates \
        -t candidates \
        -t event_judges \
        -t system_settings \
        -F c -b -v \
        -f "cognizium_26_core_tables_$(date +%Y%m%d_%H%M%S).dump"
```

---

## 4. Disaster Recovery & Restoration Procedures

### 4.1 Restoring a Binary Dump (`.dump`)
To restore a `.dump` file into a fresh or recovered database:

```bash
export PGPASSWORD="<YOUR_SUPABASE_DB_PASSWORD>"

# Restore custom format dump using pg_restore
pg_restore -h db.vsoeijxwqqiilhiwsgdf.supabase.co \
           -p 5432 \
           -U postgres \
           -d postgres \
           --clean --if-exists --no-owner --no-privileges \
           -v "cognizium_26_backup_YYYYMMDD_HHMMSS.dump"
```

### 4.2 Restoring a Plain SQL Dump (`.sql`)
```bash
export PGPASSWORD="<YOUR_SUPABASE_DB_PASSWORD>"

psql -h db.vsoeijxwqqiilhiwsgdf.supabase.co \
     -p 5432 \
     -U postgres \
     -d postgres \
     -f "cognizium_26_backup_YYYYMMDD_HHMMSS.sql"
```

---

## 5. Client-Side Admin Snapshots (No CLI Required)

For tournament coordinators on-site without terminal access, the Cognizium Admin Console provides built-in instant data exports:

1. Log in as **Admin** at `/admin`.
2. Open the **Exports & Reports Panel** (`ExportsPanel.tsx`).
3. Export live data instantly in:
   - **Full JSON Snapshot**: Complete object graph of all events, scores, candidate registrations, and published standings.
   - **CSV Tables**: Individual CSV spreadsheets for Score Breakdown, Candidate Roster, Team Points, and Stage Schedules.
   - **PDF Master Reports**: Formatted result sheets and overall leaderboards for paper records.

---

## 6. Server Action Error Handling Standards

All new server actions and backend mutations must adhere to this standard contract:

```typescript
export async function exampleMutationAction(
  payload: any
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    // 1. Strict Role Authorization
    await assertRole(["admin"]);

    // 2. Perform Database Operations
    const adminSupabase = getAdminClient();
    const { data, error } = await adminSupabase
      .from("events")
      .update(payload)
      .eq("id", payload.id)
      .select()
      .single();

    if (error) {
      console.error("[exampleMutationAction DB Error]:", error);
      return { success: false, error: error.message };
    }

    // 3. Cache & Route Invalidation
    revalidatePath("/admin");

    return { success: true, data };
  } catch (err: any) {
    console.error("[exampleMutationAction Unhandled Exception]:", err);
    return {
      success: false,
      error: err?.message || "An unexpected server error occurred.",
    };
  }
}
```

---

## 7. Emergency Incident Response Protocol

| Severity | Situation | Immediate Action |
| :--- | :--- | :--- |
| **P1 - Outage** | Database connectivity completely lost | 1. Enable read-only static snapshot view.<br>2. Check Supabase Status.<br>3. Verify connection pooler / switch to direct port 5432.<br>4. Trigger PITR recovery if database corruption occurred. |
| **P2 - Degraded** | Real-time broadcast disconnects | Client components automatically fall back to direct HTTP polling every 10s. Reload browser to re-establish WebSocket mesh. |
| **P3 - Misconfiguration** | Unintentional bulk deletion of marks/rosters | 1. Use the Admin Export JSON snapshot to re-hydrate registrations.<br>2. Query `system_settings` audit trail.<br>3. Restore `event_candidates` table from latest daily backup. |
