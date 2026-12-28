---
name: sdlc-requirements
description: Elicit a story, clarify its scope, and create testable run-scoped requirements.
---

# Requirements

1. Establish the user story and source. A Jira key is a real identifier only if the
   user provided it or Jira MCP returned it.
2. Ask questions about ambiguous actor, value, scope, behavior, errors, permissions,
   data, compatibility, and nonfunctional constraints. Wait where ambiguity changes
   architecture or observable behavior.
3. Write `requirements.md` under `ai-pipeline/generatedDocs/runs/<run-id>/`: source; overview;
   numbered functional/nonfunctional requirements; measurable acceptance criteria;
   scope exclusions; assumptions/dependencies; open questions.
4. Link each criterion back to the story, not to invented external IDs.
5. Present unresolved questions and request explicit human approval. Approval is
   recorded as its actual status, reviewer, and date, or marked pending.
