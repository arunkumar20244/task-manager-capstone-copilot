import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, realpath } from "node:fs/promises";
import path from "node:path";

const sensitiveName = /(^|[._-])(env|secret|secrets|token|tokens|credential|credentials|password|passwd|api[-_]?key|access[-_]?key|auth[-_]?token|private[-_]?key|id_(rsa|ed25519)|ssh|aws|kubeconfig|netrc|npmrc|pypirc)([._-]|$)/i;

function containsSensitiveSegment(value) {
  return value.split(/[\\/]/).some((part) => sensitiveName.test(part));
}

export async function inspectEvidenceFile(file, root) {
  const canonicalRoot = await realpath(root);
  if (typeof file !== "string" || path.isAbsolute(file) || containsSensitiveSegment(file)) {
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
  if (!info.isFile()) throw new Error(`Evidence path must refer to a regular file: ${file}`);

  const hash = createHash("sha256");
  let bytes = 0;
  for await (const chunk of createReadStream(canonical)) {
    hash.update(chunk);
    bytes += chunk.length;
  }
  return {
    path: relative.split(path.sep).join("/"),
    bytes,
    sha256: hash.digest("hex")
  };
}
