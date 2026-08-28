---
name: planning-implementations
description: Converts finalized feature specifications into bite-sized, test-driven implementation plans. Use when the user requests a step-by-step implementation plan, task breakdown, or roadmap before writing code.
---

# Planning Implementations

## When to use this skill
- When you have a finalized spec or design document for a multi-step task.
- Before making code changes or running modifying implementation commands.
- When breaking complex feature requests into bite-sized, testable execution steps.

## Workflow

```markdown
- [ ] 1. Announce: "I'm using the planning-implementations skill to create the implementation plan."
- [ ] 2. Perform Scope Check (suggest breaking multi-subsystem specs into sub-plans if needed).
- [ ] 3. Map File Structure & Boundaries (identify files created/modified and responsibilities).
- [ ] 4. Draft Bite-Sized Tasks (each task ends with an independently testable deliverable).
- [ ] 5. Write plan file to `docs/plans/YYYY-MM-DD-<feature-name>.md` and wait for user review.
```

## Task Design Principles

- **Single Responsibility**: Map out which files will be created or modified and their exact responsibilities before defining tasks.
- **Bite-Sized Action Steps**: Each sub-step should represent a 2-5 minute focused action:
  - Write failing unit test / spec step
  - Verify test failure
  - Implement minimal code to pass
  - Verify test pass
  - Commit step
- **Dry & YAGNI**: Focus strictly on specified requirements without over-engineering.
- **TDD First**: Every task must carry its own test verification cycle.

## Implementation Plan Document Header Template

When saving implementation plans, start every plan markdown file with this standard header:

```markdown
# [Feature Name] Implementation Plan

> **For agentic workers:** Execute this plan task-by-task. Each task ends with an independently testable deliverable and verification check.

## User Review Required
- [List any breaking changes, critical dependencies, or design decisions needing approval]

## Proposed File Changes
- `src/components/...` - [NEW / MODIFY / DELETE] Description of responsibility

## Task Breakdown

### Task 1: [Short Task Title]
- [ ] Step 1: Write unit test in `...`
- [ ] Step 2: Run test to confirm failure
- [ ] Step 3: Implement minimal code in `...`
- [ ] Step 4: Run test to confirm pass
- [ ] Step 5: Verify integration & commit
```

## Validation & Plan Verification
- Run static checks or linter commands on plan structure.
- Save plan to `docs/plans/YYYY-MM-DD-<feature-name>.md`.
- Present plan file link to user for review and approval before execution.
