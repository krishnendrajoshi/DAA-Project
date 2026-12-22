// scripts/build-cpp.js
// Automatically discovers g++ on Windows/POSIX and compiles all C++17 algorithms into bin/

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const ALGO_DIR = path.join(ROOT, "algorithms");
const BIN_DIR = path.join(ROOT, "bin");
const IS_WIN = process.platform === "win32";
const EXT = IS_WIN ? ".exe" : "";

const TARGETS = [
  "dijkstra",
  "merge_sort",
  "kruskal",
  "backtracking",
  "benchmarks"
];

function findGpp() {
  if (process.env.GPP_PATH && fs.existsSync(process.env.GPP_PATH)) {
    return process.env.GPP_PATH;
  }

  // Try PATH first
  const probe = spawnSync(IS_WIN ? "g++.exe" : "g++", ["--version"], {
    shell: false,
    stdio: "pipe"
  });
  if (probe.status === 0) {
    return IS_WIN ? "g++.exe" : "g++";
  }

  // Common Windows locations
  const candidates = [
    "C:\\msys64\\ucrt64\\bin\\g++.exe",
    "C:\\msys64\\mingw64\\bin\\g++.exe",
    "C:\\msys64\\clang64\\bin\\clang++.exe",
    "C:\\MinGW\\bin\\g++.exe",
    "C:\\TDM-GCC-64\\bin\\g++.exe",
    "C:\\w64devkit\\bin\\g++.exe"
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const test = spawnSync(candidate, ["--version"], { shell: false, stdio: "pipe" });
      if (test.status === 0) return candidate;
    }
  }
  return null;
}

function needsRebuild(srcPath, binPath, headerPath) {
  if (!fs.existsSync(binPath)) return true;
  const binMtime = fs.statSync(binPath).mtimeMs;
  if (fs.statSync(srcPath).mtimeMs > binMtime) return true;
  if (fs.existsSync(headerPath) && fs.statSync(headerPath).mtimeMs > binMtime) return true;
  return false;
}

function main() {
  fs.mkdirSync(BIN_DIR, { recursive: true });
  const force = process.argv.includes("--force");
  const headerPath = path.join(ALGO_DIR, "json_lite.hpp");

  const pending = TARGETS.filter((name) => {
    const src = path.join(ALGO_DIR, `${name}.cpp`);
    const out = path.join(BIN_DIR, `${name}${EXT}`);
    return force || needsRebuild(src, out, headerPath);
  });

  if (pending.length === 0) {
    console.log("[build:cpp] All C++ algorithm binaries are up to date.");
    return;
  }

  const gpp = findGpp();
  if (!gpp) {
    console.error("[build:cpp] ERROR: Could not locate a working g++ compiler.");
    console.error("  Install MSYS2/MinGW-w64 and ensure g++ is on PATH, or set GPP_PATH.");
    process.exit(1);
  }

  console.log(`[build:cpp] Using compiler: ${gpp}`);
  const binDirEnv = path.isAbsolute(gpp) ? path.dirname(gpp) : null;
  const env = binDirEnv
    ? { ...process.env, PATH: `${binDirEnv}${path.delimiter}${process.env.PATH || ""}` }
    : process.env;

  for (const name of pending) {
    const src = path.join(ALGO_DIR, `${name}.cpp`);
    const out = path.join(BIN_DIR, `${name}${EXT}`);

    console.log(`[build:cpp] Compiling ${name}.cpp -> bin/${name}${EXT}`);
    const baseArgs = ["-std=c++17", "-O2", "-Wall", "-Wextra", src, "-o", out];
    let res = spawnSync(gpp, [...baseArgs, "-static"], {
      shell: false,
      env,
      encoding: "utf8"
    });

    // Fallback if fully static linking isn't available on the host toolchain
    if (res.status !== 0 && res.stderr && /cannot find -l/.test(res.stderr)) {
      res = spawnSync(gpp, [...baseArgs, "-static-libgcc", "-static-libstdc++"], {
        shell: false,
        env,
        encoding: "utf8"
      });
    }

    if (res.status !== 0) {
      console.error(`[build:cpp] Failed to compile ${name}.cpp:`);
      console.error(res.stderr || res.stdout || "Unknown compiler error");
      process.exit(1);
    }
    if (res.stderr && res.stderr.trim()) {
      console.warn(res.stderr.trim());
    }
  }

  console.log(`[build:cpp] Successfully compiled ${pending.length} binary(s).`);
}

main();
