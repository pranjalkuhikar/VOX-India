import mongoose, { type InferSchemaType, type Model } from "mongoose";

export const QUOTATION_STATUSES = ["draft", "sent", "accepted", "rejected", "expired"] as const;

const quotationItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  sku: { type: String, required: true, trim: true },
  productName: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  unitPricePaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  lineTotalPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
}, { _id: false, versionKey: false });

const quotationRevisionSchema = new mongoose.Schema({
  revisionNumber: { type: Number, required: true, min: 1 },
  items: { type: [quotationItemSchema], required: true },
  subtotalPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  taxRateBps: { type: Number, required: true, min: 0, max: 10000, validate: Number.isSafeInteger },
  taxPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  totalPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  validUntil: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 2000, default: "" },
  reason: { type: String, trim: true, maxlength: 500, required: true },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  changedAt: { type: Date, required: true, default: Date.now },
}, { _id: false, versionKey: false });

const quotationSchema = new mongoose.Schema({
  quotationNumber: { type: String, required: true, unique: true, index: true },
  lead: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
  items: { type: [quotationItemSchema], required: true, validate: (items: unknown[]) => items.length > 0 },
  subtotalPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  taxRateBps: { type: Number, required: true, min: 0, max: 10000, validate: Number.isSafeInteger },
  taxPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  totalPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  currency: { type: String, enum: ["INR"], default: "INR", required: true },
  status: { type: String, enum: QUOTATION_STATUSES, default: "draft", required: true, index: true },
  validUntil: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 2000, default: "" },
  revisionNumber: { type: Number, min: 1, default: 1, required: true },
  revisions: { type: [quotationRevisionSchema], default: [] },
  customerDecisionAt: { type: Date, default: null },
  customerDecisionBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  customerDecisionReason: { type: String, trim: true, maxlength: 500, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true, versionKey: false });

quotationSchema.index({ lead: 1, createdAt: -1 });
quotationSchema.index({ status: 1, updatedAt: -1 });

export type QuotationDocument = InferSchemaType<typeof quotationSchema> & mongoose.Document;
export const Quotation = (mongoose.models.Quotation as Model<QuotationDocument> | undefined)
  ?? mongoose.model<QuotationDocument>("Quotation", quotationSchema);
