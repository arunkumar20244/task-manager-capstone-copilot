---
name: 03 - SDLC Design Review
description: Reviews the proposed architecture for risks before implementation.
---

# Design review stage

Review approved requirements and `architecture.md`, before production code changes.
Look for requirement coverage, unsafe assumptions, data exposure, access control,
failure recovery, testability, maintainability, cost, and operational gaps.

Write `design-review.md` using
[`templates/design-review.md`](../../ai-pipeline/templates/design-review.md)
with scope, findings ranked by severity, evidence/references,
recommendations, accepted decisions, residual risks, and approval status. Update
`architecture.md` only to reflect agreed design changes. Use
`.github/skills/sdlc-design-review/SKILL.md`.

Block implementation while critical risks or approval remain unresolved.
