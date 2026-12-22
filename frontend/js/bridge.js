/* ==========================================================================
   Crestline — Module 3: Temporary Bridge Network Planner (bridge.js)
   Connects to C++ Kruskal + DSU binary via POST /api/bridge/mst
   ========================================================================== */

(function () {
  function getApp() {
    return window.CrestlineApp;
  }

  function zoneName(id) {
    const z = getApp().state.bridge.zones.find((item) => item.id === id);
    return z ? z.name : id;
  }

  function renderMap() {
    const { state } = getApp();
    const svg = document.getElementById("bridgeMapSvg");
    if (!svg || !window.CrestlineMap) return;

    const res = state.bridge.lastResult;
    window.CrestlineMap.renderBridgeGraph(svg, {
      zones: state.bridge.zones,
      candidates: state.bridge.candidates,
      selectedIds: res ? res.selectedIds : [],
      rejectedIds: res ? res.rejectedIds : []
    });
  }

  function renderTable() {
    const { state, escapeHtml } = getApp();
    const body = document.getElementById("bridgeTableBody");
    if (!body) return;

    const res = state.bridge.lastResult;
    const selectedSet = new Set(res ? res.selectedIds : []);
    const rejectedSet = new Set(res ? res.rejectedIds : []);

    if (state.bridge.candidates.length === 0) {
      body.innerHTML = `
        <tr>
          <td colspan="6">
            <div class="empty-state" style="padding: var(--space-6);">
              <div class="empty-state-title">No candidate bridges defined</div>
              <p class="empty-state-desc">Add candidate bridges or reset the network to compute a minimum spanning tree.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    body.innerHTML = state.bridge.candidates
      .map((edge) => {
        let statusHtml = `<span class="status-tag status-neutral status-no-dot">Pending</span>`;
        if (selectedSet.has(edge.id)) {
          statusHtml = `<span class="status-tag status-low">Selected</span>`;
        } else if (rejectedSet.has(edge.id)) {
          statusHtml = `<span class="status-tag status-critical">Rejected (Cycle)</span>`;
        }

        return `
          <tr>
            <td class="mono nowrap">${escapeHtml(edge.id)}</td>
            <td><strong>${escapeHtml(zoneName(edge.from))}</strong> – <strong>${escapeHtml(zoneName(edge.to))}</strong></td>
            <td class="num">
              <input
                type="number"
                min="1"
                max="999"
                class="input"
                style="width:74px; text-align:right; padding:4px 7px;"
                value="${edge.cost}"
                aria-label="Estimated cost for ${escapeHtml(edge.id)}"
                data-cost-id="${escapeHtml(edge.id)}"
              />
            </td>
            <td class="text-muted">${escapeHtml(edge.duration || "—")}</td>
            <td>${statusHtml}</td>
            <td style="text-align:right;">
              <button type="button" class="btn btn-danger-ghost btn-sm" data-del-bridge="${escapeHtml(edge.id)}">Remove</button>
            </td>
          </tr>
        `;
      })
      .join("");

    body.querySelectorAll("[data-cost-id]").forEach((input) => {
      input.addEventListener("change", () => {
        const edge = state.bridge.candidates.find((c) => c.id === input.dataset.costId);
        const val = Number(input.value);
        if (!edge) return;
        if (!Number.isFinite(val) || val < 1) {
          input.value = String(edge.cost);
          getApp().toast("Bridge cost must be a positive number.", "error");
          return;
        }
        edge.cost = Math.round(val);
        state.bridge.lastResult = null;
        renderResults();
        renderMap();
        renderTable();
      });
    });

    body.querySelectorAll("[data-del-bridge]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.bridge.candidates = state.bridge.candidates.filter((c) => c.id !== btn.dataset.delBridge);
        state.bridge.lastResult = null;
        render();
        getApp().toast(`Candidate ${btn.dataset.delBridge} removed.`);
      });
    });
  }

  function renderResults() {
    const { state, escapeHtml } = getApp();
    const res = state.bridge.lastResult;
    const banner = document.getElementById("bridgeStatusBanner");
    const totalEl = document.getElementById("bridgeTotalCost");
    const compEl = document.getElementById("bridgeComponentsVal");
    const selCountEl = document.getElementById("bridgeSelectedCount");
    const rejCountEl = document.getElementById("bridgeRejectedCount");
    const connEl = document.getElementById("bridgeConnectivityLabel");
    const selSummary = document.getElementById("bridgeSelectedSummary");
    const traceEl = document.getElementById("bridgeTraceList");

    if (!res) {
      if (banner) banner.style.display = "none";
      totalEl.textContent = "—";
      compEl.textContent = `${state.bridge.zones.length} zones`;
      selCountEl.textContent = "—";
      rejCountEl.textContent = "—";
      connEl.textContent = "Not run";
      selSummary.innerHTML = `<p class="field-hint">Run Kruskal's algorithm to list selected bridges.</p>`;
      traceEl.innerHTML = `<p class="field-hint">Shows why each candidate bridge was accepted or rejected due to cycle formation.</p>`;
      return;
    }

    totalEl.textContent = `${res.totalCost} units`;
    compEl.textContent = res.fullyConnected
      ? `${res.zoneCount}/${res.zoneCount} (1 component)`
      : `${res.components} components`;
    selCountEl.textContent = String(res.selectedBridges.length);
    rejCountEl.textContent = String(res.rejectedBridges.length);
    connEl.innerHTML = res.fullyConnected
      ? `<span class="text-success">Connected MST</span>`
      : `<span class="text-warning">Disconnected MSF</span>`;

    if (banner) {
      banner.style.display = "flex";
      if (res.fullyConnected) {
        banner.className = "notice-bar success";
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <div><strong>Minimum Spanning Tree complete.</strong> All ${res.zoneCount} isolated zones are connected using ${res.selectedBridges.length} temporary bridges at a simulated cost of ${res.totalCost} units.</div>
        `;
      } else {
        banner.className = "notice-bar warning";
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <div><strong>Minimum Spanning Forest produced.</strong> ${escapeHtml(res.note || "Some zones cannot be reached with the current candidate bridges.")}</div>
        `;
      }
    }

    if (res.selectedBridges.length === 0) {
      selSummary.innerHTML = `<p class="field-hint">No bridges selected.</p>`;
    } else {
      selSummary.innerHTML = res.selectedBridges
        .map(
          (b) => `
            <div class="spec-row" style="padding:0.45rem 0;">
              <span class="spec-label"><span class="mono">${escapeHtml(b.id)}</span> · ${escapeHtml(b.fromName)} – ${escapeHtml(b.toName)}</span>
              <span class="spec-value mono">${b.cost}</span>
            </div>
          `
        )
        .join("");
    }

    traceEl.innerHTML = res.trace
      .map(
        (step) => `
          <div class="step-trace-item ${step.accepted ? "accepted" : "rejected"}">
            <div>
              <strong>#${step.step} ${escapeHtml(step.id)}</strong> (${escapeHtml(step.fromName)}–${escapeHtml(step.toName)})
              <div class="text-muted" style="margin-top:2px;">${escapeHtml(step.reason)}</div>
            </div>
            <span class="mono" style="white-space:nowrap; font-weight:600;">${step.cost}</span>
          </div>
        `
      )
      .join("");
  }

  function nextBridgeId() {
    const { state } = getApp();
    let max = 0;
    state.bridge.candidates.forEach((c) => {
      const m = String(c.id).match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    });
    return `BR-${String(max + 1).padStart(2, "0")}`;
  }

  function openAddBridgeModal() {
    const { state, openModal, escapeHtml, toast } = getApp();
    const opts = state.bridge.zones
      .map((z) => `<option value="${z.id}">${z.id} — ${escapeHtml(z.name)}</option>`)
      .join("");

    openModal({
      title: "Add Candidate Temporary Bridge",
      submitLabel: "Add Candidate",
      bodyHtml: `
        <div class="form-stack">
          <div class="form-row">
            <div class="field">
              <label for="mBrFrom">Starting Zone</label>
              <select id="mBrFrom" name="from" class="select">${opts}</select>
            </div>
            <div class="field">
              <label for="mBrTo">Ending Zone</label>
              <select id="mBrTo" name="to" class="select">${opts}</select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="mBrCost">Estimated Cost (units)</label>
              <input id="mBrCost" name="cost" type="number" min="1" max="999" value="15" class="input" required />
            </div>
            <div class="field">
              <label for="mBrDuration">Est. Setup Duration</label>
              <input id="mBrDuration" name="duration" type="text" value="5 hrs" class="input" maxlength="20" />
            </div>
          </div>
        </div>
      `,
      onSubmit(formData) {
        const from = String(formData.get("from"));
        const to = String(formData.get("to"));
        const cost = Number(formData.get("cost"));
        const duration = String(formData.get("duration") || "—").trim();

        if (from === to) {
          toast("Select two different zones for a bridge candidate.", "error");
          return false;
        }
        if (!Number.isFinite(cost) || cost < 1) {
          toast("Cost must be a positive number.", "error");
          return false;
        }

        state.bridge.candidates.push({
          id: nextBridgeId(),
          from,
          to,
          cost: Math.round(cost),
          duration
        });
        state.bridge.lastResult = null;
        render();
        toast("Candidate bridge added.", "success");
        return true;
      }
    });
  }

  async function runKruskal() {
    const { state, api, setButtonLoading, toast, logActivity } = getApp();
    const btn = document.getElementById("bridgeRunBtn");
    setButtonLoading(btn, true, "Computing MST…");
    try {
      const result = await api("/api/bridge/mst", {
        method: "POST",
        body: JSON.stringify({
          zones: state.bridge.zones,
          candidates: state.bridge.candidates
        })
      });
      state.bridge.lastResult = result;
      render();

      const label = result.fullyConnected ? "MST" : `MSF (${result.components} components)`;
      logActivity("KRUSKAL", `Generated ${label}: ${result.selectedBridges.length} bridges selected, cost ${result.totalCost}.`);
      toast(result.fullyConnected ? `Minimum-cost bridge network found (cost: ${result.totalCost}).` : "Disconnected graph: Minimum Spanning Forest generated.", result.fullyConnected ? "success" : "default");
    } catch (err) {
      toast(`Kruskal execution failed: ${err.message}`, "error");
    } finally {
      setButtonLoading(btn, false);
    }
  }

  function reset() {
    const { state } = getApp();
    if (state.initialData) {
      state.bridge.zones = getApp().clone(state.initialData.bridgeNetwork.zones);
      state.bridge.candidates = getApp().clone(state.initialData.bridgeNetwork.candidates);
      state.bridge.lastResult = null;
    }
    render();
  }

  function render() {
    renderMap();
    renderTable();
    renderResults();
  }

  function init() {
    document.getElementById("bridgeRunBtn")?.addEventListener("click", runKruskal);
    document.getElementById("bridgeAddOpenBtn")?.addEventListener("click", openAddBridgeModal);
    document.getElementById("bridgeResetBtn")?.addEventListener("click", () => {
      reset();
      getApp().logActivity("BRIDGES", "Reset candidate bridge network to default dataset.");
      getApp().toast("Bridge network reset.", "success");
    });
    render();
  }

  window.CrestlineBridge = { init, render, reset };
})();
