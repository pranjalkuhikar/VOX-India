import mongoose, { type InferSchemaType, type Model } from "mongoose";

export const DEALER_STATUSES = ["active", "inactive"] as const;

const dealerSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 32 },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 140 },
  contactName: { type: String, trim: true, maxlength: 100, default: "" },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
  phone: { type: String, trim: true, maxlength: 25, default: "" },
  region: { type: String, trim: true, maxlength: 100, default: "" },
  address: { type: String, trim: true, maxlength: 500, default: "" },
  status: { type: String, enum: DEALER_STATUSES, default: "active", required: true, index: true },
  notes: { type: String, trim: true, maxlength: 2000, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true, versionKey: false });

dealerSchema.index({ name: "text", code: "text", contactName: "text", region: "text" });
dealerSchema.index({ status: 1, region: 1, name: 1 });

export type DealerDocument = InferSchemaType<typeof dealerSchema> & mongoose.Document;
export const Dealer = (mongoose.models.Dealer as Model<DealerDocument> | undefined)
  ?? mongoose.model<DealerDocument>("Dealer", dealerSchema);
