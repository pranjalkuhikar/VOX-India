import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGINS: z.string().default("http://localhost:5173,http://localhost:5174,http://localhost:5175"),
  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/vox_one"),
  JWT_ACCESS_SECRET: z.string().min(32).default("local-development-secret-change-before-production"),
  JWT_ACCESS_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  AUTH_COOKIE_DOMAIN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default(""),
  CUSTOMER_APP_URL: z.string().url().default("http://localhost:5173"),
}).superRefine((value, ctx) => {
  if (value.NODE_ENV === "production" && ["local-development-secret-change-before-production", "replace-with-a-long-random-secret-at-least-32-characters"].includes(value.JWT_ACCESS_SECRET)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["JWT_ACCESS_SECRET"], message: "Set a unique production JWT_ACCESS_SECRET" });
  }
});

export const env = envSchema.parse(process.env);
export const allowedOrigins = env.CLIENT_ORIGINS.split(",").map((origin) => origin.trim());
