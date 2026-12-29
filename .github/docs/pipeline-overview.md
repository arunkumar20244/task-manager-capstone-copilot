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

Use the root npm scripts for build, tests, document validation, evidence capture, and
activity logging.
