// scripts/test-all.js
// Automated unit tests for C++ algorithms + Express REST API integration tests

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const { runCpp, getBinaryStatus } = require("../backend/utils/cppRunner");
const app = require("../backend/server");

const DATA_PATH = path.resolve(__dirname, "..", "data", "sample-data.json");
const sample = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err.message}`);
    process.exitCode = 1;
  }
}

function httpJson(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(data ? { "Content-Length": Buffer.byteLength(data) } : {})
        }
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, json: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, raw });
          }
        });
      }
    );
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

async function main() {
  console.log("\n=== 1. C++ Binary Availability ===");
  await test("All 5 C++ binaries exist in bin/", () => {
    const status = getBinaryStatus();
    assert.strictEqual(status.allReady, true, JSON.stringify(status.binaries));
  });

  console.log("\n=== 2. C++ Algorithm Unit Tests ===");
  await test("Dijkstra finds shortest path Z1 -> S2 on Riverbend Basin", async () => {
    const res = await runCpp("dijkstra", {
      nodes: sample.evacuationGraph.nodes,
      edges: sample.evacuationGraph.edges,
      source: "Z1",
      target: "S2"
    });
    assert.strictEqual(res.found, true);
    assert.strictEqual(res.pathNodeIds[0], "Z1");
    assert.strictEqual(res.pathNodeIds[res.pathNodeIds.length - 1], "S2");
    assert.strictEqual(res.totalCost, res.totalTravelTime + res.totalFloodRisk);
    const segSum = res.segments.reduce((s, e) => s + e.cost, 0);
    assert.strictEqual(segSum, res.totalCost);
  });

  await test("Dijkstra reports unreachable target when roads around S2 are blocked", async () => {
    const edges = sample.evacuationGraph.edges.map((e) =>
      e.from === "S2" || e.to === "S2" ? { ...e, blocked: true } : e
    );
    const res = await runCpp("dijkstra", {
      nodes: sample.evacuationGraph.nodes,
      edges,
      source: "Z1",
      target: "S2"
    });
    assert.strictEqual(res.found, false);
  });

  await test("Dijkstra handles source == target with cost 0", async () => {
    const res = await runCpp("dijkstra", {
      nodes: sample.evacuationGraph.nodes,
      edges: sample.evacuationGraph.edges,
      source: "Z1",
      target: "Z1"
    });
    assert.strictEqual(res.found, true);
    assert.strictEqual(res.totalCost, 0);
    assert.strictEqual(res.segments.length, 0);
  });

  await test("Merge Sort sorts incidents by severity descending and stays stable", async () => {
    const res = await runCpp("merge_sort", {
      incidents: sample.incidents,
      sortBy: "severity",
      order: "desc"
    });
    assert.strictEqual(res.count, sample.incidents.length);
    for (let i = 1; i < res.incidents.length; i++) {
      assert.ok(res.incidents[i - 1].severity >= res.incidents[i].severity);
    }
    // INC-101 and INC-103 both have severity 5; stability preserves INC-101 before INC-103
    assert.strictEqual(res.incidents[0].id, "INC-101");
    assert.strictEqual(res.incidents[1].id, "INC-103");
  });

  await test("Merge Sort sorts by affectedPeople ascending and handles empty list", async () => {
    const res = await runCpp("merge_sort", {
      incidents: sample.incidents,
      sortBy: "affectedPeople",
      order: "asc"
    });
    for (let i = 1; i < res.incidents.length; i++) {
      assert.ok(res.incidents[i - 1].affectedPeople <= res.incidents[i].affectedPeople);
    }
    const emptyRes = await runCpp("merge_sort", { incidents: [], sortBy: "severity", order: "desc" });
    assert.strictEqual(emptyRes.count, 0);
    assert.deepStrictEqual(emptyRes.incidents, []);
  });

  await test("Kruskal builds connected MST with V-1 bridges on Riverbend network", async () => {
    const res = await runCpp("kruskal", sample.bridgeNetwork);
    assert.strictEqual(res.fullyConnected, true);
    assert.strictEqual(res.components, 1);
    assert.strictEqual(res.selectedBridges.length, sample.bridgeNetwork.zones.length - 1);
    assert.strictEqual(res.selectedBridges.length + res.rejectedBridges.length, sample.bridgeNetwork.candidates.length);
    const sum = res.selectedBridges.reduce((s, b) => s + b.cost, 0);
    assert.strictEqual(sum, res.totalCost);
  });

  await test("Kruskal builds Minimum Spanning Forest when graph is disconnected", async () => {
    const isolatedCandidates = sample.bridgeNetwork.candidates.filter(
      (c) => c.from !== "B7" && c.to !== "B7"
    );
    const res = await runCpp("kruskal", {
      zones: sample.bridgeNetwork.zones,
      candidates: isolatedCandidates
    });
    assert.strictEqual(res.fullyConnected, false);
    assert.strictEqual(res.components, 2);
  });

  await test("Backtracking finds valid one-to-one assignment on sample roster", async () => {
    const res = await runCpp("backtracking", {
      teams: sample.rescueAssignment.teams,
      zones: sample.rescueAssignment.zones
    });
    assert.strictEqual(res.solvable, true);
    assert.strictEqual(res.assignments.length, sample.rescueAssignment.zones.length);
    const usedTeams = new Set(res.assignments.map((a) => a.teamId));
    assert.strictEqual(usedTeams.size, res.assignments.length);
    for (const a of res.assignments) {
      const team = sample.rescueAssignment.teams.find((t) => t.id === a.teamId);
      assert.strictEqual(team.available, true);
      assert.ok(team.skills.includes(a.requiredCapability));
    }
  });

  await test("Backtracking detects unsolvable assignment when a team is unavailable", async () => {
    const teams = sample.rescueAssignment.teams.map((t, i) =>
      i === 0 ? { ...t, available: false } : t
    );
    const res = await runCpp("backtracking", {
      teams,
      zones: sample.rescueAssignment.zones
    });
    assert.strictEqual(res.solvable, false);
  });

  await test("Benchmarks executable returns real positive timings for all 4 comparisons", async () => {
    const res = await runCpp("benchmarks", null, 30000);
    assert.ok(res.sorting.length >= 4);
    assert.ok(res.dijkstra.length >= 4);
    assert.ok(res.kruskal.length >= 4);
    assert.ok(res.backtracking.length >= 4);
    assert.ok(res.backtracking[res.backtracking.length - 1].unprunedStates > res.backtracking[res.backtracking.length - 1].prunedStates);
    console.log("        Sample benchmark snapshot:");
    const s = res.sorting[res.sorting.length - 1];
    console.log(`        Sort (n=${s.n}): Merge=${s.mergeSortMs.toFixed(4)}ms, Bubble=${s.bubbleSortMs.toFixed(4)}ms`);
    const d = res.dijkstra[res.dijkstra.length - 1];
    console.log(`        Dijkstra (V=${d.vertices}): Heap=${d.minHeapMs.toFixed(4)}ms, Linear=${d.linearMs.toFixed(4)}ms`);
    const k = res.kruskal[res.kruskal.length - 1];
    console.log(`        Kruskal (V=${k.vertices}): OptDSU=${k.optimizedDsuMs.toFixed(4)}ms, BasicDSU=${k.basicDsuMs.toFixed(4)}ms`);
    const b = res.backtracking[res.backtracking.length - 1];
    console.log(`        Backtrack (n=${b.n}): Pruned=${b.prunedStates} states, Unpruned=${b.unprunedStates} states`);
  });

  console.log("\n=== 3. Express REST API Integration Tests ===");
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const port = server.address().port;

  try {
    await test("GET /api/health returns cppReady: true", async () => {
      const { status, json } = await httpJson(port, "GET", "/api/health");
      assert.strictEqual(status, 200);
      assert.strictEqual(json.cppReady, true);
    });

    await test("GET /api/data returns Riverbend Basin dataset", async () => {
      const { status, json } = await httpJson(port, "GET", "/api/data");
      assert.strictEqual(status, 200);
      assert.strictEqual(json.meta.regionName, "Riverbend Basin");
    });

    await test("POST /api/evacuation/route rejects negative weights with 400", async () => {
      const { status } = await httpJson(port, "POST", "/api/evacuation/route", {
        nodes: [{ id: "A", name: "A" }, { id: "B", name: "B" }],
        edges: [{ id: "E1", from: "A", to: "B", travelTime: -2, floodRisk: 1 }],
        source: "A",
        target: "B"
      });
      assert.strictEqual(status, 400);
    });

    await test("POST /api/incidents/sort rejects invalid sortBy with 400", async () => {
      const { status } = await httpJson(port, "POST", "/api/incidents/sort", {
        incidents: [],
        sortBy: "invalid",
        order: "desc"
      });
      assert.strictEqual(status, 400);
    });

    await test("POST /api/bridge/mst rejects negative bridge cost with 400", async () => {
      const { status } = await httpJson(port, "POST", "/api/bridge/mst", {
        zones: [{ id: "B1", name: "Z1" }],
        candidates: [{ id: "BR-1", from: "B1", to: "B1", cost: -5 }]
      });
      assert.strictEqual(status, 400);
    });

    await test("POST /api/rescue/assign solves valid assignment via HTTP", async () => {
      const { status, json } = await httpJson(port, "POST", "/api/rescue/assign", {
        teams: sample.rescueAssignment.teams,
        zones: sample.rescueAssignment.zones
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(json.solvable, true);
    });

    await test("Unknown API route returns 404 JSON", async () => {
      const { status, json } = await httpJson(port, "GET", "/api/does-not-exist");
      assert.strictEqual(status, 404);
      assert.ok(json.error);
    });
  } finally {
    server.close();
  }

  console.log(`\nTotal passed: ${passed}`);
  if (process.exitCode) {
    console.error("Some tests failed.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
