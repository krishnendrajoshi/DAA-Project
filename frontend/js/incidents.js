/* ==========================================================================
   Crestline — Module 2: Emergency Incident Management (incidents.js)
   Every sort operation executes genuine C++ Merge Sort via POST /api/incidents/sort
   ========================================================================== */

(function () {
  let flashRows = false;

  function getApp() {
    return window.CrestlineApp;
  }

  function severityBadge(level) {
    const s = Number(level);
    if (s >= 5) return `<span class="status-tag status-critical">Level 5 · Critical</span>`;
    if (s === 4) return `<span class="status-tag status-high">Level 4 · Severe</span>`;
    if (s === 3) return `<span class="status-tag status-moderate">Level 3 · Moderate</span>`;
    return `<span class="status-tag status-low">Level ${s} · Low</span>`;
  }

  function render() {
    const { state, escapeHtml } = getApp();
    const body = document.getElementById("incTableBody");
    const subtitle = document.getElementById("incSummarySubtitle");
    if (!body) return;

    const totalPeople = state.incidents.reduce((sum, i) => sum + Number(i.affectedPeople || 0), 0);
    if (subtitle) {
      subtitle.textContent = `${state.incidents.length} simulated incident${state.incidents.length === 1 ? "" : "s"} · ${totalPeople.toLocaleString()} affected people`;
    }

    if (state.incidents.length === 0) {
      body.innerHTML = `
        <tr>
          <td colspan="6">
            <div class="empty-state" style="padding: var(--space-7) var(--space-4);">
              <div class="empty-state-title">No simulated incidents recorded</div>
              <p class="empty-state-desc">Add an incident or reset the dataset to test C++ Merge Sort prioritization.</p>
            </div>
          </td>
        </tr>
      `;
      flashRows = false;
      return;
    }

    body.innerHTML = state.incidents
      .map(
        (inc) => `
          <tr class="${flashRows ? "row-flash" : ""}">
            <td class="mono nowrap">${escapeHtml(inc.id)}</td>
            <td class="nowrap"><strong>${escapeHtml(inc.zone)}</strong></td>
            <td class="num mono">${Number(inc.affectedPeople).toLocaleString()}</td>
            <td>${severityBadge(inc.severity)}</td>
            <td class="text-muted">${escapeHtml(inc.description)}</td>
            <td style="text-align:right; white-space:nowrap;">
              <div class="row-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-edit-inc="${escapeHtml(inc.id)}">Edit</button>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-del-inc="${escapeHtml(inc.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `
      )
      .join("");

    flashRows = false;

    body.querySelectorAll("[data-edit-inc]").forEach((btn) => {
      btn.addEventListener("click", () => openIncidentModal(btn.dataset.editInc));
    });

    body.querySelectorAll("[data-del-inc]").forEach((btn) => {
      btn.addEventListener("click", () => deleteIncident(btn.dataset.delInc));
    });
  }

  function nextIncidentId() {
    const { state } = getApp();
    let maxNum = 100;
    state.incidents.forEach((inc) => {
      const m = String(inc.id).match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    return `INC-${maxNum + 1}`;
  }

  function openIncidentModal(editId = null) {
    const { state, openModal, escapeHtml, toast, logActivity, renderOverview } = getApp();
    const existing = editId ? state.incidents.find((i) => i.id === editId) : null;
    const zoneOptions = state.evacuation.nodes
      .filter((n) => n.type === "zone")
      .map((n) => n.name);

    const isCustomZone = existing && !zoneOptions.includes(existing.zone);
    const selectZones = isCustomZone ? [existing.zone, ...zoneOptions] : zoneOptions;

    openModal({
      title: existing ? `Edit Incident ${existing.id}` : "Add Simulated Incident",
      submitLabel: existing ? "Save Changes" : "Add Incident",
      bodyHtml: `
        <div class="form-stack">
          <div class="form-row">
            <div class="field">
              <label for="mIncZone">Affected Zone</label>
              <select id="mIncZone" name="zone" class="select" required>
                ${selectZones.map((z) => `<option value="${escapeHtml(z)}"${existing?.zone === z ? " selected" : ""}>${escapeHtml(z)}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="mIncPeople">Affected People</label>
              <input id="mIncPeople" name="affectedPeople" type="number" min="1" max="50000" class="input" value="${existing ? existing.affectedPeople : 150}" required />
            </div>
          </div>
          <div class="field">
            <label for="mIncSeverity">Severity Level (1–5)</label>
            <select id="mIncSeverity" name="severity" class="select" required>
              <option value="5"${existing?.severity === 5 ? " selected" : ""}>5 — Critical</option>
              <option value="4"${existing?.severity === 4 ? " selected" : ""}>4 — Severe</option>
              <option value="3"${!existing || existing?.severity === 3 ? " selected" : ""}>3 — Moderate</option>
              <option value="2"${existing?.severity === 2 ? " selected" : ""}>2 — Low</option>
              <option value="1"${existing?.severity === 1 ? " selected" : ""}>1 — Minor</option>
            </select>
          </div>
          <div class="field">
            <label for="mIncDesc">Short Description</label>
            <textarea id="mIncDesc" name="description" class="textarea" maxlength="160" required placeholder="Briefly describe the simulated incident.">${existing ? escapeHtml(existing.description) : ""}</textarea>
          </div>
        </div>
      `,
      onSubmit(formData) {
        const zone = String(formData.get("zone") || "").trim();
        const affectedPeople = Number(formData.get("affectedPeople"));
        const severity = Number(formData.get("severity"));
        const description = String(formData.get("description") || "").trim();

        if (!zone || !description || !Number.isFinite(affectedPeople) || affectedPeople < 1 || severity < 1 || severity > 5) {
          toast("Please provide valid incident details.", "error");
          return false;
        }

        if (existing) {
          existing.zone = zone;
          existing.affectedPeople = Math.round(affectedPeople);
          existing.severity = severity;
          existing.description = description;
          logActivity("INCIDENTS", `Updated incident ${existing.id} (${zone}).`);
          toast(`Incident ${existing.id} updated.`, "success");
        } else {
          const newInc = {
            id: nextIncidentId(),
            zone,
            affectedPeople: Math.round(affectedPeople),
            severity,
            description
          };
          state.incidents.unshift(newInc);
          logActivity("INCIDENTS", `Added incident ${newInc.id} in ${zone}.`);
          toast(`Incident ${newInc.id} added.`, "success");
        }

        render();
        renderOverview();
        return true;
      }
    });
  }

  function deleteIncident(id) {
    const { state, toast, logActivity, renderOverview } = getApp();
    state.incidents = state.incidents.filter((i) => i.id !== id);
    logActivity("INCIDENTS", `Removed incident ${id}.`);
    toast(`Incident ${id} removed.`);
    render();
    renderOverview();
  }

  async function sortIncidents() {
    const { state, api, setButtonLoading, toast, logActivity } = getApp();
    const sortBy = document.getElementById("incSortField").value;
    const order = document.getElementById("incSortOrder").value;
    const btn = document.getElementById("incSortBtn");

    setButtonLoading(btn, true, "Sorting…");
    try {
      const result = await api("/api/incidents/sort", {
        method: "POST",
        body: JSON.stringify({
          incidents: state.incidents,
          sortBy,
          order
        })
      });
      state.incidents = result.incidents;
      flashRows = true;
      render();

      const statsEl = document.getElementById("incLastSortStats");
      if (statsEl) {
        statsEl.textContent = `Last run: ${result.comparisons} comparisons · ${result.mergeSteps} merges (${result.sortBy}, ${result.order})`;
      }

      const label = sortBy === "severity" ? "severity" : "affected population";
      logActivity("MERGE SORT", `Sorted ${result.count} incidents by ${label} (${order}) in ${result.comparisons} comparisons.`);
      toast(`Sorted by ${label} (${order}) using C++ Merge Sort.`, "success");
    } catch (err) {
      toast(`Merge Sort failed: ${err.message}`, "error");
    } finally {
      setButtonLoading(btn, false);
    }
  }

  function reset() {
    const { state } = getApp();
    if (state.initialData) {
      state.incidents = getApp().clone(state.initialData.incidents);
    }
    const statsEl = document.getElementById("incLastSortStats");
    if (statsEl) statsEl.textContent = "";
    render();
    getApp().renderOverview();
  }

  function init() {
    document.getElementById("incAddOpenBtn")?.addEventListener("click", () => openIncidentModal(null));
    document.getElementById("incSortBtn")?.addEventListener("click", sortIncidents);
    document.getElementById("incResetBtn")?.addEventListener("click", () => {
      reset();
      getApp().logActivity("INCIDENTS", "Reset incident records to initial sample list.");
      getApp().toast("Incident records reset.", "success");
    });
    render();
  }

  window.CrestlineIncidents = { init, render, reset };
})();
