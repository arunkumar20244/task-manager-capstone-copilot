# Implementation Plan: Copilot Workflow Assets under `.github/`

## Tasks and dependencies

| ID | Task | Requirements | Depends on | Likely paths | Acceptance checks | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Relocate pipeline implementation and reusable assets | FR-1, FR-2 | None | `ai-pipeline/scripts/` to `.github/scripts/`; `ai-pipeline/tests/` to `.github/tests/`; `ai-pipeline/templates/` to `.github/templates/`; `ai-pipeline/docs/` and `ai-pipeline/E2E GUIDE.md` to `.github/docs/`; `ai-pipeline/README.md` retained as output/evidence overview | Tracked scripts, tests, templates, lifecycle docs, and setup guide exist under `.github/`; generated run and evidence directories remain in place. | Moving a relative-path-sensitive file may break root discovery or imports. |
| T2 | Rewire root commands, manifest, and gates | FR-3, FR-4 | T1 | `package.json`; `.github/scripts/*.mjs`; `.github/scripts/Invoke-SdlcGate.ps1`; `.gitignore` only if needed | Existing npm command names still invoke the migrated scripts; `npm test` explicitly targets `.github/tests/`; manifest lands in ignored `.github/dist/`; evidence and activity files still land under `ai-pipeline/evidence/`. | A missed path could cause commands to fail or write to the wrong location. |
| T3 | Update Copilot and documentation references | FR-1, FR-5, FR-6 | T1 | `.github/agents/`; `.github/skills/`; `.github/prompts/`; `.github/instructions/`; `.github/copilot-instructions.md`; `.github/docs/`; `README.md`; `ai-pipeline/README.md`; `ai-pipeline/generatedDocs/README.md`; `ai-pipeline/evidence/README.md` | Internal links and instructions point to the new implementation/docs paths and retained run/evidence paths; no obsolete implementation path remains in checked-in sources. | Mixed relative and repository-root-relative links are easy to miss. |
| T4 | Adapt tests and verify the complete migration | FR-2 through FR-5, NFR-1 through NFR-4 | T2, T3 | `.github/tests/pipeline.test.mjs`; root package scripts; generated `ai-pipeline/` outputs (read-only verification) | Run `npm run build`, `npm test`, `npm run verify`, and the run-scoped doc validator; verify test execution, manifest paths, retained output/evidence paths, and no stale paths. | Existing tracked/generated user data must not be overwritten while validating. |

Tasks T2 and T3 both depend on completing T1. They touch overlapping documentation
references, so they should be implemented as one coordinated edit set rather than
parallelized. T4 requires both path migration and reference updates to be complete.

## Blocked tasks

- External Jira/Confluence writes, branch publication, pull request creation, and merge
  are out of scope and remain blocked unless separately requested and approved.
- No migration of existing run documents or evidence is planned; those files remain at
  their current locations.

## Approval status

- **Requirements:** Approved by the user on 2026-12-29.
- **Architecture:** Approved by the user on 2026-12-29.
- **Design review:** Approved by the user on 2026-12-29.
- **Implementation plan:** Formal plan review waived by the user, who directed direct
  implementation on 2026-12-29. Work remains bounded to the approved requirements and
  architecture.
