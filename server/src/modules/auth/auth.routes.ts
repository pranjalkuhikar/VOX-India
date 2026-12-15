import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { allowedOrigins, env } from "../../config/env";
import { requireAuth, requireRoles } from "./auth.middleware";
import {
  login, provisionUser, register, rotateAuthSession, revokeAuthSession,
  revokeAllUserSessions, requestPasswordReset, resetPassword, getRefreshCookieTtlMs,
} from "./auth.service";
import {
  loginSchema, provisionUserSchema, registerSchema, passwordResetRequestSchema, passwordResetConfirmSchema,
} from "./auth.validation";
import { User } from "./user.model";
import { AuthSession } from "./auth-session.model";
import mongoose from "mongoose";

export const authRouter = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: { code: "TOO_MANY_ATTEMPTS", message: "Too many sign-in attempts. Please try again later." } },
});
const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: { code: "TOO_MANY_ATTEMPTS", message: "Too many recovery attempts. Please try again later." } },
});
const DEFAULT_REFRESH_COOKIE = "vox_refresh";
function refreshCookieName(req: Request) {
  const client = req.get("x-vox-client");
  return client === "customer" || client === "workspace" || client === "management"
    ? `vox_refresh_${client}` : DEFAULT_REFRESH_COOKIE;
}
const cookieOptions = () => ({
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/v1/auth",
  maxAge: getRefreshCookieTtlMs(),
  ...(env.AUTH_COOKIE_DOMAIN ? { domain: env.AUTH_COOKIE_DOMAIN } : {}),
});
function clearRefreshCookie(req: Request, res: Response) {
  const { maxAge: _maxAge, ...options } = cookieOptions();
  void _maxAge;
  res.clearCookie(refreshCookieName(req), options);
}
function readRefreshCookie(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== refreshCookieName(req)) continue;
    try { return decodeURIComponent(part.slice(separator + 1).trim()); } catch { return undefined; }
  }
  return undefined;
}
function requestContext(req: Request) {
  return { userAgent: req.get("user-agent") ?? undefined, ipAddress: req.ip };
}
function verifyCookieRequestOrigin(req: Request, res: Response): boolean {
  const origin = req.get("origin");
  if (origin && !allowedOrigins.includes(origin)) {
    res.status(403).json({ error: { code: "CSRF_ORIGIN_DENIED", message: "This request origin is not allowed." } });
    return false;
  }
  return true;
}

authRouter.post("/register", authLimiter, async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check the registration details", details: parsed.error.flatten().fieldErrors } });
    return;
  }
  try {
    const result = await register(parsed.data, requestContext(req));
    res.cookie(refreshCookieName(req), result.refreshToken, cookieOptions());
    res.status(201).json({ data: { accessToken: result.accessToken, user: result.user } });
  } catch (error) { next(error); }
});

authRouter.post("/login", authLimiter, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please provide a valid email and password" } });
    return;
  }
  try {
    const result = await login(parsed.data, requestContext(req));
    res.cookie(refreshCookieName(req), result.refreshToken, cookieOptions());
    res.status(200).json({ data: { accessToken: result.accessToken, user: result.user } });
  } catch (error) { next(error); }
});

authRouter.post("/refresh", async (req, res, next) => {
  if (!verifyCookieRequestOrigin(req, res)) return;
  const refreshToken = readRefreshCookie(req);
  if (!refreshToken) {
    res.status(401).json({ error: { code: "REFRESH_TOKEN_REQUIRED", message: "Please sign in again." } });
    return;
  }
  try {
    const result = await rotateAuthSession(refreshToken, requestContext(req));
    res.cookie(refreshCookieName(req), result.refreshToken, cookieOptions());
    res.status(200).json({ data: { accessToken: result.accessToken, user: result.user } });
  } catch (error) {
    clearRefreshCookie(req, res);
    next(error);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  if (!verifyCookieRequestOrigin(req, res)) return;
  try {
    await revokeAuthSession(readRefreshCookie(req));
    clearRefreshCookie(req, res);
    res.status(200).json({ data: { message: "You have signed out." } });
  } catch (error) { next(error); }
});

authRouter.post("/logout-all", requireAuth, async (req, res, next) => {
  try {
    await revokeAllUserSessions(req.auth!.sub);
    clearRefreshCookie(req, res);
    res.status(200).json({ data: { message: "All active sessions have been signed out." } });
  } catch (error) { next(error); }
});

authRouter.post("/password-reset/request", recoveryLimiter, async (req, res, next) => {
  const parsed = passwordResetRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please enter a valid email address." } });
    return;
  }
  try {
    await requestPasswordReset(parsed.data.email);
    res.status(200).json({ data: { message: "If an account exists for that email, a password reset link will be sent." } });
  } catch (error) { next(error); }
});

authRouter.post("/password-reset/confirm", recoveryLimiter, async (req, res, next) => {
  const parsed = passwordResetConfirmSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please provide a valid reset token and a password with at least 12 characters." } });
    return;
  }
  try {
    await resetPassword(parsed.data.token, parsed.data.password);
    clearRefreshCookie(req, res);
    res.status(200).json({ data: { message: "Your password has been changed. Please sign in again." } });
  } catch (error) { next(error); }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth!.sub).select("name email role isActive");
    if (!user || !user.isActive) {
      res.status(401).json({ error: { code: "ACCOUNT_UNAVAILABLE", message: "This account is unavailable" } });
      return;
    }
    res.status(200).json({ data: { user: { id: user.id, name: user.name, email: user.email, role: user.role } } });
  } catch (error) { next(error); }
});


authRouter.get("/sessions", requireAuth, async (req, res, next) => {
  try {
    const now = new Date();
    const sessions = await AuthSession.find({
      user: req.auth!.sub, revokedAt: null, expiresAt: { $gt: now },
    }).sort({ lastUsedAt: -1, createdAt: -1 }).select("_id userAgent ipAddress createdAt updatedAt lastUsedAt expiresAt").lean();
    res.status(200).json({ data: { sessions: sessions.map(item => ({
      id: String(item._id), userAgent: item.userAgent ?? null, ipAddress: item.ipAddress ?? null,
      createdAt: item.createdAt, lastUsedAt: item.lastUsedAt ?? null, expiresAt: item.expiresAt,
      current: String(item._id) === req.auth!.sid,
    })) } });
  } catch (error) { next(error); }
});

authRouter.delete("/sessions/:sessionId", requireAuth, async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.sessionId)) {
    res.status(400).json({ error: { code: "INVALID_SESSION_ID", message: "The session ID is invalid." } });
    return;
  }
  try {
    const revoked = await AuthSession.findOneAndUpdate(
      { _id: req.params.sessionId, user: req.auth!.sub, revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { revokedAt: new Date() } },
      { new: true },
    ).select("_id");
    if (!revoked) {
      res.status(404).json({ error: { code: "SESSION_NOT_FOUND", message: "The active session was not found." } });
      return;
    }
    res.status(200).json({ data: { id: String(revoked._id), revoked: true, current: String(revoked._id) === req.auth!.sid } });
  } catch (error) { next(error); }
});

authRouter.post("/users", requireAuth, requireRoles("admin"), async (req, res, next) => {
  const parsed = provisionUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check the new team account details", details: parsed.error.flatten().fieldErrors } });
    return;
  }
  try {
    const result = await provisionUser(parsed.data);
    res.status(201).json({ data: result });
  } catch (error) { next(error); }
});
