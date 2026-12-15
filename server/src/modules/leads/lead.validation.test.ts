import { describe, expect, it } from "vitest";
import { activitySchema, createLeadSchema, leadQuerySchema, updateLeadSchema } from "./lead.validation";

describe("lead validation", () => {
  it("requires a customer name", () => {
    expect(createLeadSchema.safeParse({ customerName: "A" }).success).toBe(false);
  });
  it("accepts a valid lead and applies safe defaults", () => {
    const result = createLeadSchema.safeParse({ customerName: "Aarav Mehta", email: "aarav@example.com" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.priority).toBe("normal");
  });
  it("accepts valid MongoDB ObjectIds and rejects invalid assignee IDs", () => {
    expect(createLeadSchema.safeParse({ customerName: "Aarav Mehta", assignedTo: "507f1f77bcf86cd799439011" }).success).toBe(true);
    expect(updateLeadSchema.safeParse({ status: "pending" }).success).toBe(false);
    expect(createLeadSchema.safeParse({ customerName: "Aarav Mehta", assignedTo: "bad-id" }).success).toBe(false);
  });
  it("rejects empty updates and short activity notes", () => {
    expect(updateLeadSchema.safeParse({}).success).toBe(false);
    expect(activitySchema.safeParse({ note: "x" }).success).toBe(false);
  });
  it("validates pagination limits", () => {
    expect(leadQuerySchema.safeParse({ page: "1", limit: "100" }).success).toBe(false);
  });
});
