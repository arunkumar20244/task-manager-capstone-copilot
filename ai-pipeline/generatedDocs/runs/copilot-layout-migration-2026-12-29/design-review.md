# Design Review: Copilot Workflow Assets under `.github/`

## Review scope

Reviewed the approved run requirements and architecture, current root npm/CI entry
points, existing test layout/imports, path resolution in the Node scripts and PowerShell
gate, generated-document/evidence boundaries, and Copilot references to the assets
being moved.

## Findings

| ID | Severity | Finding | Affected requirement/component | Mitigation / status |
| --- | --- | --- | --- | --- |
| DR-1 | Medium | Moving the test file into hidden `.github/` makes relying on Node's implicit `node --test` discovery unnecessarily fragile; an empty discovery result could make `npm test` appear successful without executing the suite. | FR-3, FR-4; root `package.json` and `.github/tests/` | Set the root `test` script to explicitly run `.github/tests/`, and verify the actual test count/output. **Accepted by the user on 2026-12-29; architecture updated.** |
| DR-2 | Medium | The current asset paths are referenced from Copilot agents, skills, prompts, instructions, package scripts, the PowerShell gate, test imports/assertions, and Markdown links. A partial move could leave stale paths or break stage execution. | FR-1, FR-3, FR-5; all migrated references | Update references as one migration; add path assertions where useful; search the repository for obsolete implementation paths and validate Markdown links/content before completion. **Mitigation accepted in this review.** |
| DR-3 | Low | The evidence and document validators intentionally resolve output under `ai-pipeline/`, while their implementation moves to `.github/scripts/`. Incorrect root calculations could silently redirect or reject valid run output. | FR-2, FR-4; `.github/scripts/` | Preserve repository-root resolution relative to the script location and add/use tests proving generated output remains under the existing `ai-pipeline/` run/evidence paths. **Mitigation accepted in this review.** |

## Accepted residual risks

- Copilot/VS Code versions and organization policies may expose custom agent features
  differently; this layout migration does not change those external behaviors.
- External Jira, Confluence, GitHub authentication, and publication remain optional and
  are not exercised by local layout tests.
- Old references could exist outside tracked repository files; repository checks can
  only verify the checked-in workspace.

## Approval gate

DR-1 through DR-3 have bounded, testable mitigations within the approved architecture.
The user accepted the explicit test target for DR-1; the architecture records that
decision.

## Approval status

- **Design review:** Approved by the user (session approval) on 2026-12-29.
