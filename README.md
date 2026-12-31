# Copilot Agentic SDLC: Automated Documentation Sync

A runnable, human-reviewed GitHub Copilot workflow that carries a user story through
requirements, architecture, design review, planning, implementation, code review,
verification, and documentation-ready pull request preparation. Copilot configuration
and pipeline implementation live under root `.github/`; generated run outputs and
evidence remain under `ai-pipeline/`.

## Start here

1. Follow the [end-to-end guide](.github/docs/E2E%20GUIDE.md) to configure VS Code,
   GitHub, and optional Atlassian Jira/Confluence access.
2. Open this folder in VS Code and start the **00 - SDLC Orchestrator** agent.
3. Provide a story, its source, and any real Jira issue key. The orchestrator asks
   clarifying questions and waits for approvals at the documented human gates.
4. Put application code in [`src/`](src/). Run `npm ci`, `npm run verify`, and
   `npm run validate:docs -- ai-pipeline/generatedDocs/runs/<run-id>` when the
   workflow's output documents are ready.

## Project layout

```text
src/                    Application development code
.github/agents/         Copilot-discoverable orchestrator and eight SDLC agents
.github/skills/         Reusable stage and Confluence procedures
.github/instructions/   Copilot quality, artifact, and security rules
.github/prompts/        Start, stage, verify, and release prompts
.github/hooks/          Optional prompt-start guidance hook
.github/scripts/        Pipeline build, validation, evidence, and activity tools
.github/tests/          Dependency-free Node.js pipeline tests
.github/templates/      Reusable stage, changelog, and PR templates
.github/docs/           Lifecycle docs and end-to-end setup/execution guide
.github/workflows/      GitHub Actions verification
.github/dist/           Ignored generated pipeline manifest
.vscode/mcp.json        Optional Atlassian MCP endpoint
ai-pipeline/generatedDocs/runs/ Story/run-scoped workflow output
ai-pipeline/evidence/   Evidence guidance, hashes, and run-scoped activity logs
```

Root npm commands (`build`, `test`, `validate:docs`, `capture:evidence`, `activity:log`,
and `verify`) remain the supported local entry points. Optional Atlassian MCP
configuration is under `.vscode/`; GitHub operations use the authenticated `gh` CLI.

## Codemie-style structure mapping

The same workflow concerns are present, using Copilot's standard discovery locations
and keeping runtime records isolated by run:

| Codemie concept | This Copilot solution |
| --- | --- |
| Agents | [`.github/agents/`](.github/agents/) |
| Approvals | Approval decisions recorded as activity events under `ai-pipeline/evidence/runs/<run-id>/activity/` |
| Evidence | [`ai-pipeline/evidence/`](ai-pipeline/evidence/) |
| Hooks | [`.github/hooks/`](.github/hooks/) |
| Logs | Run-scoped activity events under `ai-pipeline/evidence/runs/<run-id>/activity/` |
| Scripts | [`.github/scripts/`](.github/scripts/) |
| Skills | [`.github/skills/`](.github/skills/) |
| Workflows | [`.github/workflows/`](.github/workflows/) |

Approvals and logs are records of a particular run, not reusable configuration, so
they stay alongside that run's evidence rather than being copied into another
top-level directory. The GitHub Actions verification workflow and Copilot prompt hook
are already included.

Never commit `.env`, tokens, customer data, or unredacted screenshots. See the
[evidence guidance](ai-pipeline/evidence/README.md).
