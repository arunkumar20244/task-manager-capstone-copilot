# Requirements: Move Copilot Pipeline Assets into `.github/`

## Source and scope

- **Source:** User request in this session: “whatever code we have added to ai-pipeline,
  refactor same and move to fit in .github structure, as this solution is for copilot
  only”.
- **Scope clarification:** The user selected “Copilot implementation only”: move
  pipeline scripts, tests, templates, and configuration/documentation assets into an
  appropriate `.github/` structure. Keep generated run documents, run records, and
  evidence under `ai-pipeline/`.
- **Architecture override:** The user explicitly authorized replacing the existing
  approved placement requirement that kept pipeline implementation assets under
  `ai-pipeline/`.
- **Run ID:** `copilot-layout-migration-2026-12-29`

## Overview

Restructure this Copilot-only SDLC solution so its executable pipeline implementation,
tests, reusable templates, and supporting workflow documentation live beneath root
`.github/`, organized by purpose and discoverable alongside Copilot configuration.
Preserve the existing lifecycle behavior, root npm commands, CI verification, and
run-scoped artifact/evidence locations.

## Functional requirements

- **FR-1 — Place implementation under `.github/`:** Move pipeline scripts, tests,
  templates, lifecycle design documentation, and setup/execution guidance from
  `ai-pipeline/` into a clear `.github/` subdirectory structure. Keep existing
  Copilot-discovery assets in their standard root `.github/` locations.
- **FR-2 — Preserve run outputs:** Keep story-scoped generated documents under
  `ai-pipeline/generatedDocs/runs/<run-id>/` and evidence/run records under their
  existing `ai-pipeline/` locations. Do not mix or overwrite another run.
- **FR-3 — Preserve commands and behavior:** Keep root package scripts available with
  the same command names and semantics; update their implementation paths and any
  references affected by the move.
- **FR-4 — Preserve validation and evidence guarantees:** The build, document
  validation, evidence capture, and activity logging must retain their current
  validation, hashing, refusal, and non-overwrite behavior.
- **FR-5 — Update integrations and references:** Update internal links, agent/skill/
  prompt instructions, workflow commands, documentation, ignore rules, and tests so
  they consistently reference the new implementation locations and retained run paths.
- **FR-6 — Keep changes scoped:** Do not move application code from `src/`, remove
  Copilot capabilities, change lifecycle approval gates, or introduce external
  publication side effects.

## Non-functional requirements

- **NFR-1:** The project remains a local-first Copilot workflow with no application
  runtime service or new third-party npm dependency.
- **NFR-2:** Preserve Node.js 22+ support and cross-platform use.
- **NFR-3:** Keep secret and evidence safety intact; do not copy credentials, private
  payloads, or generated run contents into `.github/`.
- **NFR-4:** Keep configuration and docs understandable, with stable root npm entry
  points and reproducible verification.

## Acceptance criteria

1. Pipeline scripts, tests, templates, lifecycle documents, and setup guidance are
   located under root `.github/`; `ai-pipeline/` retains generated run documents and
   evidence/run data. (FR-1, FR-2; source: user request and scope clarification)
2. No live references to old implementation paths remain in package scripts, Copilot
   instructions, links, tests, or CI configuration. (FR-3, FR-5; source: user request)
3. Existing root npm command names still work and invoke the migrated implementation.
   (FR-3; source: user request)
4. Build and automated tests pass, including coverage of the migrated paths and prior
   validation/evidence behavior. (FR-4; source: user request)
5. Document validation continues to check the required files within a specified
   `ai-pipeline/generatedDocs/runs/<run-id>` and fails for missing/empty documents.
   (FR-2, FR-4; source: existing approved pipeline requirements)
6. Existing run artifacts and evidence are neither moved nor overwritten. (FR-2, NFR-3;
   source: user scope clarification and existing approved pipeline requirements)
7. Root README and the workflow guide accurately explain the `.github/` implementation
   layout and retained `ai-pipeline/` output locations. (FR-5; source: user request)

## Scope exclusions

- Moving `src/` application code or changing any application behavior.
- Moving or rewriting existing generated run deliverables or evidence.
- Changing the eight lifecycle stages, their human approval gates, or external
  Jira/Confluence/GitHub write policies.
- Adding or configuring credentials, tenant IDs, Jira/Confluence content, or a GitHub
  remote.
- Publishing a branch, creating a pull request, or merging.

## Assumptions and dependencies

- `.github/` can contain purpose-specific subdirectories for workflow scripts, tests,
  templates, and supporting docs; Copilot discovery assets remain in the standard
  directories already present there.
- Build output may be placed under `.github/` if it remains ignored and deterministic.
- Existing run/evidence content is user data and must be preserved unchanged.
- Root package scripts and CI are part of the compatibility surface.

## Open questions

- None. The migration boundary and authorization to supersede the prior placement
  requirement were confirmed by the user.

## Approval status

- **Migration boundary / architecture override:** Approved by the user on
  2026-12-29.
- **Requirements document:** Approved by the user (session approval) on 2026-12-29.
