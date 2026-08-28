# Application Troubleshooting Checklist Template

Copy this checklist into your context or tracking notes when debugging complex, multi-step application failures:

```markdown
## Troubleshooting Log & State Tracking

### Bug Description & Symptoms
- [ ] Record reported error behavior or failing test name.
- [ ] Note environment details (OS, Runtime Version, Framework).

### Evidence Gathering
- [ ] Read full, un-truncated error log and stack trace.
- [ ] Identify failing file path, exact line number, and call stack.
- [ ] Inspect source code around failure point.

### Reproduction
- [ ] Replicate error with exact command or test suite run.
- [ ] Confirm error reproduces consistently.

### Root Cause Analysis
- [ ] Trace upstream data flow and state mutations leading to error.
- [ ] Differentiate between syntax/type error, logic error, or environment mismatch.
- [ ] Confirm root cause (avoid guessing).

### Fix & Verification
- [ ] Apply minimal targeted fix without altering API contracts.
- [ ] Run full test suite and build verification.
- [ ] Verify clean exit code 0 and no secondary regressions.
```
