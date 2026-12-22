# REST API Documentation

Base URL: `http://localhost:3000/api`

All request and response payloads use `application/json`.

---

## `GET /api/health`
Checks server availability and confirms whether all five C++ binaries exist in `bin/`.

**Response `200 OK`:**
```json
{
  "ok": true,
  "cppReady": true,
  "binaries": {
    "dijkstra": true,
    "merge_sort": true,
    "kruskal": true,
    "backtracking": true,
    "benchmarks": true
  },
  "platform": "win32",
  "nodeVersion": "v26.13.1"
}
```

---

## `GET /api/data`
Returns the initial simulated Riverbend Basin dataset from `data/sample-data.json`.

---

## `POST /api/evacuation/route`
Executes `bin/dijkstra.exe` to compute the minimum-cost evacuation path.

**Request body:**
```json
{
  "nodes": [{ "id": "Z1", "name": "Old Wharf" }],
  "edges": [{ "id": "R1", "from": "Z1", "to": "Z2", "travelTime": 6, "floodRisk": 5, "blocked": false, "roadName": "Levee Drive" }],
  "source": "Z1",
  "target": "S2"
}
```

**Validation errors (`400`):** Missing arrays/strings, empty `nodes`, or negative `travelTime` / `floodRisk`.

**Response (`200`):** Includes `found`, `totalCost`, `totalTravelTime`, `totalFloodRisk`, `pathNodeIds`, `pathNodes`, `pathEdgeIds`, `segments`, `nodesProcessed`, `edgesRelaxed`.

---

## `POST /api/incidents/sort`
Executes `bin/merge_sort.exe` to stably sort incidents.

**Request body:**
```json
{
  "incidents": [{ "id": "INC-101", "zone": "Old Wharf", "affectedPeople": 420, "severity": 5, "description": "..." }],
  "sortBy": "severity",
  "order": "desc"
}
```

- `sortBy`: `"severity"` or `"affectedPeople"`
- `order`: `"asc"` or `"desc"`

**Response (`200`):** Returns sorted `incidents[]`, `comparisons`, `mergeSteps`, and `count`.

---

## `POST /api/bridge/mst`
Executes `bin/kruskal.exe` to compute the Minimum Spanning Tree (or Minimum Spanning Forest if disconnected).

**Request body:**
```json
{
  "zones": [{ "id": "B1", "name": "Old Wharf" }],
  "candidates": [{ "id": "BR-01", "from": "B1", "to": "B2", "cost": 18, "duration": "6 hrs" }]
}
```

**Response (`200`):** Includes `fullyConnected`, `components`, `totalCost`, `selectedIds`, `rejectedIds`, `selectedBridges`, `rejectedBridges`, and step-by-step `trace[]`.

---

## `POST /api/rescue/assign`
Executes `bin/backtracking.exe` to find a valid one-to-one rescue team assignment.

**Request body:**
```json
{
  "teams": [{ "id": "TM-01", "name": "Unit Alpha", "skills": ["Swift-Water Rescue"], "available": true }],
  "zones": [{ "id": "ZN-01", "name": "Old Wharf", "requiredCapability": "Swift-Water Rescue", "priority": "Critical" }]
}
```

**Response (`200`):** Includes `solvable`, `assignments[]`, `statesExplored`, `backtracks`, `prunedBranches`, `trace[]`, and `message`.

---

## `POST /api/benchmarks/run`
Executes `bin/benchmarks.exe` and returns live empirical measurements for `sorting`, `dijkstra`, `kruskal`, and `backtracking`, plus `measuredAt` timestamp.
