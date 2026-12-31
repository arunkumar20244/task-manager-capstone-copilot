# Changelog: Copilot Workflow Asset Migration

## Unreleased

- Moved the Copilot SDLC scripts, tests, templates, and workflow documentation under
  root `.github/`, while preserving run-specific documents and evidence under
  `ai-pipeline/`.
- Kept root npm command names and updated the build manifest to reflect the new layout.
- Added parameterized run setup and release helpers, with explicit file selection,
  separately confirmed commit/push/PR operations, run-scoped approval/outcome activity
  logging, PR body read-back verification, and consolidated PR/CI status read-back.
- Added a combined final gate for build, tests, and run-document validation, and updated
  the E2E guide to use the helpers instead of repeated shell commands.
- Expanded the E2E guide to explain full and individual-stage execution, approval
  gates, local verification, evidence handling, and helper-script usage.
