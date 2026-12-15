import type { ErrorRequestHandler } from "express";
import { AuthError } from "../modules/auth/auth.service";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AuthError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  const message = error instanceof Error ? error.message : "Unexpected server error";
  const status = message.includes("CORS") ? 403 : 500;
  res.status(status).json({
    error: {
      code: status === 403 ? "CORS_ORIGIN_DENIED" : "INTERNAL_SERVER_ERROR",
      message: status === 500 ? "An unexpected error occurred" : message,
    },
  });
};
