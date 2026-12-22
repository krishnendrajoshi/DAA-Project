// algorithms/kruskal.cpp
// Module 3: Temporary Bridge Network Planner
// Algorithm: Kruskal's Minimum Spanning Tree + Disjoint Set Union (Path Compression + Union by Rank)
// Paradigm: Greedy
// Complexity: O(E log E) time, O(V + E) space

#include <algorithm>
#include <iostream>
#include <sstream>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

#include "json_lite.hpp"

struct BridgeEdge {
    std::string id;
    std::string from;
    std::string to;
    std::string fromName;
    std::string toName;
    int u;
    int v;
    int cost;
    std::string duration;
};

class DSU {
public:
    explicit DSU(int n) : parent_(n), rank_(n, 0), components_(n) {
        for (int i = 0; i < n; ++i) parent_[i] = i;
    }

    int find(int x) {
        if (parent_[x] != x) {
            parent_[x] = find(parent_[x]); // path compression
        }
        return parent_[x];
    }

    bool unite(int a, int b) {
        int ra = find(a);
        int rb = find(b);
        if (ra == rb) return false; // cycle detected

        if (rank_[ra] < rank_[rb]) {
            parent_[ra] = rb;
        } else if (rank_[ra] > rank_[rb]) {
            parent_[rb] = ra;
        } else {
            parent_[rb] = ra;
            ++rank_[ra];
        }
        --components_;
        return true;
    }

    int components() const { return components_; }

private:
    std::vector<int> parent_;
    std::vector<int> rank_;
    int components_;
};

int main() {
    try {
        std::ostringstream buf;
        buf << std::cin.rdbuf();
        std::string raw = buf.str();
        if (raw.empty()) {
            std::cerr << "Empty JSON input" << std::endl;
            return 1;
        }

        jlite::Value req = jlite::parse(raw);
        if (!req.isObject() || !req.has("zones") || !req.has("candidates")) {
            std::cerr << "Missing required fields: zones, candidates" << std::endl;
            return 1;
        }

        const auto& zonesJson = req.get("zones").arrVal;
        const auto& edgesJson = req.get("candidates").arrVal;

        std::unordered_map<std::string, int> idToIdx;
        std::unordered_map<std::string, std::string> idToName;
        int V = 0;
        for (const auto& z : zonesJson) {
            std::string id = z.get("id").asString();
            std::string name = z.get("name").asString(id);
            if (id.empty() || idToIdx.find(id) != idToIdx.end()) continue;
            idToIdx[id] = V++;
            idToName[id] = name;
        }

        std::vector<BridgeEdge> edges;
        edges.reserve(edgesJson.size());
        for (const auto& e : edgesJson) {
            std::string from = e.get("from").asString();
            std::string to = e.get("to").asString();
            if (idToIdx.find(from) == idToIdx.end() || idToIdx.find(to) == idToIdx.end()) continue;
            if (from == to) continue; // ignore self-loop

            int cost = e.get("cost").asInt(0);
            if (cost < 0) {
                std::cerr << "Bridge cost must be non-negative" << std::endl;
                return 1;
            }

            BridgeEdge be;
            be.id = e.get("id").asString();
            be.from = from;
            be.to = to;
            be.fromName = idToName[from];
            be.toName = idToName[to];
            be.u = idToIdx[from];
            be.v = idToIdx[to];
            be.cost = cost;
            be.duration = e.get("duration").asString("");
            edges.push_back(be);
        }

        // Sort edges by ascending construction cost (tie-break deterministically by id)
        std::sort(edges.begin(), edges.end(), [](const BridgeEdge& a, const BridgeEdge& b) {
            if (a.cost != b.cost) return a.cost < b.cost;
            return a.id < b.id;
        });

        DSU dsu(V);
        long long totalCost = 0;

        jlite::Value selectedArr = jlite::Value::makeArray();
        jlite::Value rejectedArr = jlite::Value::makeArray();
        jlite::Value selectedIds = jlite::Value::makeArray();
        jlite::Value rejectedIds = jlite::Value::makeArray();
        jlite::Value traceArr = jlite::Value::makeArray();

        auto edgeToJson = [](const BridgeEdge& e) {
            jlite::Value obj = jlite::Value::makeObject();
            obj.set("id", jlite::Value::makeString(e.id));
            obj.set("from", jlite::Value::makeString(e.from));
            obj.set("to", jlite::Value::makeString(e.to));
            obj.set("fromName", jlite::Value::makeString(e.fromName));
            obj.set("toName", jlite::Value::makeString(e.toName));
            obj.set("cost", jlite::Value::makeNumber(e.cost));
            obj.set("duration", jlite::Value::makeString(e.duration));
            return obj;
        };

        int step = 0;
        for (const auto& e : edges) {
            ++step;
            bool accepted = dsu.unite(e.u, e.v);
            jlite::Value tr = edgeToJson(e);
            tr.set("step", jlite::Value::makeNumber(step));
            tr.set("accepted", jlite::Value::makeBool(accepted));

            if (accepted) {
                totalCost += e.cost;
                selectedArr.push(edgeToJson(e));
                selectedIds.push(jlite::Value::makeString(e.id));
                tr.set("reason", jlite::Value::makeString(
                    "Connects separate components (" + e.fromName + " and " + e.toName + "); added to network."
                ));
            } else {
                rejectedArr.push(edgeToJson(e));
                rejectedIds.push(jlite::Value::makeString(e.id));
                tr.set("reason", jlite::Value::makeString(
                    "Rejected: " + e.fromName + " and " + e.toName + " are already connected (would form a cycle)."
                ));
            }
            traceArr.push(tr);
        }

        bool fullyConnected = (V <= 1) ? true : (dsu.components() == 1);

        jlite::Value out = jlite::Value::makeObject();
        out.set("algorithm", jlite::Value::makeString("Kruskal's MST (DSU: Path Compression + Union by Rank)"));
        out.set("zoneCount", jlite::Value::makeNumber(V));
        out.set("candidateCount", jlite::Value::makeNumber(static_cast<double>(edges.size())));
        out.set("components", jlite::Value::makeNumber(dsu.components()));
        out.set("fullyConnected", jlite::Value::makeBool(fullyConnected));
        out.set("totalCost", jlite::Value::makeNumber(static_cast<double>(totalCost)));
        out.set("selectedIds", selectedIds);
        out.set("rejectedIds", rejectedIds);
        out.set("selectedBridges", selectedArr);
        out.set("rejectedBridges", rejectedArr);
        out.set("trace", traceArr);

        if (!fullyConnected) {
            out.set("note", jlite::Value::makeString(
                "Graph is disconnected. Kruskal produced a Minimum Spanning Forest with " +
                std::to_string(dsu.components()) + " separate components."
            ));
        }

        std::cout << jlite::stringify(out) << std::endl;
        return 0;
    } catch (const std::exception& ex) {
        std::cerr << ex.what() << std::endl;
        return 1;
    }
}
