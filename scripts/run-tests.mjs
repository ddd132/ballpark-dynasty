#!/usr/bin/env node
/**
 * Parallel regression test runner for the standalone Ballpark Dynasty simulator.
 */

import { spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SCRIPTS_DIR, "..");
const requireFromHere = createRequire(import.meta.url);

const HEAVY_TESTS = new Set([
  "test-dynasty-long.cjs",
  "test-dynasty-postseason.cjs",
  "test-dynasty-hall.cjs",
  "test-dynasty-33.cjs",
]);

function hasPlaywrightInstalled() {
  try {
    requireFromHere.resolve("playwright");
    return true;
  } catch {
    return false;
  }
}

function usesPlaywright(filename) {
  return /['"]playwright['"]/.test(readFileSync(path.join(SCRIPTS_DIR, filename), "utf8"));
}

function parseArgs(argv) {
  const cpuCount = typeof os.availableParallelism === "function" ? os.availableParallelism() : os.cpus().length;
  const opts = { filter: "", full: false, concurrency: Math.max(1, Math.min(cpuCount, 4)), timeoutMs: 180_000 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--filter" && argv[i + 1]) opts.filter = argv[++i].toLowerCase();
    else if (argv[i] === "--full") { opts.full = true; opts.timeoutMs = 900_000; }
    else if (argv[i] === "--concurrency" && argv[i + 1]) opts.concurrency = Math.max(1, Number.parseInt(argv[++i], 10) || 4);
  }
  return opts;
}

function runSingleTest(filename, opts) {
  return new Promise(resolve => {
    const childEnv = { ...process.env };
    if (filename === "test-dynasty-long.cjs" && !opts.full && !childEnv.LAST) childEnv.LAST = "1998";
    const started = performance.now();
    const child = spawn(process.execPath, [path.join(SCRIPTS_DIR, filename)], {
      cwd: ROOT_DIR,
      env: childEnv,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "", stderr = "", timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill("SIGKILL"); }, opts.timeoutMs);
    child.stdout.on("data", chunk => { if (stdout.length < 64_000) stdout += chunk.toString("utf8"); });
    child.stderr.on("data", chunk => { if (stderr.length < 64_000) stderr += chunk.toString("utf8"); });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      resolve({ file: filename, ok: !timedOut && code === 0, skipped: false, code, signal, timedOut, durationMs: Math.round(performance.now() - started), stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const files = readdirSync(SCRIPTS_DIR)
    .filter(name => /^test-.*\.(?:mjs|cjs|js)$/.test(name))
    .filter(name => !opts.filter || name.toLowerCase().includes(opts.filter))
    .sort((a, b) => Number(HEAVY_TESTS.has(b)) - Number(HEAVY_TESTS.has(a)) || a.localeCompare(b));

  const pw = hasPlaywrightInstalled();
  const wallStart = performance.now();
  const results = new Array(files.length);
  let cursor = 0;
  console.log(`▶ 啟動獨立王朝回歸測試：共 ${files.length} 支 (concurrency=${opts.concurrency})`);

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= files.length) break;
      const file = files[idx];
      if (!pw && usesPlaywright(file)) {
        results[idx] = { file, ok: true, skipped: true, durationMs: 0 };
        console.log(`  ⊘ SKIP  [    0 ms]  ${file} (playwright optional E2E)`);
        continue;
      }
      const res = await runSingleTest(file, opts);
      results[idx] = res;
      console.log(`  ${res.ok ? "✓ PASS" : res.timedOut ? "⏱ TIMEOUT" : "✗ FAIL"}  [${String(res.durationMs).padStart(5, " ")} ms]  ${res.file}`);
    }
  }

  await Promise.all(Array.from({ length: Math.min(opts.concurrency, files.length) }, () => worker()));
  const executed = results.filter(r => !r.skipped);
  const passed = executed.filter(r => r.ok);
  const failed = executed.filter(r => !r.ok);
  console.log("────────────────────────────────────────────────────────");
  console.log(`總計：${passed.length}/${executed.length} 通過（跳過 ${results.length - executed.length} 支選用 Playwright 測試）｜耗時 ${((performance.now() - wallStart) / 1000).toFixed(2)}s`);
  for (const f of failed) {
    console.error(`\n[${f.file}] exit=${f.code}\n${f.stdout}\n${f.stderr}`);
  }
  process.exit(failed.length ? 1 : 0);
}

main();
