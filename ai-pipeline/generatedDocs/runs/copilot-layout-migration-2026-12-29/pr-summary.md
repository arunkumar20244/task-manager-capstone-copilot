# PR Summary: Copilot Workflow Asset Migration

## Summary

Reorganized the Copilot-only SDLC implementation into the root `.github/` structure,
alongside Copilot discovery assets. Preserved run outputs and evidence under
`ai-pipeline/` and retained the existing root npm command names.

## Changes Made

- `.github/scripts/`: pipeline build, document validation, evidence/activity logging,
  and PowerShell gate.
- `.github/tests/`: moved pipeline tests and updated them for the new asset paths.
- `.github/templates/`: moved reusable lifecycle and release templates.
- `.github/docs/`: lifecycle documents, overview, and end-to-end guide.
- Root README, npm scripts, agents, prompts, instructions, and run/evidence guidance:
  updated for the migrated layout.
- `ai-pipeline/`: retained generated run documents and evidence; added an overview of
  this retained boundary.

## Test Evidence

- `npm run verify` — exit 0; build succeeded and all 10 automated tests passed.
- `.github/scripts/Invoke-SdlcGate.ps1` PowerShell syntax parse — exit 0.
- Local Markdown link check — all links resolved across 15 checked files.
- `git diff --check HEAD` — exit 0.
- Run document validation result: see the final recorded output in
  `verify-results.md`; do not infer success from the test suite.

## Known Limitations

- No GitHub pull request, Jira update, or Confluence page was created. The user
  requested pushing changes directly to `main`.
- GitHub Actions and the PowerShell gate's branch-changing Setup operation were not run
  locally.
- Human review/approval of the implementation and this summary remains pending.

## Jira and Confluence

- Jira issue: Not configured
- Confluence root/phase pages: Not configured

## Reviewer Checklist

- [x] Requirements and acceptance criteria documented
- [x] Architecture and design risks reviewed
- [x] Implementation reviewed against the migration scope
- [x] Build and tests passed
- [x] Run document validation passed
- [ ] Changelog and external-link statuses reviewed
- [ ] Reviewer approves the changes; merge is performed by a human
