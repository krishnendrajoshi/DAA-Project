// backend/server.js
// Express HTTP server serving static frontend files, local Chart.js, and REST APIs

const express = require("express");
const path = require("path");
const apiRouter = require("./routes/api");
const { getBinaryStatus } = require("./utils/cppRunner");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.resolve(__dirname, "..");

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));

// Basic security headers
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

// Local Chart.js bundle (avoids flaky CDN dependency)
app.use(
  "/vendor",
  express.static(path.join(ROOT, "node_modules", "chart.js", "dist"))
);

// REST API
app.use("/api", apiRouter);

// Static Frontend
app.use(express.static(path.join(ROOT, "frontend")));

// Express 5 SPA fallback (for non-API routes)
app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: `API route not found: ${req.method} ${req.path}` });
  }
  if (req.method === "GET") {
    return res.sendFile(path.join(ROOT, "frontend", "index.html"));
  }
  next();
});

// Centralized Error Handler
app.use((err, _req, res, _next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON request body." });
  }
  console.error("[server error]", err);
  res.status(500).json({ error: err.message || "Internal server error." });
});

if (require.main === module) {
  app.listen(PORT, "127.0.0.1", () => {
    const cpp = getBinaryStatus();
    console.log("------------------------------------------------------------");
    console.log(" Crestline — Disaster Relief & Flood Evacuation System");
    console.log(` Server URL : http://localhost:${PORT}`);
    console.log(` C++ Engine : ${cpp.allReady ? "All 5 binaries ready" : "Missing binaries (run npm run build:cpp)"}`);
    console.log("------------------------------------------------------------");
  });
}

module.exports = app;
