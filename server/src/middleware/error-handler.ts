import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { AuthError } from "../modules/auth/auth.service";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  void _next;
  if (error instanceof AuthError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: { code: "INVALID_RESOURCE_DATA", message: "The submitted data is invalid" } });
    return;
  }

  if (error && typeof error === "object" && "code" in error && error.code === 11000) {
    res.status(409).json({ error: { code: "DUPLICATE_RESOURCE", message: "A record with one of these unique values already exists" } });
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
