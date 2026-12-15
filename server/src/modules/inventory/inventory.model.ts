import mongoose, { type InferSchemaType, type Model } from "mongoose";

const movementSchema = new mongoose.Schema({
  delta: { type: Number, required: true, validate: Number.isSafeInteger },
  reason: { type: String, required: true, trim: true, minlength: 3, maxlength: 300 },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  changedAt: { type: Date, required: true, default: Date.now },
}, { _id: false, versionKey: false });

const inventorySchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, unique: true, index: true },
  quantityOnHand: { type: Number, required: true, min: 0, validate: Number.isSafeInteger, default: 0 },
  reorderLevel: { type: Number, required: true, min: 0, validate: Number.isSafeInteger, default: 0 },
  location: { type: String, trim: true, maxlength: 120, default: "" },
  movements: { type: [movementSchema], default: [] },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true, versionKey: false });

inventorySchema.index({ quantityOnHand: 1, reorderLevel: 1 });

export type InventoryDocument = InferSchemaType<typeof inventorySchema> & mongoose.Document;
export const Inventory = (mongoose.models.Inventory as Model<InventoryDocument> | undefined)
  ?? mongoose.model<InventoryDocument>("Inventory", inventorySchema);
