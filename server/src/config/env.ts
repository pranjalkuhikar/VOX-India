import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGINS: z.string().default("http://localhost:5173,http://localhost:5174,http://localhost:5175"),
  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/vox_one"),
});

export const env = envSchema.parse(process.env);
export const allowedOrigins = env.CLIENT_ORIGINS.split(",").map((origin) => origin.trim());
