import { describe, expect, it } from "vitest";
import { z } from "zod";

const enquirySchema = z.object({
  productName: z.string().trim().min(2).max(120),
  message: z.string().trim().max(2000).optional().default(""),
  phone: z.string().trim().max(25).optional().default(""),
});

describe("customer enquiry validation", () => {
  it("accepts a product enquiry with defaults", () => {
    const result = enquirySchema.safeParse({ productName: "Exterior cladding" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toMatchObject({ message: "", phone: "" });
  });
  it("rejects missing product interest and oversized messages", () => {
    expect(enquirySchema.safeParse({ productName: "" }).success).toBe(false);
    expect(enquirySchema.safeParse({ productName: "Panels", message: "x".repeat(2001) }).success).toBe(false);
  });
});
