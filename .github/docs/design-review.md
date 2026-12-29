# Design Review: Copilot-Driven Automated Documentation Sync

## Review scope

Pre-implementation review of `architecture.md`, the capstone task brief, and the
proposed integration/evidence boundaries.

## Findings and decisions

| ID | Severity | Finding | Decision |
| --- | --- | --- | --- |
| DR-1 | High | No customer story, Jira key, Confluence space, repository remote, or credentials were supplied; an automated publication demonstration would otherwise risk fabricating outcomes. | Preserve local-first operation. Integrations remain optional, require user approval, and are read back before reporting success. |
| DR-2 | High | Capturing evidence by copying arbitrary files could persist credentials, PII, or private work in a report directory. | Record path, byte count, timestamp, and digest only. Reject common secret filenames and files outside the repo; do not copy file contents. |
| DR-3 | Medium | Writing all stories to the same generated paths can mix concurrent/repeated pipeline runs. | Scope generated artifacts to a unique `ai-pipeline/generatedDocs/runs/<run-id>/` directory. |
| DR-4 | Medium | Natural-language agent instructions can accidentally imply that tests, Jira updates, or PRs succeeded when tools were unavailable. | Define explicit execution/verification gates; require actual outputs and clearly distinguish pending/unavailable states. |
| DR-5 | Low | A workflow that depends on Jira or Confluence cannot be reliably exercised in a new/local installation. | Keep integration optional and test deterministic core scripts using Node built-ins. |

## Accepted residual risks

- Atlassian MCP transport and authentication can change; check the official current
  endpoint and tenant policy during setup.
- Copilot features, organization policies, and available agent tools differ across
  clients. The repository cannot grant licenses or permissions.
- Hashing proves artifact identity only; it does not prove that a command was run
  correctly or that an external approval was genuine.
- Agent-produced architecture and review documents remain subject to human review.

## Approval gate

Architecture and design review are accepted for the workflow scope described in
`requirements.md`. The workflow must still ask the operator to approve story-specific
requirements and design before changing a target application.
