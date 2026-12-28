---
applyTo: "ai-pipeline/generatedDocs/**/*.md, ai-pipeline/evidence/**/*.md, ai-pipeline/docs/**/*.md"
---

# Pipeline artifact instructions

- Use one run directory: `ai-pipeline/generatedDocs/runs/<run-id>/`.
- Keep the source story, acceptance criteria, assumptions, and unresolved questions
  distinguishable.
- Follow required filenames and headings documented in
  `ai-pipeline/scripts/validate-docs.mjs`.
- Cite evidence and source identifiers only when actually available.
- Label unconfigured integrations and unrun checks as `Not configured`, `Pending`, or
  `Not run`; never report a guessed success or fabricated URL.
- Summarize test results with command, exit status, and observed output.
- Sanitize screenshots/logs before saving to `ai-pipeline/evidence/runs/`.
