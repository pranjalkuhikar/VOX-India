import { describe, expect, it } from "vitest";
import { adjustInventorySchema, createInventorySchema, inventoryQuerySchema } from "./inventory.validation";

const id = "507f1f77bcf86cd799439011";

describe("inventory validation", () => {
  it("accepts an inventory record with safe defaults", () => {
    const result = createInventorySchema.safeParse({ productId: id });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toMatchObject({ quantityOnHand: 0, reorderLevel: 0, location: "" });
  });
  it("rejects invalid product IDs and negative starting stock", () => {
    expect(createInventorySchema.safeParse({ productId: "bad" }).success).toBe(false);
    expect(createInventorySchema.safeParse({ productId: id, quantityOnHand: -1 }).success).toBe(false);
  });
  it("requires a non-zero integer adjustment and a reason", () => {
    expect(adjustInventorySchema.safeParse({ delta: 5, reason: "Received stock" }).success).toBe(true);
    expect(adjustInventorySchema.safeParse({ delta: 0, reason: "No change" }).success).toBe(false);
    expect(adjustInventorySchema.safeParse({ delta: -1.5, reason: "Correction" }).success).toBe(false);
  });
  it("validates low-stock filters and pagination", () => {
    expect(inventoryQuerySchema.safeParse({ lowStock: "true", page: "2" }).success).toBe(true);
    expect(inventoryQuerySchema.safeParse({ lowStock: "yes" }).success).toBe(false);
  });
});
