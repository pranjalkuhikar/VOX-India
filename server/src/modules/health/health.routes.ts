import { Router } from "express";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  res.status(200).json({
    data: {
      status: "ok",
      service: "vox-one-api",
      timestamp: new Date().toISOString(),
    },
  });
});
