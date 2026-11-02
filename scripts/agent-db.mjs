#!/usr/bin/env bun
/**
 * Start a per-worktree prisma dev server for agent mode.
 * Uses a stable --name derived from branch or directory so worktrees do not collide.
 */

import { execSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { cwd } from "node:process";
import { getPrismaDevServerConnection, startPrismaDevServer } from "@prisma/dev";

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
  // Reserve four adjacent ports per worktree: control, database, shadow, streams.
  return 52001 + (hash.readUInt16BE(0) % 500) * 4;
}

function isProcessRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const name = deriveName();
const dbPort = pickPort();
const pidFile = join(tmpdir(), `${name}.prisma-dev.pid`);

if (process.argv[2] === "--serve") {
  const server = await startPrismaDevServer({
    name: process.argv[3],
    persistenceMode: "stateful",
    port: Number(process.argv[4]) - 1,
    databasePort: Number(process.argv[4]),
    shadowDatabasePort: Number(process.argv[4]) + 1,
    streamsPort: Number(process.argv[4]) + 2,
  });
  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    await server.close();
    await unlink(process.argv[5]).catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", close);
  process.on("SIGTERM", close);
  await new Promise(() => {});
}

let connection = await getPrismaDevServerConnection({ name });

if (process.argv[2] === "--stop") {
  const pid = Number(await readFile(pidFile, "utf8").catch(() => ""));
  const hasRunningHelper = Number.isInteger(pid) && pid > 0 && isProcessRunning(pid);
  if (!hasRunningHelper && !connection) {
    await unlink(pidFile).catch(() => {});
    console.log(`Prisma Dev database is not running: name=${name}`);
    process.exit(0);
  }
  if (!hasRunningHelper) {
    console.error(`Cannot stop Prisma Dev database: no helper PID recorded for name=${name}`);
    process.exit(1);
  }

  process.kill(pid, "SIGTERM");
  for (let attempt = 0; attempt < 100; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (!isProcessRunning(pid)) {
      await unlink(pidFile).catch(() => {});
      console.log(`Stopped Prisma Dev database: name=${name}`);
      process.exit(0);
    }
  }

  console.error(`Prisma Dev database did not stop: name=${name} pid=${pid}`);
  process.exit(1);
}

if (!connection) {
  console.log(`Starting Prisma Dev database: name=${name} db-port=${dbPort}`);
  const child = spawn(
    process.execPath,
    [fileURLToPath(import.meta.url), "--serve", name, String(dbPort), pidFile],
    {
      detached: true,
      stdio: "ignore",
      env: process.env,
    },
  );
  if (!child.pid) {
    console.error("Prisma Dev database process did not start.");
    process.exit(1);
  }
  await writeFile(pidFile, String(child.pid));
  child.unref();

  for (let attempt = 0; attempt < 100 && !connection; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    connection = await getPrismaDevServerConnection({ name });
  }
}

if (!connection) {
  console.error("\nPrisma Dev database did not start. Check that its reserved ports are available.\n");
  process.exit(1);
}

const databaseUrl = connection.databaseUrl;

console.log("\n--- Agent database ready ---");
console.log(`PRISMA_DEV_NAME=${name}`);
console.log(`DATABASE_URL=${databaseUrl}`);
console.log("\nAdd to this worktree's .env:");
console.log(`APP_ENV=agent`);
console.log(`DATABASE_URL=${databaseUrl}`);
console.log(`BETTER_AUTH_SECRET=dev-only-change-me`);
console.log("See docs/agent-workflows/worktrees.md");
