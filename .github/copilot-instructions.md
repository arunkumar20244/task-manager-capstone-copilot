# Repository-wide Copilot instructions

- Follow `.github/docs/E2E GUIDE.md`, `.github/docs/requirements.md`,
  `.github/docs/architecture.md`, and `.github/docs/design-review.md`
  as the source of truth for this capstone pipeline.
- Put application and feature code under `src/`; keep Copilot pipeline code,
  configuration, templates, and workflow documentation under `.github/`. Keep
  run-scoped generated documents and evidence under `ai-pipeline/`.
- Ask questions instead of inventing story details, Jira/Confluence IDs, approvals,
  command output, deployment state, or URLs.
- Keep each workflow run under `ai-pipeline/generatedDocs/runs/<run-id>/`. Never mix story outputs
  or overwrite another run; document the actual source story. Keep approved
  requirements and delivery artifacts suitable for a human-reviewed Git commit.
- Record each actual phase start/end, explicit approval decision, supported check outcome,
  and produced artifact reference using `npm run activity:log`; supported local gates
  record their checks automatically. Record manually run checks explicitly. Use only
  sanitized metadata and artifact hashes—never prompts, full responses, raw tool
  payloads, command output, or secrets. See `ai-pipeline/evidence/README.md`.
- Use one stage agent/skill at a time. Pause for the documented human approval gates;
  architecture/design review must precede implementation and human review must precede
  PR publication or merge.
- Make focused changes that address accepted requirements. Inspect existing work before
  editing; preserve unrelated user modifications.
- Run relevant builds and tests. Report exact commands, results, and blockers. A failed
  check is not a success.
- Validate generated Markdown with
  `npm run validate:docs -- ai-pipeline/generatedDocs/runs/<run-id>`.
- Request approval before external Jira/Confluence writes, pushing a branch, or opening a
  PR. Never merge autonomously.
- Never place credentials, tokens, private keys, `.env` content, personal data, or
  unredacted customer data into source, chat, generated docs, or evidence.
- Record a published page/issue/PR only after writing it and fetching it again to verify
  destination, content, and URL.
