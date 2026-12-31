# Implementation Summary: Copilot Workflow Assets under `.github/`

## Files changed

- Moved the six pipeline scripts from `ai-pipeline/scripts/` to `.github/scripts/`,
  including the PowerShell gate.
- Moved `ai-pipeline/tests/pipeline.test.mjs` to `.github/tests/pipeline.test.mjs` and
  updated its fixture paths and guide reference.
- Moved the ten reusable templates to `.github/templates/`.
- Moved lifecycle source documents, the E2E guide, and pipeline overview to
  `.github/docs/`.
- Updated root `package.json` scripts to call `.github/scripts/`; `npm test` now
  explicitly targets `.github/tests/`.
- Updated build manifest paths/output, the PowerShell gate paths, Copilot agent and
  prompt references, repository instructions, root README, workflow documentation,
  generated-docs guidance, and evidence guidance.
- Added `ai-pipeline/README.md` to describe the retained run-output/evidence boundary.
- Added `.github/scripts/New-SdlcRun.ps1` for collision-safe run-directory setup and
  `.github/scripts/Invoke-SdlcRelease.ps1` for explicit-file commits and separately
  confirmed branch/PR actions with approval/outcome activity logging and PR read-back
  verification, plus a read-only PR/CI status action.
- Updated `.github/scripts/build.mjs` and its tests to require and expose the new
  PowerShell helpers; expanded the E2E guide, architecture, and pipeline overview to
  document their operation and approval gates. The guide uses one `Final` gate for
  build, tests, and document validation, and the release helper for PR status/CI
  read-back rather than separate GitHub CLI status commands.
- Kept `ai-pipeline/generatedDocs/` and `ai-pipeline/evidence/` in place. No application
  code or external integration state was changed.

## Requirement and task traceability

- **FR-1, AC-1, AC-7 / T1:** Workflow scripts, tests, templates, and lifecycle/setup
  docs now live under `.github/`; the retained `ai-pipeline/` README describes output
  and evidence locations.
- **FR-2, AC-6 / T1-T2:** Run documents and evidence remain under their existing
  run-scoped paths.
- **FR-3, AC-2, AC-3 / T2-T3:** Root npm command names remain unchanged; package,
  Copilot, test, gate, and documentation references use the new implementation paths.
- **FR-4, AC-4 / T2, T4:** Manifest, evidence, activity, and document-validator tests
  remain in the migrated test suite; manifest output is now `.github/dist/`.
- **FR-5, AC-7 / T3:** README, E2E guide, Copilot instructions, and evidence/generated
  output guidance describe the new layout.
- **FR-6 / T1-T4:** No application feature behavior, lifecycle gate, or external
  publication policy was changed.
- **Follow-up user request:** Run creation, local gates, and release commands are
  parameterized in PowerShell helpers; the guide describes execution for both the full
  orchestrator and individual stages, including each human approval boundary.

## Verification

| Command/check | Result |
| --- | --- |
| `npm run verify` | Exit 0. Build emitted the 8-stage manifest; all 13 tests passed. |
| `Invoke-SdlcGate.ps1 -Gate Final -RunId copilot-layout-migration-2026-12-29` | Exit 0. Build emitted the 8-stage manifest, all 13 tests passed, and all 10 run documents validated; the gate recorded check and artifact activity. |
| PowerShell `Parser::ParseFile` for `New-SdlcRun.ps1`, `Invoke-SdlcRelease.ps1`, and `Invoke-SdlcGate.ps1` | Exit 0. All three scripts parsed without executing branch or publication actions. |
| `Invoke-SdlcGate.ps1 -Gate Final -RunId copilot-layout-migration-2026-12-29 -WhatIf` | Exit 0. Previewed the combined gate and wrote no activity event. |
| `Invoke-SdlcRelease.ps1 -Action PullRequestStatus -RunId copilot-layout-migration-2026-12-29 -WhatIf` | Exit 0. Previewed the current branch status lookup without contacting GitHub or writing activity. |
| `New-SdlcRun.ps1` create and `-Continue` checks using a temporary test run ID | Passed; both expected directories were created and then the temporary directories were removed. |
| Release-helper `-WhatIf`, rejected-path checks, and isolated commit exercise | Passed; preview did not stage files, traversal/raw evidence paths were rejected, and a disposable Git repo confirmed explicit-only staging, trailer insertion, clean status, and approval/outcome events. |
| `git diff --check` | Exit 0. No whitespace errors at the last check. |
| `npm run validate:docs -- ai-pipeline/generatedDocs/runs/copilot-layout-migration-2026-12-29` | Exit 0. All 10 required run documents passed after the run-summary updates. |

## Deviations and known limitations

- The user directed direct implementation without the remaining formal planning flow.
  Requirements, architecture, and design review had already been approved; the
  follow-up tooling stays local and preserves the existing human approval boundaries.
- No commit was made in the workspace. The commit helper was exercised only in a
  disposable local Git repository; branch push, PR creation, and PR-body update remain
  unexecuted and require future explicit approval.
- The PR status action was not run against GitHub; doing so requires a live authenticated
  repository/PR. Its helper was syntax-checked, and its `pull-request-ci` activity ID is
  covered by the workflow test.
- This task did not publish external Jira/Confluence pages. Their states are recorded
  as not configured in `documentation-links.md`.
- A pre-existing generated manifest remains under ignored `ai-pipeline/dist/` and was
  left untouched. New builds write to `.github/dist/`, which is ignored by the existing
  `**/dist/` rule.
- No dependencies were installed and no external Jira, Confluence, GitHub, branch, or
  publication operation was performed.
