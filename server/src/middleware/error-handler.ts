import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const message = error instanceof Error ? error.message : "Unexpected server error";
  const status = message.includes("CORS") ? 403 : 500;
  res.status(status).json({
    error: {
      code: status === 403 ? "CORS_ORIGIN_DENIED" : "INTERNAL_SERVER_ERROR",
      message: status === 500 ? "An unexpected error occurred" : message,
    },
  });
};
