# System Architecture — Crestline Flood Relief & Evacuation System

## Overview

Crestline is a three-tier academic simulation platform designed for a third-semester Computer Science **Design & Analysis of Algorithms (DAA)** laboratory project. It combines a framework-free web frontend, a lightweight Express REST API, and five compiled C++17 executables.

## Architectural Layers

```
┌────────────────────────────────────────────────────────────────┐
│                     Frontend (Browser SPA)                     │
│  HTML5 · CSS3 Design System · Vanilla JS · Inline SVG Graphs   │
│  Chart.js (served locally from /vendor for empirical charts)   │
└───────────────────────────────┬────────────────────────────────┘
                                │ HTTP / JSON (fetch)
                                ▼
┌────────────────────────────────────────────────────────────────┐
│                    Backend (Node.js + Express)                 │
│  Static asset serving · Input validation · Error handling      │
│  backend/utils/cppRunner.js (child_process.spawn, shell:false) │
└───────────────────────────────┬────────────────────────────────┘
                                │ stdin / stdout JSON IPC
                                ▼
┌────────────────────────────────────────────────────────────────┐
│              Compiled C++17 Algorithm Executables              │
│  bin/dijkstra.exe       · bin/merge_sort.exe                   │
│  bin/kruskal.exe        · bin/backtracking.exe                 │
│  bin/benchmarks.exe     (shared header: json_lite.hpp)         │
└────────────────────────────────────────────────────────────────┘
```

## Key Design Decisions

1. **Genuine C++ execution for every algorithm:** None of the four DAA algorithms are simulated in JavaScript. Every route query, incident sort, MST computation, rescue assignment, and benchmark executes its corresponding compiled C++17 binary.
2. **Safe Windows process invocation:** `cppRunner.js` spawns binaries using `child_process.spawn(binPath, [], { shell: false })` and passes request JSON exclusively via `stdin`. This avoids shell string concatenation, eliminates command injection risks, and safely supports Windows directory paths containing spaces.
3. **Zero external C++ dependencies:** A compact, readable single-header JSON parser and serializer (`algorithms/json_lite.hpp`) lets all C++ programs compile cleanly on any GCC/Clang toolchain supporting C++17.
4. **No external database:** All simulation state (the Riverbend Basin road network, incidents, candidate bridges, and rescue rosters) originates from `data/sample-data.json` and is held in browser memory during the session.
5. **Local Chart.js delivery:** Chart.js is served from `node_modules/chart.js/dist` at `/vendor/chart.umd.min.js`, so empirical charts render even without an internet connection.

## Functional Requirements

- Compute shortest evacuation routes with dynamic road blocking and reopening.
- Manage simulated emergency incidents (add, edit, delete) and sort them stably by severity or affected population.
- Compute minimum-cost temporary bridge networks (MST or Minimum Spanning Forest for disconnected graphs) with editable costs and candidate management.
- Solve constrained one-to-one rescue team assignments using recursive backtracking with clear unsolvable reporting.
- Run live C++ performance benchmarks comparing primary algorithms against classical baselines.

## Non-Functional Requirements

- Responsive single-page layout across desktop, tablet, and mobile viewports.
- Strict adherence to the crimson-and-peach editorial palette with accessible focus states and `prefers-reduced-motion` support.
- Clear input validation, loading indicators, error messages, and simulation-mode labeling.
- Straightforward Windows setup via `npm install` and `npm start`.
