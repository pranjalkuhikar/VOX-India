import { Lead } from "../leads/lead.model";
import { Notification } from "./notification.model";

const BATCH_SIZE = 500;

export function buildFollowUpReminderKey(leadId: string, dueAt: Date): string {
  return `follow-up:${leadId}:${dueAt.toISOString()}`;
}

/**
 * Creates at most one reminder for each lead follow-up date.
 * The unique dedupeKey index protects against duplicate reminders when
 * multiple API instances run the scheduler at the same time.
 */
export async function processDueFollowUpReminders(now = new Date()): Promise<number> {
  const dueLeads = await Lead.find({
    nextFollowUpAt: { $ne: null, $lte: now },
    status: { $nin: ["won", "lost"] },
  }).select("_id customerName nextFollowUpAt assignedTo").sort({ nextFollowUpAt: 1 }).limit(BATCH_SIZE).lean();

  let created = 0;
  for (const lead of dueLeads) {
    if (!lead.nextFollowUpAt || !lead.assignedTo) continue;
    const dedupeKey = buildFollowUpReminderKey(lead._id.toString(), new Date(lead.nextFollowUpAt));
    try {
      const result = await Notification.updateOne(
        { dedupeKey },
        { $setOnInsert: {
          recipient: lead.assignedTo,
          type: "follow_up_due",
          title: "Customer follow-up is due",
          message: `Follow up with ${lead.customerName}. The scheduled follow-up time has arrived.`,
          link: "/#leads",
          entityId: lead._id,
          dedupeKey,
        } },
        { upsert: true, setDefaultsOnInsert: true },
      );
      if (result.upsertedCount > 0) created += 1;
    } catch (error) {
      // Concurrent workers can race on the unique key. The losing worker
      // should treat that duplicate as already processed, not fail the job.
      if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
    }
  }
  return created;
}

let scheduler: ReturnType<typeof setInterval> | undefined;
let running = false;

export function startFollowUpReminderScheduler(): void {
  if (scheduler) return;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const created = await processDueFollowUpReminders();
      if (created > 0) console.info(`[follow-ups] created ${created} due reminder(s)`);
    } catch (error) {
      console.error("[follow-ups] reminder check failed", error);
    } finally {
      running = false;
    }
  };
  void run();
  scheduler = setInterval(() => { void run(); }, 60_000);
  scheduler.unref?.();
}

export function stopFollowUpReminderScheduler(): void {
  if (scheduler) clearInterval(scheduler);
  scheduler = undefined;
}
