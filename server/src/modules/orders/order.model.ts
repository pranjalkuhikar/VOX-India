import mongoose, { type InferSchemaType, type Model } from "mongoose";

export const ORDER_STATUSES = ["placed", "confirmed", "processing", "dispatched", "delivered", "cancelled"] as const;

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  sku: { type: String, required: true, trim: true },
  productName: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  unitPricePaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  lineTotalPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
}, { _id: false, versionKey: false });

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true, index: true },
  dealer: { type: mongoose.Schema.Types.ObjectId, ref: "Dealer", required: true, index: true },
  lead: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", default: null, index: true },
  items: { type: [orderItemSchema], required: true, validate: (items: unknown[]) => items.length > 0 },
  subtotalPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  currency: { type: String, enum: ["INR"], default: "INR", required: true },
  status: { type: String, enum: ORDER_STATUSES, default: "placed", required: true, index: true },
  expectedDeliveryAt: { type: Date, default: null },
  trackingReference: { type: String, trim: true, maxlength: 120, default: "" },
  notes: { type: String, trim: true, maxlength: 2000, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true, versionKey: false });

orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ dealer: 1, createdAt: -1 });

export type OrderDocument = InferSchemaType<typeof orderSchema> & mongoose.Document;
export const Order = (mongoose.models.Order as Model<OrderDocument> | undefined)
  ?? mongoose.model<OrderDocument>("Order", orderSchema);
