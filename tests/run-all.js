/* Единая точка запуска регрессионных проверок проекта. */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const testDir = __dirname;
const timeoutMs = Number.parseInt(process.env.TEST_TIMEOUT_MS || "30000", 10);
const tests = fs.readdirSync(testDir)
  .filter(name => /^validate-.*\.js$/i.test(name))
  .sort((a, b) => a.localeCompare(b, "en"));
let passed = 0;
const failed = [];

for (const name of tests) {
  const startedAt = Date.now();
  console.log(`RUN  ${name}`);
  const result = spawnSync(process.execPath, [path.join(testDir, name)], {
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 8 * 1024 * 1024
  });
  const durationMs = Date.now() - startedAt;

  if (result.status === 0) {
    passed += 1;
    const lines = (result.stdout || "").trim().split(/\r?\n/).filter(Boolean);
    console.log(`PASS ${name} (${durationMs} ms)${lines.length ? ` — ${lines[lines.length - 1]}` : ""}`);
  } else {
    failed.push(name);
    const reason = result.error && result.error.code === "ETIMEDOUT"
      ? `превышен таймаут ${timeoutMs} мс`
      : `код ${result.status}${result.signal ? `, сигнал ${result.signal}` : ""}`;
    console.error(`FAIL ${name} (${durationMs} ms; ${reason})`);
    if (result.stdout) process.stderr.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
  }
}

console.log(`\nИТОГ: ${passed}/${tests.length} тестов пройдено; ошибок: ${failed.length}.`);
if (failed.length) process.exitCode = 1;
