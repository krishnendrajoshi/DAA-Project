/* ==========================================================================
   Crestline — Module 4: Rescue Team Assignment (rescue.js)
   Connects to C++ recursive backtracking solver via POST /api/rescue/assign
   ========================================================================== */

(function () {
  function getApp() {
    return window.CrestlineApp;
  }

  function priorityTag(p) {
    if (p === "Critical") return `<span class="status-tag status-critical">Critical</span>`;
    if (p === "High") return `<span class="status-tag status-high">High</span>`;
    if (p === "Moderate") return `<span class="status-tag status-moderate">Moderate</span>`;
    return `<span class="status-tag status-low">${getApp().escapeHtml(p)}</span>`;
  }

  function renderTeams() {
    const { state, escapeHtml } = getApp();
    const body = document.getElementById("rescueTeamsBody");
    if (!body) return;

    if (state.rescue.teams.length === 0) {
      body.innerHTML = `<tr><td colspan="4"><div class="empty-state" style="padding:var(--space-5);"><div class="empty-state-title">No rescue teams</div><p class="empty-state-desc">Add a rescue team to begin matching.</p></div></td></tr>`;
      return;
    }

    body.innerHTML = state.rescue.teams
      .map(
        (t) => `
          <tr>
            <td class="nowrap"><strong>${escapeHtml(t.name)}</strong><br><span class="mono text-muted" style="font-size:0.72rem;">${escapeHtml(t.id)}</span></td>
            <td style="font-size:0.78rem; color:var(--text-secondary);">${escapeHtml(t.skills.join(", ")) || "None"}</td>
            <td>
              <button type="button" class="status-tag ${t.available ? "status-low" : "status-neutral"}" style="border:none; cursor:pointer;" data-toggle-team="${escapeHtml(t.id)}" title="Click to toggle availability">
                ${t.available ? "Available" : "Unavailable"}
              </button>
            </td>
            <td style="text-align:right; white-space:nowrap;">
              <div class="row-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-edit-team="${escapeHtml(t.id)}">Edit</button>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-del-team="${escapeHtml(t.id)}">Remove</button>
              </div>
            </td>
          </tr>
        `
      )
      .join("");

    body.querySelectorAll("[data-toggle-team]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const team = state.rescue.teams.find((t) => t.id === btn.dataset.toggleTeam);
        if (!team) return;
        team.available = !team.available;
        state.rescue.lastResult = null;
        render();
        getApp().renderOverview();
      });
    });

    body.querySelectorAll("[data-edit-team]").forEach((btn) => {
      btn.addEventListener("click", () => openTeamModal(btn.dataset.editTeam));
    });

    body.querySelectorAll("[data-del-team]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.rescue.teams = state.rescue.teams.filter((t) => t.id !== btn.dataset.delTeam);
        state.rescue.lastResult = null;
        render();
        getApp().renderOverview();
      });
    });
  }

  function renderZones() {
    const { state, escapeHtml } = getApp();
    const body = document.getElementById("rescueZonesBody");
    if (!body) return;

    if (state.rescue.zones.length === 0) {
      body.innerHTML = `<tr><td colspan="4"><div class="empty-state" style="padding:var(--space-5);"><div class="empty-state-title">No target zones</div><p class="empty-state-desc">Add an affected zone requiring rescue coverage.</p></div></td></tr>`;
      return;
    }

    body.innerHTML = state.rescue.zones
      .map(
        (z) => `
          <tr>
            <td class="nowrap"><strong>${escapeHtml(z.name)}</strong><br><span class="mono text-muted" style="font-size:0.72rem;">${escapeHtml(z.id)}</span></td>
            <td>${escapeHtml(z.requiredCapability)}</td>
            <td>${priorityTag(z.priority)}</td>
            <td style="text-align:right; white-space:nowrap;">
              <div class="row-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-edit-zone="${escapeHtml(z.id)}">Edit</button>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-del-zone="${escapeHtml(z.id)}">Remove</button>
              </div>
            </td>
          </tr>
        `
      )
      .join("");

    body.querySelectorAll("[data-edit-zone]").forEach((btn) => {
      btn.addEventListener("click", () => openZoneModal(btn.dataset.editZone));
    });

    body.querySelectorAll("[data-del-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.rescue.zones = state.rescue.zones.filter((z) => z.id !== btn.dataset.delZone);
        state.rescue.lastResult = null;
        render();
        getApp().renderOverview();
      });
    });
  }

  function renderResults() {
    const { state, escapeHtml } = getApp();
    const res = state.rescue.lastResult;
    const svg = document.getElementById("rescueMatchSvg");
    const card = document.getElementById("rescueResultCard");
    const badge = document.getElementById("rescueNodesExplored");
    const constraintsEl = document.getElementById("rescueConstraints");

    if (svg && window.CrestlineMap) {
      window.CrestlineMap.renderMatchingDiagram(
        svg,
        state.rescue.teams,
        state.rescue.zones,
        res && res.solvable ? res.assignments : []
      );
    }

    if (!res) {
      badge.textContent = "Not run";
      card.innerHTML = `
        <div class="empty-state" style="padding: var(--space-4);">
          <div class="empty-state-title">Run the backtracking solver</div>
          <p class="empty-state-desc">The solver verifies availability, capability match, and one-team-per-zone constraints recursively.</p>
        </div>
      `;
      constraintsEl.innerHTML = [
        "One team assigned to at most one zone",
        "Team holds the zone's required capability",
        "Unavailable teams are excluded",
        "Every zone receives an eligible team"
      ]
        .map(
          (text) => `
            <div class="constraint-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--border-strong);"><circle cx="12" cy="12" r="9"/></svg>
              <span>${text}</span>
            </div>
          `
        )
        .join("");
      return;
    }

    badge.textContent = `${res.statesExplored} states · ${res.backtracks} backtracks`;

    if (res.solvable) {
      const listHtml = res.assignments
        .map(
          (a) => `
            <div class="spec-row" style="padding:0.5rem 0;">
              <span class="spec-label"><strong>${escapeHtml(a.teamName)}</strong> → ${escapeHtml(a.zoneName)}</span>
              <span class="spec-value" style="font-size:0.75rem; color:var(--success);">${escapeHtml(a.requiredCapability)}</span>
            </div>
          `
        )
        .join("");

      const traceHtml = (res.trace || [])
        .map((line) => `<div style="padding:3px 0; border-bottom:1px solid var(--border); font-size:0.74rem;" class="mono">${escapeHtml(line)}</div>`)
        .join("");

      card.innerHTML = `
        <div class="notice-bar success" style="margin-bottom:var(--space-3);">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <div><strong>Valid assignment found.</strong> All ${res.assignments.length} zones received an eligible team.</div>
        </div>
        <div class="spec-list">${listHtml}</div>
        <details style="margin-top:var(--space-3);">
          <summary style="cursor:pointer; font-size:0.78rem; font-weight:600; color:var(--crimson-deep);">Show recursive search trace (${res.trace.length} steps)</summary>
          <div style="margin-top:var(--space-2); max-height:150px; overflow-y:auto;">${traceHtml}</div>
        </details>
      `;

      constraintsEl.innerHTML = [
        "One team assigned to at most one zone",
        "Team holds the zone's required capability",
        "Unavailable teams were excluded",
        "Every zone received an eligible team"
      ]
        .map(
          (text) => `
            <div class="constraint-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              <span>${text}</span>
            </div>
          `
        )
        .join("");
    } else {
      card.innerHTML = `
        <div class="notice-bar error">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          <div><strong>No Valid Assignment Exists</strong><br>${escapeHtml(res.message)}</div>
        </div>
        <div class="spec-list" style="margin-top:var(--space-3);">
          <div class="spec-row"><span class="spec-label">Available Teams</span><span class="spec-value mono">${res.availableTeams} / ${res.teamCount}</span></div>
          <div class="spec-row"><span class="spec-label">Zones Required</span><span class="spec-value mono">${res.zoneCount}</span></div>
          <div class="spec-row"><span class="spec-label">States / Backtracks</span><span class="spec-value mono">${res.statesExplored} / ${res.backtracks}</span></div>
        </div>
      `;

      constraintsEl.innerHTML = `
        <div class="constraint-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg><span>Uniqueness &amp; availability rules enforced</span></div>
        <div class="constraint-item failed"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg><span>Could not cover every zone with eligible teams</span></div>
      `;
    }
  }

  function nextId(prefix, arr) {
    let max = 0;
    arr.forEach((item) => {
      const m = String(item.id).match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    });
    return `${prefix}-${String(max + 1).padStart(2, "0")}`;
  }

  function openTeamModal(editId = null) {
    const { state, openModal, escapeHtml, toast, renderOverview } = getApp();
    const existing = editId ? state.rescue.teams.find((t) => t.id === editId) : null;
    const caps = state.rescue.capabilities;

    openModal({
      title: existing ? `Edit ${existing.name}` : "Add Rescue Team",
      submitLabel: existing ? "Save Changes" : "Add Team",
      bodyHtml: `
        <div class="form-stack">
          <div class="field">
            <label for="mTeamName">Team Name</label>
            <input id="mTeamName" name="name" class="input" maxlength="40" required value="${existing ? escapeHtml(existing.name) : ""}" placeholder="e.g., Unit Echo" />
          </div>
          <div class="field">
            <label>Capabilities</label>
            <div class="checkbox-grid">
              ${caps
                .map(
                  (c) => `
                    <label class="check-option">
                      <input type="checkbox" name="skills" value="${escapeHtml(c)}"${existing?.skills.includes(c) ? " checked" : ""} />
                      <span>${escapeHtml(c)}</span>
                    </label>
                  `
                )
                .join("")}
            </div>
          </div>
          <label class="check-option" style="width:fit-content;">
            <input type="checkbox" name="available" ${!existing || existing.available ? "checked" : ""} />
            <span>Team is currently available for assignment</span>
          </label>
        </div>
      `,
      onSubmit(formData) {
        const name = String(formData.get("name") || "").trim();
        const skills = formData.getAll("skills").map(String);
        const available = formData.get("available") === "on";
        if (!name) {
          toast("Team name is required.", "error");
          return false;
        }
        if (skills.length === 0) {
          toast("Select at least one capability.", "error");
          return false;
        }
        if (existing) {
          existing.name = name;
          existing.skills = skills;
          existing.available = available;
          toast(`${existing.name} updated.`, "success");
        } else {
          state.rescue.teams.push({
            id: nextId("TM", state.rescue.teams),
            name,
            skills,
            available
          });
          toast(`${name} added.`, "success");
        }
        state.rescue.lastResult = null;
        render();
        renderOverview();
        return true;
      }
    });
  }

  function openZoneModal(editId = null) {
    const { state, openModal, escapeHtml, toast, renderOverview } = getApp();
    const existing = editId ? state.rescue.zones.find((z) => z.id === editId) : null;
    const caps = state.rescue.capabilities;

    openModal({
      title: existing ? `Edit Zone ${existing.name}` : "Add Affected Zone",
      submitLabel: existing ? "Save Changes" : "Add Zone",
      bodyHtml: `
        <div class="form-stack">
          <div class="field">
            <label for="mZoneName">Zone Name</label>
            <input id="mZoneName" name="name" class="input" maxlength="40" required value="${existing ? escapeHtml(existing.name) : ""}" placeholder="e.g., Mill Crossing" />
          </div>
          <div class="form-row">
            <div class="field">
              <label for="mZoneCap">Required Capability</label>
              <select id="mZoneCap" name="requiredCapability" class="select">
                ${caps.map((c) => `<option value="${escapeHtml(c)}"${existing?.requiredCapability === c ? " selected" : ""}>${escapeHtml(c)}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="mZonePriority">Priority Level</label>
              <select id="mZonePriority" name="priority" class="select">
                ${["Critical", "High", "Moderate", "Low"].map((p) => `<option value="${p}"${existing?.priority === p ? " selected" : ""}>${p}</option>`).join("")}
              </select>
            </div>
          </div>
        </div>
      `,
      onSubmit(formData) {
        const name = String(formData.get("name") || "").trim();
        const requiredCapability = String(formData.get("requiredCapability"));
        const priority = String(formData.get("priority"));
        if (!name) {
          toast("Zone name is required.", "error");
          return false;
        }
        if (existing) {
          existing.name = name;
          existing.requiredCapability = requiredCapability;
          existing.priority = priority;
          toast(`${existing.name} updated.`, "success");
        } else {
          state.rescue.zones.push({
            id: nextId("ZN", state.rescue.zones),
            name,
            requiredCapability,
            priority
          });
          toast(`${name} added.`, "success");
        }
        state.rescue.lastResult = null;
        render();
        renderOverview();
        return true;
      }
    });
  }

  async function runSolver() {
    const { state, api, setButtonLoading, toast, logActivity } = getApp();
    const btn = document.getElementById("rescueRunBtn");
    setButtonLoading(btn, true, "Solving…");
    try {
      const result = await api("/api/rescue/assign", {
        method: "POST",
        body: JSON.stringify({
          teams: state.rescue.teams,
          zones: state.rescue.zones
        })
      });
      state.rescue.lastResult = result;
      renderResults();

      if (result.solvable) {
        logActivity("BACKTRACK", `Assigned ${result.assignments.length} zones (${result.statesExplored} states, ${result.backtracks} backtracks).`);
        toast("Valid rescue team assignment found.", "success");
      } else {
        logActivity("BACKTRACK", `No valid assignment found (${result.statesExplored} states explored).`);
        toast("No valid assignment exists for the current constraints.", "error");
      }
    } catch (err) {
      toast(`Backtracking solver failed: ${err.message}`, "error");
    } finally {
      setButtonLoading(btn, false);
    }
  }

  function reset() {
    const { state } = getApp();
    if (state.initialData) {
      state.rescue.capabilities = getApp().clone(state.initialData.rescueAssignment.capabilities);
      state.rescue.teams = getApp().clone(state.initialData.rescueAssignment.teams);
      state.rescue.zones = getApp().clone(state.initialData.rescueAssignment.zones);
      state.rescue.lastResult = null;
    }
    render();
    getApp().renderOverview();
  }

  function render() {
    renderTeams();
    renderZones();
    renderResults();
  }

  function init() {
    document.getElementById("rescueRunBtn")?.addEventListener("click", runSolver);
    document.getElementById("rescueAddTeamBtn")?.addEventListener("click", () => openTeamModal(null));
    document.getElementById("rescueAddZoneBtn")?.addEventListener("click", () => openZoneModal(null));
    document.getElementById("rescueResetBtn")?.addEventListener("click", () => {
      reset();
      getApp().logActivity("RESCUE", "Reset teams and zones to default roster.");
      getApp().toast("Rescue roster reset.", "success");
    });
    render();
  }

  window.CrestlineRescue = { init, render, reset };
})();
