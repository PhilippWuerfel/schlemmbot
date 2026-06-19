#!/usr/bin/env bun
// Enforces docs/agent-rules/multi-agent-compatibility.md.
// Dependency-free; runs under `bun run docs:check` and in CI.

import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const errors = [];

// Supported agents -> their thin pointer entrypoint (relative to repo root).
// OpenCode reads AGENTS.md natively; no separate pointer file required.
const AGENT_ENTRYPOINTS = {
  codex: "AGENTS.md",
  claude: "CLAUDE.md",
  cursor: ".cursor/rules/agents.mdc",
  pi: "AGENTS.md",
};

const CANONICAL = "AGENTS.md";
const SKILLS_DIR = ".agents/skills";
const OPENCODE_CONFIG = "opencode.json";
const ABSOLUTE_PATH_RE = /(^|[\s(])(\/Users\/|\/home\/|[A-Za-z]:\\)/;
// Actionable npm/npx in project docs (not vendored skill templates under .agents/skills).
const NPM_IN_PROJECT_DOCS_RE = /\b(npx|npm install|npm run|pnpm install|pnpm dlx|yarn add)\b/;

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function walkMarkdown(dir, acc = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      await walkMarkdown(full, acc);
    } else if (/\.(md|mdc)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

for (const [agent, rel] of Object.entries(AGENT_ENTRYPOINTS)) {
  const path = join(repoRoot, rel);
  if (!(await exists(path))) {
    errors.push(`[${agent}] missing entrypoint: ${rel}`);
    continue;
  }
  if (rel === CANONICAL) continue;
  const content = await readFile(path, "utf8");
  if (!content.includes("AGENTS.md")) {
    errors.push(`[${agent}] entrypoint ${rel} does not reference AGENTS.md`);
  }
}

const opencodePath = join(repoRoot, OPENCODE_CONFIG);
if (!(await exists(opencodePath))) {
  errors.push(`[opencode] missing ${OPENCODE_CONFIG}`);
} else {
  const oc = await readFile(opencodePath, "utf8");
  if (!oc.includes("instructions")) {
    errors.push(`[opencode] ${OPENCODE_CONFIG} should define instructions array`);
  }
  if (!oc.includes("AGENTS.md") && !oc.includes("docs/agent-rules")) {
    errors.push(`[opencode] ${OPENCODE_CONFIG} should load agent rules or architecture`);
  }
}

if (!(await exists(join(repoRoot, SKILLS_DIR)))) {
  errors.push(`[skills] missing ${SKILLS_DIR}/`);
}

const docsRoots = [join(repoRoot, "docs"), join(repoRoot, SKILLS_DIR)];
const topLevel = [join(repoRoot, "AGENTS.md"), join(repoRoot, "CLAUDE.md")];
const mdFiles = [...topLevel];
for (const root of docsRoots) mdFiles.push(...(await walkMarkdown(root)));
mdFiles.push(join(repoRoot, ".cursor/rules/agents.mdc"));

for (const file of mdFiles) {
  if (!(await exists(file))) continue;
  const rel = relative(repoRoot, file);
  const isVendoredSkill = rel.startsWith(".agents/skills/");
  const content = await readFile(file, "utf8");
  content.split("\n").forEach((line, i) => {
    if (ABSOLUTE_PATH_RE.test(line)) {
      errors.push(`[paths] ${rel}:${i + 1} absolute path: ${line.trim()}`);
    }
    const allowsNpmMention =
      /\b(never|do not|don't|not npm|instead of|translate any)\b/i.test(line);
    if (!isVendoredSkill && NPM_IN_PROJECT_DOCS_RE.test(line) && !allowsNpmMention) {
      errors.push(`[bun] ${rel}:${i + 1} use bun/bunx instead of npm/pnpm/yarn: ${line.trim()}`);
    }
  });
}

for (const privateDir of [".cursor/skills", ".claude/skills", ".codex/skills", ".opencode/skills", ".pi/skills"]) {
  if (await exists(join(repoRoot, privateDir))) {
    errors.push(`[skills] found agent-private skills at ${privateDir}; use ${SKILLS_DIR}/`);
  }
}

if (errors.length > 0) {
  console.error("Multi-agent docs check FAILED:\n");
  for (const e of errors) console.error(`  - ${e}`);
  console.error(`\nSee docs/agent-rules/multi-agent-compatibility.md`);
  process.exit(1);
}

console.log("Multi-agent docs check passed.");
