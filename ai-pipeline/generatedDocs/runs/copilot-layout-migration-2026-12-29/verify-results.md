# Verification Results: Copilot Workflow Assets under `.github/`

## Environment

- Windows PowerShell
- Node.js/npm from the current workspace
- Repository branch at verification: `main`

## Commands actually executed

| Command | Exit code | Result / observed output |
| --- | --- | --- |
| `npm run verify` | 0 | Build emitted the manifest for 8 SDLC stages; Node test runner reported 10 tests, 10 passed, 0 failed. |
| PowerShell parser check for `.github/scripts/Invoke-SdlcGate.ps1` | 0 | Script parsed without executing the gate or making branch changes. |
| Local Markdown link check over root README, `.github/docs/`, retained `ai-pipeline/` guidance, and migration run documents | 0 | All local Markdown links resolved across 20 files. |
| `git diff --check HEAD` | 0 | No whitespace errors. |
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
- GitHub Actions was not run in this local session.
- The PowerShell gate was syntax-checked only; its Setup and external Git operations were
  not executed.

## Overall result

Build and unit tests passed, and the complete required run-document set passed
validation.
