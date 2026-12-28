import { randomUUID } from "node:crypto";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectEvidenceFile } from "./evidence-utils.mjs";

const projectRoot = await realpath(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."));
const safeRunId = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const safeStage = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
const safeCheckId = /^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/;
const events = new Set(["phase-start", "phase-end", "approval", "check-start", "check-end", "artifact"]);
const phaseOutcomes = new Set(["completed", "failed", "blocked", "not-run"]);
const checkOutcomes = new Set(["passed", "failed", "blocked", "not-run"]);

function readOption(args, index, option) {
  if (!args[index + 1] || args[index + 1].startsWith("--")) {
    throw new Error(`${option} requires a value.`);
  }
  return args[index + 1];
}

export function parseActivityArguments(args) {
  const parsed = { files: [] };
  for (let index = 0; index < args.length; index += 1) {
    const option = args[index];
    if (option === "--file") {
      parsed.files.push(readOption(args, index, option));
      index += 1;
      continue;
    }
    if (!["--run-id", "--stage", "--event", "--outcome", "--check-id", "--exit-code"].includes(option)) {
      throw new Error(`Unknown option: ${option}`);
    }
    const value = readOption(args, index, option);
    const key = option.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    if (parsed[key] !== undefined) throw new Error(`${option} may only be provided once.`);
    parsed[key] = value;
    index += 1;
  }

  if (!parsed.runId || !safeRunId.test(parsed.runId)) {
    throw new Error("--run-id must contain 1-80 safe letters, digits, dots, underscores, or hyphens.");
  }
  if (!parsed.stage || !safeStage.test(parsed.stage)) {
    throw new Error("--stage must contain 1-40 safe letters, digits, dots, underscores, or hyphens.");
  }
  if (!events.has(parsed.event)) {
    throw new Error("--event must be phase-start, phase-end, approval, check-start, check-end, or artifact.");
  }
  if (parsed.checkId && !safeCheckId.test(parsed.checkId)) {
    throw new Error("--check-id must contain 1-60 safe letters, digits, dots, underscores, or hyphens.");
  }
  if (parsed.exitCode !== undefined) {
    if (!/^\d{1,3}$/.test(parsed.exitCode) || Number(parsed.exitCode) > 255) {
      throw new Error("--exit-code must be an integer from 0 to 255.");
    }
    parsed.exitCode = Number(parsed.exitCode);
  }
  if (parsed.event !== "artifact" && parsed.files.length > 0) {
    throw new Error("--file may only be used with an artifact event.");
  }
  if (parsed.event !== "artifact") delete parsed.files;
  return validateEvent(parsed);
}

function validateEvent(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Activity event must be an object.");
  }
  const allowedFields = new Set(["runId", "stage", "event", "outcome", "checkId", "exitCode", "files"]);
  for (const key of Object.keys(input)) {
    if (!allowedFields.has(key)) throw new Error(`Unsupported activity field: ${key}`);
  }
  if (typeof input.runId !== "string" || !safeRunId.test(input.runId)) {
    throw new Error("Activity run ID is invalid.");
  }
  if (typeof input.stage !== "string" || !safeStage.test(input.stage)) {
    throw new Error("Activity stage is invalid.");
  }
  if (!events.has(input.event)) throw new Error("Activity event type is invalid.");
  const allowedEventFields = {
    "phase-start": ["runId", "stage", "event"],
    "phase-end": ["runId", "stage", "event", "outcome"],
    approval: ["runId", "stage", "event", "outcome"],
    "check-start": ["runId", "stage", "event", "checkId"],
    "check-end": ["runId", "stage", "event", "checkId", "outcome", "exitCode"],
    artifact: ["runId", "stage", "event", "files"]
  };
  if (Object.keys(input).some((key) => !allowedEventFields[input.event].includes(key))) {
    throw new Error(`Activity fields are invalid for ${input.event}.`);
  }

  if (input.event === "phase-end" && !phaseOutcomes.has(input.outcome)) {
    throw new Error("Phase end requires a valid outcome.");
  }
  if (input.event === "approval" && !["approved", "rejected"].includes(input.outcome)) {
    throw new Error("Approval event requires an approved or rejected outcome.");
  }
  if (input.event === "check-start" || input.event === "check-end") {
    if (typeof input.checkId !== "string" || !safeCheckId.test(input.checkId)) {
      throw new Error("Check events require a safe check ID.");
    }
  }
  if (input.event === "check-end" && !checkOutcomes.has(input.outcome)) {
    throw new Error("Check end requires a valid outcome.");
  }
  if (input.event === "check-end" && input.exitCode !== undefined
    && (!Number.isInteger(input.exitCode) || input.exitCode < 0 || input.exitCode > 255)) {
    throw new Error("Check exit code must be an integer from 0 to 255.");
  }
  if (input.event === "check-end" && input.outcome === "passed" && input.exitCode !== undefined && input.exitCode !== 0) {
    throw new Error("A passed check must have exit code 0.");
  }
  if (input.event === "check-end" && input.outcome === "failed" && input.exitCode === 0) {
    throw new Error("A failed check cannot have exit code 0.");
  }
  if (input.event === "artifact" && (!Array.isArray(input.files) || input.files.length === 0)) {
    throw new Error("Artifact events require at least one file.");
  }
  return input;
}

function createSummary(event) {
  switch (event.event) {
    case "phase-start":
      return "Phase started.";
    case "phase-end":
      return `Phase ${event.outcome}.`;
    case "approval":
      return `Approval ${event.outcome}.`;
    case "check-start":
      return "Check started.";
    case "check-end":
      return event.exitCode === undefined
        ? `Check ${event.outcome}.`
        : `Check ${event.outcome} with exit code ${event.exitCode}.`;
    case "artifact":
      return "Artifact metadata captured.";
  }
  throw new Error("Unsupported activity event.");
}

export async function recordActivityEvent(input, root = projectRoot, now = new Date(), eventId = randomUUID()) {
  const event = validateEvent(input);
  if (typeof eventId !== "string" || !/^[a-f0-9-]{36}$/i.test(eventId)) {
    throw new Error("Activity event ID must be a UUID.");
  }
  const canonicalRoot = await realpath(root);
  const artifacts = event.event === "artifact"
    ? await Promise.all(event.files.map((file) => inspectEvidenceFile(file, canonicalRoot)))
    : undefined;
  const occurredAt = now.toISOString();
  const record = {
    schemaVersion: 1,
    eventId,
    runId: event.runId,
    stage: event.stage,
    event: event.event,
    occurredAt,
    summary: createSummary(event)
  };
  if (event.outcome !== undefined) record.outcome = event.outcome;
  if (event.checkId !== undefined) record.checkId = event.checkId;
  if (event.exitCode !== undefined) record.exitCode = event.exitCode;
  if (artifacts) record.artifacts = artifacts;

  const outputDirectory = path.join(canonicalRoot, "ai-pipeline", "evidence", "runs", event.runId, "activity");
  await mkdir(outputDirectory, { recursive: true });
  const stamp = occurredAt.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const output = path.join(outputDirectory, `${stamp}-${eventId}.json`);
  await writeFile(output, `${JSON.stringify(record, null, 2)}\n`, { flag: "wx" });
  return { output, record };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { output, record } = await recordActivityEvent(parseActivityArguments(process.argv.slice(2)));
    console.log(`Recorded ${record.event} activity: ${path.relative(projectRoot, output)}`);
  } catch (error) {
    console.error(`Activity logging failed: ${error.message}`);
    process.exitCode = 1;
  }
}
