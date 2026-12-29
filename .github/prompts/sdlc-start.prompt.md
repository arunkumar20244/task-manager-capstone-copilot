---
name: sdlc-start
description: Start a human-reviewed SDLC run from a real story or supplied requirements.
agent: 00 - SDLC Orchestrator
---

Start the eight-stage workflow described in `.github/docs/E2E GUIDE.md`. Read the actual
story I provide, ask clarifying questions before documenting assumptions, confirm a unique run
ID, and begin with the requirements stage only. Do not write to Jira/Confluence,
publish branches, create PRs, or merge without separate explicit approval.

Story/source: ${input:story:Provide the story text, Jira URL/key, or source document}
Run ID: ${input:runId:Use a new unique run ID}
Target repository/context: ${input:context:Describe the target project and constraints}
