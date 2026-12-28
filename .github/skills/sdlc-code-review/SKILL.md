---
name: sdlc-code-review
description: Review the actual implementation against requirements and a security/reliability checklist.
---

# Code review

Review diff and tests, not only summaries. Prioritize confirmed correctness and
security defects; cite file and line and explain impact/reproduction. Check authorization,
input validation, injection, secret exposure, errors, empty/missing data, edge tests,
readability, duplicate logic, dependency advisories, and documentation. Mark uncertain
items as questions, not findings. Write `code-review-report.md`; claim no issue only
after reviewing each area.
