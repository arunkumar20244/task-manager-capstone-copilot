# Evidence

Evidence makes important SDLC outcomes inspectable: reviewers can see which exact
artifact a recorded phase used, compare its SHA-256 digest later, and find sanitized
test reports or screenshots without relying only on verbal claims.

## Capture a manifest

From the repository root, explicitly list the local files to fingerprint:

```powershell
npm run capture:evidence -- --run-id documentation-sync-01 --stage verification `
  --file ai-pipeline/docs/requirements.md `
  --file README.md
```

The command writes `ai-pipeline/evidence/runs/<run-id>/<stage>-<time>.json`. It records repository-
relative filename, byte length, SHA-256, timestamp, and stage—not file contents. Paths
must exist inside the repository. Common secret filenames such as `.env`, tokens, passwords, API keys, credential stores,
SSH keys, and package-manager auth files are rejected. Every new capture uses exclusive file
creation: an existing manifest is never overwritten.

## Activity events

The local gates write phase or check start/end events to
`ai-pipeline/evidence/runs/<run-id>/activity/`. Each event is a separate JSON file
created exclusively, so a later event does not replace an earlier one. Events contain
the run and stage, event type, timestamp, outcome, sanitized check identifier and exit
code where applicable, plus artifact paths, byte lengths, and hashes when captured.
They do not contain raw prompts, model responses, tool/MCP payloads, command output,
credentials, or reviewer names.

The `Verify`, `Docs`, `Evidence`, and actual `Setup` gates record their check or phase
results. A `-WhatIf` preview does not create activity events. For Copilot-managed
phases, approvals, manually run checks, and generated artifacts, use the logger:

```powershell
npm run activity:log -- --run-id documentation-sync-01 --stage requirements --event phase-start
npm run activity:log -- --run-id documentation-sync-01 --stage requirements --event phase-end --outcome completed
npm run activity:log -- --run-id documentation-sync-01 --stage requirements --event approval --outcome approved
npm run activity:log -- --run-id documentation-sync-01 --stage requirements --event artifact --file ai-pipeline\generatedDocs\runs\documentation-sync-01\requirements.md
```

For a manually executed check, write `check-start` and `check-end` events with the same
`--check-id`; use `--outcome passed`, `failed`, `blocked`, or `not-run` and include
`--exit-code` only when one exists. Activity records remain local and Git-ignored by
default until the operator deletes them. If logging fails, the command reports failure.

## Evidence folder contents

Useful, minimized evidence includes exact verification logs, sanitized Playwright
screenshots/reports, accessibility output, approved Jira/Confluence URLs, a PR/CI URL,
and hashes of final Markdown deliverables. Evidence is evidence only for what it
actually captures; a digest alone does not prove a test passed or a page was published.

Before storing an artifact, inspect it and redact tokens, credentials, personal data,
private source snippets, and customer information. Do not capture `.env`, browser
profiles, raw API authorization headers, full MCP transcripts, or unredacted Jira
exports. Keep large or sensitive attachments in an access-controlled system and link
them only when authorized. Evidence run data is ignored in Git unless the owner
deliberately reviews and selects safe evidence for commit.
