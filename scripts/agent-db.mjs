#!/usr/bin/env bun
/**
 * Start a per-worktree prisma dev server for agent mode.
 * Uses a stable --name derived from branch or directory so worktrees do not collide.
 */

import { execSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cwd, stdout } from "node:process";

function deriveName() {
  if (process.env.PRISMA_DEV_NAME) {
    return process.env.PRISMA_DEV_NAME.replace(/[^a-zA-Z0-9-]/g, "-");
  }
  try {
    const branch = execSync("git rev-parse --abbrev-ref HEAD", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (branch && branch !== "HEAD") {
      return `schlemmbot-${branch.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 40)}`;
    }
  } catch {
    // not a git repo or detached
  }
  const dir = cwd().split("/").pop() || "default";
  const hash = createHash("sha256").update(cwd()).digest("hex").slice(0, 8);
  return `schlemmbot-${dir}-${hash}`;
}

function pickPort() {
  if (process.env.PRISMA_DEV_DB_PORT) {
    return Number(process.env.PRISMA_DEV_DB_PORT);
  }
  const hash = createHash("sha256").update(cwd()).digest();
  // 51214–51314 range (avoid clashing with default 51214 when one worktree)
  return 51214 + (hash.readUInt16BE(0) % 100);
}

const name = deriveName();
const dbPort = pickPort();

console.log(`Starting prisma dev: name=${name} db-port=${dbPort}`);

const result = spawnSync(
  "bunx",
  ["prisma", "dev", "--name", name, "--db-port", String(dbPort), "--detach"],
  { encoding: "utf8", stdio: ["inherit", "pipe", "inherit"], env: process.env },
);

stdout.write(result.stdout ?? "");

if (result.status !== 0) {
  console.error(
    "\nFailed to start prisma dev. Install @prisma/dev when the app scaffold exists:\n  bun add -d prisma @prisma/dev\n",
  );
  process.exit(result.status ?? 1);
}

const databaseUrl = result.stdout?.match(/postgres(?:ql)?:\/\/\S+/)?.[0];
if (!databaseUrl) {
  console.error("\nPrisma Dev started without reporting a TCP database URL.\n");
  process.exit(1);
}

console.log("\n--- Agent database ready ---");
console.log(`PRISMA_DEV_NAME=${name}`);
console.log(`DATABASE_URL=${databaseUrl}`);
console.log("\nAdd to this worktree's .env:");
console.log(`APP_ENV=agent`);
console.log(`DATABASE_URL=${databaseUrl}`);
console.log(`BETTER_AUTH_SECRET=dev-only-change-me`);
console.log("\nList servers: bunx prisma dev ls");
console.log("Stop server:  bunx prisma dev stop");
console.log("See docs/agent-workflows/worktrees.md");
