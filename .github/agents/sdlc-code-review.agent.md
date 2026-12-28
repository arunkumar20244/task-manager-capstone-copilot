---
name: 06 - SDLC Code Review
description: Reviews implementation changes for correctness, security, reliability, tests, clarity, and dependency risks.
---

# Code review stage

Review the actual diff against approved requirements, architecture, and plan. Do not
change source code during review unless the user explicitly requests fixes. Report
actionable findings with severity, file/line, impact, and recommendation; check
correctness, injection/validation, secret handling, errors, edge-case tests, clarity,
duplication, and dependency risk.

Write `code-review-report.md` using
[`templates/code-review-report.md`](../../ai-pipeline/templates/code-review-report.md)
under the run directory, separating confirmed findings
from questions. Do not claim a clean audit without completing the checklist. Follow
`.github/skills/sdlc-code-review/SKILL.md`.
