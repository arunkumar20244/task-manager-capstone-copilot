import { realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { recordActivityEvent } from "./activity-log.mjs";
import { inspectEvidenceFile } from "./evidence-utils.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const safeRunId = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const stageArtifacts = new Map([
  ["requirements", ["requirements.md"]],
  ["architecture", ["architecture.md"]],
  ["design-review", ["design-review.md"]],
  ["planning", ["impl-plan.md"]],
  ["implementation", ["implementation-summary.md"]],
  ["code-review", ["code-review-report.md"]],
  ["verification", ["verify-results.md"]],
  ["pr-doc-sync", ["changelog.md", "pr-summary.md", "documentation-links.md"]]
]);
const actions = new Set(["start", "complete", "blocked", "rejected"]);

function readOption(args, index, option) {
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`${option} requires a value.`);
  return value;
}

export function parseStageGateArguments(args) {
  const parsed = {};
  for (let index = 0; index < args.length; index += 1) {
    const option = args[index];
    if (!["--run-id", "--stage", "--action", "--approval"].includes(option)) {
      throw new Error(`Unknown option: ${option}`);
    }
    const key = option.slice(2);
    if (parsed[key] !== undefined) throw new Error(`${option} may only be provided once.`);
    parsed[key] = readOption(args, index, option);
    index += 1;
  }

  if (!parsed["run-id"] || !safeRunId.test(parsed["run-id"])) {
    throw new Error("--run-id must contain 1-80 safe letters, digits, dots, underscores, or hyphens.");
  }
  if (!stageArtifacts.has(parsed.stage)) {
    throw new Error(`--stage must be one of: ${[...stageArtifacts.keys()].join(", ")}.`);
  }
  if (!actions.has(parsed.action)) {
    throw new Error("--action must be start, complete, blocked, or rejected.");
  }
  if (parsed.action === "complete" && parsed.approval !== "approved") {
    throw new Error("Completing a stage requires --approval approved after human approval.");
  }
  if (parsed.action !== "complete" && parsed.approval !== undefined) {
    throw new Error("--approval may only be used with --action complete.");
  }

  return {
    runId: parsed["run-id"],
    stage: parsed.stage,
    action: parsed.action,
    ...(parsed.approval === undefined ? {} : { approval: parsed.approval })
  };
}

export async function recordStageGate({ runId, stage, action, approval }, root = projectRoot) {
  if (typeof runId !== "string" || !safeRunId.test(runId)) {
    throw new Error("Run ID is invalid.");
  }
  if (!stageArtifacts.has(stage)) throw new Error("Stage is invalid.");
  if (!actions.has(action)) throw new Error("Action is invalid.");
  if (action === "complete" && approval !== "approved") {
    throw new Error("Completing a stage requires explicit approval.");
  }
  if (action !== "complete" && approval !== undefined) {
    throw new Error("Approval is only valid when completing a stage.");
  }

  const canonicalRoot = await realpath(root);
  if (action === "start") {
    return recordActivityEvent({ runId, stage, event: "phase-start" }, canonicalRoot);
  }

  if (action === "complete") {
    const runDirectory = path.join("ai-pipeline", "generatedDocs", "runs", runId);
    const files = stageArtifacts.get(stage).map((file) => path.join(runDirectory, file));
    for (const file of files) {
      const metadata = await inspectEvidenceFile(file, canonicalRoot);
      if (metadata.bytes === 0) throw new Error(`Required stage output is empty: ${file}`);
    }

    const artifact = await recordActivityEvent(
      { runId, stage, event: "artifact", files },
      canonicalRoot
    );
    const approval = await recordActivityEvent(
      { runId, stage, event: "approval", outcome: "approved" },
      canonicalRoot
    );
    const phase = await recordActivityEvent(
      { runId, stage, event: "phase-end", outcome: "completed" },
      canonicalRoot
    );
    return { output: phase.output, records: [artifact.record, approval.record, phase.record] };
  }

  if (action === "rejected") {
    const approval = await recordActivityEvent(
      { runId, stage, event: "approval", outcome: "rejected" },
      canonicalRoot
    );
    const phase = await recordActivityEvent(
      { runId, stage, event: "phase-end", outcome: "blocked" },
      canonicalRoot
    );
    return { output: phase.output, records: [approval.record, phase.record] };
  }

  const outcome = "blocked";
  return recordActivityEvent(
    { runId, stage, event: "phase-end", outcome },
    canonicalRoot
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await recordStageGate(parseStageGateArguments(process.argv.slice(2)));
    console.log(`Recorded ${result.record?.event ?? "stage events"} for run ${result.record?.runId ?? result.records[0].runId}, stage ${result.record?.stage ?? result.records[0].stage}.`);
  } catch (error) {
    console.error(`Stage gate failed: ${error.message}`);
    process.exitCode = 1;
  }
}
