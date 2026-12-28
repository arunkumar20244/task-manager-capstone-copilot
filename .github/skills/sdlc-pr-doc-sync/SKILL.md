---
name: sdlc-pr-doc-sync
description: Prepare a traceable pull request and synchronize documentation only after approved verified writes.
---

# PR and documentation sync

Check all run deliverables, unresolved review findings, test results, and working-tree
diff. Draft a concise user-facing `changelog.md` release note and a PR summary with
Summary (2–3 sentences), Changes Made, Test Evidence, Known Limitations,
Jira/Confluence links, and a tick-list Reviewer Checklist. Mark unavailable links
explicitly. For each external write, show target/title/content to the user, wait for
explicit approval, write, fetch it, and verify parent, space, content, and returned
URL. Push/create PR only after approval and read its URL/state back. Never merge or
invent a CI result.
