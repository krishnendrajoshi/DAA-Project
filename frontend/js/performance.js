/* ==========================================================================
   Crestline — Empirical Algorithm Performance Analysis (performance.js)
   Fetches real C++ benchmark timings from POST /api/benchmarks/run
   ========================================================================== */

(function () {
  const charts = {};

  function getApp() {
    return window.CrestlineApp;
  }

  function formatMs(val) {
    if (!Number.isFinite(val)) return "—";
    if (val < 0.001) return "< 0.001 ms";
    if (val < 1) return `${val.toFixed(4)} ms`;
    return `${val.toFixed(3)} ms`;
  }

  function baseChartOptions(xLabel, yLabel) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          position: "top",
          align: "start",
          labels: {
            color: "#292326",
            boxWidth: 11,
            boxHeight: 11,
            usePointStyle: true,
            font: { family: "Manrope, sans-serif", size: 12, weight: "600" }
          }
        },
        tooltip: {
          backgroundColor: "#292326",
          titleColor: "#FFF3ED",
          bodyColor: "#FFFCFA",
          borderColor: "#8F1D2C",
          borderWidth: 1,
          padding: 10,
          cornerRadius: 6
        }
      },
      scales: {
        x: {
          title: { display: true, text: xLabel, color: "#82777A", font: { size: 11, weight: "600" } },
          grid: { color: "#F1E6E1" },
          ticks: { color: "#82777A", font: { family: "JetBrains Mono, monospace", size: 11 } }
        },
        y: {
          beginAtZero: true,
          title: { display: true, text: yLabel, color: "#82777A", font: { size: 11, weight: "600" } },
          grid: { color: "#EADBD5" },
          ticks: { color: "#82777A", font: { family: "JetBrains Mono, monospace", size: 11 } }
        }
      }
    };
  }

  function renderLineChart(canvasId, labels, datasets, xLabel, yLabel) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return;

    if (charts[canvasId]) {
      charts[canvasId].destroy();
    }

    charts[canvasId] = new Chart(canvas.getContext("2d"), {
      type: "line",
      data: { labels, datasets },
      options: baseChartOptions(xLabel, yLabel)
    });
  }

  function renderBarChart(canvasId, labels, datasets, xLabel, yLabel) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return;

    if (charts[canvasId]) {
      charts[canvasId].destroy();
    }

    charts[canvasId] = new Chart(canvas.getContext("2d"), {
      type: "bar",
      data: { labels, datasets },
      options: baseChartOptions(xLabel, yLabel)
    });
  }

  function renderResults(data) {
    // 1. Merge Sort vs Bubble Sort
    renderLineChart(
      "chartSort",
      data.sorting.map((r) => String(r.n)),
      [
        {
          label: "Merge Sort O(n log n)",
          data: data.sorting.map((r) => r.mergeSortMs),
          borderColor: "#8F1D2C",
          backgroundColor: "#8F1D2C",
          borderWidth: 2.4,
          tension: 0.25,
          pointRadius: 3.5
        },
        {
          label: "Bubble Sort O(n²)",
          data: data.sorting.map((r) => r.bubbleSortMs),
          borderColor: "#C58A35",
          backgroundColor: "#C58A35",
          borderWidth: 2.2,
          borderDash: [5, 4],
          tension: 0.25,
          pointRadius: 3.5
        }
      ],
      "Input Size (n)",
      "Time (ms)"
    );
    const lastSort = data.sorting[data.sorting.length - 1];
    document.getElementById("metaSort").innerHTML = `
      <span>At n=${lastSort.n}: Merge Sort <strong>${formatMs(lastSort.mergeSortMs)}</strong> vs Bubble Sort <strong>${formatMs(lastSort.bubbleSortMs)}</strong></span>
      <span class="mono">avg of ${lastSort.mergeReps}/${lastSort.bubbleReps} runs</span>
    `;

    // 2. Dijkstra Min-Heap vs Linear
    renderLineChart(
      "chartDijkstra",
      data.dijkstra.map((r) => `V=${r.vertices}`),
      [
        {
          label: "Min-Heap O((V+E) log V)",
          data: data.dijkstra.map((r) => r.minHeapMs),
          borderColor: "#39785B",
          backgroundColor: "#39785B",
          borderWidth: 2.4,
          tension: 0.25,
          pointRadius: 3.5
        },
        {
          label: "Linear Scan O(V²)",
          data: data.dijkstra.map((r) => r.linearMs),
          borderColor: "#B83245",
          backgroundColor: "#B83245",
          borderWidth: 2.2,
          borderDash: [5, 4],
          tension: 0.25,
          pointRadius: 3.5
        }
      ],
      "Graph Size (Vertices)",
      "Time (ms)"
    );
    const lastDij = data.dijkstra[data.dijkstra.length - 1];
    document.getElementById("metaDijkstra").innerHTML = `
      <span>At V=${lastDij.vertices}, E=${lastDij.edges}: Heap <strong>${formatMs(lastDij.minHeapMs)}</strong> vs Linear <strong>${formatMs(lastDij.linearMs)}</strong></span>
      <span class="mono">avg of ${lastDij.reps} runs</span>
    `;

    // 3. Kruskal Optimized DSU vs Basic DSU
    renderLineChart(
      "chartKruskal",
      data.kruskal.map((r) => `V=${r.vertices}`),
      [
        {
          label: "Optimized DSU (Compression + Rank)",
          data: data.kruskal.map((r) => r.optimizedDsuMs),
          borderColor: "#8F1D2C",
          backgroundColor: "#8F1D2C",
          borderWidth: 2.4,
          tension: 0.25,
          pointRadius: 3.5
        },
        {
          label: "Basic Naive DSU",
          data: data.kruskal.map((r) => r.basicDsuMs),
          borderColor: "#82777A",
          backgroundColor: "#82777A",
          borderWidth: 2.2,
          borderDash: [5, 4],
          tension: 0.25,
          pointRadius: 3.5
        }
      ],
      "Graph Size (Vertices)",
      "Time (ms)"
    );
    const lastK = data.kruskal[data.kruskal.length - 1];
    document.getElementById("metaKruskal").innerHTML = `
      <span>At V=${lastK.vertices}, E=${lastK.edges}: Opt <strong>${formatMs(lastK.optimizedDsuMs)}</strong> vs Basic <strong>${formatMs(lastK.basicDsuMs)}</strong></span>
      <span class="mono">avg of ${lastK.reps} runs</span>
    `;

    // 4. Backtracking Pruned vs Unpruned (states explored — super clear & immune to clock jitter)
    renderBarChart(
      "chartBacktrack",
      data.backtracking.map((r) => `n=${r.n}`),
      [
        {
          label: "Pruned States Explored",
          data: data.backtracking.map((r) => r.prunedStates),
          backgroundColor: "#B83245",
          borderRadius: 4
        },
        {
          label: "Unpruned States Explored",
          data: data.backtracking.map((r) => r.unprunedStates),
          backgroundColor: "#F6C6AE",
          borderColor: "#C9ABA0",
          borderWidth: 1,
          borderRadius: 4
        }
      ],
      "Problem Size (Teams = Zones = n)",
      "Recursive States Explored"
    );
    const lastBt = data.backtracking[data.backtracking.length - 1];
    document.getElementById("metaBacktrack").innerHTML = `
      <span>At n=${lastBt.n}: Pruned <strong>${lastBt.prunedStates}</strong> states (${formatMs(lastBt.prunedMs)}) vs Unpruned <strong>${lastBt.unprunedStates.toLocaleString()}</strong> (${formatMs(lastBt.unprunedMs)})</span>
    `;

    // Raw table
    const stamp = document.getElementById("benchTimestamp");
    if (stamp) {
      stamp.textContent = `Measured live at ${new Date(data.measuredAt).toLocaleTimeString()} · Clock: ${data.clock}`;
    }

    const wrap = document.getElementById("benchRawTableWrap");
    if (wrap) {
      const sortRows = data.sorting.map(
        (r) => `<tr><td>Sorting</td><td class="mono">n = ${r.n}</td><td class="num mono">Merge: ${formatMs(r.mergeSortMs)}</td><td class="num mono">Bubble: ${formatMs(r.bubbleSortMs)}</td><td class="mono">—</td></tr>`
      );
      const dijRows = data.dijkstra.map(
        (r) => `<tr><td>Dijkstra</td><td class="mono">V=${r.vertices}, E=${r.edges}</td><td class="num mono">Heap: ${formatMs(r.minHeapMs)}</td><td class="num mono">Linear: ${formatMs(r.linearMs)}</td><td class="mono">—</td></tr>`
      );
      const kRows = data.kruskal.map(
        (r) => `<tr><td>Kruskal DSU</td><td class="mono">V=${r.vertices}, E=${r.edges}</td><td class="num mono">Opt: ${formatMs(r.optimizedDsuMs)}</td><td class="num mono">Basic: ${formatMs(r.basicDsuMs)}</td><td class="mono">—</td></tr>`
      );
      const btRows = data.backtracking.map(
        (r) => `<tr><td>Backtracking</td><td class="mono">n = ${r.n}</td><td class="num mono">Pruned: ${formatMs(r.prunedMs)}</td><td class="num mono">Unpruned: ${formatMs(r.unprunedMs)}</td><td class="mono">${r.prunedStates} vs ${r.unprunedStates} states</td></tr>`
      );

      wrap.innerHTML = `
        <table class="data-table" aria-label="Raw C++ benchmark timings">
          <thead>
            <tr>
              <th>Comparison</th>
              <th>Input Size</th>
              <th class="num">Optimized / Primary</th>
              <th class="num">Baseline</th>
              <th>Extra Metric</th>
            </tr>
          </thead>
          <tbody>${[...sortRows, ...dijRows, ...kRows, ...btRows].join("")}</tbody>
        </table>
      `;
    }
  }

  async function runBenchmarks() {
    const { api, setButtonLoading, toast, logActivity } = getApp();
    const btn = document.getElementById("runBenchmarksBtn");
    const statusRow = document.getElementById("perfStatusRow");
    const bar = document.getElementById("perfProgressBar");
    const statusText = document.getElementById("perfStatusText");

    setButtonLoading(btn, true, "Benchmarking…");
    statusRow.style.display = "block";
    bar.style.width = "40%";
    statusText.textContent = "Running C++ benchmark harness across sorting, shortest path, MST, and backtracking…";

    try {
      const data = await api("/api/benchmarks/run", { method: "POST" });
      bar.style.width = "100%";
      renderResults(data);
      statusText.textContent = "Benchmarks complete. All values measured directly from bin/benchmarks.exe.";
      logActivity("BENCHMARK", "Completed empirical C++ performance suite across all 4 algorithm pairs.");
      toast("Live C++ benchmarks finished.", "success");
    } catch (err) {
      statusText.textContent = `Benchmark failed: ${err.message}`;
      toast(`Benchmark error: ${err.message}`, "error");
    } finally {
      setButtonLoading(btn, false);
      window.setTimeout(() => {
        statusRow.style.display = "none";
      }, 900);
    }
  }

  function init() {
    document.getElementById("runBenchmarksBtn")?.addEventListener("click", runBenchmarks);
  }

  window.CrestlinePerformance = { init };
})();
