import { describe, expect, it } from "vitest";
import { createDealerSchema, dealerQuerySchema, updateDealerSchema } from "./dealer.validation";

describe("dealer validation", () => {
  it("accepts a valid dealer and applies defaults", () => {
    const result = createDealerSchema.safeParse({ code: "DLR-001", name: "Bengaluru Surfaces" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toMatchObject({ status: "active", notes: "", email: "" });
  });
  it("rejects malformed codes and invalid email addresses", () => {
    expect(createDealerSchema.safeParse({ code: "bad code", name: "Dealer" }).success).toBe(false);
    expect(createDealerSchema.safeParse({ code: "DLR-1", name: "Dealer", email: "not-email" }).success).toBe(false);
  });
  it("rejects empty updates and validates pagination", () => {
    expect(updateDealerSchema.safeParse({}).success).toBe(false);
    expect(dealerQuerySchema.safeParse({ page: "0" }).success).toBe(false);
  });
});
