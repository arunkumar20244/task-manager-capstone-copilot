import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { build, requiredActivityScripts, requiredStages, requiredTemplates } from "../scripts/build.mjs";
import { parseActivityArguments, recordActivityEvent } from "../scripts/activity-log.mjs";
import { captureEvidence, parseArguments } from "../scripts/capture-evidence.mjs";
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
    assert.equal(manifest.documentationGuide, ".github/docs/E2E GUIDE.md");
    assert.equal(saved.stages.length, 8);
    assert.deepEqual(saved.stages.map((stage) => stage.name), requiredStages);
    const activityLogger = path.join(root, ".github", "scripts", "activity-log.mjs");
    await rm(activityLogger);
    await assert.rejects(build(root), /activity scripts: activity-log\.mjs/);
    await writeFile(activityLogger, "// activity logger");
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

test("orchestrator and guide distinguish stage routing from run-directory preflight", async () => {
  const orchestrator = await readFile(
    new URL("../../.github/agents/sdlc-orchestrator.agent.md", import.meta.url),
    "utf8"
  );
  const guide = await readFile(new URL("../docs/E2E GUIDE.md", import.meta.url), "utf8");

  assert.match(orchestrator, /delegate.*?best-effort/s);
  assert.match(orchestrator, /stop before the phase writes[\s\S]*select that numbered agent with `\/agent`/);
  assert.match(orchestrator, /Before writing any stage artifact, inspect[\s\S]*Never overwrite artifacts/);
  assert.match(orchestrator, /not an atomic lock/);

  assert.match(guide, /`\/agent` changes the\s+selected agent; `\/sdlc-<stage>` loads a skill but does not change the agent picker/);
  assert.match(guide, /For deterministic\s+stage-agent selection/);
  assert.match(guide, /If artifacts already exist, stop and confirm/);
  assert.match(guide, /does not lock against\s+concurrent writers/);
  assert.match(guide, /activity events/);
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
