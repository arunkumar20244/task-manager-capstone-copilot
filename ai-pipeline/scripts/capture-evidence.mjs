import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = await realpath(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."));
const sensitiveName = /(^|[._-])(env|secret|secrets|token|tokens|credential|credentials|password|passwd|api[-_]?key|access[-_]?key|auth[-_]?token|private[-_]?key|id_(rsa|ed25519)|ssh|aws|kubeconfig|netrc|npmrc|pypirc)([._-]|$)/i;
const safeRunId = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const safeStage = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;

function containsSensitiveSegment(value) {
  return value.split(/[\\/]/).some((part) => sensitiveName.test(part));
}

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
    if (typeof file !== "string" || path.isAbsolute(file)
      || containsSensitiveSegment(file)) {
      throw new Error(`Refusing unsafe evidence path: ${file}`);
    }
    const candidate = path.resolve(canonicalRoot, file);
    const candidateRelative = path.relative(canonicalRoot, candidate);
    if (!candidateRelative || candidateRelative.startsWith(`..${path.sep}`)
      || candidateRelative === ".." || path.isAbsolute(candidateRelative)) {
      throw new Error(`Evidence path must refer to a file inside the repository: ${file}`);
    }
    let canonical;
    try {
      canonical = await realpath(candidate);
    } catch {
      throw new Error(`Evidence file does not exist: ${file}`);
    }
    const relative = path.relative(canonicalRoot, canonical);
    if (!relative || relative.startsWith(`..${path.sep}`) || relative === ".." || path.isAbsolute(relative)) {
      throw new Error(`Evidence path must refer to a file inside the repository: ${file}`);
    }
    if (containsSensitiveSegment(relative)) {
      throw new Error(`Refusing unsafe evidence path: ${file}`);
    }
    const info = await lstat(canonical);
    if (!info.isFile()) throw new Error(`Evidence path must be a regular file: ${file}`);
    const hash = createHash("sha256");
    let bytes = 0;
    for await (const chunk of createReadStream(canonical)) {
      hash.update(chunk);
      bytes += chunk.length;
    }
    artifacts.push({
      path: relative.split(path.sep).join("/"),
      bytes,
      sha256: hash.digest("hex")
    });
  }

  const timestamp = now.toISOString();
  const manifest = { runId, stage, capturedAt: timestamp, artifacts };
  const stamp = timestamp.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const outputDirectory = path.join(canonicalRoot, "ai-pipeline", "evidence", "runs", runId);
  await mkdir(outputDirectory, { recursive: true });
  const output = path.join(outputDirectory, `${stage}-${stamp}.json`);
  await writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`, { flag: "wx" });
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
