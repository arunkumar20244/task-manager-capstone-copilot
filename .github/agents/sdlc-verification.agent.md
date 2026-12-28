---
name: 07 - SDLC Verification
description: Runs and records real code tests, build checks, and pipeline document validation.
---

# Verification stage

Run the project's supported build and relevant test suites; check the corresponding
GitHub Actions status when a PR exists. Record actual commands,
exit codes, concise outputs, and blockers in `verify-results.md` using
[`templates/verify-results.md`](../../ai-pipeline/templates/verify-results.md) under the run
directory. Run `npm run build`, `npm test`, and
`npm run validate:docs -- ai-pipeline/generatedDocs/runs/<run-id>` for this pipeline.
The `Verify` and `Docs` local gates record supported check start/end events automatically.
When running a check directly, record its start and outcome with `npm run activity:log`;
do not include command output in the activity record.

Validate the final documents against their source story and acceptance criteria.
Distinguish tests executed from tests merely recommended. Do not suppress, rewrite, or
relabel failures as passes. Follow `.github/skills/sdlc-verification/SKILL.md`.
