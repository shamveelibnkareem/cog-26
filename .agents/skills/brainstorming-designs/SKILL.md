---
name: brainstorming-designs
description: Explores user intent, requirements, and system design through collaborative dialogue before implementation. Use when the user requests new features, building components, architecture changes, or asking to brainstorm ideas.
---

# Brainstorming Ideas Into Designs

## When to use this skill
- When starting any creative work, building new features, or adding complex functionality.
- When clarifying user intent, technical constraints, or architectural design options.
- Before writing code, scaffolding project files, or creating implementation plans.

## Workflow

```markdown
- [ ] 1. Classify task path (Spike vs Bounded vs Architectural) and announce out loud.
- [ ] 2. Explore project context (check existing code, docs, schemas, recent commits).
- [ ] 3. Ask clarifying questions one at a time (understand goals, constraints, edge cases).
- [ ] 4. Present design proposal or 2-3 trade-off approaches.
- [ ] 5. Wait for explicit human approval before any implementation work.
```

## Hard Gate Rule

> [!IMPORTANT]
> **Hard Approval Gate**: Do NOT invoke any implementation tools, write any code, scaffold any project files, or take implementation actions until you present your design intent to the user and receive explicit approval. The approval gate applies to every path.

## Classification Paths

Before your first question, classify the request and state it clearly (e.g., *"This looks bounded, so I'll present a short design here rather than writing a full spec doc"*):

1. **Spike**
   - **Scope**: Feasibility check ("can we...", "is it possible...", "quick prototype"). Output is an answer/recommendation, not production code.
   - **Action**: Present the question and investigation plan in 2-3 sentences. Get user nod, investigate as cheaply as possible. Report findings as a recommendation; label code as throwaway.
2. **Bounded**
   - **Scope**: Well-scoped change to existing codebase (new UI flag, small endpoint, one-file fix). Flow must already exist to read.
   - **Action**: Ask key clarifying questions, present short design in chat (approach, files touched, testing), and STOP until explicit approval.
3. **Architectural**
   - **Scope**: New projects, new subsystems, structural refactoring, breaking schema changes.
   - **Action**: Explore context, ask clarifying questions, propose 2-3 approaches with trade-offs, write sectioned design doc, and get user approval.

## Red Flags & Common Anti-Patterns

| Anti-Pattern Thought | Correct Procedure |
| --- | --- |
| *"This is too simple to need approval"* | Simple means a 2-sentence design in chat, but approval is still mandatory. |
| *"I'll start coding while they read the design"* | Never start early. Present design, stop turn, and wait for confirmation. |
| *"I know this framework, so it's bounded"* | Bounded refers to existing flows in this repo. New apps are architectural. |
| *"Complexity grew mid-task, but I'll finish anyway"* | Hidden complexity upgrades path from Bounded to Architectural. Stop and re-classify. |

## Resources & Output Formats
- For **Architectural** designs, save spec documents to: `docs/specs/YYYY-MM-DD-<topic>-design.md`.
