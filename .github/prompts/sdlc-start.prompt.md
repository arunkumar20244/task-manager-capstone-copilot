---
name: sdlc-start
description: Run an end-to-end human-approved SDLC lifecycle from a story or supplied requirements.
agent: 00 - SDLC Orchestrator
---

Run the complete eight-stage workflow described in `.github/docs/E2E GUIDE.md` for this
story. A Jira ticket is optional: use the text or readable file I provide. Ask necessary
clarifying questions, confirm a unique run ID, and execute each stage in sequence using
its matching agent instructions and skill. Pause at each required human approval gate;
after I explicitly approve, continue with the next stage without asking me to switch
agents or restart the workflow. Do not perform Jira/Confluence writes, push a branch, or
create a PR without separate explicit approval. Never merge.

Story/source: ${input:story:Provide story text, a readable file, or an optional Jira URL/key}
Run ID: ${input:runId:Use a new unique run ID}
Target repository/context: ${input:context:Describe the target project and constraints}
