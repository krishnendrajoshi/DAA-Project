// backend/routes/api.js
// REST API endpoints connecting the frontend modules to genuine C++ binaries

const express = require("express");
const fs = require("fs");
const path = require("path");
const { runCpp, getBinaryStatus } = require("../utils/cppRunner");

const router = express.Router();
const DATA_PATH = path.resolve(__dirname, "..", "..", "data", "sample-data.json");

function loadSampleData() {
  const raw = fs.readFileSync(DATA_PATH, "utf8");
  return JSON.parse(raw);
}

// Health check
router.get("/health", (_req, res) => {
  const status = getBinaryStatus();
  res.json({
    ok: true,
    cppReady: status.allReady,
    binaries: status.binaries,
    platform: process.platform,
    nodeVersion: process.version
  });
});

// Sample simulation dataset
router.get("/data", (_req, res, next) => {
  try {
    res.json(loadSampleData());
  } catch (err) {
    next(err);
  }
});

// Module 1: Evacuation Route Planner (Dijkstra C++)
router.post("/evacuation/route", async (req, res, next) => {
  try {
    const { nodes, edges, source, target } = req.body || {};
    if (!Array.isArray(nodes) || !Array.isArray(edges) || typeof source !== "string" || typeof target !== "string") {
      return res.status(400).json({ error: "Invalid request: nodes[], edges[], source, and target are required." });
    }
    if (nodes.length === 0) {
      return res.status(400).json({ error: "Graph must contain at least one location." });
    }
    for (const e of edges) {
      if (Number(e.travelTime) < 0 || Number(e.floodRisk) < 0) {
        return res.status(400).json({ error: "Travel time and flood risk values must be non-negative." });
      }
    }
    const result = await runCpp("dijkstra", { nodes, edges, source, target });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Module 2: Incident Management (Merge Sort C++)
router.post("/incidents/sort", async (req, res, next) => {
  try {
    const { incidents, sortBy = "severity", order = "desc" } = req.body || {};
    if (!Array.isArray(incidents)) {
      return res.status(400).json({ error: "Invalid request: incidents[] array is required." });
    }
    if (sortBy !== "severity" && sortBy !== "affectedPeople") {
      return res.status(400).json({ error: "sortBy must be 'severity' or 'affectedPeople'." });
    }
    if (order !== "asc" && order !== "desc") {
      return res.status(400).json({ error: "order must be 'asc' or 'desc'." });
    }
    const result = await runCpp("merge_sort", { incidents, sortBy, order });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Module 3: Temporary Bridge Network Planner (Kruskal MST C++)
router.post("/bridge/mst", async (req, res, next) => {
  try {
    const { zones, candidates } = req.body || {};
    if (!Array.isArray(zones) || !Array.isArray(candidates)) {
      return res.status(400).json({ error: "Invalid request: zones[] and candidates[] are required." });
    }
    for (const c of candidates) {
      if (Number.isNaN(Number(c.cost)) || Number(c.cost) < 0) {
        return res.status(400).json({ error: "Every bridge candidate must have a non-negative numeric cost." });
      }
    }
    const result = await runCpp("kruskal", { zones, candidates });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Module 4: Rescue Team Assignment (Backtracking C++)
router.post("/rescue/assign", async (req, res, next) => {
  try {
    const { teams, zones } = req.body || {};
    if (!Array.isArray(teams) || !Array.isArray(zones)) {
      return res.status(400).json({ error: "Invalid request: teams[] and zones[] are required." });
    }
    const result = await runCpp("backtracking", { teams, zones });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Performance Analysis: Empirical C++ Benchmarks
router.post("/benchmarks/run", async (_req, res, next) => {
  try {
    const result = await runCpp("benchmarks", null, 30000);
    result.measuredAt = new Date().toISOString();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
