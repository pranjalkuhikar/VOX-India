import mongoose, { type InferSchemaType, type Model } from "mongoose";

export const LEAD_STATUSES = ["new", "contacted", "qualified", "quotation", "won", "lost"] as const;
export const LEAD_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

const activitySchema = new mongoose.Schema({
  note: { type: String, required: true, trim: true, maxlength: 2000 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

const leadSchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
  phone: { type: String, trim: true, maxlength: 25, default: "" },
  company: { type: String, trim: true, maxlength: 120, default: "" },
  source: { type: String, enum: ["website", "phone", "email", "referral", "showroom", "other"], default: "other" },
  interest: { type: String, trim: true, maxlength: 160, default: "" },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  status: { type: String, enum: LEAD_STATUSES, default: "new", index: true },
  priority: { type: String, enum: LEAD_PRIORITIES, default: "normal" },
  nextFollowUpAt: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 2000, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  activities: { type: [activitySchema], default: [] },
}, { timestamps: true, versionKey: false });

leadSchema.index({ status: 1, updatedAt: -1 });
leadSchema.index({ customerName: "text", email: "text", company: "text", interest: "text" });

export type LeadDocument = InferSchemaType<typeof leadSchema> & mongoose.Document;
export const Lead = (mongoose.models.Lead as Model<LeadDocument> | undefined)
  ?? mongoose.model<LeadDocument>("Lead", leadSchema);
