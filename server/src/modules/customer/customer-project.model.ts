import mongoose, { type InferSchemaType, type Model } from "mongoose";

const projectSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  spaceType: { type: String, enum: ["living-room", "bedroom", "kitchen", "bathroom", "balcony", "facade", "other"], required: true },
  coverage: { type: String, enum: ["floor", "walls", "ceiling"], required: true },
  lengthM: { type: Number, required: true, min: 0.1, max: 100 },
  widthM: { type: Number, required: true, min: 0.1, max: 100 },
  heightM: { type: Number, required: true, min: 0.1, max: 20 },
  wastagePercent: { type: Number, required: true, min: 0, max: 30, default: 10 },
  estimatedAreaSqM: { type: Number, required: true, min: 0.01, max: 100000 },
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
  productName: { type: String, trim: true, maxlength: 120, default: "" },
}, { timestamps: true, versionKey: false });

projectSchema.index({ customer: 1, updatedAt: -1 });

export type CustomerProjectDocument = InferSchemaType<typeof projectSchema> & mongoose.Document;
export const CustomerProject = (mongoose.models.CustomerProject as Model<CustomerProjectDocument> | undefined)
  ?? mongoose.model<CustomerProjectDocument>("CustomerProject", projectSchema);
