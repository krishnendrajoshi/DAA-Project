/* ==========================================================================
   Crestline — Module 1: Evacuation Route Planner (evacuation.js)
   Connects to C++ Dijkstra binary via POST /api/evacuation/route
   ========================================================================== */

(function () {
  let startId = "Z1";
  let endId = "S2";

  function getApp() {
    return window.CrestlineApp;
  }

  function populateSelects() {
    const { state } = getApp();
    const startSel = document.getElementById("evacStartSelect");
    const endSel = document.getElementById("evacEndSelect");
    if (!startSel || !endSel) return;

    const zones = state.evacuation.nodes.filter((n) => n.type === "zone");
    const shelters = state.evacuation.nodes.filter((n) => n.type === "shelter");

    startSel.innerHTML = zones
      .map((z) => `<option value="${z.id}">${z.id} — ${getApp().escapeHtml(z.name)}</option>`)
      .join("");
    endSel.innerHTML = shelters
      .map((s) => `<option value="${s.id}">${s.id} — ${getApp().escapeHtml(s.name)}</option>`)
      .join("");

    if (!zones.some((z) => z.id === startId) && zones[0]) startId = zones[0].id;
    if (!shelters.some((s) => s.id === endId) && shelters[0]) endId = shelters[0].id;

    startSel.value = startId;
    endSel.value = endId;
  }

  function renderRoadList() {
    const { state, escapeHtml } = getApp();
    const list = document.getElementById("evacRoadList");
    const countLabel = document.getElementById("evacRoadCountLabel");
    if (!list) return;

    const blockedCount = state.evacuation.edges.filter((e) => e.blocked).length;
    if (countLabel) {
      countLabel.textContent = `${state.evacuation.edges.length} road segments · ${blockedCount} blocked`;
    }

    list.innerHTML = "";
    state.evacuation.edges.forEach((edge) => {
      const cost = Number(edge.travelTime) + Number(edge.floodRisk);
      const item = document.createElement("div");
      item.className = `edge-toggle-item${edge.blocked ? " is-blocked" : ""}`;
      item.innerHTML = `
        <div>
          <div class="edge-toggle-name">${escapeHtml(edge.roadName)}</div>
          <div class="edge-toggle-meta">${escapeHtml(edge.from)}–${escapeHtml(edge.to)} · T:${edge.travelTime} + R:${edge.floodRisk} = ${cost}</div>
        </div>
        <button type="button" class="btn ${edge.blocked ? "btn-subtle" : "btn-secondary"} btn-sm" data-toggle-edge="${escapeHtml(edge.id)}">
          ${edge.blocked ? "Reopen" : "Block"}
        </button>
      `;
      item.querySelector("button").addEventListener("click", () => toggleEdge(edge));
      list.appendChild(item);
    });
  }

  function renderResult() {
    const { state, escapeHtml } = getApp();
    const box = document.getElementById("evacResultBox");
    const segWrap = document.getElementById("evacSegmentsTableWrap");
    if (!box || !segWrap) return;

    const res = state.evacuation.lastResult;
    if (!res) {
      box.innerHTML = `
        <div class="empty-state" style="padding: var(--space-4) var(--space-2);">
          <div class="empty-state-title">No route calculated</div>
          <p class="empty-state-desc">Select a starting zone and shelter, then click Find Route to run C++ Dijkstra.</p>
        </div>
      `;
      segWrap.innerHTML = `
        <div class="empty-state" style="padding: var(--space-5);">
          <div class="empty-state-title">Route breakdown will appear here</div>
          <p class="empty-state-desc">This simplified academic model does not guarantee real-world road safety.</p>
        </div>
      `;
      return;
    }

    if (!res.found) {
      box.innerHTML = `
        <div class="notice-bar error">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          <div>
            <strong>No Open Route Found</strong><br />
            ${escapeHtml(res.message || "Blocked roads prevent reaching the selected shelter.")}
          </div>
        </div>
        <div class="spec-list" style="margin-top:var(--space-3);">
          <div class="spec-row"><span class="spec-label">Vertices Processed</span><span class="spec-value mono">${res.nodesProcessed ?? 0}</span></div>
          <div class="spec-row"><span class="spec-label">Open Edges</span><span class="spec-value mono">${res.openEdges ?? 0}</span></div>
        </div>
      `;
      segWrap.innerHTML = `
        <div class="empty-state" style="padding: var(--space-5);">
          <div class="empty-state-title">Target shelter is unreachable</div>
          <p class="empty-state-desc">Reopen one or more blocked roads on the map or choose another destination shelter.</p>
        </div>
      `;
      return;
    }

    const stepsHtml = res.pathNodes
      .map((n) => `<span class="path-step">${escapeHtml(n.id)} · ${escapeHtml(n.name)}</span>`)
      .join(`<span class="path-arrow" aria-hidden="true">→</span>`);

    box.innerHTML = `
      <div class="result-kpi-row">
        <span class="result-kpi-label">Total Route Cost</span>
        <span class="result-kpi-val">${res.totalCost}</span>
      </div>
      <div class="spec-list" style="margin-top:var(--space-2);">
        <div class="spec-row"><span class="spec-label">Travel Time</span><span class="spec-value mono">${res.totalTravelTime} min</span></div>
        <div class="spec-row"><span class="spec-label">Flood Risk Penalty</span><span class="spec-value mono">${res.totalFloodRisk} pts</span></div>
        <div class="spec-row"><span class="spec-label">Road Segments</span><span class="spec-value mono">${res.segments.length}</span></div>
        <div class="spec-row"><span class="spec-label">Nodes Popped / Relaxed</span><span class="spec-value mono">${res.nodesProcessed} / ${res.edgesRelaxed}</span></div>
      </div>
      <div class="path-sequence" aria-label="Evacuation path">${stepsHtml}</div>
      <p class="field-hint" style="margin-top:var(--space-3);">Simplified simulation cost only — not a real-world safety guarantee.</p>
    `;

    const rows = res.segments
      .map(
        (seg, idx) => `
          <tr>
            <td class="mono">${idx + 1}</td>
            <td><strong>${escapeHtml(seg.roadName)}</strong><br><span class="text-muted" style="font-size:0.75rem;">${escapeHtml(seg.fromName)} → ${escapeHtml(seg.toName)}</span></td>
            <td class="num mono">${seg.travelTime}</td>
            <td class="num mono">${seg.floodRisk}</td>
            <td class="num mono"><strong>${seg.cost}</strong></td>
          </tr>
        `
      )
      .join("");

    segWrap.innerHTML = `
      <table class="data-table" aria-label="Selected route segments">
        <thead>
          <tr>
            <th>#</th>
            <th>Road Segment</th>
            <th class="num">Time (min)</th>
            <th class="num">Risk (pts)</th>
            <th class="num">Cost</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function renderMap() {
    const { state } = getApp();
    const svg = document.getElementById("evacMapSvg");
    if (!svg || !window.CrestlineMap) return;

    const res = state.evacuation.lastResult;
    window.CrestlineMap.renderEvacuationGraph(svg, {
      nodes: state.evacuation.nodes,
      edges: state.evacuation.edges,
      selectedStart: startId,
      selectedEnd: endId,
      routeNodeIds: res && res.found ? res.pathNodeIds : [],
      routeEdgeIds: res && res.found ? res.pathEdgeIds : [],
      interactive: true,
      showWeights: true,
      onEdgeClick: (edge) => toggleEdge(edge),
      onNodeClick: (node) => {
        if (node.type === "zone") {
          startId = node.id;
          document.getElementById("evacStartSelect").value = startId;
          getApp().state.evacuation.lastResult = null;
          render();
          getApp().toast(`Selected starting zone: ${node.name}.`);
        } else {
          endId = node.id;
          document.getElementById("evacEndSelect").value = endId;
          getApp().state.evacuation.lastResult = null;
          render();
          getApp().toast(`Selected destination shelter: ${node.name}.`);
        }
      }
    });
  }

  function toggleEdge(edge) {
    const { toast, state } = getApp();
    edge.blocked = !edge.blocked;
    const hadRoute = Boolean(state.evacuation.lastResult);
    toast(`${edge.roadName} marked ${edge.blocked ? "blocked" : "open"}.`);
    getApp().renderOverview();
    if (hadRoute) {
      findRoute();
    } else {
      render();
    }
  }

  async function findRoute() {
    const { state, api, setButtonLoading, toast, logActivity } = getApp();
    const btn = document.getElementById("evacFindBtn");
    setButtonLoading(btn, true, "Calculating…");
    try {
      const result = await api("/api/evacuation/route", {
        method: "POST",
        body: JSON.stringify({
          nodes: state.evacuation.nodes,
          edges: state.evacuation.edges,
          source: startId,
          target: endId
        })
      });
      state.evacuation.lastResult = result;
      render();

      if (result.found) {
        logActivity("DIJKSTRA", `Route ${startId} → ${endId} found with cost ${result.totalCost} (${result.segments.length} segments).`);
        toast(`Evacuation route found (total cost: ${result.totalCost}).`, "success");
      } else {
        logActivity("DIJKSTRA", `No open route found from ${startId} to ${endId}.`);
        toast("No open evacuation route found with current road closures.", "error");
      }
    } catch (err) {
      toast(`Route calculation failed: ${err.message}`, "error");
    } finally {
      setButtonLoading(btn, false);
    }
  }

  function reset() {
    const { state } = getApp();
    if (state.initialData) {
      state.evacuation.nodes = getApp().clone(state.initialData.evacuationGraph.nodes);
      state.evacuation.edges = getApp().clone(state.initialData.evacuationGraph.edges);
      state.evacuation.lastResult = null;
    }
    populateSelects();
    render();
    getApp().renderOverview();
  }

  function render() {
    renderMap();
    renderRoadList();
    renderResult();
  }

  function init() {
    populateSelects();

    document.getElementById("evacStartSelect")?.addEventListener("change", (e) => {
      startId = e.target.value;
      getApp().state.evacuation.lastResult = null;
      render();
    });

    document.getElementById("evacEndSelect")?.addEventListener("change", (e) => {
      endId = e.target.value;
      getApp().state.evacuation.lastResult = null;
      render();
    });

    document.getElementById("evacFindBtn")?.addEventListener("click", findRoute);
    document.getElementById("evacResetBtn")?.addEventListener("click", () => {
      reset();
      getApp().logActivity("EVAC", "Reset Riverbend Basin road map to initial open state.");
      getApp().toast("Road map reset.", "success");
    });

    render();
  }

  window.CrestlineEvacuation = { init, render, reset };
})();
