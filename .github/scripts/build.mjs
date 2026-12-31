import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export const requiredStages = [
  "sdlc-requirements",
  "sdlc-architecture",
  "sdlc-design-review",
  "sdlc-planning",
  "sdlc-implementation",
  "sdlc-code-review",
  "sdlc-verification",
  "sdlc-pr-doc-sync"
];

export const requiredTemplates = [
  "requirements.md",
  "architecture.md",
  "design-review.md",
  "impl-plan.md",
  "implementation-summary.md",
  "code-review-report.md",
  "verify-results.md",
  "documentation-links.md",
  "changelog.md",
  "pr-summary.md"
];

export const requiredActivityScripts = ["activity-log.mjs", "evidence-utils.mjs", "stage-gate.mjs"];
export const requiredWorkflowScripts = [
  "Invoke-SdlcGate.ps1",
  "New-SdlcRun.ps1",
  "Invoke-SdlcRelease.ps1"
];

async function listFiles(directory, suffix) {
  return (await readdir(directory, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(suffix))
    .map((entry) => entry.name)
    .sort();
}

export async function build(root = projectRoot) {
  const agentDirectory = path.join(root, ".github", "agents");
  const skillDirectory = path.join(root, ".github", "skills");
  const promptDirectory = path.join(root, ".github", "prompts");
  const templateDirectory = path.join(root, ".github", "templates");
  const scriptDirectory = path.join(root, ".github", "scripts");
  const mcpPath = path.join(root, ".vscode", "mcp.json");
  const agentFiles = await listFiles(agentDirectory, ".agent.md");
  const skillNames = (await readdir(skillDirectory, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const promptFiles = await listFiles(promptDirectory, ".prompt.md");

  const missingAgents = requiredStages.filter((stage) => !agentFiles.includes(`${stage}.agent.md`));
  const missingSkills = requiredStages.filter((stage) => !skillNames.includes(stage));
  const invalidSkills = [];
  for (const skill of requiredStages) {
    try {
      await access(path.join(skillDirectory, skill, "SKILL.md"));
    } catch {
      invalidSkills.push(skill);
    }
  }
  const missingPrompts = ["sdlc-start.prompt.md", "sdlc-stage.prompt.md", "sdlc-verify.prompt.md", "sdlc-release.prompt.md"]
    .filter((prompt) => !promptFiles.includes(prompt));
  const templateFiles = await listFiles(templateDirectory, ".md");
  const missingTemplates = requiredTemplates.filter((template) => !templateFiles.includes(template));
  const missingActivityScripts = [];
  for (const script of requiredActivityScripts) {
    try {
      await access(path.join(scriptDirectory, script));
    } catch {
      missingActivityScripts.push(script);
    }
  }
  const missingWorkflowScripts = [];
  for (const script of requiredWorkflowScripts) {
    try {
      await access(path.join(scriptDirectory, script));
    } catch {
      missingWorkflowScripts.push(script);
    }
  }
  try {
    await access(path.join(agentDirectory, "sdlc-orchestrator.agent.md"));
  } catch {
    missingAgents.push("sdlc-orchestrator");
  }
  const requiredGuidance = [
    ".github/copilot-instructions.md",
    ".github/instructions/sdlc-artifacts.instructions.md",
    ".github/instructions/secure-workflow.instructions.md",
    ".github/docs/E2E GUIDE.md",
    ".github/workflows/verify.yml",
    ".vscode/mcp.json"
  ];
  const missingGuidance = [];
  for (const file of requiredGuidance) {
    try {
      await access(path.join(root, file));
    } catch {
      missingGuidance.push(file);
    }
  }
  if (missingAgents.length || missingSkills.length || invalidSkills.length || missingPrompts.length
    || missingTemplates.length || missingActivityScripts.length || missingWorkflowScripts.length || missingGuidance.length) {
    const details = [
      missingAgents.length && `agents: ${missingAgents.join(", ")}`,
      missingSkills.length && `skills: ${missingSkills.join(", ")}`,
      invalidSkills.length && `skills missing SKILL.md: ${invalidSkills.join(", ")}`,
      missingPrompts.length && `prompts: ${missingPrompts.join(", ")}`,
      missingTemplates.length && `templates: ${missingTemplates.join(", ")}`,
      missingActivityScripts.length && `activity scripts: ${missingActivityScripts.join(", ")}`,
      missingWorkflowScripts.length && `workflow scripts: ${missingWorkflowScripts.join(", ")}`,
      missingGuidance.length && `guidance/configuration: ${missingGuidance.join(", ")}`
    ].filter(Boolean).join("; ");
    throw new Error(`Required pipeline assets are missing (${details}).`);
  }

  const hooksPath = path.join(root, ".github", "hooks", "sdlc-pipeline.json");
  const hooks = JSON.parse(await readFile(hooksPath, "utf8"));
  if (hooks.version !== 1 || hooks.hooks === null || typeof hooks.hooks !== "object") {
    throw new Error("The SDLC hook configuration must declare version 1 and a hooks object.");
  }
  const mcp = JSON.parse(await readFile(mcpPath, "utf8"));
  if (mcp.servers?.atlassian?.type !== "http" || !mcp.servers.atlassian.url) {
    throw new Error("The VS Code MCP configuration must declare the Atlassian HTTP server URL.");
  }

  const manifest = {
    name: "Copilot Agentic SDLC: Automated Documentation Sync",
    version: JSON.parse(await readFile(path.join(root, "package.json"), "utf8")).version,
    stages: requiredStages.map((name) => ({
      name,
      agent: `.github/agents/${name}.agent.md`,
      skill: `.github/skills/${name}/SKILL.md`
    })),
    templates: requiredTemplates.map((name) => `.github/templates/${name}`),
    activityLogger: ".github/scripts/activity-log.mjs",
    evidenceUtilities: ".github/scripts/evidence-utils.mjs",
    stageGate: ".github/scripts/stage-gate.mjs",
    runSetupScript: ".github/scripts/New-SdlcRun.ps1",
    localGatesScript: ".github/scripts/Invoke-SdlcGate.ps1",
    releaseScript: ".github/scripts/Invoke-SdlcRelease.ps1",
    orchestrator: ".github/agents/sdlc-orchestrator.agent.md",
    prompts: promptFiles.map((file) => `.github/prompts/${file}`),
    documentationGuide: ".github/docs/E2E GUIDE.md",
    mcpConfiguration: ".vscode/mcp.json",
    hookConfiguration: ".github/hooks/sdlc-pipeline.json"
  };
  const outputDirectory = path.join(root, ".github", "dist");
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(path.join(outputDirectory, "pipeline-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const manifest = await build();
    console.log(`Built pipeline manifest for ${manifest.stages.length} SDLC stages.`);
  } catch (error) {
    console.error(`Build failed: ${error.message}`);
    process.exitCode = 1;
  }
}
