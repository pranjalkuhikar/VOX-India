import { Router } from "express";
import mongoose from "mongoose";

export const healthRouter = Router();

// Liveness: the API process is responding.
healthRouter.get("/", (_req, res) => {
  res.status(200).json({
    data: {
      status: "ok",
      service: "vox-one-api",
      timestamp: new Date().toISOString(),
    },
  });
});

// Readiness: the API can serve requests that depend on MongoDB.
healthRouter.get("/ready", (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    data: {
      status: databaseReady ? "ready" : "not_ready",
      service: "vox-one-api",
      dependencies: { database: databaseReady ? "connected" : "disconnected" },
      timestamp: new Date().toISOString(),
    },
  });
});
