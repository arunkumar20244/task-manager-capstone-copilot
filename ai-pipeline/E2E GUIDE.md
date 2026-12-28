# End-to-End Setup & Execution Guide

This guide configures and exercises the supplied Copilot-driven SDLC pipeline from a
new clone through verified Markdown deliverables and a human-approved GitHub pull
request. Atlassian publication is optional; the local workflow remains usable when
Jira/Confluence MCP access is unavailable.

## 1. Workflow boundaries and outputs

Each run belongs in `ai-pipeline/generatedDocs/runs/<run-id>/`. Application code is
developed separately in the root `src/` directory. The eight stages and their
deliverables are:

Copilot agents, skills, and prompts must remain discoverable under root `.github/` for
standard VS Code/GitHub Copilot behavior. Their instructions link to the pipeline
implementation, templates, tests, and workflow documents inside `ai-pipeline/`.

| Stage | Copilot agent | Required output | Human decision |
| --- | --- | --- | --- |
| 1. Requirements | `sdlc-requirements` | `requirements.md` | Clarify and approve acceptance criteria |
| 2. Architecture | `sdlc-architecture` | `architecture.md` | Approve design before implementation |
| 3. Design review | `sdlc-design-review` | `design-review.md` | Accept or resolve risks |
| 4. Implementation plan | `sdlc-planning` | `impl-plan.md` | Approve scope and dependencies |
| 5. Implementation | `sdlc-implementation` | `implementation-summary.md` | Approve code changes |
| 6. Code review | `sdlc-code-review` | `code-review-report.md` | Resolve findings; approve readiness |
| 7. Verification | `sdlc-verification` | `verify-results.md` | Confirm tests and document checks pass |
| 8. PR and documentation sync | `sdlc-pr-doc-sync` | `changelog.md`, `pr-summary.md`, `documentation-links.md` | Review and merge PR; confirm external pages |

The supplied project brief is an example story input, not a Jira issue. Supply a real
issue key only when you have one. Never guess Jira keys, page IDs, PR URLs, approval
status, test results, or publication state. Mark unavailable systems `Not configured`
and retain the generated Markdown locally.

## 2. Install prerequisites

1. Install Node.js 22+ (which includes npm), Git, and Visual Studio Code.
2. Install and sign in to GitHub Copilot Chat. Confirm Agent Mode and repository custom
   agents are enabled by the organization's VS Code policy.
3. Optional for creating PRs: install `gh` and authenticate:

   ```powershell
   winget install --id GitHub.cli
   gh auth login
   gh auth status
   ```

4. Optional for Jira and Confluence: obtain access to the correct Atlassian site,
   project, and Confluence space, and configure an Atlassian MCP server with the
   organization's approved authentication method. The bundled
   [`.vscode/mcp.json`](../.vscode/mcp.json) declares the remote Atlassian MCP endpoint.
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

### 3.2 GitHub

The pull-request agent uses Git and the GitHub CLI rather than inventing GitHub MCP
credentials. To publish a new baseline, explicitly choose an organization/account and
repository visibility, then run the following from the project root:

```powershell
git init -b main
git add .
git status
git commit -m "Build Copilot agentic SDLC documentation workflow"
gh auth status
gh repo create OWNER/REPOSITORY --private --source . --remote origin --push
```

Replace `OWNER/REPOSITORY` and select `--public` only if the owner approves a public
repository. If this folder is already a Git repository, inspect its remotes/status and
do not initialize or push a second copy. The GitHub account needs repository permission
to push branches and open pull requests. Branch protection, required reviews, and CI
checks are configured in repository settings, not by Copilot. Copilot must stop before
pushing a feature branch or opening a PR unless the user approves.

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
5. In Copilot, explicitly approve each Jira or Confluence create/update action, then
   reopen the created/updated resource and verify its contents and URL.

The sample MCP file contains no credentials. Its endpoint and authentication behavior
can change: check the current Atlassian MCP setup instructions and your tenant's
security policy before use. If the endpoint shown there is not accepted by your VS
Code version, update the URL/transport to the official currently supported
configuration; do not work around tenant authentication. Without an authorized
Atlassian server, record external links as pending rather than reporting them as
published.

## 4. Start a run and gather requirements

1. Ensure your source story is readable. Use a real Jira issue if available; otherwise
   attach or paste the story. The original supplied statement is
   `copilot-claude-cursor-capstone-project-stmt-v01.docx` (outside this repository).
2. Open Copilot Chat, choose **SDLC Orchestrator**, and run:

   ```text
   /sdlc-start
   ```

   Or select `../.github/prompts/sdlc-start.prompt.md` from the prompt picker.
3. Give the agent the story, source reference, project context, and known constraints.
   Answer clarifying questions. Confirm a unique run ID, such as `documentation-sync-01`.
4. Copilot creates `ai-pipeline/generatedDocs/runs/<run-id>/requirements.md`, with
   functional and non-functional requirements, measurable acceptance criteria, assumptions, open
   questions, and links to source material.
5. Read and approve requirements before advancing. A vague or unresolved requirement
   remains explicitly open; it is not silently treated as accepted.
6. Stage and commit the approved requirements on the feature branch when the human
   approves the commit. Inspect the staged diff and include only this run's reviewed
   artifacts:

   ```powershell
   $runId = "documentation-sync-01"  # Replace with the actual run ID
   git status --short
   git add "ai-pipeline/generatedDocs/runs/$runId/requirements.md"
   git diff --cached --check
   git diff --cached
   git commit -m "docs: capture approved requirements"
   ```

## 5. Run stages 2–5

Choose each focused agent in turn, or request the orchestrator to invoke it. Each stage
reads approved artifacts from this run directory and writes its named deliverable there.

1. **Architecture:** produce a component diagram (Mermaid is fine), component
   responsibilities, data flow, technology decisions with rationale, security and
   failure handling. Ask the human to approve it.
2. **Design review:** review `architecture.md` before implementation. Record findings
   with severity and disposition, update the architecture for accepted changes, and
   block the workflow if a critical issue remains.
3. **Planning:** generate small, dependency-ordered tasks. Identify prerequisites,
   validation commands, file scope, risks, and blocked tasks. Get approval for the plan.
4. **Implementation:** execute only approved tasks. Add or update tests and relevant
   documentation. Preserve user changes and avoid unrelated cleanup. Stop to ask when
   product decisions remain unresolved.

For an interactive single-stage run, use `/sdlc-stage` and name the stage. Use
`/sdlc-release` only after all preceding stages are complete and approved.

## 6. Review and verify

1. Run **SDLC Code Review** on the actual diff. Triage correctness, security, input
   validation, error handling, test coverage, clarity, duplication, and dependency
   risks. Record file/line references and fix or explicitly accept every finding.
2. Run **SDLC Verification**. It should execute the project tests, capture exact
   commands and results, and validate that all required phase documents exist:

   ```powershell
   npm run build
   npm test
   npm run validate:docs -- ai-pipeline/generatedDocs/runs/<run-id>
   ```

3. Never replace a failed test with a passing summary. Document environmental blockers
   and limitations and keep the verification stage blocked until its acceptance
   criteria are met or a reviewer explicitly accepts the limitation.
4. Capture sanitized logs, screenshots, reports, and document hashes using the
   [evidence workflow](evidence/README.md). Do not include credentials or real user
   data.

## 7. Sync documents and prepare the PR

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
4. Inspect the branch and diff; run verification again after fixes. With explicit
   approval, push the feature branch and create a PR using `gh`. Never merge
   automatically.
5. Save the PR URL and CI result in the run documentation. A reviewer—not the agent—
   approves and merges the PR.

## 8. Evidence, quality gates, and safe reruns

- A phase is complete only when its deliverable exists, is non-empty, and the required
  human approval has been recorded.
- Run the validator only after creating all required stage deliverables. It reports missing
  or empty files without manufacturing a success result.
- `ai-pipeline/generatedDocs/runs/` outputs are visible to Git for requirements/PR
  traceability; commit them only after human review and redaction.
  `ai-pipeline/evidence/runs/` manifests stay ignored by default and can be committed
  only when explicitly approved.
- Evidence manifests contain filenames, byte counts, SHA-256 digests, run/stage labels,
  and capture time—not file contents or secrets.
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
- [ ] Human reviewer approved and merged; no agent merged its own PR.
