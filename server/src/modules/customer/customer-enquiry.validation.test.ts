import { describe, expect, it } from "vitest";
import { customerEnquirySchema } from "./customer-enquiry.routes";

describe("customer enquiry validation", () => {
  it("accepts a product enquiry with defaults", () => {
    const result = customerEnquirySchema.safeParse({ productName: "Exterior cladding" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toMatchObject({ message: "", phone: "" });
  });
  it("rejects missing product interest and oversized messages", () => {
    expect(customerEnquirySchema.safeParse({ productName: "" }).success).toBe(false);
    expect(customerEnquirySchema.safeParse({ productName: "Panels", message: "x".repeat(2001) }).success).toBe(false);
  });
});
