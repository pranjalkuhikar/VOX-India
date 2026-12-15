import mongoose from "mongoose";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { User } from "./user.model";
import { AuthSession } from "./auth-session.model";
import type { AuthTokenPayload, UserRole } from "./auth.types";

declare module "express-serve-static-core" {
  interface Request {
    auth?: AuthTokenPayload;
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.header("authorization");
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: { code: "AUTHENTICATION_REQUIRED", message: "Please sign in to continue" } });
    return;
  }

  let payload: jwt.JwtPayload;
  try {
    const verified = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET, {
      issuer: "vox-one-api",
      audience: "vox-one-apps",
    });
    if (typeof verified === "string" || typeof verified.sub !== "string" ||
      typeof verified.role !== "string" || (verified.sid !== undefined && typeof verified.sid !== "string")) {
      res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Your session is invalid" } });
      return;
    }
    payload = verified;
  } catch {
    res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Your session is invalid or expired" } });
    return;
  }

  if (!mongoose.isValidObjectId(payload.sub)) {
    res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Your session is invalid" } });
    return;
  }

  if (payload.sid !== undefined && !mongoose.isValidObjectId(payload.sid)) {
    res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Your session is invalid" } });
    return;
  }

  try {
    const [user, activeSession] = await Promise.all([
      User.findById(payload.sub).select("role isActive").lean(),
      payload.sid ? AuthSession.exists({ _id: payload.sid, user: payload.sub, revokedAt: null, expiresAt: { $gt: new Date() } }) : Promise.resolve(true),
    ]);
    if (!user || !user.isActive || user.role !== payload.role || !activeSession) {
      res.status(401).json({ error: { code: "ACCOUNT_UNAVAILABLE", message: "This account is unavailable. Please sign in again." } });
      return;
    }
    req.auth = { sub: payload.sub!, role: user.role as UserRole, ...(typeof payload.sid === "string" ? { sid: payload.sid } : {}) };
    next();
  } catch (error) {
    next(error);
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
