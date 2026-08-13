const express = require("express");
const path = require("path");
const cors = require("cors");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const authRoutes = require("./routes/auth.routes");
const widgetRoutes = require("./routes/widget.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const publicWidgetRoutes = require("./routes/public-widget.routes");
const publicSubmissionRoutes = require("./routes/public-submission.routes");

const app = express();

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.get("Origin");

  if (
    origin &&
    allowedOrigins.length > 0 &&
    !allowedOrigins.includes(origin)
  ) {
    return res.status(403).json({
      success: false,
      message: "CORS origin not allowed",
    });
  }

  next();
});

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Idempotency-Key",
    ],
    credentials: false,
  })
);

app.use(
  express.json({
    limit: process.env.JSON_BODY_LIMIT || "50kb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: process.env.JSON_BODY_LIMIT || "50kb",
  })
);

const submissionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.SUBMISSION_RATE_LIMIT || 10),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Prefer a widget key when available; otherwise use the IPv6-safe
    // express-rate-limit helper for the client IP.
    const widgetId = req.body?.widgetId;
    if (widgetId) return `widget:${widgetId}`;
    return `ip:${ipKeyGenerator(req.ip)}`;
  },
  message: {
    success: false,
    message: "Too many submissions. Please try again later.",
  },
});

const widgetAssetDir = path.resolve(__dirname, "..", "widget");

app.get("/widget.js", (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.sendFile(path.join(widgetAssetDir, "widget.js"));
});

app.get("/widget.v1.js", (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.sendFile(path.join(widgetAssetDir, "widget.v1.js"));
});

app.get("/", (req, res) => {
  res.json({ success: true, message: "FlyRank API is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/public/widgets", publicWidgetRoutes);
app.use("/api/public/submissions", submissionLimiter, publicSubmissionRoutes);
app.use("/api/widgets", widgetRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use((error, req, res, next) => {
  console.error("API ERROR:", error.message);

  if (res.headersSent) return next(error);

  if (error.type === "entity.too.large" || error.status === 413) {
    return res.status(413).json({
      success: false,
      message: "Request payload is too large",
    });
  }

  if (error.name === "ZodError") {
    return res.status(400).json({
      success: false,
      message: "Invalid request data",
      details: error.issues,
    });
  }

  const statusCode = Number(error.statusCode || error.status) || 500;

  return res.status(statusCode).json({
    success: false,
    message: error.message || "Internal server error",
    ...(error.details ? { details: error.details } : {}),
  });
});

module.exports = app;
