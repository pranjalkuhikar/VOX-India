import mongoose from "mongoose";
import { Notification, type NotificationDocument } from "./notification.model";

type CreateNotificationInput = {
  recipients: Array<string | mongoose.Types.ObjectId | null | undefined>;
  type: "quotation_sent" | "quotation_accepted" | "quotation_rejected" | "lead_assigned" | "follow_up_due";
  title: string;
  message: string;
  link?: string;
  entityId?: string | mongoose.Types.ObjectId;
  excludeUserId?: string;
};

export async function createNotifications(input: CreateNotificationInput): Promise<void> {
  const recipientIds = [...new Set(input.recipients
    .filter((id): id is string | mongoose.Types.ObjectId => Boolean(id))
    .map(String)
    .filter(id => mongoose.isValidObjectId(id) && id !== input.excludeUserId))];
  if (!recipientIds.length) return;
  await Notification.insertMany(recipientIds.map(recipient => ({
    recipient,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link ?? "/#quotations",
    entityId: input.entityId ?? null,
  })), { ordered: false });
}
