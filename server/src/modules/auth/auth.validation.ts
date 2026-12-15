import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const provisionUserSchema = registerSchema.extend({
  role: z.enum(["sales", "operations", "dealer", "manager", "admin"]),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email().max(254).transform(value => value.toLowerCase()),
});

export const passwordResetConfirmSchema = z.object({
  token: z.string().min(32).max(200),
  password: z.string().min(12).max(128),
});
