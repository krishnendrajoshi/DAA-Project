// algorithms/dijkstra.cpp
// Module 1: Evacuation Route Planner
// Algorithm: Dijkstra's Shortest Path (Adjacency List + Min-Heap Priority Queue)
// Paradigm: Greedy
// Complexity: O((V + E) log V) time, O(V + E) space

#include <algorithm>
#include <iostream>
#include <limits>
#include <queue>
#include <sstream>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

#include "json_lite.hpp"

struct Edge {
    int to;
    std::string edgeId;
    std::string roadName;
    int travelTime;
    int floodRisk;
    int weight;
};

struct NodeInfo {
    std::string id;
    std::string name;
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
        if (!req.isObject() || !req.has("nodes") || !req.has("edges") ||
            !req.has("source") || !req.has("target")) {
            std::cerr << "Missing required fields: nodes, edges, source, target" << std::endl;
            return 1;
        }

        const auto& nodesJson = req.get("nodes").arrVal;
        const auto& edgesJson = req.get("edges").arrVal;
        std::string sourceId = req.get("source").asString();
        std::string targetId = req.get("target").asString();

        std::vector<NodeInfo> nodes;
        std::unordered_map<std::string, int> idToIdx;
        nodes.reserve(nodesJson.size());

        for (const auto& n : nodesJson) {
            std::string id = n.get("id").asString();
            std::string name = n.get("name").asString(id);
            if (id.empty()) continue;
            if (idToIdx.find(id) == idToIdx.end()) {
                idToIdx[id] = static_cast<int>(nodes.size());
                nodes.push_back({id, name});
            }
        }

        if (idToIdx.find(sourceId) == idToIdx.end() || idToIdx.find(targetId) == idToIdx.end()) {
            jlite::Value err = jlite::Value::makeObject();
            err.set("found", jlite::Value::makeBool(false));
            err.set("error", jlite::Value::makeString("Source or target location does not exist in the graph."));
            std::cout << jlite::stringify(err) << std::endl;
            return 0;
        }

        const int V = static_cast<int>(nodes.size());
        std::vector<std::vector<Edge>> adj(V);

        int openEdgeCount = 0;
        for (const auto& e : edgesJson) {
            if (e.get("blocked").asBool(false)) continue;
            std::string from = e.get("from").asString();
            std::string to = e.get("to").asString();
            if (idToIdx.find(from) == idToIdx.end() || idToIdx.find(to) == idToIdx.end()) continue;

            int travelTime = e.get("travelTime").asInt(0);
            int floodRisk = e.get("floodRisk").asInt(0);
            if (travelTime < 0 || floodRisk < 0) {
                std::cerr << "Negative edge weights are not supported by Dijkstra's algorithm" << std::endl;
                return 1;
            }
            int weight = travelTime + floodRisk;
            std::string eid = e.get("id").asString();
            std::string rname = e.get("roadName").asString(eid);

            int u = idToIdx[from];
            int v = idToIdx[to];
            // Undirected road network
            adj[u].push_back({v, eid, rname, travelTime, floodRisk, weight});
            adj[v].push_back({u, eid, rname, travelTime, floodRisk, weight});
            ++openEdgeCount;
        }

        const int INF = std::numeric_limits<int>::max() / 4;
        std::vector<int> dist(V, INF);
        std::vector<int> parent(V, -1);
        std::vector<Edge> parentEdge(V);
        std::vector<bool> hasParentEdge(V, false);

        using PQItem = std::pair<int, int>; // (distance, vertex)
        std::priority_queue<PQItem, std::vector<PQItem>, std::greater<PQItem>> pq;

        int src = idToIdx[sourceId];
        int tgt = idToIdx[targetId];

        dist[src] = 0;
        pq.push({0, src});
        int relaxedEdges = 0;
        int poppedNodes = 0;

        while (!pq.empty()) {
            auto [d, u] = pq.top();
            pq.pop();

            if (d > dist[u]) continue; // stale entry
            ++poppedNodes;
            if (u == tgt) break;

            for (const Edge& edge : adj[u]) {
                if (dist[u] + edge.weight < dist[edge.to]) {
                    dist[edge.to] = dist[u] + edge.weight;
                    parent[edge.to] = u;
                    parentEdge[edge.to] = edge;
                    hasParentEdge[edge.to] = true;
                    pq.push({dist[edge.to], edge.to});
                    ++relaxedEdges;
                }
            }
        }

        jlite::Value out = jlite::Value::makeObject();
        out.set("algorithm", jlite::Value::makeString("Dijkstra's Algorithm (Adjacency List + Min-Heap)"));
        out.set("vertices", jlite::Value::makeNumber(V));
        out.set("openEdges", jlite::Value::makeNumber(openEdgeCount));
        out.set("nodesProcessed", jlite::Value::makeNumber(poppedNodes));
        out.set("edgesRelaxed", jlite::Value::makeNumber(relaxedEdges));

        if (dist[tgt] >= INF) {
            out.set("found", jlite::Value::makeBool(false));
            out.set("message", jlite::Value::makeString("No open evacuation route connects the selected locations."));
            std::cout << jlite::stringify(out) << std::endl;
            return 0;
        }

        std::vector<int> pathIndices;
        for (int cur = tgt; cur != -1; cur = parent[cur]) {
            pathIndices.push_back(cur);
        }
        std::reverse(pathIndices.begin(), pathIndices.end());

        jlite::Value pathNodes = jlite::Value::makeArray();
        jlite::Value pathNodeDetails = jlite::Value::makeArray();
        for (int idx : pathIndices) {
            pathNodes.push(jlite::Value::makeString(nodes[idx].id));
            jlite::Value nd = jlite::Value::makeObject();
            nd.set("id", jlite::Value::makeString(nodes[idx].id));
            nd.set("name", jlite::Value::makeString(nodes[idx].name));
            pathNodeDetails.push(nd);
        }

        jlite::Value pathEdgeIds = jlite::Value::makeArray();
        jlite::Value segments = jlite::Value::makeArray();
        int totalTravelTime = 0;
        int totalFloodRisk = 0;

        for (size_t i = 1; i < pathIndices.size(); ++i) {
            int v = pathIndices[i];
            int u = pathIndices[i - 1];
            if (!hasParentEdge[v]) continue;
            const Edge& e = parentEdge[v];
            pathEdgeIds.push(jlite::Value::makeString(e.edgeId));

            jlite::Value seg = jlite::Value::makeObject();
            seg.set("edgeId", jlite::Value::makeString(e.edgeId));
            seg.set("roadName", jlite::Value::makeString(e.roadName));
            seg.set("from", jlite::Value::makeString(nodes[u].id));
            seg.set("fromName", jlite::Value::makeString(nodes[u].name));
            seg.set("to", jlite::Value::makeString(nodes[v].id));
            seg.set("toName", jlite::Value::makeString(nodes[v].name));
            seg.set("travelTime", jlite::Value::makeNumber(e.travelTime));
            seg.set("floodRisk", jlite::Value::makeNumber(e.floodRisk));
            seg.set("cost", jlite::Value::makeNumber(e.weight));
            segments.push(seg);

            totalTravelTime += e.travelTime;
            totalFloodRisk += e.floodRisk;
        }

        out.set("found", jlite::Value::makeBool(true));
        out.set("totalCost", jlite::Value::makeNumber(dist[tgt]));
        out.set("totalTravelTime", jlite::Value::makeNumber(totalTravelTime));
        out.set("totalFloodRisk", jlite::Value::makeNumber(totalFloodRisk));
        out.set("pathNodeIds", pathNodes);
        out.set("pathNodes", pathNodeDetails);
        out.set("pathEdgeIds", pathEdgeIds);
        out.set("segments", segments);

        std::cout << jlite::stringify(out) << std::endl;
        return 0;
    } catch (const std::exception& ex) {
        std::cerr << ex.what() << std::endl;
        return 1;
    }
}
