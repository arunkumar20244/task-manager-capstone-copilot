---
name: sdlc-stage
description: Run exactly one named SDLC stage in an existing run directory.
agent: 00 - SDLC Orchestrator
---

Run only the requested stage using its focused `.github/agents/sdlc-*.agent.md` agent
and matching skill. Verify the preceding approved outputs first, write only to this
run's `ai-pipeline/generatedDocs/runs/<run-id>/` directory, report the output path,
and stop at the stage's human approval gate.
Do not skip dependencies or perform external writes.

Stage: ${input:stage:Name one of requirements, architecture, design review, planning, implementation, code review, verification, or PR/documentation sync}
Run ID: ${input:runId:Existing ai-pipeline/generatedDocs/runs/<run-id> directory}
