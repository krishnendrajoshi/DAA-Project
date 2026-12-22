# Algorithm Design & Pseudocode

This document describes the four core DAA algorithms implemented natively in `algorithms/`.

---

## 1. Dijkstra's Shortest Path (`algorithms/dijkstra.cpp`)

- **Module:** Evacuation Route Planner
- **Paradigm:** Greedy
- **Data Structures:** Graph adjacency list (`std::vector<std::vector<Edge>>`), Min-Heap priority queue (`std::priority_queue` with `std::greater`), distance and parent arrays.
- **Cost Model:** `Edge Weight = travelTime + floodRisk` (both strictly non-negative). Blocked edges are omitted while constructing the adjacency list.

### Pseudocode

```text
DIJKSTRA(G, source s, target t):
  dist[v] = ∞, parent[v] = -1 for all v
  dist[s] = 0
  pq.push((0, s))

  while pq is not empty:
    (d, u) = pq.pop_min()
    if d > dist[u]: continue          // skip stale heap entry
    if u == t: break
    for each open edge (u, v, w) in adj[u]:
      if dist[u] + w < dist[v]:
        dist[v] = dist[u] + w
        parent[v] = u
        pq.push((dist[v], v))

  return reconstruct(parent, s, t), dist[t]
```

### Data Structure Justification
Road networks are sparse (`E ≈ O(V)`). An adjacency list uses `O(V + E)` memory instead of `O(V²)`, and a binary min-heap reduces minimum-vertex extraction from `O(V)` to `O(log V)`.

---

## 2. Top-Down Merge Sort (`algorithms/merge_sort.cpp`)

- **Module:** Emergency Incident Management
- **Paradigm:** Divide and Conquer
- **Properties:** Stable, deterministic `O(n log n)` runtime across best, average, and worst cases.
- **Supported Keys:** `severity` (1–5) and `affectedPeople`, ascending or descending.

### Pseudocode

```text
MERGE_SORT(A, left, right, key, order):
  if left >= right: return
  mid = left + (right - left) / 2
  MERGE_SORT(A, left, mid, key, order)
  MERGE_SORT(A, mid + 1, right, key, order)
  MERGE(A, left, mid, right, key, order)

MERGE(A, left, mid, right, key, order):
  copy A[left..mid] to L and A[mid+1..right] to R
  i = 0, j = 0, k = left
  while i < |L| and j < |R|:
    if comesFirst(L[i], R[j]):        // <= / >= preserves stability
      A[k++] = L[i++]
    else:
      A[k++] = R[j++]
  copy remaining elements of L and R back into A
```

### Data Structure Justification
Auxiliary `L` and `R` vectors provide linear-time merging and preserve original relative ordering when two incidents share equal severity or population counts.

---

## 3. Kruskal's Minimum Spanning Tree (`algorithms/kruskal.cpp`)

- **Module:** Temporary Bridge Network Planner
- **Paradigm:** Greedy
- **Data Structures:** Edge list sorted by ascending cost, Disjoint Set Union (DSU) with **path compression** and **union by rank**.
- **Disconnected Graphs:** Naturally produces a Minimum Spanning Forest (MSF) and reports the number of connected components.

### Pseudocode

```text
KRUSKAL(V, E):
  sort E by ascending cost
  DSU.init(V)
  selected = [], rejected = []

  for each edge e = (u, v, cost) in E:
    if DSU.find(u) != DSU.find(v):
      DSU.unite(u, v)
      selected.add(e)
    else:
      rejected.add(e)                 // would form a cycle

  return selected, rejected, (components == 1)
```

### Data Structure Justification
An edge list aligns directly with sorting all candidate bridges once. Path compression plus union by rank keeps cycle detection near constant amortized time, `O(α(V))`, preventing degenerate deep trees.

---

## 4. Recursive Backtracking (`algorithms/backtracking.cpp`)

- **Module:** Rescue Team Assignment
- **Paradigm:** Backtracking (Depth-First Search with Early Pruning)
- **Constraints Enforced:**
  1. Each team can be assigned to at most one zone.
  2. Each assigned team must hold the zone's required capability.
  3. Unavailable teams cannot be assigned.
  4. Every zone must receive an eligible team (otherwise reports no valid solution).

### Pseudocode

```text
SOLVE(zoneIdx):
  if zoneIdx == |zones|: return true
  zone = zones[zoneIdx]

  for each team t in teams:
    if used[t]: continue
    if not t.available: continue      // early pruning
    if zone.reqSkill not in t.skills: continue

    used[t] = true
    assignment[zoneIdx] = t
    if SOLVE(zoneIdx + 1): return true
    used[t] = false                   // backtrack
    assignment[zoneIdx] = -1

  return false
```

### Data Structure Justification
A boolean `used` vector and recursive call stack track partial assignments with `O(Z + T)` extra space while allowing instant undo operations on dead-end branches.
