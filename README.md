# Crestline — Disaster Relief & Flood Evacuation Management System

A third-semester Computer Science **Design & Analysis of Algorithms (DAA)** project combining a refined HTML5/CSS3/Vanilla JS interface, a Node.js + Express backend, and **five genuine C++17 executables**.

> **Simulation Notice:** All locations, road networks, incidents, bridge estimates, and rescue rosters come from the fictional **Riverbend Basin** dataset (`data/sample-data.json`). This application is strictly an academic simulation and does not provide live emergency alerts or real-world safety guarantees.

---

## Implemented Modules & C++ Algorithms

| Module | Algorithm | Paradigm | Complexity | Source |
| --- | --- | --- | --- | --- |
| Evacuation Route Planner | Dijkstra's Shortest Path (Adjacency List + Min-Heap) | Greedy | `O((V + E) log V)` | `algorithms/dijkstra.cpp` |
| Emergency Incident Management | Top-Down Stable Merge Sort | Divide & Conquer | `O(n log n)` | `algorithms/merge_sort.cpp` |
| Temporary Bridge Network Planner | Kruskal's MST + DSU (Path Compression & Union by Rank) | Greedy | `O(E log E)` | `algorithms/kruskal.cpp` |
| Rescue Team Assignment | Recursive Backtracking with Constraint Pruning | Backtracking | `O(T! / (T − Z)!)` worst-case | `algorithms/backtracking.cpp` |
| Performance Analysis | Live empirical comparisons (4 algorithm pairs) | Benchmarking | `std::chrono::steady_clock` | `algorithms/benchmarks.cpp` |

---

## Prerequisites (Windows)

1. **Node.js 18+** (`node -v`)
2. **GCC / `g++` with C++17 support** (for example, MSYS2 UCRT64 at `C:\msys64\ucrt64\bin\g++.exe` or MinGW-w64 on `PATH`).
   - `scripts/build-cpp.js` automatically detects `g++` on `PATH` and in common Windows installation paths (`C:\msys64\ucrt64\bin\g++.exe`, `C:\MinGW\bin\g++.exe`, etc.).
   - If your compiler is installed elsewhere, set the `GPP_PATH` environment variable before running `npm start`.

---

## Quick Start on Windows

```powershell
npm install
npm start
```

> If Windows PowerShell blocks `npm.ps1` due to execution policy, use `npm.cmd install` and `npm.cmd start` instead.

What `npm start` does automatically:
1. Runs `scripts/build-cpp.js` to compile any missing or modified C++17 files into `bin/*.exe` (statically linked for standalone execution).
2. Starts the Express server at **http://localhost:3000**.

Open **http://localhost:3000** in your browser.

---

## Useful Commands

| Command | Description |
| --- | --- |
| `npm start` | Auto-compile C++ (when needed) and launch the server on port 3000 |
| `npm run build:cpp` | Compile only changed C++ algorithm files |
| `node scripts/build-cpp.js --force` | Force rebuild of all 5 C++ binaries |
| `npm run serve` | Start Express without invoking the compiler |
| `npm test` | Run all 18 C++ unit tests and Express API integration tests |

---

## Project Structure

```text
DAA-Project/
├── frontend/
│   ├── index.html
│   ├── css/
│   │   ├── styles.css
│   │   ├── components.css
│   │   └── responsive.css
│   └── js/
│       ├── app.js
│       ├── map.js
│       ├── evacuation.js
│       ├── incidents.js
│       ├── bridge.js
│       ├── rescue.js
│       └── performance.js
├── backend/
│   ├── server.js
│   ├── routes/api.js
│   └── utils/cppRunner.js
├── algorithms/
│   ├── json_lite.hpp
│   ├── dijkstra.cpp
│   ├── merge_sort.cpp
│   ├── kruskal.cpp
│   ├── backtracking.cpp
│   └── benchmarks.cpp
├── scripts/
│   ├── build-cpp.js
│   └── test-all.js
├── data/
│   └── sample-data.json
├── docs/
│   ├── architecture.md
│   ├── algorithms.md
│   ├── complexity-analysis.md
│   ├── api-documentation.md
│   └── test-cases.md
├── bin/                   # Generated C++ executables (git-ignored)
├── package.json
└── README.md
```

---

## Academic Documentation

Detailed explanations, pseudocode, API schemas, complexity trade-offs, and verified test results are available in the [`docs/`](./docs/) directory:

- [Architecture Overview](./docs/architecture.md)
- [Algorithms & Pseudocode](./docs/algorithms.md)
- [Complexity Analysis & Benchmarks](./docs/complexity-analysis.md)
- [REST API Documentation](./docs/api-documentation.md)
- [Test Cases & Results](./docs/test-cases.md)
