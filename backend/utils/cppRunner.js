// backend/utils/cppRunner.js
// Executes precompiled C++ binaries safely using child_process.spawn
// Passes JSON over stdin/stdout with shell: false (zero shell injection risk)

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const BIN_DIR = path.join(ROOT, "bin");
const EXT = process.platform === "win32" ? ".exe" : "";

const ALLOWED_BINARIES = new Set([
  "dijkstra",
  "merge_sort",
  "kruskal",
  "backtracking",
  "benchmarks"
]);

function getBinaryPath(name) {
  if (!ALLOWED_BINARIES.has(name)) {
    throw new Error(`Disallowed algorithm binary: ${name}`);
  }
  return path.join(BIN_DIR, `${name}${EXT}`);
}

function getBinaryStatus() {
  const status = {};
  let allReady = true;
  for (const name of ALLOWED_BINARIES) {
    const exists = fs.existsSync(getBinaryPath(name));
    status[name] = exists;
    if (!exists) allReady = false;
  }
  return { allReady, binaries: status };
}

function runCpp(name, payload = null, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    let binPath;
    try {
      binPath = getBinaryPath(name);
    } catch (err) {
      return reject(err);
    }

    if (!fs.existsSync(binPath)) {
      return reject(new Error(`Compiled binary not found: bin/${name}${EXT}. Run "npm run build:cpp" first.`));
    }

    const child = spawn(binPath, [], {
      shell: false,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error(`C++ algorithm "${name}" timed out after ${timeoutMs} ms.`));
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(new Error(`Failed to execute C++ binary "${name}": ${err.message}`));
      }
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;

      if (code !== 0) {
        return reject(new Error(stderr.trim() || `C++ binary "${name}" exited with code ${code}.`));
      }

      try {
        const parsed = JSON.parse(stdout);
        resolve(parsed);
      } catch {
        reject(new Error(`Invalid JSON output from C++ binary "${name}".`));
      }
    });

    if (payload !== null) {
      child.stdin.write(JSON.stringify(payload));
    }
    child.stdin.end();
  });
}

module.exports = { runCpp, getBinaryStatus };
