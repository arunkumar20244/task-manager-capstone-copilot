import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  build,
  requiredActivityScripts,
  requiredStages,
  requiredTemplates,
  requiredWorkflowScripts
} from "../scripts/build.mjs";
import { parseActivityArguments, recordActivityEvent } from "../scripts/activity-log.mjs";
import { captureEvidence, parseArguments } from "../scripts/capture-evidence.mjs";
import { parseStageGateArguments, recordStageGate } from "../scripts/stage-gate.mjs";
import { requiredDocuments, resolveRunDirectory, validateDocuments } from "../scripts/validate-docs.mjs";

async function withTemporaryDirectory(callback) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "copilot-sdlc-test-"));
  try {
    await callback(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("build emits a manifest for all eight stage agents, skills, and prompts", async () => {
  await withTemporaryDirectory(async (root) => {
    for (const directory of [
      ".github/agents", ".github/skills", ".github/prompts", ".github/hooks",
      ".github/instructions", ".github/workflows", ".github/docs", ".github/templates",
      ".github/scripts", ".vscode"
    ]) {
      await mkdir(path.join(root, directory), { recursive: true });
    }
    for (const stage of requiredStages) {
      await writeFile(path.join(root, ".github", "agents", `${stage}.agent.md`), `# ${stage}`);
      const skillPath = path.join(root, ".github", "skills", stage);
      await mkdir(skillPath);
      await writeFile(path.join(skillPath, "SKILL.md"), `# ${stage}`);
    }
    await writeFile(path.join(root, ".github", "agents", "sdlc-orchestrator.agent.md"), "# Orchestrator");
    for (const prompt of ["sdlc-start.prompt.md", "sdlc-stage.prompt.md", "sdlc-verify.prompt.md", "sdlc-release.prompt.md"]) {
      await writeFile(path.join(root, ".github", "prompts", prompt), "# Prompt");
    }
    for (const template of requiredTemplates) {
      await writeFile(path.join(root, ".github", "templates", template), `# ${template}`);
    }
    for (const script of requiredActivityScripts) {
      await writeFile(path.join(root, ".github", "scripts", script), `// ${script}`);
    }
    for (const script of requiredWorkflowScripts) {
      await writeFile(path.join(root, ".github", "scripts", script), `# ${script}`);
    }
    for (const guidance of [
      ".github/copilot-instructions.md",
      ".github/instructions/sdlc-artifacts.instructions.md",
      ".github/instructions/secure-workflow.instructions.md",
      ".github/docs/E2E GUIDE.md",
      ".github/workflows/verify.yml"
    ]) {
      await writeFile(path.join(root, guidance), "# Guidance");
    }
    await writeFile(path.join(root, ".github", "hooks", "sdlc-pipeline.json"), JSON.stringify({ version: 1, hooks: {} }));
    await writeFile(path.join(root, "package.json"), JSON.stringify({ version: "1.0.0" }));
    await writeFile(path.join(root, ".vscode", "mcp.json"), JSON.stringify({
      servers: { atlassian: { type: "http", url: "https://example.invalid/mcp" } }
    }));

    const manifest = await build(root);
    const saved = JSON.parse(await readFile(path.join(root, ".github", "dist", "pipeline-manifest.json"), "utf8"));
    assert.equal(manifest.stages.length, 8);
    assert.equal(manifest.templates.length, 10);
    assert.equal(manifest.templates[0], ".github/templates/requirements.md");
    assert.equal(manifest.activityLogger, ".github/scripts/activity-log.mjs");
    assert.equal(manifest.stageGate, ".github/scripts/stage-gate.mjs");
    assert.equal(manifest.runSetupScript, ".github/scripts/New-SdlcRun.ps1");
    assert.equal(manifest.localGatesScript, ".github/scripts/Invoke-SdlcGate.ps1");
    assert.equal(manifest.releaseScript, ".github/scripts/Invoke-SdlcRelease.ps1");
    assert.equal(manifest.documentationGuide, ".github/docs/E2E GUIDE.md");
    assert.equal(saved.stages.length, 8);
    assert.deepEqual(saved.stages.map((stage) => stage.name), requiredStages);
    const activityLogger = path.join(root, ".github", "scripts", "activity-log.mjs");
    await rm(activityLogger);
    await assert.rejects(build(root), /activity scripts: activity-log\.mjs/);
    await writeFile(activityLogger, "// activity logger");
    await rm(path.join(root, ".github", "scripts", "Invoke-SdlcRelease.ps1"));
    await assert.rejects(build(root), /workflow scripts: Invoke-SdlcRelease\.ps1/);
    await writeFile(path.join(root, ".github", "scripts", "Invoke-SdlcRelease.ps1"), "# release helper");
    const firstManifest = await readFile(path.join(root, ".github", "dist", "pipeline-manifest.json"), "utf8");
    await build(root);
    assert.equal(await readFile(path.join(root, ".github", "dist", "pipeline-manifest.json"), "utf8"), firstManifest);
  });
});

test("build fails explicitly when a required stage agent is missing", async () => {
  await withTemporaryDirectory(async (root) => {
    for (const directory of [
      ".github/agents", ".github/skills", ".github/prompts", ".github/hooks",
      ".github/instructions", ".github/workflows", ".github/docs", ".github/templates",
      ".github/scripts", ".vscode"
    ]) {
      await mkdir(path.join(root, directory), { recursive: true });
    }
    for (const script of requiredActivityScripts) {
      await writeFile(path.join(root, ".github", "scripts", script), `// ${script}`);
    }
    await writeFile(path.join(root, ".github", "hooks", "sdlc-pipeline.json"), JSON.stringify({ version: 1, hooks: {} }));
    await writeFile(path.join(root, "package.json"), JSON.stringify({ version: "1.0.0" }));
    await assert.rejects(build(root), /Required pipeline assets are missing/);
  });
});

test("orchestrator runs stages sequentially through explicit approval gates", async () => {
  const orchestrator = await readFile(
    new URL("../../.github/agents/sdlc-orchestrator.agent.md", import.meta.url),
    "utf8"
  );
  const startPrompt = await readFile(
    new URL("../prompts/sdlc-start.prompt.md", import.meta.url),
    "utf8"
  );
  const guide = await readFile(new URL("../docs/E2E GUIDE.md", import.meta.url), "utf8");
  const releaseHelper = await readFile(new URL("../scripts/Invoke-SdlcRelease.ps1", import.meta.url), "utf8");

  assert.match(orchestrator, /Execute requirements, architecture, design review, planning, implementation, code\s+review, verification, and PR\/documentation preparation sequentially/);
  assert.match(orchestrator, /Otherwise,\s+perform that one phase yourself/);
  assert.match(orchestrator, /Once approved in this conversation,?\s+automatically continue/);
  assert.match(orchestrator, /A Jira ticket is not\s+required/);
  assert.match(orchestrator, /Before writing any stage artifact, inspect[\s\S]*Never overwrite artifacts/);
  assert.match(orchestrator, /not an atomic lock/);

  assert.match(startPrompt, /Run the complete eight-stage workflow/);
  assert.match(startPrompt, /after I explicitly approve, continue with the next stage/);
  assert.match(guide, /continues in the same conversation after you approve/);
  assert.match(guide, /You do not need to switch agents or reissue the start prompt/);
  assert.match(guide, /refuses an existing run unless\s+`-Continue` is supplied/);
  assert.match(guide, /lock against concurrent writers/);
  assert.match(guide, /activity events/);
  assert.match(guide, /Full workflow \(recommended\)/);
  assert.match(guide, /Execute stages individually/);
  assert.match(guide, /Stage-gate script behavior/);
  assert.match(guide, /npm run stage:gate/);
  assert.match(guide, /New-SdlcRun\.ps1/);
  assert.match(guide, /Invoke-SdlcRelease\.ps1/);
  assert.match(guide, /-Gate Final -RunId \$runId/);
  assert.match(guide, /One command replaces separate final build\/test and document-validation commands/);
  assert.match(guide, /-Action PullRequest/);
  assert.match(guide, /-Action PullRequestStatus/);
  assert.match(guide, /pr-summary\.md/);
  assert.match(guide, /PR approval, and PR\/CI status events are recorded under the run's/);
  assert.doesNotMatch(guide, /^\s*git add\s/m);
  assert.doesNotMatch(guide, /\bgh pr create\b/);
  assert.doesNotMatch(guide, /^\s*gh pr (view|checks|list)\b/m);
  assert.match(releaseHelper, /SupportsShouldProcess/);
  assert.match(releaseHelper, /Write-ReleaseApproval/);
  assert.match(releaseHelper, /"--body-file", \$prSummary/);
  assert.match(releaseHelper, /function Resolve-BaseBranch/);
  assert.match(releaseHelper, /"PullRequestStatus" \{/);
  assert.match(releaseHelper, /"pull-request-ci"/);
  assert.match(releaseHelper, /if \(\$WhatIfPreference\)[\s\S]{0,180}no activity event was written/);

  for (const stage of [
    "Stage 1 — Requirements",
    "Stage 2 — Architecture",
    "Stage 3 — Design review",
    "Stage 4 — Implementation plan",
    "Stage 5 — Implementation",
    "Stage 6 — Code review",
    "Stage 7 — Verification",
    "Stage 8 — PR and documentation preparation"
  ]) {
    assert.ok(guide.includes(stage), `E2E guide is missing ${stage}`);
  }
});

test("stage gate records starts and approved completions with artifact fingerprints", async () => {
  await withTemporaryDirectory(async (root) => {
    const runDirectory = path.join(root, "ai-pipeline", "generatedDocs", "runs", "demo-1");
    await mkdir(runDirectory, { recursive: true });
    await writeFile(path.join(runDirectory, "requirements.md"), "Approved acceptance criteria");

    assert.deepEqual(parseStageGateArguments([
      "--run-id", "demo-1", "--stage", "requirements", "--action", "start"
    ]), { runId: "demo-1", stage: "requirements", action: "start" });
    assert.deepEqual(parseStageGateArguments([
      "--run-id", "demo-1", "--stage", "requirements", "--action", "complete", "--approval", "approved"
    ]), { runId: "demo-1", stage: "requirements", action: "complete", approval: "approved" });
    assert.throws(() => parseStageGateArguments([
      "--run-id", "demo-1", "--stage", "requirements", "--action", "complete"
    ]), /requires --approval approved/);
    await assert.rejects(
      recordStageGate({ runId: "demo-1", stage: "requirements", action: "complete" }, root),
      /requires explicit approval/
    );
    assert.throws(() => parseStageGateArguments([
      "--run-id", "demo-1", "--stage", "../unsafe", "--action", "start"
    ]), /--stage/);
    assert.throws(() => parseStageGateArguments([
      "--run-id", "demo-1", "--stage", "requirements", "--action", "start", "--approval", "approved"
    ]), /only be used with --action complete/);

    await recordStageGate({ runId: "demo-1", stage: "requirements", action: "start" }, root);
    await recordStageGate({
      runId: "demo-1", stage: "requirements", action: "complete", approval: "approved"
    }, root);
    const activityDirectory = path.join(root, "ai-pipeline", "evidence", "runs", "demo-1", "activity");
    const events = await Promise.all((await readdir(activityDirectory)).map(async (file) => (
      JSON.parse(await readFile(path.join(activityDirectory, file), "utf8"))
    )));
    assert.deepEqual(events.map((event) => event.event).sort(), [
      "approval", "artifact", "phase-end", "phase-start"
    ]);
    const artifact = events.find((event) => event.event === "artifact");
    assert.equal(artifact.artifacts[0].path, "ai-pipeline/generatedDocs/runs/demo-1/requirements.md");
    assert.equal(artifact.artifacts[0].bytes, Buffer.byteLength("Approved acceptance criteria"));
    assert.equal(events.find((event) => event.event === "approval").outcome, "approved");
    assert.equal(events.find((event) => event.event === "phase-end").outcome, "completed");
  });
});

test("stage gate records rejected approvals as blocked phases", async () => {
  await withTemporaryDirectory(async (root) => {
    await recordStageGate({ runId: "demo-1", stage: "architecture", action: "rejected" }, root);
    const activityDirectory = path.join(root, "ai-pipeline", "evidence", "runs", "demo-1", "activity");
    const events = await Promise.all((await readdir(activityDirectory)).map(async (file) => (
      JSON.parse(await readFile(path.join(activityDirectory, file), "utf8"))
    )));
    assert.equal(events.find((event) => event.event === "approval").outcome, "rejected");
    assert.equal(events.find((event) => event.event === "phase-end").outcome, "blocked");
  });
});

test("stage gate rejects completion when required outputs are missing or empty", async () => {
  await withTemporaryDirectory(async (root) => {
    const runDirectory = path.join(root, "ai-pipeline", "generatedDocs", "runs", "demo-1");
    await mkdir(runDirectory, { recursive: true });
    await assert.rejects(
      recordStageGate({
        runId: "demo-1", stage: "architecture", action: "complete", approval: "approved"
      }, root),
      /does not exist/
    );
    await writeFile(path.join(runDirectory, "changelog.md"), "Release note");
    await writeFile(path.join(runDirectory, "pr-summary.md"), "Summary");
    await writeFile(path.join(runDirectory, "documentation-links.md"), "");
    await assert.rejects(
      recordStageGate({
        runId: "demo-1", stage: "pr-doc-sync", action: "complete", approval: "approved"
      }, root),
      /is empty/
    );
    await assert.deepEqual(await readdir(path.join(root, "ai-pipeline", "evidence")).catch(() => []), []);
    await writeFile(path.join(runDirectory, "documentation-links.md"), "Jira: Not configured; Confluence: Not configured");
    const result = await recordStageGate({
      runId: "demo-1", stage: "pr-doc-sync", action: "complete", approval: "approved"
    }, root);
    assert.equal(result.records[0].artifacts.length, 3);
  });
});

test("argument parsing requires a safe run id, stage, and files", () => {
  assert.deepEqual(parseArguments([
    "--run-id", "demo-1", "--stage", "verification", "--file", "docs/report.md"
  ]), { runId: "demo-1", stage: "verification", files: ["docs/report.md"] });
  assert.throws(() => parseArguments(["--run-id", "../unsafe", "--stage", "qa", "--file", "README.md"]), /--run-id/);
  assert.throws(() => parseArguments(["--run-id", "demo", "--stage", "qa"]), /at least one file/);
});

test("evidence stores artifact hashes, not contents, and refuses secrets and overwrites", async () => {
  await withTemporaryDirectory(async (root) => {
    await mkdir(path.join(root, "evidence"), { recursive: true });
    await writeFile(path.join(root, "report.md"), "verified output");
    const at = new Date("2026-12-28T00:00:00.000Z");
    const first = await captureEvidence({ runId: "demo-1", stage: "verify", files: ["report.md"] }, root, at);
    assert.equal(first.manifest.artifacts[0].bytes, Buffer.byteLength("verified output"));
    assert.equal(first.manifest.artifacts[0].sha256.length, 64);
    assert.equal(JSON.stringify(first.manifest).includes("verified output"), false);
    const activityDirectory = path.join(root, "ai-pipeline", "evidence", "runs", "demo-1", "activity");
    const activityFile = (await readdir(activityDirectory))[0];
    const activity = JSON.parse(await readFile(path.join(activityDirectory, activityFile), "utf8"));
    assert.equal(activity.event, "artifact");
    assert.equal(activity.artifacts[0].sha256, first.manifest.artifacts[0].sha256);
    await assert.rejects(
      captureEvidence({ runId: "demo-1", stage: "verify", files: ["report.md"] }, root, at),
      { code: "EEXIST" }
    );
    await writeFile(path.join(root, ".env"), "DO_NOT_CAPTURE=secret");
    await writeFile(path.join(root, "secret.txt"), "DO_NOT_CAPTURE=secret");
    await assert.rejects(
      captureEvidence({ runId: "demo-1", stage: "verify", files: [".env"] }, root, at),
      /unsafe evidence path/
    );
    await assert.rejects(
      captureEvidence({ runId: "demo-1", stage: "verify", files: ["secret.txt"] }, root, at),
      /unsafe evidence path/
    );
    await assert.rejects(
      captureEvidence({ runId: "demo-1", stage: "verify", files: [path.join("..", "outside.md")] }, root, at),
      /inside the repository/
    );
  });
});

test("activity records phase, approval, and check outcomes as separate metadata-only events", async () => {
  await withTemporaryDirectory(async (root) => {
    const now = new Date("2026-12-28T00:00:00.000Z");
    const phaseStart = await recordActivityEvent(
      { runId: "demo-1", stage: "requirements", event: "phase-start" },
      root,
      now,
      "00000000-0000-4000-8000-000000000001"
    );
    const approval = await recordActivityEvent(
      { runId: "demo-1", stage: "requirements", event: "approval", outcome: "approved" },
      root,
      now,
      "00000000-0000-4000-8000-000000000002"
    );
    const failedCheck = await recordActivityEvent(
      {
        runId: "demo-1",
        stage: "verification",
        event: "check-end",
        checkId: "document-validation",
        outcome: "failed",
        exitCode: 1
      },
      root,
      now,
      "00000000-0000-4000-8000-000000000003"
    );
    const blockedPhase = await recordActivityEvent(
      { runId: "demo-1", stage: "design-review", event: "phase-end", outcome: "blocked" },
      root,
      now,
      "00000000-0000-4000-8000-000000000005"
    );
    const notRunCheck = await recordActivityEvent(
      {
        runId: "demo-1",
        stage: "verification",
        event: "check-end",
        checkId: "document-validation",
        outcome: "not-run"
      },
      root,
      now,
      "00000000-0000-4000-8000-000000000006"
    );

    assert.notEqual(phaseStart.output, approval.output);
    assert.equal(phaseStart.record.event, "phase-start");
    assert.equal(approval.record.outcome, "approved");
    assert.equal(failedCheck.record.summary, "Check failed with exit code 1.");
    assert.equal(blockedPhase.record.outcome, "blocked");
    assert.equal(notRunCheck.record.outcome, "not-run");
    assert.equal("actor" in approval.record, false);
    assert.equal("output" in failedCheck.record, false);
    assert.equal(failedCheck.record.occurredAt, now.toISOString());
    await assert.rejects(
      recordActivityEvent(
        { runId: "demo-1", stage: "requirements", event: "phase-start" },
        root,
        now,
        "00000000-0000-4000-8000-000000000001"
      ),
      { code: "EEXIST" }
    );
    await assert.rejects(
      recordActivityEvent({
        runId: "demo-1",
        stage: "requirements",
        event: "phase-start",
        prompt: "must not be recorded"
      }, root),
      /Unsupported activity field/
    );
    assert.deepEqual(parseActivityArguments([
      "--run-id", "demo-1", "--stage", "verification", "--event", "check-end",
      "--check-id", "build-and-test", "--outcome", "failed", "--exit-code", "1"
    ]), {
      runId: "demo-1",
      stage: "verification",
      event: "check-end",
      checkId: "build-and-test",
      outcome: "failed",
      exitCode: 1
    });
    assert.throws(() => parseActivityArguments([
      "--run-id", "demo-1", "--stage", "verification", "--event", "check-end",
      "--check-id", "build-and-test", "--outcome", "failed", "--output", "raw output"
    ]), /Unknown option/);
  });
});

test("artifact activity records hashes without contents and rejects sensitive paths", async () => {
  await withTemporaryDirectory(async (root) => {
    await writeFile(path.join(root, "requirements.md"), "approved requirement");
    const { record } = await recordActivityEvent({
      runId: "demo-1",
      stage: "requirements",
      event: "artifact",
      files: ["requirements.md"]
    }, root, new Date("2026-12-28T00:00:00.000Z"), "00000000-0000-4000-8000-000000000004");

    assert.equal(record.artifacts[0].path, "requirements.md");
    assert.equal(record.artifacts[0].bytes, Buffer.byteLength("approved requirement"));
    assert.equal(record.artifacts[0].sha256.length, 64);
    assert.equal(JSON.stringify(record).includes("approved requirement"), false);
    await assert.rejects(recordActivityEvent({
      runId: "demo-1",
      stage: "requirements",
      event: "artifact",
      files: ["../outside.md"]
    }, root), /inside the repository/);
    await assert.rejects(recordActivityEvent({
      runId: "demo-1",
      stage: "requirements",
      event: "artifact",
      files: [".env"]
    }, root), /unsafe evidence path/);
  });
});

test("activity CLI validates event fields and supported outcomes", () => {
  assert.deepEqual(parseActivityArguments([
    "--run-id", "demo-1", "--stage", "verification", "--event", "check-end",
    "--check-id", "build", "--outcome", "failed", "--exit-code", "1"
  ]), {
    runId: "demo-1",
    stage: "verification",
    event: "check-end",
    checkId: "build",
    outcome: "failed",
    exitCode: 1
  });
  assert.throws(() => parseActivityArguments([
    "--run-id", "demo-1", "--stage", "verification", "--event", "phase-start", "--outcome", "approved"
  ]), /fields are invalid/);
  assert.throws(() => parseActivityArguments([
    "--run-id", "demo-1", "--stage", "verification", "--event", "check-end",
    "--check-id", "build", "--outcome", "failed", "--exit-code", "0"
  ]), /cannot have exit code 0/);
});

test("document validator accepts complete nonempty artifacts and reports missing and empty files", async () => {
  await withTemporaryDirectory(async (root) => {
    assert.deepEqual(requiredTemplates, [...requiredDocuments.keys()]);
    for (const [name, terms] of requiredDocuments) {
      await writeFile(path.join(root, name), `# ${name}\n\n${terms.join("\n")}\n`);
    }
    assert.deepEqual(await validateDocuments(root), []);
    await writeFile(path.join(root, "verify-results.md"), "");
    await rm(path.join(root, "requirements.md"));
    const errors = await validateDocuments(root);
    assert.ok(errors.some((error) => error === "requirements.md: missing"));
    assert.ok(errors.some((error) => error === "verify-results.md: empty"));
  });
});

test("document validator restricts run paths to existing ai-pipeline run children", async () => {
  await withTemporaryDirectory(async (root) => {
    const runDirectory = path.join(root, "ai-pipeline", "generatedDocs", "runs", "demo");
    await mkdir(runDirectory, { recursive: true });
    assert.equal(
      await resolveRunDirectory("ai-pipeline/generatedDocs/runs/demo", root),
      await realpath(runDirectory)
    );
    await assert.rejects(resolveRunDirectory("README.md", root), /child of ai-pipeline\/generatedDocs\/runs/);
    await assert.rejects(
      resolveRunDirectory("ai-pipeline/generatedDocs/runs/../../../../README.md", root),
      /child of ai-pipeline\/generatedDocs\/runs/
    );
    await assert.rejects(resolveRunDirectory("ai-pipeline/generatedDocs/runs/missing", root), /does not exist/);
  });
});
