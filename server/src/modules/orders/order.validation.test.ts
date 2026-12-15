import { describe, expect, it } from "vitest";
import { createOrderSchema, orderQuerySchema, updateOrderSchema } from "./order.validation";

const id = "507f1f77bcf86cd799439011";

describe("order validation", () => {
  it("accepts a valid order request", () => {
    expect(createOrderSchema.safeParse({ dealerId: id, items: [{ productId: id, quantity: 2 }] }).success).toBe(true);
  });
  it("rejects invalid IDs, empty items and fractional quantities", () => {
    expect(createOrderSchema.safeParse({ dealerId: "bad", items: [{ productId: id, quantity: 1 }] }).success).toBe(false);
    expect(createOrderSchema.safeParse({ dealerId: id, items: [] }).success).toBe(false);
    expect(createOrderSchema.safeParse({ dealerId: id, items: [{ productId: id, quantity: 1.5 }] }).success).toBe(false);
  });
  it("rejects empty updates and invalid order filters", () => {
    expect(updateOrderSchema.safeParse({}).success).toBe(false);
    expect(orderQuerySchema.safeParse({ dealerId: "bad" }).success).toBe(false);
  });
});
