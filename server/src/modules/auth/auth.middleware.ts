import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import type { AuthTokenPayload, UserRole } from "./auth.types";

declare global {
  namespace Express {
    interface Request {
      auth?: AuthTokenPayload;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.header("authorization");
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: { code: "AUTHENTICATION_REQUIRED", message: "Please sign in to continue" } });
    return;
  }

  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: "vox-one-api",
      audience: "vox-one-apps",
    });
    if (typeof payload === "string" || typeof payload.sub !== "string" ||
      typeof payload.role !== "string") {
      res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Your session is invalid" } });
      return;
    }
    req.auth = { sub: payload.sub, role: payload.role as UserRole };
    next();
  } catch {
    res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Your session is invalid or expired" } });
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      res.status(401).json({ error: { code: "AUTHENTICATION_REQUIRED", message: "Please sign in to continue" } });
      return;
    }
    if (!roles.includes(req.auth.role)) {
      res.status(403).json({ error: { code: "FORBIDDEN", message: "You do not have permission to access this resource" } });
      return;
    }
    next();
  };
}
