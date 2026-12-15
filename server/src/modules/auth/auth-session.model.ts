import mongoose, { type InferSchemaType, type Model } from "mongoose";

const authSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  tokenHash: { type: String, required: true, select: false },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  lastUsedAt: { type: Date, default: null },
  replacedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
  userAgent: { type: String, maxlength: 300, default: null },
  ipAddress: { type: String, maxlength: 64, default: null },
}, { timestamps: true, versionKey: false });

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
authSessionSchema.index({ user: 1, revokedAt: 1, expiresAt: 1 });

export type AuthSessionDocument = InferSchemaType<typeof authSessionSchema> & mongoose.Document;
export const AuthSession = (mongoose.models.AuthSession as Model<AuthSessionDocument> | undefined)
  ?? mongoose.model<AuthSessionDocument>("AuthSession", authSessionSchema);
