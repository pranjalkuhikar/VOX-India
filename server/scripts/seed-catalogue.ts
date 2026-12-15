import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import mongoose from "mongoose";
import { env } from "../src/config/env";
import { User } from "../src/modules/auth/user.model";
import { seedShowcaseProducts } from "../src/modules/products/product.service";

async function main() {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  const owner = await User.findOne({ role: { $in: ["admin", "manager"] }, isActive: true }).select("_id email").lean();
  if (!owner) {
    throw new Error("No active admin or manager account found. Run bootstrap:admin first.");
  }
  const result = await seedShowcaseProducts(String(owner._id));
  console.log(`Synced showcase products as ${owner.email}: ${result.createdCount} created, ${result.products.length} total in database.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Catalogue seed failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
