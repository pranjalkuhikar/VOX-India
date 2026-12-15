import { describe, expect, it } from "vitest";
import { customerProjectSchema } from "./customer-project.validation";
import { estimateArea } from "./customer-project.routes";

describe("customer project planning", () => {
  it("validates room dimensions and defaults wastage", () => {
    const result = customerProjectSchema.safeParse({ name: "Living room", spaceType: "living-room", coverage: "floor", lengthM: 5, widthM: 4, heightM: 2.8 });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.wastagePercent).toBe(10);
  });
  it("accepts a valid product ID and rejects invalid dimensions or IDs", () => {
    expect(customerProjectSchema.safeParse({ name: "Room", spaceType: "other", coverage: "floor", lengthM: 4, widthM: 4, heightM: 3, productId: "507f1f77bcf86cd799439011" }).success).toBe(true);
    expect(customerProjectSchema.safeParse({ name: "Room", spaceType: "other", coverage: "floor", lengthM: 0, widthM: 4, heightM: 3 }).success).toBe(false);
    expect(customerProjectSchema.safeParse({ name: "Room", spaceType: "other", coverage: "floor", lengthM: 4, widthM: 4, heightM: 3, productId: "bad" }).success).toBe(false);
  });
  it("calculates floor, ceiling and wall area including wastage", () => {
    expect(estimateArea({ coverage: "floor", lengthM: 5, widthM: 4, heightM: 3, wastagePercent: 10 })).toBe(22);
    expect(estimateArea({ coverage: "ceiling", lengthM: 5, widthM: 4, heightM: 3, wastagePercent: 10 })).toBe(22);
    expect(estimateArea({ coverage: "walls", lengthM: 5, widthM: 4, heightM: 3, wastagePercent: 10 })).toBe(59.4);
  });
});
