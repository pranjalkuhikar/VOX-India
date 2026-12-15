import "./config/dns";
import { app } from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";
import {
  startFollowUpReminderScheduler,
  stopFollowUpReminderScheduler,
} from "./modules/notifications/follow-up-reminder.service";

async function bootstrap() {
  await connectDatabase();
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
