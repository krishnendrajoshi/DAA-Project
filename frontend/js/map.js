/* ==========================================================================
   Crestline — Reusable SVG Graph Renderer (map.js)
   Renders Riverbend Basin evacuation maps & temporary bridge networks
   ========================================================================== */

(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function renderEvacuationGraph(svg, options) {
    const {
      nodes = [],
      edges = [],
      selectedStart = null,
      selectedEnd = null,
      routeNodeIds = [],
      routeEdgeIds = [],
      interactive = false,
      onEdgeClick = null,
      onNodeClick = null,
      showWeights = true
    } = options;

    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const routeEdgeSet = new Set(routeEdgeIds);
    const routeNodeSet = new Set(routeNodeIds);

    // Subtle river contour across the fictional basin
    const river = el("path", {
      d: "M 30 225 C 145 180, 215 315, 355 245 C 495 175, 535 285, 675 265 C 760 250, 815 215, 880 230",
      class: "river-contour"
    });
    svg.appendChild(river);

    // Draw edges first so nodes sit crisply above
    const edgeGroup = el("g", { class: "layer-edges" });
    for (const edge of edges) {
      const a = nodeMap.get(edge.from);
      const b = nodeMap.get(edge.to);
      if (!a || !b) continue;

      const isRoute = routeEdgeSet.has(edge.id);
      const totalCost = Number(edge.travelTime) + Number(edge.floodRisk);

      const g = el("g", {
        class: `graph-edge${isRoute ? " is-selected" : ""}${edge.blocked ? " is-blocked" : ""}`,
        "data-edge-id": edge.id
      });

      // Larger invisible hit area for effortless clicking
      if (interactive) {
        g.appendChild(
          el("line", {
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            stroke: "transparent",
            "stroke-width": 16
          })
        );
      }

      const lineClasses = ["graph-edge-line"];
      if (edge.blocked) lineClasses.push("blocked");
      else if (isRoute) lineClasses.push("active-route");

      g.appendChild(
        el("line", {
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          class: lineClasses.join(" ")
        })
      );

      if (showWeights) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const label = edge.blocked ? "×" : String(totalCost);
        g.appendChild(
          el("rect", {
            x: mx - 13,
            y: my - 9,
            width: 26,
            height: 18,
            rx: 4,
            class: "edge-weight-bg"
          })
        );
        const text = el("text", { x: mx, y: my, class: "edge-weight-text" });
        text.textContent = label;
        g.appendChild(text);
      }

      const title = el("title");
      title.textContent = `${edge.roadName} (${edge.from}–${edge.to}) · Time ${edge.travelTime} + Risk ${edge.floodRisk} = ${totalCost}${edge.blocked ? " [BLOCKED]" : ""}`;
      g.appendChild(title);

      if (interactive && typeof onEdgeClick === "function") {
        g.addEventListener("click", () => onEdgeClick(edge));
      }

      edgeGroup.appendChild(g);
    }
    svg.appendChild(edgeGroup);

    // Draw nodes
    const nodeGroup = el("g", { class: "layer-nodes" });
    for (const node of nodes) {
      const classes = ["graph-node"];
      if (node.type === "shelter") classes.push("shelter");
      if (node.id === selectedStart) classes.push("selected-start");
      else if (node.id === selectedEnd) classes.push("selected-end");
      else if (routeNodeSet.has(node.id)) classes.push("in-route");

      const g = el("g", {
        class: classes.join(" "),
        "data-node-id": node.id
      });

      const r = node.type === "shelter" ? 21 : 19;
      g.appendChild(el("circle", { cx: node.x, cy: node.y, r, class: "graph-node-circle" }));

      const code = el("text", { x: node.x, y: node.y, class: "graph-node-code" });
      code.textContent = node.id;
      g.appendChild(code);

      const labelY = node.y < 105 ? node.y - r - 9 : node.y + r + 15;
      const label = el("text", { x: node.x, y: labelY, class: "graph-node-label" });
      label.textContent = node.name;
      g.appendChild(label);

      const title = el("title");
      title.textContent = `${node.name} (${node.type === "shelter" ? "Elevated Shelter" : "Affected Zone"}) · Elevation: ${node.elevation}`;
      g.appendChild(title);

      if (interactive && typeof onNodeClick === "function") {
        g.addEventListener("click", () => onNodeClick(node));
      }

      nodeGroup.appendChild(g);
    }
    svg.appendChild(nodeGroup);
  }

  function renderBridgeGraph(svg, options) {
    const {
      zones = [],
      candidates = [],
      selectedIds = [],
      rejectedIds = []
    } = options;

    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const zoneMap = new Map(zones.map((z) => [z.id, z]));
    const selectedSet = new Set(selectedIds);
    const rejectedSet = new Set(rejectedIds);

    // Subtle channel motif
    svg.appendChild(
      el("path", {
        d: "M 35 205 C 195 145, 290 295, 455 210 C 600 135, 680 280, 825 190",
        class: "river-contour"
      })
    );

    const edgeGroup = el("g");
    candidates.forEach((edge, idx) => {
      const a = zoneMap.get(edge.from);
      const b = zoneMap.get(edge.to);
      if (!a || !b) return;

      const isSelected = selectedSet.has(edge.id);
      const isRejected = rejectedSet.has(edge.id);

      const g = el("g", {
        class: `graph-edge${isSelected ? " is-selected" : ""}`
      });

      const lineClasses = ["graph-edge-line"];
      if (isSelected) lineClasses.push("mst-selected");
      else if (isRejected) lineClasses.push("mst-rejected");

      const line = el("line", {
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        class: lineClasses.join(" ")
      });
      if (isSelected) {
        line.style.animationDelay = `${idx * 45}ms`;
      }
      g.appendChild(line);

      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      g.appendChild(
        el("rect", {
          x: mx - 15,
          y: my - 9,
          width: 30,
          height: 18,
          rx: 4,
          class: "edge-weight-bg"
        })
      );
      const text = el("text", { x: mx, y: my, class: "edge-weight-text" });
      text.textContent = String(edge.cost);
      g.appendChild(text);

      const title = el("title");
      title.textContent = `${edge.id}: ${a.name} – ${b.name} · Cost ${edge.cost}${isSelected ? " [SELECTED]" : isRejected ? " [REJECTED - CYCLE]" : ""}`;
      g.appendChild(title);

      edgeGroup.appendChild(g);
    });
    svg.appendChild(edgeGroup);

    const nodeGroup = el("g");
    for (const z of zones) {
      const g = el("g", { class: "graph-node" });
      g.appendChild(el("circle", { cx: z.x, cy: z.y, r: 20, class: "graph-node-circle" }));
      const code = el("text", { x: z.x, y: z.y, class: "graph-node-code" });
      code.textContent = z.id;
      g.appendChild(code);

      const labelY = z.y < 115 ? z.y - 28 : z.y + 34;
      const label = el("text", { x: z.x, y: labelY, class: "graph-node-label" });
      label.textContent = z.name;
      g.appendChild(label);
      nodeGroup.appendChild(g);
    }
    svg.appendChild(nodeGroup);
  }

  function renderMatchingDiagram(svg, teams, zones, assignments) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const count = Math.max(teams.length, zones.length, 1);
    const height = Math.max(250, count * 56 + 44);
    svg.setAttribute("viewBox", `0 0 700 ${height}`);

    const teamX = 150;
    const zoneX = 550;
    const boxW = 200;
    const boxH = 38;

    const teamY = (i) => 38 + i * ((height - 76) / Math.max(teams.length - 1, 1)) - (teams.length === 1 ? -((height - 76) / 2) : 0);
    const zoneY = (i) => 38 + i * ((height - 76) / Math.max(zones.length - 1, 1)) - (zones.length === 1 ? -((height - 76) / 2) : 0);

    const tPos = new Map();
    const zPos = new Map();
    teams.forEach((t, i) => tPos.set(t.id, teamY(i)));
    zones.forEach((z, i) => zPos.set(z.id, zoneY(i)));

    const assignedTeamSet = new Set();
    const assignedZoneSet = new Set();

    // Connecting lines
    if (Array.isArray(assignments) && assignments.length > 0) {
      assignments.forEach((pair) => {
        const y1 = tPos.get(pair.teamId);
        const y2 = zPos.get(pair.zoneId);
        if (y1 == null || y2 == null) return;
        assignedTeamSet.add(pair.teamId);
        assignedZoneSet.add(pair.zoneId);

        const path = el("path", {
          d: `M ${teamX + boxW / 2} ${y1} C ${350} ${y1}, ${350} ${y2}, ${zoneX - boxW / 2} ${y2}`,
          fill: "none",
          stroke: "#B83245",
          "stroke-width": 2.6,
          "stroke-linecap": "round"
        });
        svg.appendChild(path);
      });
    }

    // Column Headers
    const lh = el("text", { x: teamX, y: 16, "text-anchor": "middle", fill: "#82777A", "font-size": 10.5, "font-weight": 700 });
    lh.textContent = "RESCUE TEAMS";
    svg.appendChild(lh);

    const rh = el("text", { x: zoneX, y: 16, "text-anchor": "middle", fill: "#82777A", "font-size": 10.5, "font-weight": 700 });
    rh.textContent = "AFFECTED ZONES";
    svg.appendChild(rh);

    // Team boxes
    teams.forEach((t) => {
      const y = tPos.get(t.id);
      const isAssigned = assignedTeamSet.has(t.id);
      const fill = !t.available ? "#FBF0F1" : isAssigned ? "#FFF3ED" : "#FFFFFF";
      const stroke = !t.available ? "#C9B7AF" : isAssigned ? "#B83245" : "#DEC8BE";

      svg.appendChild(
        el("rect", {
          x: teamX - boxW / 2,
          y: y - boxH / 2,
          width: boxW,
          height: boxH,
          rx: 6,
          fill,
          stroke,
          "stroke-width": isAssigned ? 2 : 1.2
        })
      );
      const txt = el("text", { x: teamX, y: y + 4, "text-anchor": "middle", fill: t.available ? "#292326" : "#82777A", "font-size": 12, "font-weight": 600 });
      txt.textContent = `${t.name}${t.available ? "" : " (Off)"}`;
      svg.appendChild(txt);
    });

    // Zone boxes
    zones.forEach((z) => {
      const y = zPos.get(z.id);
      const isAssigned = assignedZoneSet.has(z.id);
      svg.appendChild(
        el("rect", {
          x: zoneX - boxW / 2,
          y: y - boxH / 2,
          width: boxW,
          height: boxH,
          rx: 6,
          fill: isAssigned ? "#EBF4EF" : "#FFFFFF",
          stroke: isAssigned ? "#39785B" : "#DEC8BE",
          "stroke-width": isAssigned ? 2 : 1.2
        })
      );
      const txt = el("text", { x: zoneX, y: y - 1, "text-anchor": "middle", fill: "#292326", "font-size": 11.5, "font-weight": 600 });
      txt.textContent = z.name;
      svg.appendChild(txt);

      const sub = el("text", { x: zoneX, y: y + 12, "text-anchor": "middle", fill: "#82777A", "font-size": 9.5 });
      sub.textContent = z.requiredCapability;
      svg.appendChild(sub);
    });
  }

  window.CrestlineMap = {
    renderEvacuationGraph,
    renderBridgeGraph,
    renderMatchingDiagram
  };
})();
