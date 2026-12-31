import "dotenv/config";
import express from "express";
import cors from "cors";

import analysisRoutes from "./routes/analysisRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import githubRoutes from "./routes/githubRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import { errorHandler, notFound } from "./middleware/errorMiddleware.js";
import { createRateLimiter, securityHeaders } from "./middleware/securityMiddleware.js";

const app = express();
app.disable("x-powered-by");

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS."));
    },
    credentials: true,
  })
);

app.use(
  express.json({
    limit: "1mb",
    verify(req, _res, buf) {
      req.rawBody = buf;
    },
  })
);

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 50 });
const apiLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 300 });

app.get("/", (_req, res) => {
  res.send("Welcome to CodeGuard AI Backend!");
});

app.use("/api/health", healthRoutes);
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/github", apiLimiter, githubRoutes);
app.use("/api/analyses", apiLimiter, analysisRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`CodeGuard AI server running on port ${PORT}`);
});
