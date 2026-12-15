import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { AuditLog } from "./audit.model";

export const auditRouter = Router();
auditRouter.use(requireAuth, requireRoles("sales", "operations", "manager", "admin"));

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  resource: z.string().trim().min(1).max(80).optional(),
  actorId: z.string().refine(mongoose.isValidObjectId).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
}).refine(value => !value.from || !value.to || new Date(value.from) <= new Date(value.to), {
  message: "The from date must be before the to date",
  path: ["from"],
});

auditRouter.get("/", async (req, res, next) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid audit log filters" } });
    return;
  }

  try {
    const { page, limit, resource, actorId, from, to } = parsed.data;
    const filter: Record<string, unknown> = {};
    if (req.auth!.role !== "manager" && req.auth!.role !== "admin") {
      filter.actor = new mongoose.Types.ObjectId(req.auth!.sub);
    } else if (actorId) {
      filter.actor = new mongoose.Types.ObjectId(actorId);
    }
    if (resource) filter.resource = resource;
    if (from || to) {
      filter.createdAt = {
        ...(from ? { $gte: new Date(from) } : {}),
        ...(to ? { $lte: new Date(to) } : {}),
      };
    }

    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("actor", "name email role").lean(),
      AuditLog.countDocuments(filter),
    ]);
    res.json({ data: { items, total, page, pageSize: limit } });
  } catch (error) { next(error); }
});
