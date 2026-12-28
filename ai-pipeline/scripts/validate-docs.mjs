import { access, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const requiredDocuments = new Map([
  ["requirements.md", ["acceptance criteria", "assumptions"]],
  ["architecture.md", ["component", "data"]],
  ["design-review.md", ["finding", "risk"]],
  ["impl-plan.md", ["task", "dependencies"]],
  ["implementation-summary.md", ["files changed", "known limitations"]],
  ["code-review-report.md", ["finding", "severity"]],
  ["verify-results.md", ["command", "result"]],
  ["documentation-links.md", ["jira", "confluence"]],
  ["changelog.md", ["change", "release"]],
  ["pr-summary.md", ["summary", "changes made", "test evidence", "known limitations", "reviewer checklist"]]
]);

export async function resolveRunDirectory(suppliedDirectory, root = projectRoot) {
  const canonicalRoot = await realpath(root);
  const runsDirectory = await realpath(path.join(canonicalRoot, "ai-pipeline", "generatedDocs", "runs"));
  const directory = path.resolve(canonicalRoot, suppliedDirectory);
  const requestedRelative = path.relative(runsDirectory, directory);
  if (!requestedRelative || requestedRelative === ".." || requestedRelative.startsWith(`..${path.sep}`)
    || path.isAbsolute(requestedRelative)) {
    throw new Error("The run directory must be a child of ai-pipeline/generatedDocs/runs.");
  }
  let canonicalDirectory;
  try {
    canonicalDirectory = await realpath(directory);
  } catch {
    throw new Error(`The run directory does not exist: ${suppliedDirectory}`);
  }
  const relative = path.relative(runsDirectory, canonicalDirectory);
  if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error("The run directory must be a child of ai-pipeline/generatedDocs/runs.");
  }
  return canonicalDirectory;
}

export async function validateDocuments(directory) {
  const errors = [];
  for (const [name, requiredTerms] of requiredDocuments) {
    const documentPath = path.join(directory, name);
    try {
      await access(documentPath);
    } catch {
      errors.push(`${name}: missing`);
      continue;
    }

    const content = await readFile(documentPath, "utf8");
    if (!content.trim()) {
      errors.push(`${name}: empty`);
      continue;
    }
      const normalized = content.toLowerCase();
    for (const term of requiredTerms) {
      if (!normalized.includes(term)) errors.push(`${name}: missing required section or term "${term}"`);
    }
  }
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const suppliedDirectory = process.argv[2];
  if (!suppliedDirectory || suppliedDirectory.startsWith("--")) {
    console.error("Usage: node ai-pipeline/scripts/validate-docs.mjs <run-directory>");
    process.exitCode = 2;
  } else {
    let directory;
    try {
      directory = await resolveRunDirectory(suppliedDirectory);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
    if (directory) {
      const errors = await validateDocuments(directory);
      if (errors.length) {
        console.error(`Documentation validation failed for ${path.relative(projectRoot, directory)}:`);
        for (const error of errors) console.error(`- ${error}`);
        process.exitCode = 1;
      } else {
        console.log(`Documentation validation passed for ${path.relative(projectRoot, directory)} (${requiredDocuments.size} documents).`);
      }
    }
  }
}
