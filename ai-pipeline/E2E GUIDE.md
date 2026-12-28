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
policy if its default branch differs. Set a new run ID and branch name; use a different
run ID for each story:

```powershell
$runId = "documentation-sync-01"  # Replace with the actual new run ID
$baseBranch = (gh repo view --json defaultBranchRef --jq ".defaultBranchRef.name").Trim()
$branch = "feat/$runId"
git fetch origin
git switch $baseBranch
git pull --ff-only origin $baseBranch
git switch -c $branch
```

If `git status --short` shows changes you need to preserve, do not switch branches or
pull over them. First determine which branch owns those changes and follow your team's
branch policy. If the run's edits already exist on the intended feature branch, keep
working there and verify `git branch --show-current`; do not create a second branch
just to repeat this setup.

Only if this is a genuinely new local project with no GitHub repository, ask the owner
to choose the organization/account and private/public visibility. Review and stage
specific files (never blindly stage secrets or use `git add .`), commit only after
human approval, and create the new remote with the approved visibility:

```powershell
git init -b main
git status --short
git add README.md package.json package-lock.json src ai-pipeline .github
git diff --cached --check
git diff --cached
# Stop here for human review and approval of the staged content.
git commit -m "Build Copilot agentic SDLC documentation workflow" `
  -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
gh auth status
gh repo create OWNER/REPOSITORY --private --source . --remote origin --push
```

Replace the example paths with the reviewed files that should be published. Omit
`package-lock.json` if it does not exist. Use `--public` only after the owner explicitly
approves public visibility. `gh repo create ... --push` creates an external repository
and pushes data: obtain explicit approval before running it. Do not initialize a second
repository if the checkout already has a Git remote.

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
5. In Copilot Chat, select **SDLC PR & Documentation Sync** (or run the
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

1. Ensure your source story is readable. Use a real Jira issue if available; otherwise
   attach or paste the story. The original supplied statement is
   `copilot-claude-cursor-capstone-project-stmt-v01.docx` (outside this repository).
2. Start the workflow using the client you have open:

   - **VS Code Copilot Chat:** choose **SDLC Orchestrator** in the agent picker, then
     select `../.github/prompts/sdlc-start.prompt.md` from the prompt picker. Fill in
     the story/source, run ID, and target context fields.
   - **GitHub Copilot CLI:** start `copilot` from the repository root, then enter
     `/agent` and select **SDLC Orchestrator**. Send a normal prompt such as:
     `Start the human-reviewed SDLC run for Jira story <actual key and URL>. Use run ID
     documentation-sync-01. Read the story, ask necessary clarifying questions, and do
     requirements only. Do not perform external writes.` Replace placeholders with
     actual values. To use a document, attach or reference it with
     `@relative/path/to/story`; if the CLI does not offer a file picker, provide the
     readable repository-relative path in your prompt.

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
3. Give the orchestrator the story, source reference, project context, and known
   constraints. Answer clarifying questions. Confirm a unique run ID, such as
   `documentation-sync-01`.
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
   git branch --show-current
   git status --short
   git add "ai-pipeline/generatedDocs/runs/$runId/requirements.md"
   git diff --cached --check
   git diff --cached
   # Stop for human review/approval of the exact staged diff before committing.
   git commit -m "docs: capture approved requirements" `
     -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
   ```

   Replace the example run ID with the actual run ID. If staging shows unrelated files,
   unstage only those paths with `git restore --staged -- "path/to/unwanted-file"`
   after confirming the path; do not discard their working-tree contents. For later
   stage commits, repeat the same review/approval steps and stage only that run's
   approved artifact paths.

## 5. Run stages 2–5

Run exactly one stage at a time:

- **VS Code Copilot Chat:** select **SDLC Orchestrator**, then choose
  `../.github/prompts/sdlc-stage.prompt.md` from the prompt picker. Enter the stage and
  existing run ID in its fields.
- **GitHub Copilot CLI:** enter `/agent SDLC Orchestrator`, then send a regular prompt,
  for example: `Run only the architecture stage for existing run
  documentation-sync-01. Read the approved requirements, write only
  ai-pipeline/generatedDocs/runs/documentation-sync-01/architecture.md, and stop for
  human approval. Do not perform external writes.`

Replace the example stage/run ID with the actual values. The orchestrator coordinates
the focused stage agents and skills. For each stage, verify its output path, review the
artifact, answer clarifying questions, and explicitly approve or request revisions
before moving on. Do not treat a generated file as approval.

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

For release, VS Code users can select
`../.github/prompts/sdlc-release.prompt.md`; CLI users select **SDLC Orchestrator**
with `/agent` and ask it to run PR/documentation sync for the completed run. Use this
only after all preceding stages are complete and approved. External actions still
require separate explicit approval.

## 6. Review and verify

1. Run **SDLC Code Review** on the actual diff. Triage correctness, security, input
   validation, error handling, test coverage, clarity, duplication, and dependency
   risks. Record file/line references and fix or explicitly accept every finding.
2. Run **SDLC Verification**. It executes the code/build checks and records exact
   commands and results. At this point the PR-sync files may not exist yet, so the
   final-document validator is not expected to pass until stage 8:

   ```powershell
   npm run build
   npm test
   ```

   Never replace a failed test with a passing summary. Document environmental blockers
   and limitations and keep the verification stage blocked until its acceptance
   criteria are met or a reviewer explicitly accepts the limitation.
3. Capture sanitized logs, screenshots, reports, and document hashes using the
   [evidence workflow](evidence/README.md). From the repository root, select only
   existing, non-sensitive files and use the actual run ID:

   ```powershell
   $runId = "documentation-sync-01"  # Replace with the actual run ID
   npm run capture:evidence -- --run-id $runId --stage verification `
     --file "ai-pipeline/generatedDocs/runs/$runId/verify-results.md" `
     --file "ai-pipeline/generatedDocs/runs/$runId/requirements.md"
   ```

   The command creates a new timestamped manifest and will fail rather than overwrite
   an existing manifest. It records hashes and metadata, not file contents. Inspect
   and redact any separate logs/screenshots before storing them. Never include
   credentials or real user data.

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
4. Finish all local PR-sync files first, then run final validation. Do not interpret a
   missing-file failure before this point as a pass. Use the same run ID everywhere:

   ```powershell
   $runId = "documentation-sync-01"  # Replace with the actual run ID
   npm run build
   npm test
   npm run validate:docs -- "ai-pipeline/generatedDocs/runs/$runId"
   ```

   If any source file changes after this check, rerun the affected build/tests and run
   document validation again after updating the run artifacts. Record the exact final
   output and exit status in `verify-results.md`, then rerun the document validator so
   the final recorded results are included in a validated run.
5. Inspect the branch, staged and committed diffs, and target repository. Replace the
   sample file paths below with the reviewed, approved files for this run; do not use
   `git add .`. Run the checks and review the exact staged content. Stop for explicit
   human approval before the commit, push, and PR creation; approval for one action
   does not automatically approve the next.

   ```powershell
   $runId = "documentation-sync-01"  # Replace with the actual run ID
   $branch = git branch --show-current
   $baseBranch = (gh repo view --json defaultBranchRef --jq ".defaultBranchRef.name").Trim()
   # Replace this list with the exact files reviewed for your change.
   $files = @("ai-pipeline/E2E GUIDE.md")
   git status --short
   git diff --check
   git diff
   git diff --cached
   git add -- $files
   git diff --cached --check
   git diff --cached
   ```

   Confirm every staged path belongs in this change and no secret or unrelated file is
   present. After approval, commit the reviewed diff (use an accurate message):

   ```powershell
   git commit -m "docs: improve SDLC workflow execution guide" `
     -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
   git status --short
   git log -1 --oneline
   git fetch origin
   git diff --check "origin/$baseBranch...HEAD"
   git diff --stat "origin/$baseBranch...HEAD"
   ```

   If the branch is not based on the expected target branch or the diff includes
   unrelated changes, stop and resolve that with the repository owner before publishing.
   Rerun `npm run verify` and final document validation after any fixes. Then ask for
   separate, explicit approval to push this named branch to this named repository.
   Only after approval run:

   ```powershell
   git push --set-upstream origin $branch
   ```

6. After the branch push succeeds, show the target repository, branch, PR base, title,
   and body file to the user and obtain separate approval to open the PR. Use the
   reviewed run summary as the PR body:

   ```powershell
   $title = "Guide a user through a human-reviewed Copilot SDLC workflow"
   $bodyFile = "ai-pipeline/generatedDocs/runs/$runId/pr-summary.md"
   gh pr create --base $baseBranch --head $branch --title $title --body-file $bodyFile
   ```

   Record the command's actual result. Verify the created PR by reading it back:

   ```powershell
   gh pr view $branch --json url,title,state,headRefName,baseRefName
   gh pr checks $branch
   ```

   Confirm the returned URL, title, state, head, and base match the intended PR before
   recording the URL in `documentation-links.md`. Record the check output separately:
   PR read-back proves the PR exists, not that CI passed. If checks are pending, keep CI
   `Pending`; report `Passed` only after fetched checks show success. If PR creation
   times out or returns an ambiguous result, first look up the PR by head branch with
   `gh pr list --head $branch --state all`; do not blindly retry and create a duplicate.
7. Record the verified PR URL in `documentation-links.md` and the fetched CI result in
   `verify-results.md`, naming the PR head SHA to which that result applies:

   ```powershell
   gh pr view $branch --json url,headRefOid,state
   gh pr checks $branch
   ```

   Update `pr-summary.md` with the verified link/status if needed. Run final document
   validation after these edits. If you want these updates included in the PR, show the
   exact changed paths and diff, obtain approval to commit them, then stage only those
   files:

   ```powershell
   git add "ai-pipeline/generatedDocs/runs/$runId/documentation-links.md" `
     "ai-pipeline/generatedDocs/runs/$runId/verify-results.md" `
     "ai-pipeline/generatedDocs/runs/$runId/pr-summary.md"
   git diff --cached --check
   git diff --cached
   # Stop for human review and approval before committing.
   git commit -m "docs: record verified PR and CI status" `
     -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
   ```

   A commit must only state CI results actually fetched; identify the SHA they refer to.
   Obtain separate approval before pushing this follow-up commit:

   ```powershell
   git push origin $branch
   gh pr view $branch --json url,headRefOid,state
   gh pr checks $branch
   ```

   A push may trigger new checks. Fetch them again and record their outcome against the
   returned head SHA; do not carry a previous SHA's `Passed` status forward. If you
   update the verification record after fetching the new status, rerun the document
   validator and include that reviewed update in a separately approved commit/push.
   When the PR body should reflect the final summary, show its proposed contents and
   ask for approval before updating it:

   ```powershell
   gh pr edit $branch --body-file "ai-pipeline/generatedDocs/runs/$runId/pr-summary.md"
   gh pr view $branch --json url,title,body
   ```

   Verify the fetched PR body contains the intended summary. Do not claim a body update
   succeeded unless the read-back confirms it.
8. A human reviewer opens the verified PR URL in GitHub, checks the base/head branches,
   diff, required reviews, and latest check status, and submits an approval. The human
   may then use GitHub's **Merge pull request** control if repository policy permits;
   never merge automatically or use `gh pr merge` for this workflow. After the human
   merge, read back and record the actual state if authorized:

   ```powershell
   gh pr view $branch --json url,state,mergedAt,mergeCommit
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
