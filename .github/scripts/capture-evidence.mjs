import { mkdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { recordActivityEvent } from "./activity-log.mjs";
import { inspectEvidenceFile } from "./evidence-utils.mjs";

const projectRoot = await realpath(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."));
const safeRunId = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const safeStage = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;

export function parseArguments(args) {
  const parsed = { files: [] };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--file") {
      if (!args[index + 1]) throw new Error("--file requires a repository-relative path.");
      parsed.files.push(args[++index]);
      continue;
    }
    if (!["--run-id", "--stage"].includes(argument)) {
      throw new Error(`Unknown option: ${argument}`);
    }
    if (!args[index + 1] || args[index + 1].startsWith("--")) {
      throw new Error(`${argument} requires a value.`);
    }
    const key = argument.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    if (parsed[key] !== undefined) throw new Error(`${argument} may only be provided once.`);
    parsed[key] = args[++index];
  }
  if (!parsed.runId || !safeRunId.test(parsed.runId)) {
    throw new Error("--run-id must be 1-80 safe letters, digits, dots, underscores, or hyphens.");
  }
  if (!parsed.stage || !safeStage.test(parsed.stage)) {
    throw new Error("--stage must be 1-40 safe letters, digits, dots, underscores, or hyphens.");
  }
  if (parsed.files.length === 0) throw new Error("Provide at least one file with --file.");
  return parsed;
}

export async function captureEvidence({ runId, stage, files }, root = projectRoot, now = new Date()) {
  if (typeof runId !== "string" || !safeRunId.test(runId)) {
    throw new Error("Evidence run ID must contain only safe letters, digits, dots, underscores, or hyphens.");
  }
  if (typeof stage !== "string" || !safeStage.test(stage)) {
    throw new Error("Evidence stage must contain only safe letters, digits, dots, underscores, or hyphens.");
  }
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error("Provide at least one file to capture as evidence.");
  }
  const canonicalRoot = await realpath(root);
  const artifacts = [];
  for (const file of files) {
    artifacts.push(await inspectEvidenceFile(file, canonicalRoot));
  }

  const timestamp = now.toISOString();
  const manifest = { runId, stage, capturedAt: timestamp, artifacts };
  const stamp = timestamp.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const outputDirectory = path.join(canonicalRoot, "ai-pipeline", "evidence", "runs", runId);
  await mkdir(outputDirectory, { recursive: true });
  const output = path.join(outputDirectory, `${stage}-${stamp}.json`);
  await writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`, { flag: "wx" });
  await recordActivityEvent({ runId, stage, event: "artifact", files }, canonicalRoot, now);
  return { output, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { output, manifest } = await captureEvidence(parseArguments(process.argv.slice(2)));
    console.log(`Captured SHA-256 evidence for ${manifest.artifacts.length} file(s): ${path.relative(projectRoot, output)}`);
  } catch (error) {
    console.error(`Evidence capture failed: ${error.message}`);
    process.exitCode = 1;
  }
}
