---
name: confluence-tree-creator
description: Create/update and verify a Confluence documentation tree from approved SDLC run artifacts.
---

# Confluence documentation tree

Use only user-authorized Atlassian MCP tools. Confirm cloud/site, space key, permissions,
run ID, parent page, and actual source documents before writing. Propose a root page and
phase child pages for requirements, architecture, design review, plan, implementation,
review, verification, and PR/release. Check for existing run pages before creating
duplicates. Ask for approval before each create/update. Render Markdown using the MCP's
supported content format; fetch each resulting page and verify its URL, parent, title,
non-empty body, and meaningful expected text. Record only returned, verified URLs in
`documentation-links.md`. On auth, permission, or tool failure, stop and report it;
never claim pages were synchronized.
