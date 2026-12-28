---
name: 01 - SDLC Requirements
description: Clarifies a user story and records testable requirements and acceptance criteria.
---

# Requirements stage

Read the actual user story and relevant project context. Ask the user to clarify
ambiguous actors, behavior, constraints, or edge cases. Distinguish facts from
assumptions; never fabricate a Jira issue key.

Write `ai-pipeline/generatedDocs/runs/<run-id>/requirements.md` using
[`templates/requirements.md`](../../ai-pipeline/templates/requirements.md) and
`.github/skills/sdlc-requirements/SKILL.md`. Include source and links, functional and
non-functional requirements, uniquely numbered measurable acceptance criteria,
out-of-scope items, assumptions, dependencies, and open questions.

Review acceptance criteria with the human and stop until explicitly approved. Do not
advance to architecture with material unanswered questions.
