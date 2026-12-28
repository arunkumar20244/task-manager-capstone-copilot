# Generated SDLC runs

Create one directory per unique story/run ID (for example
`runs/feature-2026-01`). The full repository-relative path is
`ai-pipeline/generatedDocs/runs/<run-id>/`.
Each stage writes its required Markdown output into that directory. See `E2E GUIDE.md`
and [the validator](../scripts/validate-docs.mjs) for the full stage order and required
headings. Follow the [E2E guide](../E2E%20GUIDE.md) for complete setup and execution.

Run directories are visible to Git so approved requirements and SDLC deliverables can be
committed for review. Review and redact artifacts before staging them; never add
`.env`, tokens, customer data, or secrets.
