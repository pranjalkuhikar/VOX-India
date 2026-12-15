import mongoose, { type InferSchemaType, type Model } from "mongoose";
import type { UserRole } from "../auth/auth.types";

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  actorRole: { type: String, enum: ["sales", "operations", "manager", "admin"], required: true },
  action: { type: String, required: true, maxlength: 100 },
  resource: { type: String, required: true, maxlength: 80 },
  resourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
  method: { type: String, required: true, enum: ["POST", "PUT", "PATCH", "DELETE"] },
  path: { type: String, required: true, maxlength: 300 },
  statusCode: { type: Number, required: true, min: 200, max: 299 },
  ipAddress: { type: String, maxlength: 64, default: null },
  userAgent: { type: String, maxlength: 300, default: null },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ resource: 1, createdAt: -1 });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema> & mongoose.Document;
export const AuditLog = (mongoose.models.AuditLog as Model<AuditLogDocument> | undefined)
  ?? mongoose.model<AuditLogDocument>("AuditLog", auditLogSchema);

export type AuditableRole = Extract<UserRole, "sales" | "operations" | "manager" | "admin">;
