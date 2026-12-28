---
name: sdlc-verify
description: Run project checks and validate a completed run's phase artifacts.
agent: 07 - SDLC Verification
---

Verify the current code and documentation run without modifying the story scope. Execute
the configured build and tests, then run:

```powershell
npm run build
npm test
npm run validate:docs -- ai-pipeline/generatedDocs/runs/${input:runId:run-id}
```

Record actual outputs and failures in `verify-results.md`; do not claim unexecuted
checks passed.
