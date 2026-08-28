# Skill Creator & Project Code Standards

All skills created or modified in this workspace (`cognizium 26`) must strictly adhere to the **Antigravity Skill Creator System Instructions**.

## 1. Hierarchy & Structure
- Workspace skills root: `.agents/skills/<skill-name>/`
- Mandatory `SKILL.md` file with gerund name (`name: <gerund-name>`) and third-person `description`.
- Use `/` forward slashes for all file paths.

## 2. Writing & Execution Rules
- **Conciseness**: Keep instructions sharp and focused on unique logic.
- **Progressive Disclosure**: Keep `SKILL.md` under 500 lines.
- **Validation Loops**: Enforce Plan-Validate-Execute pattern for complex changes.
- **Degrees of Freedom**: Use bullet points for heuristics, code blocks for templates, and exact shell commands for low-freedom steps.
