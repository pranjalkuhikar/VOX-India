import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "../../config/env";
import { sendEmail, escapeHtml } from "../notifications/email.service";
import { AuthSession } from "./auth-session.model";
import { User } from "./user.model";
import type { UserRole } from "./auth.types";

const BCRYPT_ROUNDS = 12;
const REFRESH_COOKIE_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

export class AuthError extends Error {
  constructor(public readonly code: string, message: string, public readonly status: number) {
    super(message);
    this.name = "AuthError";
  }
}

function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function equalHash(left: string, right: string): boolean {
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

function signAccessToken(userId: string, role: UserRole, sessionId: string): string {
  return jwt.sign({ role, sid: sessionId }, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions["expiresIn"],
    issuer: "vox-one-api",
    audience: "vox-one-apps",
  });
}

export function getRefreshCookieTtlMs() {
  return REFRESH_COOKIE_TTL_MS;
}

export async function createAuthSession(user: { id: string; role: UserRole }, context: { userAgent?: string; ipAddress?: string }) {
  const sessionId = new mongoose.Types.ObjectId();
  const secret = randomBytes(32).toString("base64url");
  const refreshToken = `${sessionId.toString()}.${secret}`;
  await AuthSession.create({
    _id: sessionId,
    user: user.id,
    tokenHash: hashSecret(secret),
    expiresAt: new Date(Date.now() + REFRESH_COOKIE_TTL_MS),
    userAgent: context.userAgent?.slice(0, 300) ?? null,
    ipAddress: context.ipAddress?.slice(0, 64) ?? null,
  });
  return { accessToken: signAccessToken(user.id, user.role, sessionId.toString()), refreshToken };
}

export async function rotateAuthSession(refreshToken: string, context: { userAgent?: string; ipAddress?: string }) {
  const [sessionId, secret, extra] = refreshToken.split(".");
  if (!sessionId || !secret || extra || !mongoose.isValidObjectId(sessionId)) {
    throw new AuthError("INVALID_REFRESH_TOKEN", "Your session is invalid. Please sign in again.", 401);
  }

  const session = await AuthSession.findById(sessionId).select("+tokenHash");
  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
    throw new AuthError("SESSION_EXPIRED", "Your session has expired. Please sign in again.", 401);
  }

  const suppliedHash = hashSecret(secret);
  if (!equalHash(session.tokenHash, suppliedHash)) {
    session.revokedAt = new Date();
    await session.save();
    throw new AuthError("REFRESH_TOKEN_REUSE", "This session could not be verified. Please sign in again.", 401);
  }

  const user = await User.findById(session.user).select("name email role isActive");
  if (!user || !user.isActive) {
    session.revokedAt = new Date();
    await session.save();
    throw new AuthError("ACCOUNT_UNAVAILABLE", "This account is unavailable. Please contact an administrator.", 401);
  }

  const nextSecret = randomBytes(32).toString("base64url");
  const nextHash = hashSecret(nextSecret);
  const now = new Date();
  const updated = await AuthSession.updateOne(
    { _id: session._id, tokenHash: suppliedHash, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { tokenHash: nextHash, expiresAt: new Date(now.getTime() + REFRESH_COOKIE_TTL_MS), lastUsedAt: now, userAgent: context.userAgent?.slice(0, 300) ?? null, ipAddress: context.ipAddress?.slice(0, 64) ?? null } },
  );
  if (updated.modifiedCount !== 1) {
    await AuthSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { revokedAt: now } });
    throw new AuthError("REFRESH_TOKEN_REUSE", "This session could not be verified. Please sign in again.", 401);
  }

  return {
    accessToken: signAccessToken(user.id, user.role as UserRole, session._id.toString()),
    refreshToken: `${session._id.toString()}.${nextSecret}`,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

export async function revokeAuthSession(refreshToken?: string) {
  if (!refreshToken) return;
  const [sessionId, secret, extra] = refreshToken.split(".");
  if (!sessionId || !secret || extra || !mongoose.isValidObjectId(sessionId)) return;
  await AuthSession.updateOne(
    { _id: sessionId, tokenHash: hashSecret(secret), revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

export async function revokeAllUserSessions(userId: string) {
  await AuthSession.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function register(input: { name: string; email: string; password: string }, context: { userAgent?: string; ipAddress?: string }) {
  const existing = await User.exists({ email: input.email });
  if (existing) throw new AuthError("EMAIL_ALREADY_REGISTERED", "An account with this email already exists", 409);

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  let user;
  try {
    user = await User.create({ name: input.name, email: input.email, passwordHash, role: "customer" });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new AuthError("EMAIL_ALREADY_REGISTERED", "An account with this email already exists", 409);
    }
    throw error;
  }

  const session = await createAuthSession({ id: user.id, role: "customer" }, context);
  return { ...session, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

export async function login(input: { email: string; password: string }, context: { userAgent?: string; ipAddress?: string }) {
  const user = await User.findOne({ email: input.email }).select("+passwordHash");
  if (!user || !user.isActive) throw new AuthError("INVALID_CREDENTIALS", "Email or password is incorrect", 401);

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) throw new AuthError("INVALID_CREDENTIALS", "Email or password is incorrect", 401);

  const session = await createAuthSession({ id: user.id, role: user.role as UserRole }, context);
  return { ...session, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

export async function provisionUser(input: { name: string; email: string; password: string; role: Exclude<UserRole, "customer"> }) {
  const existing = await User.exists({ email: input.email });
  if (existing) throw new AuthError("EMAIL_ALREADY_REGISTERED", "An account with this email already exists", 409);
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    const user = await User.create({ name: input.name, email: input.email, passwordHash, role: input.role });
    return { user: { id: user.id, name: user.name, email: user.email, role: user.role } };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new AuthError("EMAIL_ALREADY_REGISTERED", "An account with this email already exists", 409);
    }
    throw error;
  }
}

export async function requestPasswordReset(email: string) {
  const user = await User.findOne({ email }).select("name email");
  if (!user) return;
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashSecret(rawToken);
  await User.updateOne({ _id: user._id }, {
    $set: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: new Date(Date.now() + 30 * 60 * 1000) },
  });
  const resetUrl = new URL("/", env.CUSTOMER_APP_URL);
  resetUrl.searchParams.set("resetToken", rawToken);
  const name = escapeHtml(user.name);
  const link = escapeHtml(resetUrl.toString());
  await sendEmail({
    to: user.email,
    subject: "Reset your VOX One password",
    text: `Hello ${user.name}, use this link to reset your VOX One password within 30 minutes: ${resetUrl.toString()}. If you did not request this, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26372d"><p style="letter-spacing:2px;color:#687968">VOX ONE</p><h2>Reset your password</h2><p>Hello ${name},</p><p>We received a request to reset your password. This link expires in 30 minutes and can only be used once.</p><p><a href="${link}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p></div>`,
  });
}

export async function resetPassword(token: string, password: string) {
  const user = await User.findOne({
    passwordResetTokenHash: hashSecret(token),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select("+passwordResetTokenHash +passwordResetExpiresAt");
  if (!user) throw new AuthError("INVALID_RESET_TOKEN", "This password reset link is invalid or expired. Request a new one.", 400);

  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();
  await revokeAllUserSessions(user.id);
}
