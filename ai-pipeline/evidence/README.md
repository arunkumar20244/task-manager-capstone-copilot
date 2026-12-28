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
