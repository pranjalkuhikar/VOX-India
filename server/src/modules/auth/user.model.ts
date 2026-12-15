import mongoose, { type InferSchemaType, type Model } from "mongoose";
import { USER_ROLES } from "./auth.types";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: USER_ROLES, default: "customer", required: true },
  isActive: { type: Boolean, default: true, required: true },
  passwordResetTokenHash: { type: String, select: false, default: null },
  passwordResetExpiresAt: { type: Date, select: false, default: null },
}, { timestamps: true, versionKey: false });

userSchema.index({ passwordResetTokenHash: 1 }, { partialFilterExpression: { passwordResetTokenHash: { $type: "string" } } });

export type UserDocument = InferSchemaType<typeof userSchema> & mongoose.Document;
export const User = (mongoose.models.User as Model<UserDocument> | undefined)
  ?? mongoose.model<UserDocument>("User", userSchema);
