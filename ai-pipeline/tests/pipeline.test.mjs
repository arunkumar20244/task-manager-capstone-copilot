import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { build, requiredStages, requiredTemplates } from "../scripts/build.mjs";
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
      ".github/instructions", ".github/workflows", ".vscode", "ai-pipeline/templates"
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
      await writeFile(path.join(root, "ai-pipeline", "templates", template), `# ${template}`);
    }
    for (const guidance of [
      ".github/copilot-instructions.md",
      ".github/instructions/sdlc-artifacts.instructions.md",
      ".github/instructions/secure-workflow.instructions.md",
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
    const saved = JSON.parse(await readFile(path.join(root, "ai-pipeline", "dist", "pipeline-manifest.json"), "utf8"));
    assert.equal(manifest.stages.length, 8);
    assert.equal(manifest.templates.length, 10);
    assert.equal(saved.stages.length, 8);
    assert.deepEqual(saved.stages.map((stage) => stage.name), requiredStages);
    const firstManifest = await readFile(path.join(root, "ai-pipeline", "dist", "pipeline-manifest.json"), "utf8");
    await build(root);
    assert.equal(await readFile(path.join(root, "ai-pipeline", "dist", "pipeline-manifest.json"), "utf8"), firstManifest);
  });
});

test("build fails explicitly when a required stage agent is missing", async () => {
  await withTemporaryDirectory(async (root) => {
    for (const directory of [
      ".github/agents", ".github/skills", ".github/prompts", ".github/hooks",
      ".github/instructions", ".github/workflows", ".vscode", "ai-pipeline/templates"
    ]) {
      await mkdir(path.join(root, directory), { recursive: true });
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
  const guide = await readFile(new URL("../E2E GUIDE.md", import.meta.url), "utf8");

  assert.match(orchestrator, /delegate.*?best-effort/s);
  assert.match(orchestrator, /stop before the phase writes[\s\S]*select that numbered agent with `\/agent`/);
  assert.match(orchestrator, /Before writing any stage artifact, inspect[\s\S]*Never overwrite artifacts/);
  assert.match(orchestrator, /not an atomic lock/);

  assert.match(guide, /`\/agent` changes the\s+selected agent; `\/sdlc-<stage>` loads a skill but does not change the agent picker/);
  assert.match(guide, /For deterministic\s+stage-agent selection/);
  assert.match(guide, /If artifacts already exist, stop and confirm/);
  assert.match(guide, /does not lock against\s+concurrent writers/);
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
