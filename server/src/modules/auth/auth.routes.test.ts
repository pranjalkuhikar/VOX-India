import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./auth.validation";

describe("auth input validation", () => {
  it("normalizes registration email and enforces a strong password length", () => {
    const result = registerSchema.safeParse({
      name: "Aarav Mehta",
      email: "AARAV@example.com",
      password: "a-long-password-123",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("aarav@example.com");
  });

  it("rejects short passwords", () => {
    const result = registerSchema.safeParse({
      name: "Aarav",
      email: "aarav@example.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });

  it("rejects malformed login emails", () => {
    expect(loginSchema.safeParse({ email: "not-an-email", password: "secret" }).success).toBe(false);
  });
});
