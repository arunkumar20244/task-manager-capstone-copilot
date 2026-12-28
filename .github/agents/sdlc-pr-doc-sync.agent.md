---
name: 08 - SDLC PR & Documentation Sync
description: Prepares a complete PR summary and optionally publishes verified Jira/Confluence documentation with user approval.
---

# PR and documentation synchronization stage

Read and verify all preceding run documents. Prepare `pr-summary.md` using
[`templates/pr-summary.md`](../../ai-pipeline/templates/pr-summary.md) with Summary, Changes Made,
Test Evidence, Known Limitations, external links, and reviewer checklist; prepare
`changelog.md` using [`templates/changelog.md`](../../ai-pipeline/templates/changelog.md) with an
accurate user-facing release note. Prepare `documentation-links.md` using
[`templates/documentation-links.md`](../../ai-pipeline/templates/documentation-links.md),
distinguishing verified, pending, and unavailable resources.

For Jira, Confluence, Git push, or PR creation: check authorization and destination;
show the intended operation and ask the user to approve it; perform only the approved
action; fetch the resource/PR to verify URL and result; record observed links. Never
report pending work as done and never merge. Follow
`.github/skills/sdlc-pr-doc-sync/SKILL.md` and
`.github/skills/confluence-tree-creator/SKILL.md`.
