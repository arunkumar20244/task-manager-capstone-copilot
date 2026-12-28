---
name: sdlc-verification
description: Execute real tests and quality checks and verify generated document completeness.
---

# Verification

Select the smallest appropriate checks, then build and relevant unit/integration/E2E
tests. Capture actual command, environment/version if relevant, status, and evidence.
Check story acceptance criteria against code and final Markdown. For this repository run
`npm run build`, `npm test`, then
`npm run validate:docs -- ai-pipeline/generatedDocs/runs/<run-id>`. Never silently skip a missing
service/browser; report it as blocked. Write `verify-results.md`.
