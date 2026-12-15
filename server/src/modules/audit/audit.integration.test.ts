import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { app } from "../../app";
import { env } from "../../config/env";
import { User } from "../auth/user.model";
import { Dealer } from "../dealers/dealer.model";
import { AuditLog } from "./audit.model";

let mongo: MongoMemoryServer;
const managerId = new mongoose.Types.ObjectId();
const salesId = new mongoose.Types.ObjectId();
const tokenFor = (id: mongoose.Types.ObjectId, role: "manager" | "sales") =>
  jwt.sign({ role }, env.JWT_ACCESS_SECRET, {
    subject: id.toString(), issuer: "vox-one-api", audience: "vox-one-apps", expiresIn: "10m",
  });
const managerAuth = { Authorization: `Bearer ${tokenFor(managerId, "manager")}` };
const salesAuth = { Authorization: `Bearer ${tokenFor(salesId, "sales")}` };

describe("employee audit history API", () => {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  }, 120_000);

  beforeEach(async () => {
    await User.create([
      { _id: managerId, name: "Audit Manager", email: "audit-manager@test.local", passwordHash: "unused", role: "manager", isActive: true },
      { _id: salesId, name: "Audit Sales", email: "audit-sales@test.local", passwordHash: "unused", role: "sales", isActive: true },
    ]);
  });

  afterEach(async () => {
    await Promise.all([AuditLog.deleteMany({}), Dealer.deleteMany({}), User.deleteMany({})]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it("records successful employee changes and restricts staff to their own history", async () => {
    const created = await request(app).post("/api/v1/dealers").set(managerAuth)
      .send({ code: "AUDIT-001", name: "Audit Dealer", region: "South" });
    expect(created.status).toBe(201);

    let logs = await AuditLog.find({ actor: managerId }).lean();
    for (let attempt = 0; logs.length === 0 && attempt < 20; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 10));
      logs = await AuditLog.find({ actor: managerId }).lean();
    }
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe("post:dealers");
    expect(logs[0].statusCode).toBe(201);
    expect(logs[0].path).toBe("/api/v1/dealers");

    const managerView = await request(app).get("/api/v1/audit-logs").set(managerAuth);
    expect(managerView.status).toBe(200);
    expect(managerView.body.data.total).toBe(1);
    expect(managerView.body.data.items[0].actor.name).toBe("Audit Manager");

    const salesView = await request(app).get("/api/v1/audit-logs").set(salesAuth);
    expect(salesView.status).toBe(200);
    expect(salesView.body.data.total).toBe(0);
  });

  it("does not create audit records for rejected requests", async () => {
    const forbidden = await request(app).post("/api/v1/dealers").set(salesAuth)
      .send({ code: "NOPE-001", name: "Not Allowed", region: "South" });
    expect(forbidden.status).toBe(403);
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(await AuditLog.countDocuments()).toBe(0);
  });
});
