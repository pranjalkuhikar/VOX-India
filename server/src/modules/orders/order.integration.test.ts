import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { app } from "../../app";
import { env } from "../../config/env";
import { Dealer } from "../dealers/dealer.model";
import { Inventory } from "../inventory/inventory.model";
import { Order } from "./order.model";
import { Product } from "../products/product.model";
import { User } from "../auth/user.model";

let mongo: MongoMemoryServer;
const managerId = new mongoose.Types.ObjectId();
const salesId = new mongoose.Types.ObjectId();
const managerToken = jwt.sign({ role: "manager" }, env.JWT_ACCESS_SECRET, {
  subject: managerId.toString(), issuer: "vox-one-api", audience: "vox-one-apps", expiresIn: "10m",
});
const salesToken = jwt.sign({ role: "sales" }, env.JWT_ACCESS_SECRET, {
  subject: salesId.toString(), issuer: "vox-one-api", audience: "vox-one-apps", expiresIn: "10m",
});
const auth = (token = managerToken) => ({ Authorization: `Bearer ${token}` });

async function seedProduct(sku: string, pricePaise = 125000) {
  return Product.create({
    name: `Test Panel ${sku}`, slug: `test-panel-${sku.toLowerCase()}`, sku,
    category: "exterior-cladding", description: "Integration test product",
    pricePaise, status: "active", createdBy: managerId,
  });
}

describe("dealer, inventory and order API integration", () => {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  }, 120_000);

  beforeEach(async () => {
    await User.create([
      { _id: managerId, name: "Integration Manager", email: "manager@integration.test", passwordHash: "not-used", role: "manager", isActive: true },
      { _id: salesId, name: "Integration Sales", email: "sales@integration.test", passwordHash: "not-used", role: "sales", isActive: true },
    ]);
  });

  afterEach(async () => {
    await Promise.all([Dealer.deleteMany({}), Inventory.deleteMany({}), Order.deleteMany({}), Product.deleteMany({}), User.deleteMany({})]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it("reports the API as ready only when its MongoDB connection is active", async () => {\n    const response = await request(app).get("/api/v1/health/ready");\n    expect(response.status).toBe(200);\n    expect(response.body.data.dependencies.database).toBe("connected");\n  });\n\n  it("rejects disabled accounts even when their JWT has not expired", async () => {
    const disabledId = new mongoose.Types.ObjectId();
    await User.create({ _id: disabledId, name: "Disabled Manager", email: "disabled@integration.test", passwordHash: "not-used", role: "manager", isActive: false });
    const disabledToken = jwt.sign({ role: "manager" }, env.JWT_ACCESS_SECRET, {
      subject: disabledId.toString(), issuer: "vox-one-api", audience: "vox-one-apps", expiresIn: "10m",
    });
    const response = await request(app).get("/api/v1/dealers").set(auth(disabledToken));
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("ACCOUNT_UNAVAILABLE");

    await User.updateOne({ _id: managerId }, { $set: { role: "sales" } });
    const demoted = await request(app).get("/api/v1/dealers").set(auth(managerToken));
    expect(demoted.status).toBe(401);
    expect(demoted.body.error.code).toBe("ACCOUNT_UNAVAILABLE");
  });

  it("requires authentication and enforces manager-only dealer creation", async () => {
    const anonymous = await request(app).get("/api/v1/dealers");
    expect(anonymous.status).toBe(401);

    const forbidden = await request(app).post("/api/v1/dealers").set(auth(salesToken))
      .send({ code: "DLR-SALES", name: "Sales Cannot Create", region: "South" });
    expect(forbidden.status).toBe(403);

    const created = await request(app).post("/api/v1/dealers").set(auth())
      .send({ code: "DLR-INT-01", name: "Integration Dealer", region: "South" });
    expect(created.status).toBe(201);
    expect(created.body.data.dealer.code).toBe("DLR-INT-01");
  });

  it("reserves stock on order creation and restores it exactly once on cancellation", async () => {
    const dealer = await Dealer.create({ code: "DLR-INT-02", name: "Order Dealer", createdBy: managerId });
    const product = await seedProduct("VOX-INT-01", 199900);
    await Inventory.create({ product: product._id, quantityOnHand: 8, reorderLevel: 2, createdBy: managerId, updatedBy: managerId });

    const created = await request(app).post("/api/v1/orders").set(auth()).send({
      dealerId: dealer.id,
      items: [{ productId: product.id, quantity: 2 }, { productId: product.id, quantity: 1 }],
    });
    expect(created.status).toBe(201);
    expect(created.body.data.order.subtotalPaise).toBe(599700);
    expect((await Inventory.findOne({ product: product._id }))?.quantityOnHand).toBe(5);

    const cancelled = await request(app).patch(`/api/v1/orders/${created.body.data.order._id}`).set(auth())
      .send({ status: "cancelled" });
    expect(cancelled.status).toBe(200);
    expect((await Inventory.findOne({ product: product._id }))?.quantityOnHand).toBe(8);

    const repeated = await request(app).patch(`/api/v1/orders/${created.body.data.order._id}`).set(auth())
      .send({ status: "cancelled" });
    expect(repeated.status).toBe(409);
    expect((await Inventory.findOne({ product: product._id }))?.quantityOnHand).toBe(8);
  });

  it("rejects insufficient stock and rolls back earlier reservations", async () => {
    const dealer = await Dealer.create({ code: "DLR-INT-03", name: "Rollback Dealer", createdBy: managerId });
    const first = await seedProduct("VOX-INT-02");
    const second = await seedProduct("VOX-INT-03");
    await Inventory.create({ product: first._id, quantityOnHand: 10, reorderLevel: 1, createdBy: managerId, updatedBy: managerId });
    await Inventory.create({ product: second._id, quantityOnHand: 1, reorderLevel: 1, createdBy: managerId, updatedBy: managerId });

    const result = await request(app).post("/api/v1/orders").set(auth()).send({
      dealerId: dealer.id,
      items: [{ productId: first.id, quantity: 3 }, { productId: second.id, quantity: 2 }],
    });
    expect(result.status).toBe(409);
    expect(result.body.error.code).toBe("INSUFFICIENT_STOCK");
    expect((await Inventory.findOne({ product: first._id }))?.quantityOnHand).toBe(10);
    expect((await Inventory.findOne({ product: second._id }))?.quantityOnHand).toBe(1);
    expect(await Order.countDocuments()).toBe(0);
  });

  it("prevents inventory adjustments from making stock negative", async () => {
    const product = await seedProduct("VOX-INT-04");
    await Inventory.create({ product: product._id, quantityOnHand: 4, reorderLevel: 1, createdBy: managerId, updatedBy: managerId });

    const result = await request(app).post(`/api/v1/inventory/${product.id}/adjustments`).set(auth())
      .send({ delta: -5, reason: "Attempted negative stock" });
    expect(result.status).toBe(409);
    expect(result.body.error.code).toBe("INSUFFICIENT_STOCK");
    expect((await Inventory.findOne({ product: product._id }))?.quantityOnHand).toBe(4);
  });
});
