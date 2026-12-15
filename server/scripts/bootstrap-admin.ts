import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { env } from "../src/config/env";
import { User } from "../src/modules/auth/user.model";

const bootstrapSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(16).max(128),
});

async function main() {
  const parsed = bootstrapSchema.safeParse({
    name: process.env.VOX_BOOTSTRAP_ADMIN_NAME,
    email: process.env.VOX_BOOTSTRAP_ADMIN_EMAIL,
    password: process.env.VOX_BOOTSTRAP_ADMIN_PASSWORD,
  });
  if (!parsed.success) {
    throw new Error(
      "Set VOX_BOOTSTRAP_ADMIN_NAME, VOX_BOOTSTRAP_ADMIN_EMAIL and a 16+ character VOX_BOOTSTRAP_ADMIN_PASSWORD before running this script.",
    );
  }

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  const existingAdmin = await User.exists({ role: "admin" });
  if (existingAdmin) {
    throw new Error(
      "An admin account already exists. Use the authenticated admin provisioning API instead.",
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const user = await User.create({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash,
    role: "admin",
    isActive: true,
  });
  console.log(`Initial administrator created: ${user.email}`);
}

main()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Admin bootstrap failed",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
