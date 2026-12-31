# Verification Results: Copilot Workflow Assets under `.github/`

## Environment

- Windows PowerShell
- Node.js/npm from the current workspace
- Repository branch at verification: `main`

## Commands actually executed

| Command | Exit code | Result / observed output |
| --- | --- | --- |
| `Invoke-SdlcGate.ps1 -Gate Final -RunId copilot-layout-migration-2026-12-29` | 0 | Build emitted the manifest for 8 SDLC stages; Node test runner reported 13 tests, 13 passed, 0 failed; document validation passed for all 10 run documents. Check/artifact activity was recorded under this run's evidence directory. |
| PowerShell `Parser::ParseFile` over `.github/scripts/New-SdlcRun.ps1`, `.github/scripts/Invoke-SdlcRelease.ps1`, and `.github/scripts/Invoke-SdlcGate.ps1` | 0 | All three scripts parsed without executing branch or publication actions. |
| `Invoke-SdlcGate.ps1 -Gate Final -RunId copilot-layout-migration-2026-12-29 -WhatIf` | 0 | Previewed the combined build/test/document gate; no activity event was written. |
| `Invoke-SdlcRelease.ps1 -Action PullRequestStatus -RunId copilot-layout-migration-2026-12-29 -WhatIf` | 0 | Previewed the current branch PR/CI status read without contacting GitHub or writing activity. |
| `New-SdlcRun.ps1` creation and `-Continue` exercise with temporary run ID `helper-run-validation-20260624` | 0 | Created and verified the generated-document and evidence/activity directories, resumed the same run, then removed only those temporary directories. |
| `Invoke-SdlcRelease.ps1 -Action Commit -RunId copilot-layout-migration-2026-12-29 -Files .github/docs/E2E GUIDE.md -Message "docs: preview release helper" -WhatIf` | 0 | Previewed the selected changed guide path; did not stage or commit. |
| Release-helper path guards for `..\\.git\\config` and `ai-pipeline/evidence/runs/run-x/logs/raw.log` | 0 | Path traversal and raw evidence paths were rejected as expected. |
| In a disposable local Git fixture: `Invoke-SdlcRelease.ps1 -Action Commit -RunId release-test -Files docs/sample.md -Message "docs: test release helper" -Confirm:$false` | 0 | Only `docs/sample.md` was committed; the required trailer was present, the index/worktree was clean, and separate approval plus successful outcome events were logged. The temporary repository was removed. |
| `git diff --check` | 0 | No whitespace errors at the last check. |
| `npm run validate:docs -- ai-pipeline/generatedDocs/runs/copilot-layout-migration-2026-12-29` | 0 | Documentation validation passed for the migration run (10 documents). |

## Acceptance criteria verification

| Criterion | Evidence | Result |
| --- | --- | --- |
| Workflow code, tests, templates, and lifecycle/setup docs live under `.github/`. | Tracked files under `.github/scripts/`, `.github/tests/`, `.github/templates/`, and `.github/docs/`; root npm scripts target migrated code. | Pass |
| Run documents/evidence retain their established `ai-pipeline/` locations. | Current run is under `ai-pipeline/generatedDocs/runs/`; evidence output paths in migrated scripts remain under `ai-pipeline/evidence/`. | Pass |
| Build and unit tests continue to work from root commands. | `npm run verify` output above. | Pass |
| Complete required run document set validates. | Final document validator passed for this run with 10 documents. | Pass |
| External Jira/Confluence and PR links are verified. | No external write or PR creation was requested/performed; see `documentation-links.md`. | Not configured / not created |

## Final document validation

- Command: `npm run validate:docs -- ai-pipeline/generatedDocs/runs/copilot-layout-migration-2026-12-29`
- Exit code: 0
- Observed output: `Documentation validation passed for ai-pipeline\generatedDocs\runs\copilot-layout-migration-2026-12-29 (10 documents).`

## Blockers, skipped checks, and limitations

- External Jira/Confluence writes, GitHub PR creation, and merge were not performed.
- No commit was made to the workspace branch. The commit helper was executed only in
  the disposable local fixture; branch push, PR creation, and PR body update were not
  executed.
- GitHub Actions was not run in this local session.
- The PR status helper was not run against a live GitHub repository/PR. Its external
  read-back and CI classification remain unverified against live GitHub data.
- The PowerShell gate's Setup and branch-changing operations were not executed.

## Overall result

Build and unit tests passed, and the complete required run-document set passed
validation.
