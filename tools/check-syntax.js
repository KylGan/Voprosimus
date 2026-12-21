#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRECTORIES = new Set([".git", "node_modules"]);
const files = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRECTORIES.has(entry.name)) walk(path.join(directory, entry.name));
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      files.push(path.join(directory, entry.name));
    }
  }
}

walk(ROOT);
files.sort((a, b) => a.localeCompare(b, "en"));
const failures = [];

for (const file of files) {
  const relativePath = path.relative(ROOT, file);
  try {
    const source = fs.readFileSync(file, "utf8");
    // Compile without evaluating: this validates classic browser scripts and tests safely.
    new vm.Script(source, { filename: relativePath });
  } catch (error) {
    failures.push(relativePath);
    console.error(`${relativePath}: ${error.message}`);
  }
}

if (failures.length) {
  console.error(`JavaScript syntax check failed for ${failures.length}/${files.length} files.`);
  process.exitCode = 1;
} else {
  console.log(`JavaScript syntax check passed: ${files.length} files.`);
}
