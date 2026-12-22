# Test Cases & Actual Results

All test cases below are automated in `scripts/test-all.js` and run via `npm test`.

| # | Category | Test Case | Expected Behavior | Actual Result |
| --- | --- | --- | --- | --- |
| 1 | Build | All 5 C++ binaries present | `getBinaryStatus().allReady === true` | PASS |
| 2 | Dijkstra | Route `Z1 → S2` on Riverbend Basin | Valid path, `totalCost == time + risk == sum(segments)` | PASS |
| 3 | Dijkstra | All roads into `S2` blocked | `found === false` with clear message | PASS |
| 4 | Dijkstra | Source equals target (`Z1 → Z1`) | `found === true`, `totalCost === 0`, 0 segments | PASS |
| 5 | Merge Sort | Sort by `severity` descending | Non-increasing order; `INC-101` stays before `INC-103` (stable) | PASS |
| 6 | Merge Sort | Sort by `affectedPeople` ascending & empty array | Non-decreasing order; empty returns `count: 0` | PASS |
| 7 | Kruskal | Full Riverbend candidate graph | `fullyConnected === true`, `V - 1` bridges, sum matches `totalCost` | PASS |
| 8 | Kruskal | Disconnect `B7` from all bridges | `fullyConnected === false`, `components === 2` (MSF) | PASS |
| 9 | Backtracking | Default 4-team / 4-zone roster | Valid one-to-one matching meeting availability and skills | PASS |
| 10 | Backtracking | Set Unit Alpha unavailable | `solvable === false` (insufficient available teams) | PASS |
| 11 | Benchmarks | Execute `bin/benchmarks.exe` | Real timings for all 4 pairs; pruned states < unpruned states | PASS |
| 12 | API | `GET /api/health` | `200`, `cppReady: true` | PASS |
| 13 | API | `GET /api/data` | `200`, `regionName: "Riverbend Basin"` | PASS |
| 14 | API | `POST /api/evacuation/route` negative weight | `400` validation error | PASS |
| 15 | API | `POST /api/incidents/sort` invalid `sortBy` | `400` validation error | PASS |
| 16 | API | `POST /api/bridge/mst` negative cost | `400` validation error | PASS |
| 17 | API | `POST /api/rescue/assign` valid payload | `200`, `solvable: true` | PASS |
| 18 | API | Unknown endpoint `/api/does-not-exist` | `404` JSON error | PASS |

**Latest run:** `18 / 18 passed` (exit code `0`).
