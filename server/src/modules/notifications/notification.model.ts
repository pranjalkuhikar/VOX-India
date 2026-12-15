import mongoose, { type InferSchemaType, type Model } from "mongoose";

export const NOTIFICATION_TYPES = ["quotation_sent", "quotation_accepted", "quotation_rejected", "lead_assigned", "follow_up_due"] as const;

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, enum: NOTIFICATION_TYPES, required: true },
  title: { type: String, required: true, trim: true, maxlength: 140 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  link: { type: String, trim: true, maxlength: 300, default: "/#quotations" },
  entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
  dedupeKey: { type: String, trim: true, unique: true, sparse: true },
  readAt: { type: Date, default: null, index: true },
}, { timestamps: true, versionKey: false });

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 });

export type NotificationDocument = InferSchemaType<typeof notificationSchema> & mongoose.Document;
export const Notification = (mongoose.models.Notification as Model<NotificationDocument> | undefined)
  ?? mongoose.model<NotificationDocument>("Notification", notificationSchema);
