/* ==========================================================================
   Crestline — Core SPA Application, State, Router, Modal & Overview (app.js)
   ========================================================================== */

(function () {
  const VIEW_TITLES = {
    overview: "Overview",
    evacuation: "Evacuation Planner",
    incidents: "Incident Management",
    bridge: "Temporary Bridges",
    rescue: "Rescue Assignment",
    performance: "Algorithm Performance",
    about: "About Project"
  };

  const state = {
    initialData: null,
    evacuation: { nodes: [], edges: [], lastResult: null },
    incidents: [],
    bridge: { zones: [], candidates: [], lastResult: null },
    rescue: { capabilities: [], teams: [], zones: [], lastResult: null },
    sessionLog: [],
    engineOnline: false,
    activeView: "overview"
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function toast(message, type = "default") {
    const region = document.getElementById("toastRegion");
    if (!region) return;
    const item = document.createElement("div");
    item.className = `toast ${type}`;
    item.textContent = message;
    region.appendChild(item);
    window.setTimeout(() => {
      item.style.opacity = "0";
      item.style.transform = "translateY(6px)";
      item.style.transition = "opacity 180ms ease, transform 180ms ease";
      window.setTimeout(() => item.remove(), 200);
    }, 3400);
  }

  function logActivity(moduleTag, message) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    state.sessionLog.unshift({ moduleTag, message, timeStr });
    if (state.sessionLog.length > 10) state.sessionLog.pop();
    renderSessionActivity();
  }

  function renderSessionActivity() {
    const container = document.getElementById("sessionActivityContainer");
    if (!container) return;

    if (state.sessionLog.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: var(--space-5) var(--space-4);">
          <div class="empty-state-title">No algorithm actions run yet</div>
          <p class="empty-state-desc">Run an evacuation query, sort incidents, generate a bridge network, or solve a team assignment to record it here.</p>
        </div>
      `;
      return;
    }

    const list = document.createElement("ul");
    list.className = "activity-list";
    state.sessionLog.forEach((entry) => {
      const li = document.createElement("li");
      li.className = "activity-item";
      li.innerHTML = `
        <div><span class="activity-module">${escapeHtml(entry.moduleTag)}</span>${escapeHtml(entry.message)}</div>
        <span class="activity-time">${escapeHtml(entry.timeStr)}</span>
      `;
      list.appendChild(li);
    });

    container.innerHTML = "";
    container.appendChild(list);
  }

  function renderOverview() {
    const zones = state.evacuation.nodes.filter((n) => n.type === "zone").length;
    const shelters = state.evacuation.nodes.filter((n) => n.type === "shelter").length;
    const totalRoads = state.evacuation.edges.length;
    const blockedRoads = state.evacuation.edges.filter((e) => e.blocked).length;
    const totalAffected = state.incidents.reduce((sum, i) => sum + Number(i.affectedPeople || 0), 0);
    const availableTeams = state.rescue.teams.filter((t) => t.available).length;

    const setEl = (id, text) => {
      const node = document.getElementById(id);
      if (node) node.textContent = text;
    };

    setEl("metricLocations", String(state.evacuation.nodes.length));
    setEl("metricLocationsDetail", `${zones} zones · ${shelters} shelters`);
    setEl("metricRoads", `${totalRoads - blockedRoads}/${totalRoads}`);
    setEl("metricRoadsDetail", blockedRoads > 0 ? `${blockedRoads} road${blockedRoads === 1 ? "" : "s"} blocked` : "All simulated roads open");
    setEl("metricIncidents", String(state.incidents.length));
    setEl("metricIncidentsDetail", `${totalAffected.toLocaleString()} simulated people`);
    setEl("metricTeams", `${availableTeams}/${state.rescue.teams.length}`);
    setEl("metricTeamsDetail", `${state.rescue.zones.length} target zones`);

    const overviewSvg = document.getElementById("overviewMapSvg");
    if (overviewSvg && window.CrestlineMap) {
      window.CrestlineMap.renderEvacuationGraph(overviewSvg, {
        nodes: state.evacuation.nodes,
        edges: state.evacuation.edges,
        interactive: false,
        showWeights: false
      });
    }
  }

  async function api(path, options = {}) {
    const res = await fetch(path, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options
    });
    let payload = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    if (!res.ok) {
      const errMsg = (payload && payload.error) || `Request failed with status ${res.status}`;
      throw new Error(errMsg);
    }
    return payload;
  }

  function setButtonLoading(btn, isLoading, loadingText) {
    if (!btn) return;
    if (isLoading) {
      btn.dataset.originalHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${escapeHtml(loadingText)}</span>`;
    } else {
      btn.disabled = false;
      if (btn.dataset.originalHtml) {
        btn.innerHTML = btn.dataset.originalHtml;
        delete btn.dataset.originalHtml;
      }
    }
  }

  function navigateTo(view) {
    if (!VIEW_TITLES[view]) return;
    state.activeView = view;

    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${view}`);
    });

    document.querySelectorAll(".nav-item").forEach((btn) => {
      const isCurrent = btn.dataset.view === view;
      btn.classList.toggle("active", isCurrent);
      if (isCurrent) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    const crumb = document.getElementById("breadcrumbCurrent");
    if (crumb) crumb.textContent = VIEW_TITLES[view];

    closeMobileSidebar();

    if (view === "overview") renderOverview();
    if (view === "evacuation" && window.CrestlineEvacuation) window.CrestlineEvacuation.render();
    if (view === "incidents" && window.CrestlineIncidents) window.CrestlineIncidents.render();
    if (view === "bridge" && window.CrestlineBridge) window.CrestlineBridge.render();
    if (view === "rescue" && window.CrestlineRescue) window.CrestlineRescue.render();

    const main = document.getElementById("main-content");
    if (main) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openMobileSidebar() {
    document.getElementById("sidebar")?.classList.add("open");
    document.getElementById("sidebarBackdrop")?.classList.add("open");
    document.getElementById("menuToggle")?.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarBackdrop")?.classList.remove("open");
    document.getElementById("menuToggle")?.setAttribute("aria-expanded", "false");
  }

  // Reusable Modal Controller
  let activeModalSubmit = null;

  function openModal({ title, bodyHtml, submitLabel = "Save", onSubmit }) {
    const overlay = document.getElementById("modalOverlay");
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = bodyHtml;
    document.getElementById("modalSubmitBtn").textContent = submitLabel;
    activeModalSubmit = onSubmit;
    overlay.classList.add("open");

    const firstInput = overlay.querySelector("input, select, textarea");
    if (firstInput) window.setTimeout(() => firstInput.focus(), 40);
  }

  function closeModal() {
    const overlay = document.getElementById("modalOverlay");
    overlay.classList.remove("open");
    activeModalSubmit = null;
  }

  function bindGlobalEvents() {
    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.view));
    });

    document.querySelectorAll("[data-navigate]").forEach((el) => {
      el.addEventListener("click", () => navigateTo(el.dataset.navigate));
    });

    document.getElementById("menuToggle")?.addEventListener("click", () => {
      const isOpen = document.getElementById("sidebar").classList.contains("open");
      if (isOpen) closeMobileSidebar();
      else openMobileSidebar();
    });

    document.getElementById("sidebarBackdrop")?.addEventListener("click", closeMobileSidebar);

    document.getElementById("modalCloseBtn")?.addEventListener("click", closeModal);
    document.getElementById("modalCancelBtn")?.addEventListener("click", closeModal);
    document.getElementById("modalOverlay")?.addEventListener("click", (e) => {
      if (e.target.id === "modalOverlay") closeModal();
    });
    document.getElementById("modalForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (typeof activeModalSubmit === "function") {
        const result = activeModalSubmit(new FormData(e.target), e.target);
        if (result !== false) closeModal();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        closeMobileSidebar();
      }
    });

    document.getElementById("resetAllBtn")?.addEventListener("click", () => {
      if (!state.initialData) return;
      hydrateState(state.initialData);
      window.CrestlineEvacuation?.reset();
      window.CrestlineIncidents?.reset();
      window.CrestlineBridge?.reset();
      window.CrestlineRescue?.reset();
      renderOverview();
      logActivity("SIM", "Reset all modules to initial Riverbend Basin sample data.");
      toast("Simulation reset to initial sample dataset.", "success");
    });
  }

  function hydrateState(data) {
    state.evacuation.nodes = clone(data.evacuationGraph.nodes);
    state.evacuation.edges = clone(data.evacuationGraph.edges);
    state.evacuation.lastResult = null;
    state.incidents = clone(data.incidents);
    state.bridge.zones = clone(data.bridgeNetwork.zones);
    state.bridge.candidates = clone(data.bridgeNetwork.candidates);
    state.bridge.lastResult = null;
    state.rescue.capabilities = clone(data.rescueAssignment.capabilities);
    state.rescue.teams = clone(data.rescueAssignment.teams);
    state.rescue.zones = clone(data.rescueAssignment.zones);
    state.rescue.lastResult = null;
  }

  async function checkHealth() {
    const statusText = document.getElementById("engineStatusText");
    const topDot = document.getElementById("topbarEngineDot");
    const sideDot = document.getElementById("sidebarEngineDot");
    try {
      const health = await api("/api/health");
      state.engineOnline = Boolean(health.cppReady);
      if (health.cppReady) {
        statusText.textContent = "Ready";
        topDot.classList.add("online");
        sideDot.classList.add("online");
      } else {
        statusText.textContent = "Not Compiled";
        topDot.classList.remove("online");
        sideDot.classList.remove("online");
      }
    } catch {
      state.engineOnline = false;
      statusText.textContent = "Offline";
      topDot.classList.remove("online");
      sideDot.classList.remove("online");
    }
  }

  async function init() {
    bindGlobalEvents();
    await checkHealth();

    try {
      const data = await api("/api/data");
      state.initialData = data;
      hydrateState(data);
    } catch (err) {
      // Fallback gracefully by fetching local sample data only for initial display while warning loudly
      toast(`Could not load simulation data from backend: ${err.message}`, "error");
      return;
    }

    window.CrestlineEvacuation?.init();
    window.CrestlineIncidents?.init();
    window.CrestlineBridge?.init();
    window.CrestlineRescue?.init();
    window.CrestlinePerformance?.init();

    renderOverview();
  }

  window.CrestlineApp = {
    state,
    clone,
    escapeHtml,
    toast,
    logActivity,
    api,
    setButtonLoading,
    navigateTo,
    openModal,
    closeModal,
    renderOverview
  };

  document.addEventListener("DOMContentLoaded", init);
})();
