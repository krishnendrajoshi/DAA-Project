// algorithms/merge_sort.cpp
// Module 2: Emergency Incident Management
// Algorithm: Top-Down Merge Sort (Stable)
// Paradigm: Divide and Conquer
// Complexity: O(n log n) time (best/avg/worst), O(n) auxiliary space

#include <iostream>
#include <sstream>
#include <string>
#include <vector>

#include "json_lite.hpp"

struct Incident {
    std::string id;
    std::string zone;
    int affectedPeople;
    int severity;
    std::string description;
};

struct SortStats {
    long long comparisons = 0;
    long long merges = 0;
};

bool comesFirst(const Incident& a, const Incident& b, const std::string& field, bool ascending, SortStats& stats) {
    ++stats.comparisons;
    int va = (field == "affectedPeople") ? a.affectedPeople : a.severity;
    int vb = (field == "affectedPeople") ? b.affectedPeople : b.severity;
    if (ascending) {
        return va <= vb; // <= preserves stability
    }
    return va >= vb;     // >= preserves stability
}

void merge(std::vector<Incident>& arr, int left, int mid, int right,
           const std::string& field, bool ascending, SortStats& stats) {
    int n1 = mid - left + 1;
    int n2 = right - mid;

    std::vector<Incident> L(n1);
    std::vector<Incident> R(n2);

    for (int i = 0; i < n1; ++i) L[i] = arr[left + i];
    for (int j = 0; j < n2; ++j) R[j] = arr[mid + 1 + j];

    int i = 0, j = 0, k = left;
    while (i < n1 && j < n2) {
        if (comesFirst(L[i], R[j], field, ascending, stats)) {
            arr[k++] = L[i++];
        } else {
            arr[k++] = R[j++];
        }
    }
    while (i < n1) arr[k++] = L[i++];
    while (j < n2) arr[k++] = R[j++];
    ++stats.merges;
}

void mergeSort(std::vector<Incident>& arr, int left, int right,
               const std::string& field, bool ascending, SortStats& stats) {
    if (left >= right) return;
    int mid = left + (right - left) / 2;
    mergeSort(arr, left, mid, field, ascending, stats);
    mergeSort(arr, mid + 1, right, field, ascending, stats);
    merge(arr, left, mid, right, field, ascending, stats);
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
        if (!req.isObject() || !req.has("incidents")) {
            std::cerr << "Missing required field: incidents" << std::endl;
            return 1;
        }

        std::string sortBy = req.get("sortBy").asString("severity");
        if (sortBy != "severity" && sortBy != "affectedPeople") {
            sortBy = "severity";
        }
        std::string order = req.get("order").asString("desc");
        bool ascending = (order == "asc");

        const auto& items = req.get("incidents").arrVal;
        std::vector<Incident> list;
        list.reserve(items.size());
        for (const auto& item : items) {
            Incident inc;
            inc.id = item.get("id").asString();
            inc.zone = item.get("zone").asString();
            inc.affectedPeople = item.get("affectedPeople").asInt(0);
            inc.severity = item.get("severity").asInt(1);
            inc.description = item.get("description").asString();
            list.push_back(inc);
        }

        SortStats stats;
        if (list.size() > 1) {
            mergeSort(list, 0, static_cast<int>(list.size()) - 1, sortBy, ascending, stats);
        }

        jlite::Value sortedArr = jlite::Value::makeArray();
        for (const auto& inc : list) {
            jlite::Value obj = jlite::Value::makeObject();
            obj.set("id", jlite::Value::makeString(inc.id));
            obj.set("zone", jlite::Value::makeString(inc.zone));
            obj.set("affectedPeople", jlite::Value::makeNumber(inc.affectedPeople));
            obj.set("severity", jlite::Value::makeNumber(inc.severity));
            obj.set("description", jlite::Value::makeString(inc.description));
            sortedArr.push(obj);
        }

        jlite::Value out = jlite::Value::makeObject();
        out.set("algorithm", jlite::Value::makeString("Merge Sort (Top-Down Stable)"));
        out.set("sortBy", jlite::Value::makeString(sortBy));
        out.set("order", jlite::Value::makeString(ascending ? "asc" : "desc"));
        out.set("count", jlite::Value::makeNumber(static_cast<double>(list.size())));
        out.set("comparisons", jlite::Value::makeNumber(static_cast<double>(stats.comparisons)));
        out.set("mergeSteps", jlite::Value::makeNumber(static_cast<double>(stats.merges)));
        out.set("incidents", sortedArr);

        std::cout << jlite::stringify(out) << std::endl;
        return 0;
    } catch (const std::exception& ex) {
        std::cerr << ex.what() << std::endl;
        return 1;
    }
}
