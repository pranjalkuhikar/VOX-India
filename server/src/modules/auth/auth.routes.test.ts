import { describe, expect, it } from "vitest";
import { loginSchema, provisionUserSchema, registerSchema } from "./auth.validation";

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

  it("does not allow public registration to select a privileged role", () => {
    const result = registerSchema.safeParse({
      name: "Aarav Mehta",
      email: "aarav@example.com",
      password: "a-long-password-123",
      role: "admin",
    });
    expect(result.success).toBe(true);
    if (result.success) expect("role" in result.data).toBe(false);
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

  it("allows staff roles through the provisioning schema", () => {
    const result = provisionUserSchema.safeParse({
      name: "Sales User",
      email: "sales@example.com",
      password: "a-long-password-123",
      role: "sales",
    });
    expect(result.success).toBe(true);
  });

  it("does not allow customer role to be assigned through staff provisioning", () => {
    const result = provisionUserSchema.safeParse({
      name: "Customer User",
      email: "customer@example.com",
      password: "a-long-password-123",
      role: "customer",
    });
    expect(result.success).toBe(false);
  });
});
