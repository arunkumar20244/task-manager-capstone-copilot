# Architecture: Copilot-Driven Automated Documentation Sync

## Context

The deliverable is a local-first GitHub Copilot workflow, not a long-running service.
Copilot Chat executes focused, approval-gated stages using checked-in Markdown
configuration. Small Node.js utilities validate the configuration, build an inventory,
record run activity, and preserve tamper-evident evidence metadata. Optional Atlassian
MCP and GitHub CLI connect approved outputs to external project systems.

Application/feature code is developed under root `src/`. Pipeline utilities, document
templates, and per-run documentation live under `ai-pipeline/`. Root `.github/` retains
the conventional Copilot discovery points and links its agents to detailed assets in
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
| `.github/agents/` | Eight focused stages plus a coordinator; kept at repository root for Copilot discovery, with implementation assets linked from `ai-pipeline/`. |
| `.github/skills/` | Reusable, detailed stage procedures and evidence/confluence guidance, kept at the root for Copilot discovery. |
| `.github/instructions/` | Repository-wide quality, path, and safety constraints for Copilot. |
| `.github/prompts/` | Consistent user-invokable run, stage, verify, and release prompts. |
| `.github/hooks/` | Optional lightweight workflow-start guidance; no hidden publication or approval side effects. |
| `src/` | Application code for the capstone or selected user story; kept separate from pipeline tooling. |
| `ai-pipeline/generatedDocs/runs/<run-id>/` | Isolated Markdown deliverables and truthful external-link record for a single story. |
| `ai-pipeline/scripts/build.mjs` | Checks required root Copilot configuration and pipeline assets; writes a deterministic manifest under `ai-pipeline/dist/`. |
| `ai-pipeline/scripts/validate-docs.mjs` | Checks for all ten nonempty phase, PR, and link deliverables. |
| `ai-pipeline/scripts/capture-evidence.mjs` | Records SHA-256 and metadata for explicitly selected repository files; does not copy contents. |
| `ai-pipeline/scripts/activity-log.mjs` | Records phase, approval, check, and artifact-reference events as separate run-local JSON metadata files. |
| `ai-pipeline/tests/` | Built-in Node test runner coverage without third-party dependencies. |
| `ai-pipeline/templates/` | Reusable stage, changelog, PR, and external-link document templates. |
| `.vscode/mcp.json` | Optional root-level VS Code Atlassian MCP connection configuration. |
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
