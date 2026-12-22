# Complexity Analysis & Empirical Benchmarks

## Theoretical Summary

| Module | Algorithm | Time Complexity | Space Complexity | Notes |
| --- | --- | --- | --- | --- |
| Evacuation Planner | Dijkstra (Min-Heap) | `O((V + E) log V)` | `O(V + E)` | Non-negative edge weights required |
| Incident Management | Merge Sort | `O(n log n)` | `O(n)` | Stable in best, average, and worst cases |
| Temporary Bridges | Kruskal + Optimized DSU | `O(E log E)` | `O(V + E)` | DSU ops run in `O(α(V))` amortized time |
| Rescue Assignment | Backtracking (DFS) | `O(T! / (T − Z)!)` worst-case | `O(Z + T)` | Assumes `Z ≤ T`; pruning reduces average search |

---

## Benchmark Comparisons (`algorithms/benchmarks.cpp`)

All benchmarks run inside a single compiled C++17 binary compiled with `-O2`, using `std::chrono::steady_clock` on deterministic synthetic inputs. No timings are hardcoded or fabricated.

### Representative Snapshot (Measured Locally on Windows, GCC 16.2.0 `-O2`)

| Comparison | Largest Input Tested | Primary / Optimized | Baseline | Observation |
| --- | --- | --- | --- | --- |
| Merge Sort vs Bubble Sort | `n = 3,500` random integers | `0.1541 ms` | `7.6100 ms` | ~49× faster; quadratic curve diverges steeply |
| Dijkstra: Min-Heap vs Linear | `V = 1,200`, sparse graph | `0.2909 ms` | `1.9396 ms` | ~6.7× faster on sparse graphs |
| Kruskal: Opt DSU vs Basic DSU | `V = 7,000`, `E ≈ 21,000` | `0.1198 ms` | `263.7872 ms` | ~2,200× faster; naive DSU degrades on skewed chains |
| Backtracking: Pruned vs Unpruned | `n = 8` teams & zones | `37` states | `109,601` states | ~2,962× fewer recursive states explored |

> Note: Timings are machine-dependent and vary with CPU clock speed, thermal throttling, compiler flags, and OS scheduling. Re-run live measurements from the **Algorithm Performance** page at any time.

## Real-World Relevance, Limitations & SDG Alignment

- **Real-world relevance:** Models core emergency logistics tasks — shortest-risk routing, deterministic incident triage, minimum-cost lifeline restoration, and capability-constrained dispatch.
- **Limitations:** Uses simplified static weights and fictional Riverbend Basin data; omits dynamic river hydrology, real-time traffic, structural engineering safety, and persistent storage.
- **Future enhancements:** Add multi-shelter nearest-exit search, A* heuristics, priority-weighted maximum matching (Hungarian algorithm), and persistent scenario export/import.
- **SDG Alignment:** Supports educational exploration of **SDG 11 (Sustainable Cities and Communities)** and **SDG 13 (Climate Action)** through disaster-preparedness modeling.
