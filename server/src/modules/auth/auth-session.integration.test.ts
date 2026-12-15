import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { app } from "../../app";
import { AuthSession } from "./auth-session.model";
import { User } from "./user.model";

let mongo: MongoMemoryServer;
const base = "/api/v1/auth";
const getCookie = (response: { headers: Record<string, string | string[] | undefined> }) => {
  const header = response.headers["set-cookie"];
  const first = Array.isArray(header) ? header[0] : header;
  return first?.split(";")[0] ?? "";
};
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

describe("secure authentication sessions", () => {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  }, 120_000);

  beforeEach(async () => {
    await Promise.all([AuthSession.deleteMany({}), User.deleteMany({})]);
  });

  afterEach(async () => {
    await Promise.all([AuthSession.deleteMany({}), User.deleteMany({})]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it("creates an HttpOnly refresh cookie and rotates it while preserving access", async () => {
    const registered = await request(app).post(base + "/register").send({
      name: "Session Customer", email: "session@example.com", password: "a-very-long-password-123",
    });
    expect(registered.status).toBe(201);
    expect(registered.headers["set-cookie"]?.[0]).toContain("HttpOnly");
    expect(registered.headers["set-cookie"]?.[0]).toContain("Path=/api/v1/auth");
    const firstCookie = getCookie(registered);
    expect(firstCookie).toMatch(/^vox_refresh=/);
    expect(registered.body.data.accessToken).toBeTruthy();

    const rotated = await request(app).post(base + "/refresh").set("Cookie", firstCookie);
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.accessToken).toBeTruthy();
    const secondCookie = getCookie(rotated);
    expect(secondCookie).toMatch(/^vox_refresh=/);
    expect(secondCookie).not.toBe(firstCookie);

    const me = await request(app).get(base + "/me").set("Authorization", `Bearer ${rotated.body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe("session@example.com");
  });

  it("detects reuse of a rotated refresh token and revokes the session", async () => {
    const registered = await request(app).post(base + "/register").send({
      name: "Reuse Customer", email: "reuse@example.com", password: "a-very-long-password-123",
    });
    const originalCookie = getCookie(registered);
    const rotated = await request(app).post(base + "/refresh").set("Cookie", originalCookie);
    expect(rotated.status).toBe(200);

    const replay = await request(app).post(base + "/refresh").set("Cookie", originalCookie);
    expect(replay.status).toBe(401);
    const accessAfterReplay = await request(app).get(base + "/me")
      .set("Authorization", `Bearer ${rotated.body.data.accessToken}`);
    expect(accessAfterReplay.status).toBe(401);
  });

  it("revokes the current access and refresh session on logout", async () => {
    const registered = await request(app).post(base + "/register").send({
      name: "Logout Customer", email: "logout@example.com", password: "a-very-long-password-123",
    });
    const logout = await request(app).post(base + "/logout").set("Cookie", getCookie(registered));
    expect(logout.status).toBe(200);
    const me = await request(app).get(base + "/me")
      .set("Authorization", `Bearer ${registered.body.data.accessToken}`);
    expect(me.status).toBe(401);
  });

  it("revokes every active session after a password reset", async () => {
    const passwordHash = await bcrypt.hash("old-password-12345", 12);
    const secret = randomBytes(32).toString("base64url");
    const user = await User.create({
      name: "Reset Customer", email: "reset@example.com", passwordHash, role: "customer",
      passwordResetTokenHash: hash("one-time-reset-token-value-123456789"),
      passwordResetExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });
    const session = await AuthSession.create({
      user: user._id, tokenHash: hash(secret), expiresAt: new Date(Date.now() + 30 * 86400000),
    });

    const reset = await request(app).post(base + "/password-reset/confirm").send({
      token: "one-time-reset-token-value-123456789", password: "new-password-123456",
    });
    expect(reset.status).toBe(200);
    const updated = await User.findById(user._id).select("+passwordHash");
    expect(await bcrypt.compare("new-password-123456", updated!.passwordHash)).toBe(true);
    const revoked = await AuthSession.findById(session._id);
    expect(revoked?.revokedAt).toBeTruthy();
    expect(updated?.passwordResetTokenHash).toBeUndefined();
    const replay = await request(app).post(base + "/password-reset/confirm").send({ token: "one-time-reset-token-value-123456789", password: "another-long-password-123" });
    expect(replay.status).toBe(400);
  });

  it("revokes all active sessions across devices", async () => {
    const first = await request(app).post(base + "/register").send({
      name: "Multi Device", email: "multi@example.com", password: "a-long-password-for-test-123",
    });
    const second = await request(app).post(base + "/login").send({
      email: "multi@example.com", password: "a-long-password-for-test-123",
    });
    expect(second.status).toBe(200);
    const response = await request(app).post(base + "/logout-all")
      .set("Authorization", "Bearer " + first.body.data.accessToken);
    expect(response.status).toBe(200);
    expect(await AuthSession.countDocuments({ revokedAt: null })).toBe(0);
    const firstCheck = await request(app).get(base + "/me")
      .set("Authorization", "Bearer " + first.body.data.accessToken);
    const secondCheck = await request(app).get(base + "/me")
      .set("Authorization", "Bearer " + second.body.data.accessToken);
    expect(firstCheck.status).toBe(401);
    expect(secondCheck.status).toBe(401);
  });

  it("keeps customer and employee refresh cookies separate", async () => {
    const customer = await request(app).post(base + "/register")
      .set("X-VOX-Client", "customer")
      .send({ name: "Shared Browser", email: "shared-browser@example.com", password: "a-long-password-for-test-123" });
    const employeeAppLogin = await request(app).post(base + "/login")
      .set("X-VOX-Client", "workspace")
      .send({ email: "shared-browser@example.com", password: "a-long-password-for-test-123" });
    const customerCookie = getCookie(customer);
    const workspaceCookie = getCookie(employeeAppLogin);
    expect(customerCookie).toMatch(/^vox_refresh_customer=/);
    expect(workspaceCookie).toMatch(/^vox_refresh_workspace=/);
    expect(customerCookie).not.toBe(workspaceCookie);

    const customerRefresh = await request(app).post(base + "/refresh")
      .set("X-VOX-Client", "customer").set("Cookie", customerCookie);
    const workspaceRefresh = await request(app).post(base + "/refresh")
      .set("X-VOX-Client", "workspace").set("Cookie", workspaceCookie);
    expect(customerRefresh.status).toBe(200);
    expect(workspaceRefresh.status).toBe(200);
  });


  it("lists only the signed-in user's active sessions and marks the current device", async () => {
    const first = await request(app).post(base + "/register").set("X-VOX-Client", "customer").send({
      name: "Session Owner", email: "owner@example.com", password: "a-long-password-for-test-123",
    });
    const second = await request(app).post(base + "/login").set("X-VOX-Client", "workspace").send({
      email: "owner@example.com", password: "a-long-password-for-test-123",
    });
    const response = await request(app).get(base + "/sessions").set("Authorization", "Bearer " + first.body.data.accessToken);
    expect(response.status).toBe(200);
    expect(response.body.data.sessions).toHaveLength(2);
    expect(response.body.data.sessions.filter((item: { current: boolean }) => item.current)).toHaveLength(1);
    expect(response.body.data.sessions.every((item: { id: string; userAgent?: string }) => item.id && item.userAgent !== undefined)).toBe(true);
    const otherUser = await request(app).post(base + "/register").send({
      name: "Other User", email: "other@example.com", password: "a-long-password-for-test-123",
    });
    const otherList = await request(app).get(base + "/sessions").set("Authorization", "Bearer " + otherUser.body.data.accessToken);
    expect(otherList.body.data.sessions).toHaveLength(1);
    expect(second.status).toBe(200);
  });

  it("revokes only an owned session and immediately invalidates its access token", async () => {
    const owner = await request(app).post(base + "/register").set("X-Forwarded-For", "203.0.113.21").send({
      name: "Session Owner", email: "revoke-owner@example.com", password: "a-long-password-for-test-123",
    });
    expect(owner.status).toBe(201);
    const other = await request(app).post(base + "/register").set("X-Forwarded-For", "203.0.113.22").send({
      name: "Other User", email: "revoke-other@example.com", password: "a-long-password-for-test-123",
    });
    expect(other.status).toBe(201);
    const ownedSession = await AuthSession.findOne({ user: (await User.findOne({ email: "revoke-owner@example.com" }))!._id });
    const otherSession = await AuthSession.findOne({ user: (await User.findOne({ email: "revoke-other@example.com" }))!._id });
    const forbidden = await request(app).delete(base + "/sessions/" + String(otherSession!._id))
      .set("Authorization", "Bearer " + owner.body.data.accessToken);
    expect(forbidden.status).toBe(404);
    const revoked = await request(app).delete(base + "/sessions/" + String(ownedSession!._id))
      .set("Authorization", "Bearer " + owner.body.data.accessToken);
    expect(revoked.status).toBe(200);
    expect(revoked.body.data.current).toBe(true);
    const protectedRequest = await request(app).get(base + "/me").set("Authorization", "Bearer " + owner.body.data.accessToken);
    expect(protectedRequest.status).toBe(401);
    expect((await AuthSession.findById(ownedSession!._id))?.revokedAt).toBeTruthy();
    expect((await AuthSession.findById(otherSession!._id))?.revokedAt).toBeNull();
    expect(other.status).toBe(201);
  });

  it("rejects malformed and already-revoked session IDs", async () => {
    const registered = await request(app).post(base + "/register").set("X-Forwarded-For", "203.0.113.23").send({
      name: "Session Owner", email: "invalid-session@example.com", password: "a-long-password-for-test-123",
    });
    expect(registered.status).toBe(201);
    const auth = { Authorization: "Bearer " + registered.body.data.accessToken };
    expect((await request(app).delete(base + "/sessions/not-an-id").set(auth)).status).toBe(400);
    const id = String((await AuthSession.findOne({ user: (await User.findOne({ email: "invalid-session@example.com" }))!._id }))!._id);
    expect((await request(app).delete(base + "/sessions/" + id).set(auth)).status).toBe(200);
    expect((await request(app).delete(base + "/sessions/" + id).set(auth)).status).toBe(404);
  });

  it("returns the same password-reset response for an unknown email", async () => {
    const response = await request(app).post(base + "/password-reset/request")
      .send({ email: "nobody@example.com" });
    expect(response.status).toBe(200);
    expect(response.body.data.message).toContain("If an account exists");
  });
});
