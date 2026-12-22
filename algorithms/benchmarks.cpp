// algorithms/benchmarks.cpp
// Empirical C++ Benchmark Harness for DAA Performance Analysis
// Measures actual execution times with std::chrono::steady_clock on identical inputs:
//   1. Merge Sort vs Bubble Sort
//   2. Dijkstra (Min-Heap) vs Dijkstra (Linear Selection)
//   3. Kruskal (Optimized DSU) vs Kruskal (Basic Naive DSU)
//   4. Backtracking (With Early Pruning) vs Backtracking (Unpruned Leaf Validation)

#include <algorithm>
#include <chrono>
#include <iostream>
#include <limits>
#include <queue>
#include <random>
#include <string>
#include <utility>
#include <vector>

#include "json_lite.hpp"

using Clock = std::chrono::steady_clock;

template <typename Fn>
double measureMs(Fn&& fn, int reps) {
    auto start = Clock::now();
    for (int r = 0; r < reps; ++r) {
        fn();
    }
    auto end = Clock::now();
    std::chrono::duration<double, std::milli> elapsed = end - start;
    return elapsed.count() / reps;
}

// ---------- 1. Sorting: Merge Sort vs Bubble Sort ----------
void mergeArr(std::vector<int>& a, int l, int m, int r, std::vector<int>& tmp) {
    int i = l, j = m + 1, k = l;
    while (i <= m && j <= r) {
        if (a[i] <= a[j]) tmp[k++] = a[i++];
        else tmp[k++] = a[j++];
    }
    while (i <= m) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int p = l; p <= r; ++p) a[p] = tmp[p];
}

void mergeSortRec(std::vector<int>& a, int l, int r, std::vector<int>& tmp) {
    if (l >= r) return;
    int m = l + (r - l) / 2;
    mergeSortRec(a, l, m, tmp);
    mergeSortRec(a, m + 1, r, tmp);
    mergeArr(a, l, m, r, tmp);
}

void bubbleSort(std::vector<int>& a) {
    size_t n = a.size();
    for (size_t i = 0; i + 1 < n; ++i) {
        bool swapped = false;
        for (size_t j = 0; j + 1 < n - i; ++j) {
            if (a[j] > a[j + 1]) {
                std::swap(a[j], a[j + 1]);
                swapped = true;
            }
        }
        if (!swapped) break;
    }
}

// ---------- 2. Shortest Path: Dijkstra Min-Heap vs Linear ----------
struct GEdge { int to; int w; };

std::vector<std::vector<GEdge>> buildSparseGraph(int V, int extraDegree, std::mt19937& rng) {
    std::vector<std::vector<GEdge>> adj(V);
    std::uniform_int_distribution<int> weightDist(1, 25);
    std::uniform_int_distribution<int> nodeDist(0, V - 1);

    // Backbone chain ensures connectivity
    for (int i = 0; i + 1 < V; ++i) {
        int w = weightDist(rng);
        adj[i].push_back({i + 1, w});
        adj[i + 1].push_back({i, w});
    }
    int targetExtra = V * extraDegree;
    for (int e = 0; e < targetExtra; ++e) {
        int u = nodeDist(rng);
        int v = nodeDist(rng);
        if (u == v) continue;
        int w = weightDist(rng);
        adj[u].push_back({v, w});
        adj[v].push_back({u, w});
    }
    return adj;
}

int dijkstraHeap(const std::vector<std::vector<GEdge>>& adj, int src) {
    const int V = static_cast<int>(adj.size());
    const int INF = std::numeric_limits<int>::max() / 4;
    std::vector<int> dist(V, INF);
    using P = std::pair<int, int>;
    std::priority_queue<P, std::vector<P>, std::greater<P>> pq;
    dist[src] = 0;
    pq.push({0, src});
    while (!pq.empty()) {
        auto [d, u] = pq.top();
        pq.pop();
        if (d > dist[u]) continue;
        for (const auto& e : adj[u]) {
            if (dist[u] + e.w < dist[e.to]) {
                dist[e.to] = dist[u] + e.w;
                pq.push({dist[e.to], e.to});
            }
        }
    }
    return dist[V - 1];
}

int dijkstraLinear(const std::vector<std::vector<GEdge>>& adj, int src) {
    const int V = static_cast<int>(adj.size());
    const int INF = std::numeric_limits<int>::max() / 4;
    std::vector<int> dist(V, INF);
    std::vector<bool> vis(V, false);
    dist[src] = 0;
    for (int i = 0; i < V; ++i) {
        int u = -1;
        int best = INF;
        for (int v = 0; v < V; ++v) {
            if (!vis[v] && dist[v] < best) {
                best = dist[v];
                u = v;
            }
        }
        if (u == -1) break;
        vis[u] = true;
        for (const auto& e : adj[u]) {
            if (dist[u] + e.w < dist[e.to]) {
                dist[e.to] = dist[u] + e.w;
            }
        }
    }
    return dist[V - 1];
}

// ---------- 3. MST: Kruskal Optimized DSU vs Basic Naive DSU ----------
struct KEdge { int u; int v; int w; };

struct OptDSU {
    std::vector<int> p, r;
    explicit OptDSU(int n) : p(n), r(n, 0) { for (int i = 0; i < n; ++i) p[i] = i; }
    int find(int x) { return p[x] == x ? x : (p[x] = find(p[x])); }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        if (r[a] < r[b]) p[a] = b;
        else if (r[a] > r[b]) p[b] = a;
        else { p[b] = a; ++r[a]; }
        return true;
    }
};

struct BasicDSU {
    std::vector<int> p;
    explicit BasicDSU(int n) : p(n) { for (int i = 0; i < n; ++i) p[i] = i; }
    int find(int x) {
        while (p[x] != x) x = p[x]; // no path compression
        return x;
    }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        p[a] = b; // no union by rank/size (can form tall chains)
        return true;
    }
};

long long kruskalOpt(int V, const std::vector<KEdge>& sortedEdges) {
    OptDSU dsu(V);
    long long total = 0;
    for (const auto& e : sortedEdges) {
        if (dsu.unite(e.u, e.v)) {
            total += e.w;
        }
    }
    return total;
}

long long kruskalBasic(int V, const std::vector<KEdge>& sortedEdges) {
    BasicDSU dsu(V);
    long long total = 0;
    for (const auto& e : sortedEdges) {
        if (dsu.unite(e.u, e.v)) {
            total += e.w;
        }
    }
    return total;
}

// ---------- 4. Backtracking: Pruned vs Unpruned ----------
struct BTInstance {
    int n;
    std::vector<std::vector<int>> eligible; // eligible[zone][team] = 1/0
};

BTInstance buildBTInstance(int n) {
    BTInstance inst;
    inst.n = n;
    inst.eligible.assign(n, std::vector<int>(n, 0));
    // Sparse matching whose unique solution uses reversed diagonal + late-placed constraint
    for (int z = 0; z < n; ++z) {
        int tMain = n - 1 - z;
        inst.eligible[z][tMain] = 1;
        if (z + 1 < n) inst.eligible[z][(tMain + 1) % n] = 1;
        if (z == 0 && n > 2) inst.eligible[z][0] = 1;
    }
    return inst;
}

bool btPruned(int z, const BTInstance& inst, std::vector<bool>& used, long long& states) {
    ++states;
    if (z == inst.n) return true;
    for (int t = 0; t < inst.n; ++t) {
        if (used[t] || !inst.eligible[z][t]) continue; // early pruning
        used[t] = true;
        if (btPruned(z + 1, inst, used, states)) return true;
        used[t] = false;
    }
    return false;
}

bool btUnpruned(int z, const BTInstance& inst, std::vector<bool>& used,
                std::vector<int>& assign, long long& states) {
    ++states;
    if (z == inst.n) {
        for (int i = 0; i < inst.n; ++i) {
            if (!inst.eligible[i][assign[i]]) return false;
        }
        return true;
    }
    for (int t = 0; t < inst.n; ++t) {
        if (used[t]) continue; // only uniqueness enforced until leaf
        used[t] = true;
        assign[z] = t;
        if (btUnpruned(z + 1, inst, used, assign, states)) return true;
        used[t] = false;
    }
    return false;
}

int main() {
    std::mt19937 rng(20261223);
    volatile long long sink = 0; // prevents dead-code elimination

    jlite::Value root = jlite::Value::makeObject();
    root.set("clock", jlite::Value::makeString("std::chrono::steady_clock"));
    root.set("unit", jlite::Value::makeString("milliseconds"));

    // --- Comparison 1: Merge Sort vs Bubble Sort ---
    jlite::Value sortArr = jlite::Value::makeArray();
    std::vector<int> sortSizes = {250, 500, 1000, 2000, 3500};
    std::uniform_int_distribution<int> valDist(0, 100000);

    for (int n : sortSizes) {
        std::vector<int> base(n);
        for (int i = 0; i < n; ++i) base[i] = valDist(rng);

        int mergeReps = (n <= 1000) ? 20 : 8;
        int bubbleReps = (n <= 1000) ? 5 : 2;

        double mergeMs = measureMs([&]() {
            std::vector<int> copy = base;
            std::vector<int> tmp(n);
            mergeSortRec(copy, 0, n - 1, tmp);
            sink += copy[0];
        }, mergeReps);

        double bubbleMs = measureMs([&]() {
            std::vector<int> copy = base;
            bubbleSort(copy);
            sink += copy[0];
        }, bubbleReps);

        jlite::Value row = jlite::Value::makeObject();
        row.set("n", jlite::Value::makeNumber(n));
        row.set("mergeSortMs", jlite::Value::makeNumber(mergeMs));
        row.set("bubbleSortMs", jlite::Value::makeNumber(bubbleMs));
        row.set("mergeReps", jlite::Value::makeNumber(mergeReps));
        row.set("bubbleReps", jlite::Value::makeNumber(bubbleReps));
        sortArr.push(row);
    }
    root.set("sorting", sortArr);

    // --- Comparison 2: Dijkstra Min-Heap vs Linear ---
    jlite::Value dijArr = jlite::Value::makeArray();
    std::vector<int> graphSizes = {100, 250, 500, 800, 1200};

    for (int V : graphSizes) {
        auto adj = buildSparseGraph(V, 2, rng);
        int E = 0;
        for (const auto& list : adj) E += static_cast<int>(list.size());
        E /= 2;

        int reps = (V <= 500) ? 10 : 4;
        double heapMs = measureMs([&]() { sink += dijkstraHeap(adj, 0); }, reps);
        double linearMs = measureMs([&]() { sink += dijkstraLinear(adj, 0); }, reps);

        jlite::Value row = jlite::Value::makeObject();
        row.set("vertices", jlite::Value::makeNumber(V));
        row.set("edges", jlite::Value::makeNumber(E));
        row.set("minHeapMs", jlite::Value::makeNumber(heapMs));
        row.set("linearMs", jlite::Value::makeNumber(linearMs));
        row.set("reps", jlite::Value::makeNumber(reps));
        dijArr.push(row);
    }
    root.set("dijkstra", dijArr);

    // --- Comparison 3: Kruskal Optimized DSU vs Basic DSU (DSU union/find phase only + full) ---
    jlite::Value kruskalArr = jlite::Value::makeArray();
    std::vector<int> kSizes = {500, 1200, 2500, 4500, 7000};
    std::uniform_int_distribution<int> wDist(1, 500);

    for (int V : kSizes) {
        std::vector<KEdge> edges;
        edges.reserve(V * 3);
        // Sequential unions build a skewed chain when union-by-rank is absent:
        // (0,1), (1,2), (2,3)... attaches old root under new vertex (0 -> 1 -> 2 -> ...).
        for (int i = 1; i < V; ++i) {
            edges.push_back({i - 1, i, i});
        }
        // Extra cycle-forming edges force repeated find() calls through the tree
        std::uniform_int_distribution<int> vDist(0, V - 1);
        for (int i = 0; i < V * 2; ++i) {
            int u = vDist(rng);
            int v = vDist(rng);
            if (u != v) edges.push_back({u, v, V + 10 + wDist(rng)});
        }
        std::stable_sort(edges.begin(), edges.end(), [](const KEdge& a, const KEdge& b) {
            return a.w < b.w;
        });

        int reps = (V <= 2500) ? 10 : 4;
        double optMs = measureMs([&]() { sink += kruskalOpt(V, edges); }, reps);
        double basicMs = measureMs([&]() { sink += kruskalBasic(V, edges); }, reps);

        jlite::Value row = jlite::Value::makeObject();
        row.set("vertices", jlite::Value::makeNumber(V));
        row.set("edges", jlite::Value::makeNumber(static_cast<double>(edges.size())));
        row.set("optimizedDsuMs", jlite::Value::makeNumber(optMs));
        row.set("basicDsuMs", jlite::Value::makeNumber(basicMs));
        row.set("reps", jlite::Value::makeNumber(reps));
        kruskalArr.push(row);
    }
    root.set("kruskal", kruskalArr);

    // --- Comparison 4: Backtracking Pruned vs Unpruned ---
    jlite::Value btArr = jlite::Value::makeArray();
    std::vector<int> btSizes = {5, 6, 7, 8};

    for (int n : btSizes) {
        BTInstance inst = buildBTInstance(n);
        long long prunedStates = 0;
        long long unprunedStates = 0;

        int prunedReps = 50;
        int unprunedReps = (n <= 7) ? 10 : 2;

        double prunedMs = measureMs([&]() {
            std::vector<bool> used(n, false);
            long long st = 0;
            bool ok = btPruned(0, inst, used, st);
            prunedStates = st;
            sink += ok ? 1 : 0;
        }, prunedReps);

        double unprunedMs = measureMs([&]() {
            std::vector<bool> used(n, false);
            std::vector<int> assign(n, -1);
            long long st = 0;
            bool ok = btUnpruned(0, inst, used, assign, st);
            unprunedStates = st;
            sink += ok ? 1 : 0;
        }, unprunedReps);

        jlite::Value row = jlite::Value::makeObject();
        row.set("n", jlite::Value::makeNumber(n));
        row.set("prunedMs", jlite::Value::makeNumber(prunedMs));
        row.set("unprunedMs", jlite::Value::makeNumber(unprunedMs));
        row.set("prunedStates", jlite::Value::makeNumber(static_cast<double>(prunedStates)));
        row.set("unprunedStates", jlite::Value::makeNumber(static_cast<double>(unprunedStates)));
        btArr.push(row);
    }
    root.set("backtracking", btArr);
    root.set("checksum", jlite::Value::makeNumber(static_cast<double>(sink % 100000)));

    std::cout << jlite::stringify(root) << std::endl;
    return 0;
}
