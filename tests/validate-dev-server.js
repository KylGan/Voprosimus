/* Smoke-тест встроенного локального HTTP-сервера. */
"use strict";
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const child = spawn(process.execPath, [path.join(root, "tools", "serve.js")], {
  cwd: root,
  env: { ...process.env, HOST: "127.0.0.1", PORT: "0" },
  stdio: ["ignore", "pipe", "pipe"]
});
let output = "";
let stderr = "";
child.stdout.setEncoding("utf8");
child.stderr.setEncoding("utf8");
child.stdout.on("data", chunk => { output += chunk; });
child.stderr.on("data", chunk => { stderr += chunk; });

function waitForServer(timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;
    function check() {
      const match = output.match(/http:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) return resolve(Number(match[1]));
      if (child.exitCode !== null) return reject(new Error(`Server exited early: ${stderr || output}`));
      if (Date.now() >= deadline) return reject(new Error(`Server startup timed out: ${stderr || output}`));
      setTimeout(check, 25);
    }
    check();
  });
}

function request(port, method, requestPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, method, path: requestPath }, response => {
      const chunks = [];
      response.on("data", chunk => chunks.push(chunk));
      response.on("end", () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks).toString("utf8")
      }));
    });
    req.on("error", reject);
    req.end();
  });
}

(async () => {
  try {
    const port = await waitForServer();
    const home = await request(port, "GET", "/");
    assert.equal(home.status, 200);
    assert.match(home.headers["content-type"], /text\/html/);
    assert.match(home.body, /<title>Вопросимус/);

    const stylesheet = await request(port, "GET", "/css/style.css");
    assert.equal(stylesheet.status, 200);
    assert.match(stylesheet.headers["content-type"], /text\/css/);

    const missing = await request(port, "GET", "/missing-file.js");
    assert.equal(missing.status, 404);

    const unsupportedMethod = await request(port, "POST", "/");
    assert.equal(unsupportedMethod.status, 405);
    assert.equal(unsupportedMethod.headers.allow, "GET, HEAD");

    const traversal = await request(port, "GET", "/%2e%2e%2f%2e%2e%2fetc%2fpasswd");
    assert.equal(traversal.status, 400);
    console.log("Local server smoke test passed: index, assets, 404, method guard and path traversal guard.");
  } catch (error) {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  } finally {
    child.kill();
  }
})();
