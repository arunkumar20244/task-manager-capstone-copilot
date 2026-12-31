# End-to-End Setup & Execution Guide

This guide configures and exercises the supplied Copilot-driven SDLC pipeline from a
new clone through verified Markdown deliverables, with GitHub pull request creation
and Atlassian publication as optional, separately approved release actions.

## 1. Workflow boundaries and outputs

Each run belongs in `ai-pipeline/generatedDocs/runs/<run-id>/`. Application code is
developed separately in the root `src/` directory. The eight stages and their
deliverables are:

Copilot agents, skills, and prompts must remain discoverable under root `.github/` for
standard VS Code/GitHub Copilot behavior. Their instructions link to the pipeline
scripts, templates, tests, and workflow documents inside `.github/`. Generated
story-specific deliverables and evidence remain under `ai-pipeline/`.

| Stage | Copilot picker name | Agent file | Required output | Human decision |
| --- | --- | --- | --- | --- |
| 1. Requirements | `01 - SDLC Requirements` | `sdlc-requirements` | `requirements.md` | Clarify and approve acceptance criteria |
| 2. Architecture | `02 - SDLC Architecture` | `sdlc-architecture` | `architecture.md` | Approve design before implementation |
| 3. Design review | `03 - SDLC Design Review` | `sdlc-design-review` | `design-review.md` | Accept or resolve risks |
| 4. Implementation plan | `04 - SDLC Planning` | `sdlc-planning` | `impl-plan.md` | Approve scope and dependencies |
| 5. Implementation | `05 - SDLC Implementation` | `sdlc-implementation` | `implementation-summary.md` | Approve code changes |
| 6. Code review | `06 - SDLC Code Review` | `sdlc-code-review` | `code-review-report.md` | Resolve findings; approve readiness |
| 7. Verification | `07 - SDLC Verification` | `sdlc-verification` | `verify-results.md` | Confirm tests and document checks pass |
| 8. PR and documentation preparation | `08 - SDLC PR & Documentation Sync` | `sdlc-pr-doc-sync` | `changelog.md`, `pr-summary.md`, `documentation-links.md` | Review local content; separately approve any external writes, push, or PR |

The numeric prefixes make the agent picker sort the stages into lifecycle order.
The orchestrator is named `00 - SDLC Orchestrator` and coordinates the stages.

The supplied project brief is an example story input, not a Jira issue. Supply a real
issue key only when you have one. Never guess Jira keys, page IDs, PR URLs, approval
status, test results, or publication state. Mark unavailable systems `Not configured`
and retain the generated Markdown locally.

### Repository structure

Keep the same functional areas as the Codemie-style workflow, using the locations
recognized by GitHub Copilot and keeping run data isolated:

| Area | Copilot workflow location |
| --- | --- |
| Agents | `.github/agents/` |
| Approvals and activity logs | `ai-pipeline/evidence/runs/<run-id>/activity/` |
| Evidence manifests and sanitized run evidence | `ai-pipeline/evidence/runs/<run-id>/` |
| Hooks | `.github/hooks/` |
| Scripts | `.github/scripts/` |
| Skills | `.github/skills/` |
| Prompts | `.github/prompts/` |
| Templates, tests, and workflow documentation | `.github/templates/`, `.github/tests/`, and `.github/docs/` |
| GitHub Actions workflows | `.github/workflows/` |
| Story deliverables | `ai-pipeline/generatedDocs/runs/<run-id>/` |
| Application code | `src/` |

Copilot discovery assets stay in the repository-root `.github/` directory. Do not
create a parallel `copilot/` tree or put these assets under `ai-pipeline/`. Approval
decisions and activity are run data, so they are recorded with that run's evidence
instead of in shared approvals or logs folders. Activity records contain sanitized
metadata; they do not retain prompts, tool responses, or raw command output.

### Execute the complete local workflow

Jira and Confluence are optional. To run the full lifecycle without Jira, provide the
story as text or a readable file, use a unique run ID, and mark external links
`Not configured` in `documentation-links.md`. In Copilot Chat, select **00 - SDLC
Orchestrator** once and choose `.github/prompts/sdlc-start.prompt.md`. The orchestrator
runs the numbered stage procedures in order, pauses at required approval gates, and
continues in the same conversation after you approve:

1. Requirements, architecture, design review, and implementation plan.
2. Implementation, followed by inspection and approval of the actual code diff.
3. Code review and verification, fixing failures before declaring the run ready.
4. PR/documentation preparation; external Jira/Confluence writes, branch pushes, and
   PR creation each require separate approval and read-back verification.
5. Complete all ten run documents, then run final verification and document validation
   with one PowerShell gate:

   ```powershell
   $runId = "my-feature-2026-12-30"  # Use this run's existing ID
   & .\.github\scripts\Invoke-SdlcGate.ps1 -Gate Final -RunId $runId
   ```

You do not need to switch agents or reissue the start prompt between stages. At each
pause, review the presented artifact/findings and explicitly approve or request changes.
The orchestrator will not continue through an approval gate on silence. A failed check
or missing output blocks completion; a document-validation pass checks required files
and headings, not whether requirements are semantically satisfied.

## 2. Install prerequisites

1. Install Node.js 22+ (which includes npm), Git, and Visual Studio Code.
2. Install and sign in to GitHub Copilot Chat. Confirm Agent Mode and repository custom
   agents are enabled by the organization's VS Code policy.
3. Optional for creating PRs: install `gh` and authenticate. Installing software
   changes the machine, so follow your organization's approved installation method:

   ```powershell
   winget install --id GitHub.cli
   gh auth login
   gh auth status
   ```

   Select the GitHub host and sign-in method in the interactive login. Never paste a
   token into a command, prompt, or repository file. `gh auth status` confirms which
   host/account is authenticated; it does not prove access to a particular repository.

4. Optional for Jira and Confluence: obtain access to the correct Atlassian site,
   project, and Confluence space, and configure an Atlassian MCP server with the
   organization's approved authentication method. The bundled
   [`.vscode/mcp.json`](../../.vscode/mcp.json) declares the remote Atlassian MCP endpoint.
   Review VS Code's trust and authorization prompts before connecting.

The Atlassian server can prompt the user to authenticate in the browser. Do not put
personal access tokens in the workspace MCP JSON, prompts, chats, task text, evidence,
or commits. If company policy requires API-token environment variables, use a local,
untracked environment source and the approved secret manager.

## 3. Configure repository and integrations

### 3.1 Open and install

Open the repository root in VS Code. From a PowerShell terminal:

```powershell
npm ci
npm run verify
```

For the first clone with no lockfile yet, `npm install` creates it; commit the resulting
`package-lock.json`, then use `npm ci` for repeatable installs.

### 3.2 GitHub and feature branch

The PR workflow uses Git and the authenticated GitHub CLI (`gh`). Start in the
repository root. These commands inspect local configuration and GitHub access; do not
continue if the repository or account is not the intended one:

```powershell
git status --short
git branch --show-current
git remote -v
gh auth status
gh repo view --json nameWithOwner,defaultBranchRef
```

Confirm that `origin` points to the intended GitHub repository and that `gh repo view`
shows the expected owner/name and default branch. The account needs permission to push
branches and open pull requests. Branch protection, required reviews, and CI checks are
configured in repository settings, not by Copilot.

Create the feature branch **before editing** when starting from a clean checkout. This
repository's `.github/workflows/verify.yml` uses the `feat/**` push pattern and runs PR
checks for pull requests targeting `main`; confirm the repository's actual branch
policy if its default branch differs. Set a new run ID for each story. The parameterized
gate discovers no branch policy for you, so supply the repository's confirmed base
branch:

```powershell
$runId = "my-story-2026-12-28"  # Use a unique run ID
$baseBranch = "main"            # Replace if the repository uses another base branch
.\.github\scripts\Invoke-SdlcGate.ps1 `
  -Gate Setup -RunId $runId -BaseBranch $baseBranch
```

The setup gate requires an existing `origin`, a clean working tree, and a valid base
branch. It fetches `origin`, fast-forwards the base branch, and creates
`feat/<run-id>` only after PowerShell confirmation. Use `-WhatIf` to preview without
changing branches. If the intended feature branch is already current, it leaves it
unchanged; if local changes or a branch conflict are found, it stops without switching
branches. Preserve and locate those changes before retrying. Do not use this gate for a
new local project with no remote.

Only if this is a genuinely new local project with no GitHub repository, ask the owner
to choose the organization/account and private/public visibility. Initialize the local
repository, pass only reviewed file paths to the release helper, then create the new
remote with the approved visibility:

```powershell
git init -b main
$runId = "repository-bootstrap"
$release = ".\.github\scripts\Invoke-SdlcRelease.ps1"
$files = @("README.md", "package.json") # Replace with the exact reviewed file paths
& $release -Action Commit -RunId $runId -Files $files `
  -Message "Build Copilot agentic SDLC documentation workflow"
gh auth status
gh repo create OWNER/REPOSITORY --private --source . --remote origin --push
```

Replace the example paths with all reviewed files to publish; the helper accepts
explicit files, not directories. Use `--public` only after the owner explicitly approves
public visibility. `gh repo create ... --push` creates an external repository and
pushes data: obtain separate explicit approval before running it. Do not initialize a
second repository if the checkout already has a Git remote.
This bootstrap stays separate from the gate script because repository visibility,
staged file selection, commit, and remote creation each require explicit owner review.

### 3.3 Jira and Confluence (optional)

When using Atlassian MCP:

1. Enable and authorize the Atlassian server in VS Code's MCP/Chat interface.
2. Confirm the signed-in account can view and edit the target Jira project and
   Confluence space.
3. Provide the Atlassian site URL, actual Jira project key, and Confluence space key to
   the agent as non-secret run context. The sample remote MCP config uses browser-based
   authorization and does not consume those keys as environment variables. No `.env`
   file is required.
4. Verify the configured project and space by reading a known issue and page before
   authorizing any write operation.
5. In Copilot Chat, select **08 - SDLC PR & Documentation Sync** (or run the
   `confluence-tree-creator` skill) and give it the run ID, exact site and space,
   destination parent page if applicable, and the approved local Markdown files.
   Ask it to check for existing pages before proposing a create/update. Review the
   target, title, parent, and content, then explicitly approve each individual write.
   After each write, fetch the page again and verify its title, parent/space,
   non-empty content, expected text, and returned URL. Put only fetched, verified URLs
   in `documentation-links.md`. These are MCP actions in Copilot Chat, not shell
   commands; if MCP is unavailable or authorization fails, stop and mark the pages
   unavailable/pending instead of claiming publication.

The sample MCP file contains no credentials. Its endpoint and authentication behavior
can change: check the current Atlassian MCP setup instructions and your tenant's
security policy before use. If the endpoint shown there is not accepted by your VS
Code version, update the URL/transport to the official currently supported
configuration; do not work around tenant authentication. Without an authorized
Atlassian server, record external links as pending rather than reporting them as
published.

## 4. Start a run and gather requirements

Choose one of two run modes:

- **Full workflow (recommended):** Start **00 - SDLC Orchestrator** once. It executes
  stages 1–8 in order and waits at each approval gate. Approve or request changes in
  the same conversation.
- **Individual stage:** Start the numbered agent for one stage only. Follow the
  prerequisites and run card in section 5. Running one stage is not approval to start
  its dependent stage.

1. Prepare a readable story or user-provided requirements. A Jira issue is optional.
   The original supplied statement is
   `copilot-claude-cursor-capstone-project-stmt-v01.docx` (outside this repository).
2. Choose a unique run ID, such as `my-feature-2026-12-30`. Use only letters, digits,
   dots, underscores, and hyphens; do not reuse it for another story. Open a
   PowerShell terminal at the repository root and initialize its run directories:

   ```powershell
   $runId = "my-feature-2026-12-30"
   .\.github\scripts\New-SdlcRun.ps1 -RunId $runId
   ```

   This creates `generatedDocs/runs/<run-id>/` and
   `evidence/runs/<run-id>/activity/`. It refuses an existing run unless
   `-Continue` is supplied; use that only after confirming it belongs to the same
   story. `-WhatIf` previews the directory operation. It does not overwrite files or
   lock against concurrent writers.
3. Start the workflow using the client you have open:

   - **VS Code Copilot Chat:** choose **00 - SDLC Orchestrator** in the agent picker, then
     select `../prompts/sdlc-start.prompt.md` from the prompt picker. Fill in
     the story/source, run ID, and target context fields.
   - **GitHub Copilot CLI:** start `copilot` from the repository root, then enter
     `/agent` and select **00 - SDLC Orchestrator**. Send a normal prompt such as:
     `Run the complete human-reviewed SDLC workflow for this story: <story text or
     optional issue reference>. Use run ID documentation-sync-01. Ask necessary
     clarifying questions, then proceed through the stages in order, pausing only for
     required approvals. After I approve a gate, continue in this conversation. Do not
     perform external writes without separate approval.` Replace placeholders with
     actual values. A Jira ticket is not required. To use a document, attach or reference it with
     `@relative/path/to/story`; if the CLI does not offer a file picker, provide the
     readable repository-relative path in your prompt.

   Keep the orchestrator selected for the whole run. It may delegate a stage to its
   matching custom-agent subagent when supported. If delegation is unavailable, it
   follows that stage's agent instructions and skill itself, one stage at a time. The
   visible agent picker may remain on the orchestrator; no manual switch is needed.
   This is sequential agent orchestration in the Copilot conversation, not a separate
   durable workflow service. If the client ends the conversation or loses run context,
   resume the same run ID and ask the orchestrator to inspect the artifacts/activity
   and continue from the last completed, approved stage.

   `/sdlc-start` and `/sdlc-stage` are prompt-file names for clients that expose the
   repository prompt picker; they are **not Copilot CLI slash commands**. In the CLI,
   use `/agent` to select an agent, then describe the task in a regular prompt.

   The coordinator is `.github/agents/sdlc-orchestrator.agent.md`, a custom **agent**,
   not a skill. This repository intentionally has no
   `.github/skills/sdlc-orchestrator/SKILL.md`; therefore `Skill not found:
   sdlc-orchestrator` means the name was looked up as the wrong resource type, not that
   the orchestrator agent is missing. In the CLI, use `/agent` to browse agents, not
   `/skills` to invoke the coordinator. If it is absent from the agent list, confirm
   Copilot CLI is running in this trusted repository, check `/cwd` and `/env`, then
   restart the CLI from the repository root. `npm run build` also fails if the
   orchestrator agent file is missing.
4. Give the orchestrator the story/source, run ID, target repository/application,
   constraints, and any optional integrations in scope. Answer clarifying questions.
   Do not invent issue keys, project IDs, approvals, or URLs.
5. The first stage creates
   `ai-pipeline/generatedDocs/runs/<run-id>/requirements.md`. Check its source, scope,
   numbered functional/non-functional requirements, measurable acceptance criteria,
   exclusions, assumptions, and open questions. Explicitly approve or request changes.
   After approval the orchestrator advances to architecture; requirements approval is
   not approval for implementation.
6. Stage start/end, approval, check, and artifact metadata belongs in
   `ai-pipeline/evidence/runs/<run-id>/activity/`. Full orchestration records these
   events automatically as described in section 5.10. For individual stages, follow
   the logging commands in that section. Logs do not replace review of the artifacts.
7. Committing a requirements checkpoint is optional; the orchestrator does not commit
   files for you. If you choose to commit one, use the parameterized release helper.
   It refuses an already-staged index, stages only the explicit paths, displays the
   exact staged diff, and asks separately before staging and committing:

   ```powershell
   $runId = "documentation-sync-01"  # Replace with the actual run ID
   $release = ".\.github\scripts\Invoke-SdlcRelease.ps1"
   & $release -Action Commit -RunId $runId `
     -Files @("ai-pipeline/generatedDocs/runs/$runId/requirements.md") `
     -Message "docs: capture approved requirements"
   ```

   Repeat with the exact reviewed paths for later commits. Do not include secrets, raw
   evidence, or unrelated files. The helper permits only JSON manifests/activity
   metadata from the ignored evidence tree, and only when explicitly listed. If you
   decline the commit confirmation, the selected files remain staged for review; the
   helper never discards working-tree contents.

## 5. Execute stages individually

Use the playbook below to run one stage or resume an interrupted run. For each stage:

1. Confirm every prerequisite and approval in the dependency table.
2. In the Copilot agent picker or CLI `/agent`, select the numbered agent listed for
   that stage. Do not select the orchestrator for an isolated stage.
3. Replace `<run-id>` and other placeholders in the request example, then send it as a
   normal chat message. In the CLI, skills are optional supporting procedures, not
   slash commands that select an agent.
4. Inspect the required artifact and any code diff/check results. Ask for corrections
   or explicitly approve the stage before starting a dependent stage.
5. Record the stage and approval as described in section 5.10.

The alternative **full-workflow** mode is to select **00 - SDLC Orchestrator** and run
`.github/prompts/sdlc-start.prompt.md` once. It follows the same sequence below and
continues after each explicit approval; do not manually select stage agents during
that run.

### 5.1 Stage order and dependencies

For individual-stage runs, execute the **Start gate** before asking the stage agent to
work. After reviewing its output, execute the **Complete gate** only if you explicitly
approve it. Replace `$runId` with the PowerShell variable set in section 4. These
commands only record activity and fingerprint required outputs; they do not execute
Copilot or decide whether the content is good. In a full orchestrated run, the
orchestrator records these lifecycle events, so do not run the stage commands manually.

| # / Stage agent | Stage slug | Start gate (before agent) | Complete gate (after approval) | Additional local check |
| --- | --- | --- | --- | --- |
| 1. `01 - SDLC Requirements` | `requirements` | `npm run stage:gate -- --run-id $runId --stage requirements --action start` | `npm run stage:gate -- --run-id $runId --stage requirements --action complete --approval approved` | None |
| 2. `02 - SDLC Architecture` | `architecture` | `npm run stage:gate -- --run-id $runId --stage architecture --action start` | `npm run stage:gate -- --run-id $runId --stage architecture --action complete --approval approved` | None |
| 3. `03 - SDLC Design Review` | `design-review` | `npm run stage:gate -- --run-id $runId --stage design-review --action start` | `npm run stage:gate -- --run-id $runId --stage design-review --action complete --approval approved` | None |
| 4. `04 - SDLC Planning` | `planning` | `npm run stage:gate -- --run-id $runId --stage planning --action start` | `npm run stage:gate -- --run-id $runId --stage planning --action complete --approval approved` | None |
| 5. `05 - SDLC Implementation` | `implementation` | `npm run stage:gate -- --run-id $runId --stage implementation --action start` | `npm run stage:gate -- --run-id $runId --stage implementation --action complete --approval approved` | Review the source diff and relevant tests |
| 6. `06 - SDLC Code Review` | `code-review` | `npm run stage:gate -- --run-id $runId --stage code-review --action start` | `npm run stage:gate -- --run-id $runId --stage code-review --action complete --approval approved` | Fix or disposition findings before approval |
| 7. `07 - SDLC Verification` | `verification` | `npm run stage:gate -- --run-id $runId --stage verification --action start` | `npm run stage:gate -- --run-id $runId --stage verification --action complete --approval approved` | `.\.github\scripts\Invoke-SdlcGate.ps1 -Gate Verify -RunId $runId` |
| 8. `08 - SDLC PR & Documentation Sync` | `pr-doc-sync` | `npm run stage:gate -- --run-id $runId --stage pr-doc-sync --action start` | `npm run stage:gate -- --run-id $runId --stage pr-doc-sync --action complete --approval approved` | `.\.github\scripts\Invoke-SdlcGate.ps1 -Gate Docs -RunId $runId` after all ten docs exist |

For a rejected or blocked stage, do not run its Complete gate. Record the truthful
outcome instead:

```powershell
# The user rejected the artifact; the gate records approval=rejected and phase=blocked.
npm run stage:gate -- --run-id $runId --stage architecture --action rejected

# A prerequisite/check prevented the stage from completing.
npm run stage:gate -- --run-id $runId --stage verification --action blocked
```

All generated Markdown goes in
`ai-pipeline/generatedDocs/runs/<run-id>/`. Stage files and approval gates are also
listed at the start of this guide.

### 5.2 Stage 1 — Requirements

- **Select:** `01 - SDLC Requirements`.
- **Provide:** Story text or a readable source file, target project/repository, and
  known constraints. A Jira issue is optional.
- **Do:** Clarify actors, desired behavior, scope, errors, data, permissions,
  compatibility, and non-functional expectations. Answer questions that affect
  observable behavior or architecture before approving.
- **Output:** `requirements.md` with source, overview, numbered functional and
  non-functional requirements, measurable acceptance criteria, exclusions,
  assumptions/dependencies, and open questions.
- **Review/gate:** Check every criterion is testable and traces to the supplied story.
  Request corrections or explicitly approve. Do not advance with material questions
  unresolved.
- **Request:**

```text
Run only requirements for run <run-id>. Use this story/source: <story text or readable
file>. Ask me about material ambiguities, then write only
ai-pipeline/generatedDocs/runs/<run-id>/requirements.md. Do not invent Jira IDs.
Present the acceptance criteria and stop for my explicit approval. Do not perform
external writes.
```

### 5.3 Stage 2 — Architecture

- **Prerequisite:** `requirements.md` exists and its scope/acceptance criteria are
  approved.
- **Select/provide:** Select `02 - SDLC Architecture`; give the run ID and identify the
  approved requirements.
- **Output:** `architecture.md` with component responsibilities/boundaries,
  data/control flow, a Mermaid diagram, security/trust boundaries, validation,
  failure behavior, runtime assumptions, observability, testing, alternatives, and
  requirement traceability.
- **Review/gate:** Check decisions trace to requirements, unknowns are labeled, and
  the diagram matches the described behavior. Approve before design review.
- **Request:**

```text
Run only architecture for run <run-id>. Read the approved
ai-pipeline/generatedDocs/runs/<run-id>/requirements.md. Write only
ai-pipeline/generatedDocs/runs/<run-id>/architecture.md. Cover component boundaries,
data/control flow, security, failure behavior, testing, alternatives, and requirement
traceability. Label unknowns instead of guessing. Present key trade-offs and stop for
my explicit approval. Do not implement code or perform external writes.
```

### 5.4 Stage 3 — Design review

- **Prerequisite:** Requirements and architecture are approved.
- **Select/provide:** Select `03 - SDLC Design Review`; identify the approved artifacts.
- **Do:** Review requirement coverage, security/data boundaries, failure paths,
  operations, testability, maintainability, and dependencies.
- **Output:** `design-review.md` with evidence-backed Critical/High/Medium/Low findings,
  affected requirements/components, mitigations, resolved findings, accepted risks,
  and approval status. Change `architecture.md` only for decisions you accept.
- **Review/gate:** Accept, reject, or request changes to each material mitigation.
  Unresolved Critical risks block implementation. Approve the review outcome.
- **Request:**

```text
Run only design review for run <run-id>. Review the approved requirements.md and
architecture.md for coverage, security/data boundaries, failure recovery, operations,
testability, and dependencies. Write only
ai-pipeline/generatedDocs/runs/<run-id>/design-review.md with severity-ranked,
evidence-backed findings and mitigations. Do not make unapproved architecture changes.
Stop if a Critical risk remains unresolved and request my decision.
```

### 5.5 Stage 4 — Implementation plan

- **Prerequisite:** Requirements and architecture approvals exist; design review is
  complete and has no unresolved Critical risks.
- **Select/provide:** Select `04 - SDLC Planning`; provide run ID and constraints on
  scope or sequencing.
- **Output:** `impl-plan.md` with small ordered tasks, identifiers, goals, requirement
  links, dependencies, likely code/test/documentation paths, acceptance checks, risks,
  and explicit blockers. Do not invent estimates or dates.
- **Review/gate:** Confirm dependencies and scope; approve the plan before code changes.
- **Request:**

```text
Run only implementation planning for run <run-id>. Read the approved requirements,
architecture, and design-review.md. Write only
ai-pipeline/generatedDocs/runs/<run-id>/impl-plan.md with dependency-ordered tasks,
requirement links, likely code/test paths, acceptance checks, risks, and blockers. Do
not edit application code. Present the plan and stop for my explicit approval.
```

### 5.6 Stage 5 — Implementation

- **Prerequisite:** Requirements, architecture, design review, and implementation plan
  are approved; no Critical design risk is unresolved.
- **Select/provide:** Select `05 - SDLC Implementation`; provide the run ID and approved
  task IDs. Ask Copilot to inspect `git status --short` and current diffs before editing.
- **Do:** Implement only approved tasks; add/update relevant tests and directly related
  documentation. Preserve unrelated work and report any scope deviation.
- **Output:** Application changes/tests and `implementation-summary.md` with task/
  requirement traceability, files changed, deviations, commands/checks, and limitations.
- **Review/gate:** Inspect `git diff --check`, `git diff --stat`, and the full diff.
  Request corrections or approve the exact implementation before code review.
- **Request:**

```text
Run only implementation for run <run-id>. Read the approved requirements,
architecture, design-review.md, and impl-plan.md. Inspect git status and current diffs
first. Implement only approved task IDs, add/update relevant tests, and write
ai-pipeline/generatedDocs/runs/<run-id>/implementation-summary.md. Preserve unrelated
changes. Do not commit, push, or perform external writes. Summarize the actual diff and
stop for my approval.
```

### 5.7 Stage 6 — Code review

- **Prerequisite:** Implementation is complete and the actual diff has been approved.
- **Select/provide:** Select `06 - SDLC Code Review`; identify the comparison base and
  point it to the actual diff and relevant tests.
- **Do:** Review correctness, authorization, input validation, injection, secret
  handling, errors, edge cases, tests, clarity, duplication, and dependency risks.
- **Output:** `code-review-report.md` with actionable findings, severity, file/line,
  impact, recommendation, and a separate list of questions/uncertainties.
- **Review/gate:** Fix confirmed findings and repeat review, or explicitly disposition
  them. Approve review readiness before verification.
- **Request:**

```text
Run only code review for run <run-id>. Review the actual diff and tests against the
approved requirements, architecture, and plan. Write only
ai-pipeline/generatedDocs/runs/<run-id>/code-review-report.md. Include confirmed
findings with severity, file/line, impact, and recommendation; separate questions from
findings. Do not edit source code. Stop for my review and readiness decision.
```

### 5.8 Stage 7 — Verification

- **Prerequisite:** Implementation is complete; review findings are fixed or explicitly
  dispositioned.
- **Select/provide:** Select `07 - SDLC Verification`; provide the run ID, relevant
  acceptance criteria, and required local services/configuration.
- **Run:** Execute the actual project build and tests. For this pipeline run
  `npm run build` and `npm test`. Check acceptance criteria against code and evidence.
- **Output:** `verify-results.md` with exact commands, outcomes/exit codes, concise
  observed results, acceptance-criteria evidence, and blockers. Do not claim failed or
  unrun checks passed.
- **Review/gate:** Review results. A failed required check or unavailable required
  service blocks completion unless a human explicitly accepts the limitation.
- **Request:**

```text
Run only verification for run <run-id>. Execute the real build and relevant tests;
verify acceptance criteria against evidence. Write only
ai-pipeline/generatedDocs/runs/<run-id>/verify-results.md with exact commands,
outcomes, and blockers. Do not convert failures or unrun checks into passes. Stop for
my review of the results.
```

Do not expect all-ten-document validation to pass yet: stage 8 still needs to create
`changelog.md`, `pr-summary.md`, and `documentation-links.md`. Run final document
validation after stage 8 using the commands in section 7.

### 5.9 Stage 8 — PR and documentation preparation

- **Prerequisite:** Stages 1–7 outputs are complete; findings and check outcomes are
  accurate and reviewed.
- **Select/provide:** Select `08 - SDLC PR & Documentation Sync`; provide the run ID
  and say whether you want local documents only or are requesting external publication.
- **Output:** `changelog.md`, `pr-summary.md` (Summary, Changes Made, Test Evidence,
  Known Limitations, external links, Reviewer Checklist), and
  `documentation-links.md`. Mark Jira/Confluence unavailable or `Not configured` when
  unused; never invent IDs or URLs.
- **Review/gate:** Review local content first. Each Jira/Confluence write, branch push,
  and PR creation needs separate explicit approval and a read-back check. Do not merge.
  See section 7 for the optional publication and PR procedure.
- **Request:**

```text
Run only PR/documentation preparation for run <run-id>. Read all completed run
artifacts and prepare changelog.md, pr-summary.md, and documentation-links.md. I want
local documents only unless I separately approve an external operation. Do not push,
create a PR, or merge. Present the local documents for my review.
```

### 5.10 Stage-gate script behavior

`npm run stage:gate` wraps the repeated activity logger operations:

- `--action start` records a phase-start event.
- `--action complete --approval approved` requires every expected output for that
  stage to exist and be non-empty, records SHA-256 metadata for it, then records the
  explicit approval and completed phase.
- `--action rejected` records a rejected approval and blocked phase.
- `--action blocked` records a blocked phase without claiming approval.

For a failed check, use `--action blocked` when it prevents the stage from completing;
the check gate itself records its actual failure. Completion is not a quality review:
the human must inspect the output and explicitly approve before running the Complete
gate. Activity contains metadata only, never prompts, full responses, raw command
output, credentials, or personal/customer data. The script does not commit, push,
publish, or create PRs.

### 5.11 Local gates (PowerShell)

These gates run from the repository root. They handle local setup/checks only; they do
not execute Copilot stages or approve artifacts. Use the same run ID throughout:

```powershell
$gate = ".\.github\scripts\Invoke-SdlcGate.ps1"
$runId = "my-feature-2026-12-30"
```

| Gate | When | Command | Effect |
| --- | --- | --- | --- |
| `Setup` (optional) | Before implementation, only if creating a feature branch from a clean checkout with `origin` | `& $gate -Gate Setup -RunId $runId -BaseBranch main` | Fetches origin and creates `feat/<run-id>` after PowerShell confirmation |
| `Verify` | During stage 7 and again after later code changes | `& $gate -Gate Verify -RunId $runId` | Runs build and tests separately; records each check outcome |
| `Docs` | After stage 8 has created all ten required documents | `& $gate -Gate Docs -RunId $runId` | Validates run docs and records the check outcome |
| `Final` | After all ten run documents exist, or after any later source/document update | `& $gate -Gate Final -RunId $runId` | One command runs build, tests, and document validation in order; stops and records skipped checks on failure |
| `Evidence` (optional) | When a hash manifest is wanted for selected sanitized files | `& $gate -Gate Evidence -RunId $runId -Stage verification -File @("ai-pipeline/generatedDocs/runs/$runId/verify-results.md")` | Captures hashes/metadata after confirmation; does not copy contents |

```powershell
# One command replaces separate final build/test and document-validation commands.
& $gate -Gate Final -RunId $runId
```

`Verify` records each command's start, exit status, and outcome during stage 7.
`Docs` checks required files and terms, not semantic acceptance. `Final` runs build,
tests, and document validation
sequentially, recording later checks as not run if an earlier check fails. Compare
every story criterion with evidence in `verify-results.md`. Run each gate only when
its prerequisites are met. Use `-WhatIf` to preview supported gates without
performing the action or writing gate events.

For release preparation after stages 1–7 are complete and approved, run stage 8 above.
The release prompt is an alternate entry point to stage 8, not a replacement for the
earlier lifecycle stages.

## 6. Review and verify

1. Code review evaluates the actual diff for correctness, security, input validation,
   error handling, test coverage, clarity, duplication, and dependency risks. Record
   file/line references and fix or explicitly disposition every finding. For manual
   stage execution, finish with the `code-review` Complete gate in section 5.1 after
   human approval.
2. Verification runs actual build/test checks. Run the `Verify` gate from section 5.11:

   ```powershell
   & $gate -Gate Verify -RunId $runId
   ```

   Never replace a failed test with a passing summary. Document environmental blockers
   and limitations and keep the verification stage blocked until its acceptance
   criteria are met or a reviewer explicitly accepts the limitation. Once results are
   reviewed and approved, run the `verification` Complete gate in section 5.1. Final
   document validation is deferred until stage 8 creates its files.
3. Optionally capture sanitized logs, screenshots, reports, and document hashes using
   the [evidence workflow](../../ai-pipeline/evidence/README.md). Select only existing,
   non-sensitive files:

   ```powershell
   & $gate -Gate Evidence -RunId $runId -Stage verification -File @(
     "ai-pipeline/generatedDocs/runs/$runId/verify-results.md",
     "ai-pipeline/generatedDocs/runs/$runId/requirements.md"
   )
   ```

   The gate asks for confirmation, then the existing evidence utility creates a new
   timestamped manifest and fails rather than overwriting one. It records hashes and
   metadata, not file contents. Activity event JSON files are stored in the run's
   `activity/` directory. If a reviewer needs the actual command log or screenshot, save
   a minimized, redacted copy under `ai-pipeline/evidence/runs/<run-id>/logs/` (create
   that directory as needed), then include the saved file in evidence capture so its
   path, size, and digest are recorded. The activity logger does not capture console
   output, and evidence capture does not copy files. Inspect and redact logs/screenshots
   before storing them; never include credentials, private source, or real user data.

## 7. Complete run documents and optionally prepare a PR

Stage 8 always prepares the local changelog, PR summary, and links record. Publishing
documentation or opening a pull request is optional; a local-only run is complete
without a Jira ticket, Confluence page, GitHub remote, push, or PR. If no external
action is requested, record the integrations as `Not configured` or `Not published`
and proceed to final validation.

1. Review the prepared `pr-summary.md`: it must contain a short summary, complete file
   change list, test evidence, known limitations, external references, and reviewer
   checklist.
   Add a concise, user-facing release note to `changelog.md` without exposing internal
   details or credentials.
2. If Jira/Confluence are enabled, request approval before each write. Use the
   `confluence-tree-creator` skill to create/update the documentation root and phase
   pages. Populate them from approved Markdown, preserve page hierarchy, then fetch
   each page to verify it is non-empty and reflects the intended document.
3. Write actual Jira/Confluence/GitHub URLs and IDs into
   `documentation-links.md`. Label unpublished pages and unavailable systems
   accurately. No URL or external synchronization is assumed.
4. Finish all local PR-sync files first, then run final validation. Do not interpret a
   missing-file failure before this point as a pass. Use the same run ID everywhere:

   ```powershell
   & .\.github\scripts\Invoke-SdlcGate.ps1 -Gate Final -RunId $runId
   ```

   If any source file changes after this check, rerun the affected build/tests and run
   document validation again after updating the run artifacts. Record the exact final
   output and exit status in `verify-results.md`, then rerun the document validator so
   the final recorded results are included in a validated run.
5. Inspect the current branch, target repository, and exact files intended for the
   change. Use the release helper with an explicit file list; it refuses a non-empty
   Git index, displays the staged diff, and asks separately before staging and
   committing. It adds the standard Copilot co-author trailer:

   ```powershell
   $runId = "documentation-sync-01"  # Use the run's existing ID
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action Commit -RunId $runId `
     -Files @(
       ".github/docs/E2E GUIDE.md",
       ".github/scripts/Invoke-SdlcRelease.ps1",
       "ai-pipeline/generatedDocs/runs/$runId/changelog.md",
       "ai-pipeline/generatedDocs/runs/$runId/pr-summary.md",
       "ai-pipeline/generatedDocs/runs/$runId/documentation-links.md"
     ) -Message "docs: prepare reviewed SDLC workflow release"
   ```

   Replace the example file list with the exact reviewed paths for your change. Confirm
   each staged path belongs in scope and no secret or unrelated file is present.
   Approval for one operation does not authorize another. After the commit, request
   separate approval before pushing the named feature branch. The helper requires a
   clean working tree, refuses the configured base branch, and verifies that local
   `HEAD` matches the pushed upstream:

   ```powershell
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action Push -RunId $runId
   ```

   The helper resolves the repository's default branch through `gh`; pass
   `-BaseBranch <branch>` only when intentionally targeting a different branch. Its
   confirmation prompt displays the remote, branch, and resolved base. Before creating
   a PR, show the confirmed repository, branch, base, title, and run summary to the
   user; obtain separate approval. The helper validates the ten run documents, requires
   a clean tree and pushed branch, and reads back the created PR fields and body:

   ```powershell
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action PullRequest -RunId $runId `
     -Title "Guide a user through a human-reviewed Copilot SDLC workflow"
   ```

   The PR body comes from
   `ai-pipeline/generatedDocs/runs/<run-id>/pr-summary.md`, not the blank template.
   Commit, push, PR approval, and PR/CI status events are recorded under the run's
   `ai-pipeline/evidence/runs/<run-id>/activity/`. `-WhatIf` previews do not write
   activity. Fetch the PR URL, head SHA, merge state, and CI result with one helper
   call that reads GitHub status and records local activity:

   ```powershell
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action PullRequestStatus -RunId $runId
   ```

   Record the verified URL in `documentation-links.md`; PR read-back proves the PR
   exists, not that CI passed. If checks are pending, keep CI `Pending`; report `Passed`
   only after fetched checks show success. The helper refuses to create another PR for
   the same head branch. If an operation times out ambiguously, run
   `-Action PullRequestStatus` to check whether creation succeeded before retrying.
7. Record the verified PR URL in `documentation-links.md` and the fetched CI result in
   `verify-results.md`, naming the PR head SHA to which that result applies:

   ```powershell
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action PullRequestStatus -RunId $runId
   ```

   Update `pr-summary.md` with the verified link/status if needed. Run final document
   validation after these edits. If you want these updates included in the PR, show the
   exact changed paths and diff, then use the same explicit-file commit and separate
   push helpers. After the approved commit and push, update the PR body from the run
   summary with a separate confirmation:

   ```powershell
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action Commit -RunId $runId `
     -Files @(
       "ai-pipeline/generatedDocs/runs/$runId/documentation-links.md",
       "ai-pipeline/generatedDocs/runs/$runId/verify-results.md",
       "ai-pipeline/generatedDocs/runs/$runId/pr-summary.md"
     ) -Message "docs: record verified PR and CI status"
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action Push -RunId $runId
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action UpdatePullRequest -RunId $runId
   ```

   A push may trigger new checks. Fetch them again and record their outcome against the
   returned head SHA; do not carry a previous SHA's `Passed` status forward. If you
   update the verification record after fetching the new status, rerun the document
   validator and include that reviewed update in a separately approved commit/push.
   `UpdatePullRequest` replaces the body only after confirmation, then fetches and
   compares it with the run summary. Do not claim an update succeeded unless that
   read-back completes.
8. A human reviewer opens the verified PR URL in GitHub, checks the base/head branches,
   diff, required reviews, and latest check status, and submits an approval. The human
   may then use GitHub's **Merge pull request** control if repository policy permits;
   never merge automatically or use `gh pr merge` for this workflow. After the human
   merge, use the verified PR URL as `-PullRequest` to read back and record the actual
   state even if the remote branch has been deleted:

   ```powershell
   & .\.github\scripts\Invoke-SdlcRelease.ps1 -Action PullRequestStatus `
     -RunId $runId -PullRequest "<verified PR URL>"
   ```

   Record a merge only when the returned state and merge metadata confirm it. If the
   PR is not merged, leave it open and report the actual state.

## 8. Evidence, quality gates, and safe reruns

- A phase is complete only when its deliverable exists, is non-empty, and the required
  human approval has been recorded.
- Run the validator only after creating all required stage deliverables. It reports missing
  or empty files without manufacturing a success result.
- `ai-pipeline/generatedDocs/runs/` outputs are visible to Git for requirements/PR
  traceability; commit them only after human review and redaction.
  `ai-pipeline/evidence/runs/` manifests and activity events stay ignored by default
  and can be committed only when explicitly approved. The release helper accepts
  explicit JSON manifests/activity metadata from that tree; it rejects raw logs,
  screenshots, and other evidence payloads.
- Evidence manifests contain filenames, byte counts, SHA-256 digests, run/stage labels,
  and capture time—not file contents or secrets. Activity event files capture phase,
  approval, check, and artifact metadata only; they exclude prompts, raw tool payloads,
  and command output.
- Do not overwrite or reuse a run directory for a different story. Create a new run ID
  and verify that each external update targets the correct issue/page.

## 9. Troubleshooting

| Problem | Action |
| --- | --- |
| Agent or skill does not appear | Reopen the repository root in VS Code, confirm Copilot Chat is enabled, and check `.github/agents/` and `.github/skills/` are inside the opened workspace. |
| MCP is disconnected or asks for auth | Check VS Code MCP server status, authorize using the official browser flow, and verify tenant policy. Never paste a token into chat to debug it. |
| `gh auth status` fails | Run `gh auth login`, then confirm access to the correct repository. |
| Build reports missing stage agents | Confirm the repo root is the current directory and no required `.agent.md` was renamed. |
| `validate:docs` lists missing files | Finish each stage output and rerun using the exact run-directory path. |
| Evidence capture rejects a path | Only use an existing, non-sensitive file inside this repository; `.env`, keys, tokens, and credential filenames are rejected. |
| Jira/Confluence page differs from local Markdown | Fetch the page again; compare content, space, parent, and page title, then use an approved update and verify the new version. |

## 10. Completion checklist

- [ ] Requirements and scope approved by the human.
- [ ] Architecture and design risks reviewed before production changes.
- [ ] Dependency-ordered implementation plan approved.
- [ ] Implementation and tests match acceptance criteria.
- [ ] Code-review findings resolved or explicitly accepted.
- [ ] Build, tests, and document validation passed; evidence is sanitized.
- [ ] Jira/Confluence URLs are actual and their published content was fetched and checked,
      or their absence is clearly documented.
- [ ] PR summary includes all required sections and reproducible test evidence.
- [ ] A user-facing changelog entry is included.
- [ ] If a PR was requested, the human reviewed/approved and merged it according to
      repository policy; no agent merged its own PR.
