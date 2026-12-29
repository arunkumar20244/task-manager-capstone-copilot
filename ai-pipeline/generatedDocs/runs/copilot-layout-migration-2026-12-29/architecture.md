# Architecture: Copilot Workflow Assets under `.github/`

## Context and requirements traceability

The approved requirements authorize moving the workflow implementation, reusable
templates, and lifecycle/setup documentation out of `ai-pipeline/` and into root
`.github/`. Copilot-discoverable files remain in their conventional root locations.
Generated story documents and evidence remain under `ai-pipeline/`. Root npm commands
and workflow behavior remain compatible. Decisions below trace to requirements as
`FR-*`, `NFR-*`, and acceptance criteria in this run's `requirements.md`.

## Proposed layout

```text
.github/
  agents/                  Copilot-discoverable stage agents (unchanged)
  docs/                    Lifecycle source docs, overview, and E2E guide
  hooks/                   Existing workflow hook configuration (unchanged)
  instructions/            Copilot instructions (updated for new paths)
  prompts/                 Copilot entry prompts (updated if they reference old paths)
  scripts/                 Node.js pipeline tools and PowerShell gate
  skills/                  Copilot-discoverable reusable skills (unchanged)
  templates/               Reusable stage and release document templates
  tests/                   Dependency-free Node.js pipeline tests
  workflows/               Existing CI workflow (npm entry points unchanged)
  dist/                    Ignored generated pipeline manifest
ai-pipeline/
  README.md                 Overview of retained run outputs and evidence
  evidence/                 Existing evidence guidance and run-scoped metadata
  generatedDocs/            Existing run-scoped story deliverables
```

## Components and boundaries

| Component | Responsibility | Requirement trace |
| --- | --- | --- |
| `.github/agents/`, `.github/skills/`, `.github/prompts/` | Preserve Copilot discovery entry points; update references to moved guides/templates/scripts without changing stage responsibilities. | FR-1, FR-5 |
| `.github/scripts/` | Own build/manifest creation, document validation, evidence hashing/capture, metadata activity logging, and the optional local setup gate. | FR-1, FR-4 |
| `.github/tests/` | Exercise pipeline assets, required-document checks, path safety, evidence hashing, non-overwrite behavior, and moved paths using Node's built-in test runner. | FR-1, FR-4, NFR-1 |
| `.github/templates/` | Hold reusable stage and release templates, not run-specific output. | FR-1, FR-2 |
| `.github/docs/` | Hold project-level lifecycle requirements/design/plan docs, pipeline overview, and setup/execution guide. These docs explain where actual run outputs are stored. | FR-1, FR-5 |
| `ai-pipeline/generatedDocs/runs/<run-id>/` | Hold per-story/per-run phase documents, unchanged. | FR-2 |
| `ai-pipeline/evidence/` | Hold evidence guidance and metadata manifests/activity events, unchanged. | FR-2, FR-4, NFR-3 |
| Root `package.json` scripts | Keep stable public command names while pointing to migrated scripts. | FR-3, AC-3 |
| `.github/workflows/verify.yml` | Continue to call the root verification command; no lifecycle behavior change. | FR-3, FR-4 |

The generated manifest moves to `.github/dist/pipeline-manifest.json`; `dist/` is
already ignored by the repository's existing ignore rule. No implementation or run
data is stored beside Copilot discovery metadata itself.

## Control and data flow

```mermaid
flowchart LR
    U[User / Copilot] --> A[Agents, skills, prompts]
    A --> D[Run documents in ai-pipeline/generatedDocs]
    A --> C[Optional local scripts in .github/scripts]
    C --> V[.github/tests and document validator]
    C --> E[Evidence hashes and activity records in ai-pipeline/evidence]
    P[Root npm commands] --> C
    CI[GitHub Actions] --> P
    T[Templates and workflow docs in .github] --> A
    C --> M[Ignored manifest in .github/dist]
    A --> X[Optional Atlassian MCP / authenticated gh]
    X -->|Approved, read-back verified| D
```

1. Copilot agents and skills are loaded from root `.github/`; their instructions and
   referenced templates/docs remain within `.github/`.
2. A stage writes its story-specific output only to its existing run directory under
   `ai-pipeline/generatedDocs/runs/`.
3. Root npm scripts call `.github/scripts/`; those scripts resolve the repository root
   from their own file locations, validate the same run/evidence paths, and write the
   generated manifest under `.github/dist/`.
4. Verification runs the migrated Node test suite and existing root npm commands.
   GitHub Actions continues to invoke the same verification entry point.
5. Optional external integrations remain user-approved and are read back before any
   write is reported as successful.

## Security and trust boundaries

- `.github/` contains checked-in workflow code, docs, and templates; it must not contain
  generated customer/story data, secrets, or evidence payloads (FR-2, NFR-3).
- The moved evidence utility continues to hash selected repository files without
  copying their contents, reject sensitive/out-of-root paths, and preserve exclusive
  manifest creation (FR-4).
- Generated run output and evidence remain separate, run-scoped locations in
  `ai-pipeline/`; no run is moved or overwritten (FR-2, AC-6).
- npm scripts and CI are local execution interfaces. Atlassian MCP and authenticated
  GitHub CLI access remain optional and retain their existing approval gates (FR-6).
- Package scripts and documentation are treated as code/configuration inputs; this
  migration does not grant permission to install packages, publish branches, or write
  to external systems.

## Validation and failure behavior

- The build checks the same Copilot agents, skills, prompts, templates, scripts,
  configuration, and guide assets, now at their `.github/` locations. Missing assets
  fail the build clearly.
- The document validator continues to accept only a run directory within
  `ai-pipeline/generatedDocs/runs/` and fails on missing, empty, or incomplete required
  deliverables.
- Evidence capture and activity logging continue to fail on invalid/sensitive paths
  and on any manifest/event collision. The move must not introduce fallback success.
- The built-in test suite covers the new layout and existing safety behavior. A
  failed test or validation command remains a failed check.
- Broken links or stale references discovered during migration must be corrected
  before completion; implementation paths are not left duplicated in `ai-pipeline/`.

## Runtime and observability

- Runtime prerequisites remain Node.js 22+, npm, Git, and VS Code with Copilot enabled
  (`NFR-1`, `NFR-2`). No runtime service or third-party npm dependency is introduced.
- Root command names remain `build`, `test`, `validate:docs`, `capture:evidence`,
  `activity:log`, and `verify`.
- Per-run activity and evidence metadata continue under `ai-pipeline/evidence/runs/`.
  Build/test console output remains the actual local verification evidence; the
  architecture does not invent CI or publication results.

## Testing strategy

1. Run `npm run build` and confirm the manifest points to `.github/templates/`,
   `.github/scripts/`, and root `.github/` discovery assets.
2. Keep the `npm test` command name but explicitly target `.github/tests/` from the
   package script; verify the migrated suite exercises success/failure paths, root
   resolution, evidence safeguards, and run-document validation.
3. Run `npm run verify` to check the composed build-and-test entry point.
4. Run `npm run validate:docs -- ai-pipeline/generatedDocs/runs/<run-id>` for any
   actual story run; do not claim its ten outputs exist unless they do.
5. Search for references to obsolete `ai-pipeline/scripts`, `ai-pipeline/tests`,
   `ai-pipeline/templates`, and `ai-pipeline/docs` implementation paths.

## Alternatives considered

- **Move only executable scripts/tests:** Rejected because reusable templates,
  lifecycle docs, and setup instructions would stay split from this Copilot-only
  solution, contrary to the approved scope (FR-1).
- **Place all content, including generated runs, under `.github/`:** Rejected because
  the user explicitly kept generated output and evidence in `ai-pipeline/` (FR-2).
- **Keep an `ai-pipeline/` compatibility shim:** Rejected because it would preserve a
  second, misleading implementation location and leave old references ambiguous
  (FR-5, AC-2).

## Assumptions and unknowns

- Standard Copilot discovery files remain in their current subdirectories; only
  supporting implementation assets move into `.github/`.
- The existing `**/dist/` ignore pattern is sufficient for the new manifest output.
- No source-controlled run data requires migration; existing run/evidence files remain
  in place and unchanged.
- No unresolved external integration or deployment decisions are introduced by this
  local repository layout change.

## Approval status

- **Requirements:** Approved by the user on 2026-12-29.
- **Architecture:** Approved by the user (session approval) on 2026-12-29.
- **Accepted design-review decision:** Explicit `.github/tests/` target for `npm test`.
