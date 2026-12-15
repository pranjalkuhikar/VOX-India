import mongoose, { type InferSchemaType, type Model } from "mongoose";

export const PRODUCT_CATEGORIES = ["false-ceilings", "exterior-cladding", "interior-panels", "decking", "other"] as const;
export const PRODUCT_STATUSES = ["draft", "active", "archived"] as const;

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 40 },
  category: { type: String, enum: PRODUCT_CATEGORIES, required: true, index: true },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  material: { type: String, trim: true, maxlength: 120, default: "" },
  finish: { type: String, trim: true, maxlength: 120, default: "" },
  pricePaise: { type: Number, min: 0, validate: Number.isSafeInteger },
  currency: { type: String, enum: ["INR"], default: "INR", required: true },
  images: { type: [String], default: [] },
  status: { type: String, enum: PRODUCT_STATUSES, default: "draft", required: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true, versionKey: false });

productSchema.index({ name: "text", description: "text", sku: "text", material: "text", finish: "text" });
productSchema.index({ status: 1, category: 1, createdAt: -1 });

export type ProductDocument = InferSchemaType<typeof productSchema> & mongoose.Document;
export const Product = (mongoose.models.Product as Model<ProductDocument> | undefined)
  ?? mongoose.model<ProductDocument>("Product", productSchema);
