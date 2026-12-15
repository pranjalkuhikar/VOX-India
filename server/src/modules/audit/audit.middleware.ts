import mongoose from "mongoose";
import type { NextFunction, Request, Response } from "express";
import { AuditLog, type AuditableRole } from "./audit.model";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const AUDITED_ROLES = new Set(["sales", "operations", "manager", "admin"]);

export function auditEmployeeActions(req: Request, res: Response, next: NextFunction) {
  if (!MUTATING_METHODS.has(req.method)) return next();
  const requestPath = req.originalUrl.split("?")[0];

  res.on("finish", () => {
    const auth = req.auth;
    if (res.statusCode < 200 || res.statusCode >= 300 || !auth || !AUDITED_ROLES.has(auth.role)) return;

    const segments = requestPath.split("/").filter(Boolean).slice(2);
    const resource = (segments[0] || "unknown").slice(0, 80);
    const resourceId = segments[1] && mongoose.isValidObjectId(segments[1])
      ? new mongoose.Types.ObjectId(segments[1]) : null;
    const action = `${req.method.toLowerCase()}:${resource}`.slice(0, 100);
    const userAgent = req.get("user-agent")?.slice(0, 300) ?? null;

    void AuditLog.create({
      actor: new mongoose.Types.ObjectId(auth.sub),
      actorRole: auth.role as AuditableRole,
      action,
      resource,
      resourceId,
      method: req.method,
      path: requestPath.slice(0, 300),
      statusCode: res.statusCode,
      ipAddress: req.ip?.slice(0, 64) ?? null,
      userAgent,
    }).catch((error: unknown) => {
      console.error("[audit] failed to record employee action", error);
    });
  });

  next();
}
