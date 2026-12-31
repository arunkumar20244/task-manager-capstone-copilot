# Architecture: Copilot-Driven Automated Documentation Sync

## Context

The deliverable is a local-first GitHub Copilot workflow, not a long-running service.
Copilot Chat executes focused, approval-gated stages using checked-in Markdown
configuration. Small Node.js utilities validate the configuration, build an inventory,
record run activity, and preserve tamper-evident evidence metadata. Optional Atlassian
MCP and GitHub CLI connect approved outputs to external project systems.

Application/feature code is developed under root `src/`. Copilot pipeline utilities,
tests, templates, and lifecycle documentation live under root `.github/` alongside the
standard Copilot discovery assets. Per-run documentation and evidence remain under
`ai-pipeline/`.

## Components and responsibilities

```mermaid
flowchart LR
    S[User story / Jira issue] --> O[Copilot SDLC Orchestrator]
    O --> A[Stage agents, skills, and prompts]
    A --> D[Run-scoped Markdown artifacts]
    D --> V[Build and document validator]
    A --> T[Target project code and tests]
    T --> V
    D --> E[Evidence manifest / SHA-256]
    O --> L[Run-scoped activity events]
    V --> L
    A -->|Approved, optional| J[Jira and Confluence MCP]
    A -->|Approved, optional| G[Git / GitHub CLI pull request]
    J -->|Fetch and verify| D
    G -->|CI / PR URL| D
    V --> H[Human review and merge]
```

| Component | Responsibility |
| --- | --- |
| `.github/agents/` | Eight focused stages plus a coordinator, kept at repository root for Copilot discovery. |
| `.github/skills/` | Reusable, detailed stage procedures and evidence/confluence guidance, kept at the root for Copilot discovery. |
| `.github/instructions/` | Repository-wide quality, path, and safety constraints for Copilot. |
| `.github/prompts/` | Consistent user-invokable run, stage, verify, and release prompts. |
| `.github/hooks/` | Optional lightweight workflow-start guidance; no hidden publication or approval side effects. |
| `src/` | Application code for the capstone or selected user story; kept separate from pipeline tooling. |
| `ai-pipeline/generatedDocs/runs/<run-id>/` | Isolated Markdown deliverables and truthful external-link record for a single story. |
| `.github/scripts/build.mjs` | Checks required Copilot configuration and pipeline assets; writes a deterministic manifest under ignored `.github/dist/`. |
| `.github/scripts/validate-docs.mjs` | Checks for all ten nonempty phase, PR, and link deliverables in the selected run directory. |
| `.github/scripts/capture-evidence.mjs` | Records SHA-256 and metadata for explicitly selected repository files; does not copy contents. |
| `.github/scripts/activity-log.mjs` | Records phase, approval, check, and artifact-reference events as separate run-local JSON metadata files. |
| `.github/scripts/stage-gate.mjs` | Wraps individual-stage start/completion/rejection activity logging and fingerprints required stage outputs after explicit approval. |
| `.github/scripts/New-SdlcRun.ps1` | Creates or resumes the run-scoped generated-document and evidence directories without overwriting another run. |
| `.github/scripts/Invoke-SdlcGate.ps1` | Runs local setup, verification, document-validation, combined final-validation, and evidence-capture gates with activity logging. |
| `.github/scripts/Invoke-SdlcRelease.ps1` | Stages only explicitly selected files, and provides separately confirmed commit, push, PR-create, PR-status/CI-read, and PR-body-update actions with approval/outcome activity logging and read-back verification. |
| `.github/tests/` | Built-in Node test runner coverage without third-party dependencies. |
| `.github/templates/` | Reusable stage, changelog, PR, and external-link document templates. |
| `.github/docs/` | Lifecycle source documents, the pipeline overview, and end-to-end setup/execution guide. |
| `.vscode/mcp.json` | Optional root-level VS Code Atlassian MCP connection configuration. |
| `ai-pipeline/README.md` | Explains retained generated-run and evidence locations. |
| Atlassian MCP | Optional user-authorized issue/page reads and approved create/update actions. |
| GitHub CLI (`gh`) | Uses the developer's existing GitHub authentication for explicitly approved PR actions. |

## Data and control flow

1. The orchestrator establishes a unique run ID, story source, constraints, and real
   external issue IDs; unresolved questions pause stage 1.
2. Stages 1–4 generate requirements, architecture, design review, and implementation
   plan in dependency order. The human approves each output before progression.
3. Stage 5 changes application code, tests, and directly related docs from the approved
   plan; it does not mutate external systems.
4. Stages 6–7 review the actual diff and execute actual validation commands. Failed
   checks remain failed in the output.
5. Stage 8 prepares PR and page content, requests approval before every external write,
   reads back resources to verify them, and records the resulting URLs.
6. A reviewer approves/merges the pull request. A final record links code, test output,
   docs, evidence, and external pages.
7. PowerShell helpers parameterize run setup, local quality gates, and release actions.
    Commit paths are explicit; push and PR actions require separate confirmation and
    record their outcomes in run-scoped activity metadata.

## Decisions and safeguards

- **Markdown as the interface:** readable and diffable in Git, usable without credentials.
- **Run isolation:** one directory per run prevents documents from independent stories
  from being mixed.
- **No backend or database:** the workflow is operated by Copilot and local scripts;
  external platforms remain authoritative for their own state.
- **Optional, least-privilege integrations:** no bundled secrets, assumed access, or
  automatic writes; prefer the approved Atlassian MCP authentication and the user's
  authenticated `gh` CLI.
- **Evidence stores hashes, not file payloads:** evidence can establish which artifacts
  were inspected without turning the evidence manifest into a secret archive.
- **Activity events are metadata-only:** phase/check status, timestamps, exit codes, and
  artifact hashes are recorded locally; prompts, tool payloads, and command output are
  excluded. Each event uses exclusive file creation so later events do not replace earlier ones.
- **Human gate before implementation and release:** architecture approval precedes code;
  external side effects and merge are user/reviewer-controlled.
- **Explicit unavailable-state reporting:** not configured, failed, pending, and verified
  are distinct states.

## Failure handling

Missing phase outputs or pipeline assets return a nonzero validation/build exit code.
An unavailable MCP server or `gh` CLI blocks the relevant integration stage only;
local artifact generation remains available and the limitation is documented. Invalid
evidence input is rejected before writing a manifest. A failed test blocks a passing
verification result. If an activity event cannot be safely persisted, the gate reports
failure instead of claiming the event or check was recorded.
