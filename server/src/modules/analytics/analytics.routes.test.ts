import { describe, expect, it } from "vitest";
import { analyticsQuerySchema, parseAnalyticsDateOnly } from "./analytics.routes";

describe("analytics date validation", () => {
  it("accepts YYYY-MM-DD date filters", () => {
    expect(analyticsQuerySchema.safeParse({ from: "2026-01-01", to: "2026-01-31" }).success).toBe(true);
  });

  it("rejects dates in the wrong format", () => {
    expect(analyticsQuerySchema.safeParse({ from: "01-01-2026" }).success).toBe(false);
  });

  it("rejects impossible calendar dates", () => {
    expect(parseAnalyticsDateOnly("2026-02-30")).toBeNull();
    expect(parseAnalyticsDateOnly("2026-13-01")).toBeNull();
  });

  it("accepts valid leap-day dates", () => {
    expect(parseAnalyticsDateOnly("2024-02-29")?.toISOString()).toBe("2024-02-29T00:00:00.000Z");
  });
});
