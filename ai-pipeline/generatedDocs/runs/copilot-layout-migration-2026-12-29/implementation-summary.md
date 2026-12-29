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

## Verification

| Command/check | Result |
| --- | --- |
| `npm run verify` | Exit 0. Build emitted the 8-stage manifest; all 10 tests passed. |
| `git diff --check HEAD` | Exit 0. No whitespace errors. |
| PowerShell parser check for `.github/scripts/Invoke-SdlcGate.ps1` | Exit 0. Syntax parsed without executing the gate. |
| Local Markdown link check across the root README, `.github/docs/`, and retained `ai-pipeline/` guidance | Passed; all checked local links resolved. |
| `npm run validate:docs -- ai-pipeline/generatedDocs/runs/copilot-layout-migration-2026-12-29` | Exit 0. All 10 required run documents passed validation. |

## Deviations and known limitations

- The user directed direct implementation without the remaining formal planning flow.
  Requirements, architecture, and design review had already been approved; the
  implementation stayed within that approved scope.
- This task did not create a PR or publish external Jira/Confluence pages. Their states
  are recorded as not created/not configured in `documentation-links.md`.
- A pre-existing generated manifest remains under ignored `ai-pipeline/dist/` and was
  left untouched. New builds write to `.github/dist/`, which is ignored by the existing
  `**/dist/` rule.
- No dependencies were installed and no external Jira, Confluence, GitHub, branch, or
  publication operation was performed.
