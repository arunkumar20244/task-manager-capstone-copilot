---
name: sdlc-release
description: Prepare PR and documentation synchronization after a fully reviewed and verified SDLC run.
agent: 08 - SDLC PR & Documentation Sync
---

Prepare the PR summary and verify all run deliverables, code-review findings, checks,
and links. Show the proposed external operations and wait for my explicit approval
before any Jira/Confluence write, branch push, or PR creation. Do not merge. Run ID:
${input:runId:completed ai-pipeline/generatedDocs/runs/<run-id>}
