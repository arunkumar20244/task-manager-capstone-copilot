# Copilot Agentic SDLC: Automated Documentation Sync

A runnable, human-reviewed GitHub Copilot workflow that carries a user story through
requirements, architecture, design review, planning, implementation, code review,
verification, and a documentation-ready pull request. Phase outputs link to Jira and
Confluence when those resources are configured; the workflow never invents external IDs
or claims a publication succeeded without verifying it.

## Start here

1. Follow [E2E GUIDE.md](ai-pipeline/E2E%20GUIDE.md) to configure VS Code, GitHub, and optional
   Atlassian Jira/Confluence access.
2. Open this folder in VS Code and start the **00 - SDLC Orchestrator** agent.
3. Provide a story (for example, the supplied capstone brief), its source, and any real
   Jira issue key. The orchestrator asks clarifying questions and waits for approvals at
   the documented human gates.
4. Put application code in [`src/`](src/). Run `npm ci`, `npm run verify`, and
   `npm run validate:docs -- ai-pipeline/generatedDocs/runs/<run-id>` when the
   workflow's output documents are ready.

## What is included

- Application code has its own `src/` directory.
- The separate [`ai-pipeline/`](ai-pipeline/) directory contains stage docs, scripts,
  tests, templates, evidence guidance, and per-run documentation.
- Root `.github/` contains Copilot-discoverable agents, skills, prompts, instructions,
  hooks, and CI configuration.
- Optional Atlassian MCP configuration is under `.vscode/`; GitHub operations use the
  authenticated `gh` CLI.

Read the capstone lifecycle deliverables in
[ai-pipeline/docs/](ai-pipeline/docs/), or start with the
[AI pipeline overview](ai-pipeline/README.md).

## Project layout

```text
src/                    Application development code
.github/agents/         Copilot-discoverable orchestrator and eight SDLC agents
.github/skills/         Reusable phase and Confluence procedures
.github/instructions/   Copilot quality, artifact, and security rules
.github/prompts/        Start, stage, verify, and release prompts
.github/hooks/          Optional prompt-start guidance hook
.vscode/mcp.json        Optional Atlassian MCP endpoint
ai-pipeline/docs/       Capstone requirements, architecture, and design deliverables
ai-pipeline/scripts/    Pipeline manifest, output validation, and evidence capture
ai-pipeline/tests/      Built-in Node.js tests for pipeline tooling
ai-pipeline/templates/  Standardized phase, changelog, and PR artifacts
ai-pipeline/generatedDocs/runs/ Story/run-scoped workflow output
ai-pipeline/evidence/   Evidence capture instructions and ignored digest manifests
```

## Prerequisites

- Visual Studio Code with GitHub Copilot Chat / Agent Mode enabled.
- Node.js 22 or newer and npm.
- Git and GitHub CLI (`gh`) authenticated for operations that create a pull request.
- Atlassian access and an approved MCP configuration only when publishing to Jira or
  Confluence. The workflow can be exercised without Atlassian credentials.

Never commit `.env`, tokens, customer data, or unredacted screenshots. See
[ai-pipeline/evidence/](ai-pipeline/evidence/README.md).
