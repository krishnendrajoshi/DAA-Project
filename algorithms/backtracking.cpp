// algorithms/backtracking.cpp
// Module 4: Rescue Team Assignment
// Algorithm: Recursive Backtracking with Constraint Checks
// Paradigm: Backtracking (Depth-First Search with Early Pruning)
// Worst-Case Complexity: O(T! / (T - Z)!) when Z <= T, O(Z + T) recursion space

#include <algorithm>
#include <iostream>
#include <sstream>
#include <string>
#include <unordered_set>
#include <vector>

#include "json_lite.hpp"

struct Team {
    std::string id;
    std::string name;
    std::unordered_set<std::string> skills;
    bool available;
};

struct Zone {
    std::string id;
    std::string name;
    std::string requiredCapability;
    std::string priority;
    int priorityRank;
};

int priorityToRank(const std::string& p) {
    if (p == "Critical") return 4;
    if (p == "High") return 3;
    if (p == "Moderate") return 2;
    return 1;
}

struct SolverStats {
    long long statesExplored = 0;
    long long backtracks = 0;
    long long prunedBranches = 0;
};

bool solve(size_t zoneIdx,
           const std::vector<Zone>& zones,
           const std::vector<Team>& teams,
           std::vector<bool>& usedTeam,
           std::vector<int>& assignment,
           SolverStats& stats,
           std::vector<std::string>& trace,
           size_t maxTrace) {
    ++stats.statesExplored;

    if (zoneIdx == zones.size()) {
        if (trace.size() < maxTrace) {
            trace.push_back("All " + std::to_string(zones.size()) + " zones successfully assigned.");
        }
        return true;
    }

    const Zone& zone = zones[zoneIdx];

    for (size_t t = 0; t < teams.size(); ++t) {
        if (usedTeam[t]) continue;

        if (!teams[t].available) {
            ++stats.prunedBranches;
            continue;
        }
        if (teams[t].skills.find(zone.requiredCapability) == teams[t].skills.end()) {
            ++stats.prunedBranches;
            continue;
        }

        // Choose team t for zoneIdx
        usedTeam[t] = true;
        assignment[zoneIdx] = static_cast<int>(t);
        if (trace.size() < maxTrace) {
            trace.push_back("Try assigning " + teams[t].name + " -> " + zone.name +
                            " (" + zone.requiredCapability + ")");
        }

        if (solve(zoneIdx + 1, zones, teams, usedTeam, assignment, stats, trace, maxTrace)) {
            return true;
        }

        // Backtrack
        usedTeam[t] = false;
        assignment[zoneIdx] = -1;
        ++stats.backtracks;
        if (trace.size() < maxTrace) {
            trace.push_back("Backtrack: unassign " + teams[t].name + " from " + zone.name);
        }
    }

    return false;
}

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
        if (!req.isObject() || !req.has("teams") || !req.has("zones")) {
            std::cerr << "Missing required fields: teams, zones" << std::endl;
            return 1;
        }

        std::vector<Team> teams;
        for (const auto& t : req.get("teams").arrVal) {
            Team team;
            team.id = t.get("id").asString();
            team.name = t.get("name").asString(team.id);
            team.available = t.get("available").asBool(true);
            for (const auto& s : t.get("skills").arrVal) {
                if (s.isString()) team.skills.insert(s.asString());
            }
            teams.push_back(std::move(team));
        }

        std::vector<Zone> zones;
        for (const auto& z : req.get("zones").arrVal) {
            Zone zone;
            zone.id = z.get("id").asString();
            zone.name = z.get("name").asString(zone.id);
            zone.requiredCapability = z.get("requiredCapability").asString();
            zone.priority = z.get("priority").asString("Moderate");
            zone.priorityRank = priorityToRank(zone.priority);
            zones.push_back(std::move(zone));
        }

        // Prioritize higher-severity zones first (stable sort keeps user order on ties)
        std::stable_sort(zones.begin(), zones.end(), [](const Zone& a, const Zone& b) {
            return a.priorityRank > b.priorityRank;
        });

        jlite::Value out = jlite::Value::makeObject();
        out.set("algorithm", jlite::Value::makeString("Recursive Backtracking with Constraint Pruning"));
        out.set("teamCount", jlite::Value::makeNumber(static_cast<double>(teams.size())));
        out.set("zoneCount", jlite::Value::makeNumber(static_cast<double>(zones.size())));

        int availableCount = 0;
        for (const auto& t : teams) if (t.available) ++availableCount;
        out.set("availableTeams", jlite::Value::makeNumber(availableCount));

        if (zones.empty()) {
            out.set("solvable", jlite::Value::makeBool(true));
            out.set("assignments", jlite::Value::makeArray());
            out.set("trace", jlite::Value::makeArray());
            out.set("statesExplored", jlite::Value::makeNumber(0));
            out.set("backtracks", jlite::Value::makeNumber(0));
            out.set("prunedBranches", jlite::Value::makeNumber(0));
            out.set("message", jlite::Value::makeString("No affected zones require assignment."));
            std::cout << jlite::stringify(out) << std::endl;
            return 0;
        }

        std::vector<bool> usedTeam(teams.size(), false);
        std::vector<int> assignment(zones.size(), -1);
        SolverStats stats;
        std::vector<std::string> trace;

        bool found = false;
        if (availableCount >= static_cast<int>(zones.size())) {
            found = solve(0, zones, teams, usedTeam, assignment, stats, trace, 30);
        } else {
            trace.push_back("Only " + std::to_string(availableCount) + " team(s) available for " +
                            std::to_string(zones.size()) + " zone(s); no complete one-to-one assignment possible.");
        }

        out.set("solvable", jlite::Value::makeBool(found));
        out.set("statesExplored", jlite::Value::makeNumber(static_cast<double>(stats.statesExplored)));
        out.set("backtracks", jlite::Value::makeNumber(static_cast<double>(stats.backtracks)));
        out.set("prunedBranches", jlite::Value::makeNumber(static_cast<double>(stats.prunedBranches)));

        jlite::Value assignArr = jlite::Value::makeArray();
        if (found) {
            for (size_t i = 0; i < zones.size(); ++i) {
                const Zone& z = zones[i];
                const Team& t = teams[assignment[i]];
                jlite::Value pair = jlite::Value::makeObject();
                pair.set("zoneId", jlite::Value::makeString(z.id));
                pair.set("zoneName", jlite::Value::makeString(z.name));
                pair.set("priority", jlite::Value::makeString(z.priority));
                pair.set("requiredCapability", jlite::Value::makeString(z.requiredCapability));
                pair.set("teamId", jlite::Value::makeString(t.id));
                pair.set("teamName", jlite::Value::makeString(t.name));
                assignArr.push(pair);
            }
            out.set("message", jlite::Value::makeString("Valid one-to-one rescue team assignment found."));
        } else {
            out.set("message", jlite::Value::makeString(
                availableCount < static_cast<int>(zones.size())
                    ? "Insufficient available teams to cover every affected zone."
                    : "No valid assignment satisfies all capability and one-team-per-zone constraints."
            ));
        }

        jlite::Value traceArr = jlite::Value::makeArray();
        for (const auto& step : trace) traceArr.push(jlite::Value::makeString(step));

        out.set("assignments", assignArr);
        out.set("trace", traceArr);

        std::cout << jlite::stringify(out) << std::endl;
        return 0;
    } catch (const std::exception& ex) {
        std::cerr << ex.what() << std::endl;
        return 1;
    }
}
