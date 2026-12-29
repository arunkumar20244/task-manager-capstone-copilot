# Requirements: Copilot-Driven Automated Documentation Sync

## Source and scope

Source: the user-supplied `copilot-claude-cursor-capstone-project-stmt-v01.docx`,
“Agentic SDLC Use Case: Automated Documentation Sync.” The example repository is
consulted for workflow conventions, not treated as the feature specification.

## Overview

Provide a self-contained, repeatable capstone project that configures GitHub Copilot
agents, skills, instructions, prompts, hooks, local scripts, and an end-to-end guide to
drive a human-reviewed software delivery lifecycle. Preserve approved phase outputs as
traceable Markdown and enable optional, verified Jira/Confluence and GitHub PR links.

## Functional requirements

- **FR-1 Requirements:** accept a user story from Jira, a supplied document, or user
  input; ask clarifying questions; write `requirements.md` with measurable acceptance
  criteria and explicitly labeled assumptions/questions.
- **FR-2 Architecture:** derive an architecture document from approved requirements,
  covering components, responsibilities, technology decisions, and data flow.
- **FR-3 Design review:** identify risks and gaps before production implementation;
  document finding severity and agreed decisions, update architecture, and stop on
  unresolved critical risk.
- **FR-4 Implementation plan:** generate dependency-ordered, prioritized tasks and
  make blocked prerequisites explicit.
- **FR-5 Implementation:** modify the target project's code only within approved scope,
  preserve existing baseline behavior, and add appropriate tests.
- **FR-6 Code review:** evaluate correctness, security, error handling, tests, clarity,
  duplication, and dependency safety; report actionable findings with source locations.
- **FR-7 Verification:** execute code tests and validate that generated final documents
  exist and have the required content. Record actual command output/result and blockers.
- **FR-8 PR and sync:** produce a user-facing release changelog and PR description with
  Summary, Changes Made, Test Evidence, Known Limitations, and Reviewer Checklist;
  record actual Jira, Confluence, and PR URLs when configured.
- **FR-9 Integrations:** support optional Atlassian access and GitHub PR workflows
  without hard-coded credentials; fetch/read external resources after writes to verify
  the result.
- **FR-10 Traceability:** organize deliverables by unique run ID and provide local
  evidence manifests with paths, lengths, timestamps, and SHA-256 digests. Record
  phase, approval, check, and artifact events as run-scoped local activity metadata.
- **FR-11 Validation:** provide runnable build/test/document-validation commands and
  fail clearly when required agents/configuration or phase outputs are missing.
- **FR-12 Human control:** ask before material decisions, external writes, branch
  publication, PR creation, and merge. Do not auto-merge.

## Non-functional requirements

- Run locally on Node.js 22+ and VS Code on Windows, macOS, or Linux without application
  runtime services or third-party npm dependencies.
- Keep configuration understandable and version controlled; exclude credentials,
  private evidence payloads, and build output from Git by default while keeping
  approved run documents suitable for review.
- Make checks deterministic, machine-readable where useful, and actionable on failure.
- Avoid reporting a stage, test, external publication, or approval as successful unless
  it was performed and verified.
- Keep this workflow portable; stages must still produce local docs when Atlassian MCP
  or GitHub CLI access is unavailable.

## Acceptance criteria

1. A new checkout explains prerequisites, configuration, stage execution, safety gates,
   evidence, recovery, and completion in `.github/docs/E2E GUIDE.md`.
2. Eight discoverable Copilot stage agents and reusable skills cover all required
   lifecycle stages, and prompts provide runnable entry points.
3. Repository instructions describe artifact paths, evidence handling, approvals, and
   secret-safety rules.
4. Application development has its own `src/` directory; Copilot pipeline tooling,
   tests, templates, and workflow documents are grouped under `.github/`, while
   run-scoped outputs and evidence remain in `ai-pipeline/`.
5. `npm run build` creates a manifest and checks required pipeline assets.
6. `npm test` passes dependency-free tests for build, evidence, and document-validation
   behavior.
7. Document validation checks all ten required phase, PR, changelog, and link outputs
    and returns a failing exit code for missing or empty documents.
8. Evidence capture hashes real repository files without copying their contents,
   refuses sensitive paths, and never overwrites an existing run manifest. Activity
   events are individually persisted without overwriting prior events and contain no
   raw prompts, tool payloads, command output, or credentials.
9. The optional Atlassian integration is documented without checked-in credentials;
   GitHub PR creation requires an authenticated CLI and human approval.
10. Phase output, changelog, external-links, and PR templates have explicit sections
   for requirements, findings, test evidence, known limitations, and reviewer action.
11. GitHub Actions runs the dependency-locked verification command on pull requests.
12. `.gitignore` excludes local environment secrets, build output, and per-run
     evidence without ignoring approved run documents or templates.

## Assumptions and out of scope

- The provided brief is a workflow capstone, not a concrete customer application story;
  therefore this implementation delivers the pipeline tooling and templates rather
  than inventing an unrelated runtime product.
- No Jira project key, Confluence space, GitHub remote, credentials, or repository PR
  were supplied. These are configured by the project owner and are not fabricated.
- Cloud tenant setup, paid Copilot licenses, organization policy, issue content, and
  production deployment are outside the repository's automated scope.
