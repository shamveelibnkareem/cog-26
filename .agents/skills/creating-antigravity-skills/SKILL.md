---
name: creating-antigravity-skills
description: Creates predictable, high-quality Antigravity agent skills following core structural requirements, YAML frontmatter standards, and execution workflows. Use when the user requests a new skill, skill directory creation, or agent instruction packaging.
---

# Antigravity Skill Creator System

## When to use this skill
- When requested to create a new skill directory (`.agents/skills/<skill-name>/`).
- When defining YAML frontmatter and `SKILL.md` guidelines for an agent workflow.
- When packaging repeatable development tasks into structured agent skills.

## Core Structural Requirements
Every skill directory must adhere to the following hierarchy:
- `<skill-name>/`
  - `SKILL.md` (Required: Main logic and instructions)
  - `scripts/` (Optional: Helper scripts)
  - `examples/` (Optional: Reference implementations)
  - `resources/` (Optional: Templates or assets)

## YAML Frontmatter Standards
The `SKILL.md` must start with YAML frontmatter adhering to:
- **name**: Gerund form (e.g. `testing-code`, `managing-databases`, `creating-antigravity-skills`). Max 64 chars. Lowercase, numbers, and hyphens only.
- **description**: Written in **third person**. Must include specific triggers/keywords. Max 1024 chars.

## Writing Principles
- **Conciseness**: Focus strictly on unique skill logic; do not explain generic concepts.
- **Progressive Disclosure**: Keep `SKILL.md` under 500 lines. Use secondary file links if more detail is needed.
- **Forward Slashes**: Always use `/` for paths, never `\`.
- **Degrees of Freedom**:
  - **Bullet Points**: High-freedom heuristics.
  - **Code Blocks**: Medium-freedom templates.
  - **Specific Commands**: Low-freedom fragile operations.

## Workflow & Feedback Loops
1. **Checklists**: Include markdown checklists for state tracking.
2. **Validation Loops**: Follow Plan-Validate-Execute patterns.
3. **Error Handling**: Instructions for scripts should be black boxes — run `--help` if uncertain.
