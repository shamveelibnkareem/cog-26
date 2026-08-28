---
name: troubleshooting-applications
description: Systematic diagnostic and bug-fixing workflow for debugging application runtime failures, test breakages, build errors, and unexpected behavior across any technology stack. Use when troubleshooting errors, debugging stack traces, fixing failing tests, or resolving runtime bugs.
---

# Troubleshooting Applications

## When to use this skill
- When debugging application runtime exceptions, crashes, or unhandled errors.
- When fixing failing unit, integration, or end-to-end tests.
- When resolving build timeouts, compilation errors, or dependency conflicts.
- When investigating unexpected behavior, logic bugs, or performance bottlenecks.

## Core Troubleshooting Workflow

```markdown
- [ ] 1. Capture Full Error Evidence (Fetch un-truncated logs, stack traces, and exit codes).
- [ ] 2. Reproduce the Issue (Create a minimal, reproducible test case or exact trigger command).
- [ ] 3. Isolate Upstream Root Cause (Trace back through log evidence; do not guess).
- [ ] 4. Formulate & Review Minimal Fix (Fix underlying contract violation, avoid symptom masking).
- [ ] 5. Verify Empirically (Run tests/build commands to prove the failure is cleanly fixed).
```

## Strict Diagnostic Rules

> [!IMPORTANT]
> **Rule 1: Inspect Logs First** — NEVER form a diagnostic hypothesis for a runtime failure or test breakage without reading the full, un-truncated error log and stack trace. Base every diagnosis strictly on empirical log evidence.

> [!WARNING]
> **Rule 2: No Symptom Patches** — NEVER resolve errors by masking symptoms, swallowing exceptions (`try { ... } catch {}`), returning dummy fallback values, commenting out broken assertions, or deleting failing unit tests. Always resolve the root cause.

> [!CAUTION]
> **Rule 3: Require Empirical Verification** — NEVER declare a bug fixed or a task resolved without running build/test commands and demonstrating clean runtime success.

---

## Systematic Diagnostic Phases

### Phase 1: Evidence Gathering & Log Extraction
- Execute diagnostic or test commands directly to observe actual exit codes and stdout/stderr.
- Extract complete stack traces including line numbers, nested exceptions (`caused by`), and environment variables.
- Locate authoritative source code files referenced in line numbers using file viewing tools.

### Phase 2: Root Cause Isolation
- **Trace Upstream Data**: If an API returns null or undefined data, trace upstream state providers instead of wrapping the call in silent null checks.
- **Differentiate Error Types**:
  - *Recoverable Faults*: API timeouts, network glitches, validation failures (check retries, error boundaries, input sanitization).
  - *State & Contract Violations*: Type Mismatches, Null Pointer Access, Missing Imports (verify function signatures and schemas).
  - *Build/Environment*: Missing dependencies, invalid config keys, wrong Node/Python version.

### Phase 3: Minimal Targeted Remediation
- Make the smallest code change that addresses the underlying defect.
- Maintain existing API contracts and ensure all call sites are updated if signatures change.
- Retain existing code formatting, docstrings, and unrelated comments.

### Phase 4: Runtime Verification
- Execute exact verification commands (e.g., `npm test`, `pytest`, `npm run build`).
- Ensure no secondary regressions or new warnings were introduced.

---

## Anti-Pattern Quick Reference

| Problematic Approach | Correct Remediation Procedure |
| --- | --- |
| *"Test failed, so I'll wrap it in `try/except`"* | Identify why contract failed. Fix upstream data or logic. |
| *"I'll fix line 40 based on what usually breaks"* | Read exact traceback first. Inspect source line and variables. |
| *"Command failed, but code looks fine — done!"* | Re-run command. Investigate shell exit codes until clean pass. |
| *"I'll comment out the failing test assertion"* | Fix underlying application logic so assertion passes naturally. |
