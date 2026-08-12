const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth.routes");
const widgetRoutes = require("./routes/widget.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const publicWidgetRoutes = require("./routes/public-widget.routes");
const publicSubmissionRoutes = require("./routes/public-submission.routes");

const app = express();

// ==========================================
// Global Middleware
// ==========================================

app.use(cors());

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

// ==========================================
// Health Check
// ==========================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "FlyRank API is running",
  });
});

// ==========================================
// Authentication
// ==========================================

app.use("/api/auth", authRoutes);

// ==========================================
// PUBLIC APIs
// ==========================================

app.use("/api/public/widgets", publicWidgetRoutes);

app.use("/api/public/submissions", publicSubmissionRoutes);

// ==========================================
// PROTECTED APIs
// ==========================================

app.use("/api/widgets", widgetRoutes);

app.use("/api/dashboard", dashboardRoutes);

// ==========================================
// 404 Handler
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// ==========================================
// Global Error Handler
// ==========================================

app.use((error, req, res, next) => {
  console.error("API ERROR:", error);

  const statusCode = error.statusCode || 500;

  res.status(statusCode).json({
    success: false,
    message: error.message || "Internal server error",
  });
});

module.exports = app;