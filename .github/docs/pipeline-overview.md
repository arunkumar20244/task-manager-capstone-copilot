# Copilot SDLC pipeline overview

The workflow is implemented for GitHub Copilot. Its discoverable configuration and
supporting assets are grouped under the repository's root `.github/` directory:

- [End-to-end setup and execution guide](./E2E%20GUIDE.md)
- [Lifecycle requirements](./requirements.md)
- [Architecture](./architecture.md)
- [Design review](./design-review.md)
- [Implementation plan](./impl-plan.md)
- [Stage and release templates](../templates/)
- [Pipeline scripts](../scripts/)
- [Pipeline tests](../tests/)

Story-specific deliverables remain isolated under
[`ai-pipeline/generatedDocs/`](../../ai-pipeline/generatedDocs/). Evidence guidance,
hash manifests, and activity records remain under
[`ai-pipeline/evidence/`](../../ai-pipeline/evidence/). Application code stays in the
root `src/` directory.

## Codemie-style organization

The repository provides the same functional areas as a Codemie-style layout, while
using paths recognized by GitHub Copilot and GitHub Actions:

| Area | Location |
| --- | --- |
| Agents | `.github/agents/` |
| Approvals | Activity events with `event: "approval"` in `ai-pipeline/evidence/runs/<run-id>/activity/` |
| Evidence | `ai-pipeline/evidence/` |
| Hooks | `.github/hooks/` |
| Logs | Run-scoped activity events in `ai-pipeline/evidence/runs/<run-id>/activity/` |
| Scripts | `.github/scripts/` |
| Skills | `.github/skills/` |
| Workflows | `.github/workflows/` |
| Story deliverables | `ai-pipeline/generatedDocs/runs/<run-id>/` |

Approval and activity records are run data, so they are deliberately stored beside
that run's evidence instead of in a shared approvals or logs directory. This prevents
cross-run mixing and avoids duplicating records.

Use the root npm scripts for build, tests, document validation, evidence capture, and
activity logging. For manually executed lifecycle phases,
`npm run stage:gate -- --run-id <run-id> --stage <stage> --action <start|complete>`
records phase/activity events and required artifact hashes; completion requires the
operator to add `--approval approved` after human review. It does not execute the
Copilot phase or replace approval. The parameterized PowerShell helpers in
`.github/scripts/` initialize a run, execute local gates, and separate commit, push,
PR creation, and PR body updates into individually confirmed operations.
