import "./config/dns";
import { app } from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";
import {
  startFollowUpReminderScheduler,
  stopFollowUpReminderScheduler,
} from "./modules/notifications/follow-up-reminder.service";
import { User } from "./modules/auth/user.model";
import { Product } from "./modules/products/product.model";
import { seedShowcaseProducts } from "./modules/products/product.service";

async function ensureInitialCatalogue() {
  const count = await Product.countDocuments();
  if (count > 0) return;
  const owner = await User.findOne({ role: { $in: ["admin", "manager"] }, isActive: true }).select("_id").lean();
  if (!owner) return;
  const result = await seedShowcaseProducts(String(owner._id));
  if (result.createdCount > 0) {
    console.log(`Seeded ${result.createdCount} initial showcase products into MongoDB.`);
  }
}

async function bootstrap() {
  await connectDatabase();
  await ensureInitialCatalogue().catch(err => console.error("Initial catalogue seed skipped", err));
  startFollowUpReminderScheduler();
  const server = app.listen(env.PORT, () => {
    console.log(`VOX One API listening on port ${env.PORT}`);
  });

  function shutdown(signal: string) {
    console.log(`${signal} received; closing HTTP server`);
    stopFollowUpReminderScheduler();
    server.close(() => {
      void import("mongoose")
        .then(({ default: mongoose }) => mongoose.disconnect())
        .finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

bootstrap().catch((error: unknown) => {
  console.error("API startup failed", error);
  process.exit(1);
});
