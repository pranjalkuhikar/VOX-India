import { describe, expect, it } from "vitest";
import { createQuotationSchema, quotationQuerySchema, reviseQuotationSchema, updateQuotationStatusSchema } from "./quotation.validation";

describe("quotation validation", () => {
  it("accepts a valid quotation request", () => {
    expect(createQuotationSchema.safeParse({
      leadId: "507f1f77bcf86cd799439011",
      items: [{ productId: "507f1f77bcf86cd799439012", quantity: 2 }],
      taxRateBps: 1800,
    }).success).toBe(true);
  });

  it("rejects invalid IDs and empty item lists", () => {
    expect(createQuotationSchema.safeParse({
      leadId: "bad-id", items: [],
    }).success).toBe(false);
  });

  it("rejects invalid pagination and tax rates", () => {
    expect(quotationQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(createQuotationSchema.safeParse({
      leadId: "507f1f77bcf86cd799439011",
      items: [{ productId: "507f1f77bcf86cd799439012", quantity: 1 }],
      taxRateBps: 10001,
    }).success).toBe(false);
  });

  it("requires a reason and valid items for a revision", () => {
    const valid = { items: [{ productId: "507f1f77bcf86cd799439012", quantity: 2 }], reason: "Customer requested a quantity change" };
    expect(reviseQuotationSchema.safeParse(valid).success).toBe(true);
    expect(reviseQuotationSchema.safeParse({ ...valid, reason: "x" }).success).toBe(false);
    expect(reviseQuotationSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
  });

  it("only accepts supported status updates", () => {
    expect(updateQuotationStatusSchema.safeParse({ status: "sent" }).success).toBe(true);
    expect(updateQuotationStatusSchema.safeParse({ status: "draft" }).success).toBe(false);
  });
});
