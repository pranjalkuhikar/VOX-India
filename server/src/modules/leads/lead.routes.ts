import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { User } from "../auth/user.model";
import { Lead } from "./lead.model";
import { activitySchema, createLeadSchema, leadQuerySchema, updateLeadSchema } from "./lead.validation";

export const leadRouter = Router();
const staffRoles = ["sales", "operations", "manager", "admin"] as const;
const managers = ["manager", "admin"] as const;
const fail = (res: import("express").Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });
const canManage = (role: string) => managers.includes(role as typeof managers[number]);

leadRouter.use(requireAuth, requireRoles(...staffRoles));

leadRouter.get("/", async (req, res, next) => {
  const parsed = leadQuerySchema.safeParse(req.query);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Invalid lead filters");
  try {
    const { q, status, assignedTo, page, limit } = parsed.data;
    const filter: Record<string, unknown> = {};
    if (req.auth!.role === "sales") filter.assignedTo = new mongoose.Types.ObjectId(req.auth!.sub);
    else if (assignedTo) filter.assignedTo = new mongoose.Types.ObjectId(assignedTo);
    if (status) filter.status = status;
    if (q) filter.$or = ["customerName", "email", "phone", "company", "interest", "notes"].map(field => ({ [field]: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }));
    const [items, total] = await Promise.all([
      Lead.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("assignedTo", "name email").populate("createdBy", "name").lean(),
      Lead.countDocuments(filter),
    ]);
    res.json({ data: { items, page, pageSize: limit, total } });
  } catch (error) { next(error); }
});

leadRouter.post("/", requireRoles("sales", "manager", "admin"), async (req, res, next) => {
  const parsed = createLeadSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Please check the lead details");
  try {
    const assigneeId = canManage(req.auth!.role) ? (parsed.data.assignedTo ?? req.auth!.sub) : req.auth!.sub;
    const assignee = await User.findOne({ _id: assigneeId, isActive: true, role: { $in: ["sales", "manager", "admin"] } }).select("_id");
    if (!assignee) return fail(res, 400, "INVALID_ASSIGNEE", "Choose an active sales team member");
    const lead = await Lead.create({ ...parsed.data, assignedTo: assignee._id, createdBy: req.auth!.sub,
      nextFollowUpAt: parsed.data.nextFollowUpAt ? new Date(parsed.data.nextFollowUpAt) : null });
    res.status(201).json({ data: { lead } });
  } catch (error) { next(error); }
});

leadRouter.get("/:id", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_LEAD_ID", "The lead ID is invalid");
  try {
    const filter: Record<string, unknown> = { _id: req.params.id };
    if (req.auth!.role === "sales") filter.assignedTo = req.auth!.sub;
    const lead = await Lead.findOne(filter).populate("assignedTo", "name email").populate("createdBy", "name").populate("activities.createdBy", "name").lean();
    if (!lead) return fail(res, 404, "LEAD_NOT_FOUND", "Lead not found");
    res.json({ data: { lead } });
  } catch (error) { next(error); }
});

leadRouter.patch("/:id", requireRoles("sales", "manager", "admin"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_LEAD_ID", "The lead ID is invalid");
  const parsed = updateLeadSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Please check the lead changes");
  try {
    const filter: Record<string, unknown> = { _id: req.params.id };
    if (req.auth!.role === "sales") filter.assignedTo = req.auth!.sub;
    const update = { ...parsed.data } as Record<string, unknown>;
    if (parsed.data.nextFollowUpAt !== undefined) update.nextFollowUpAt = parsed.data.nextFollowUpAt ? new Date(parsed.data.nextFollowUpAt) : null;
    if (parsed.data.assignedTo && !canManage(req.auth!.role)) delete update.assignedTo;
    if (parsed.data.assignedTo && canManage(req.auth!.role)) {
      const assignee = await User.findOne({ _id: parsed.data.assignedTo, isActive: true, role: { $in: ["sales", "manager", "admin"] } }).select("_id");
      if (!assignee) return fail(res, 400, "INVALID_ASSIGNEE", "Choose an active sales team member");
    }
    const lead = await Lead.findOneAndUpdate(filter, { $set: update }, { new: true, runValidators: true }).populate("assignedTo", "name email").lean();
    if (!lead) return fail(res, 404, "LEAD_NOT_FOUND", "Lead not found");
    res.json({ data: { lead } });
  } catch (error) { next(error); }
});

leadRouter.post("/:id/activities", requireRoles("sales", "manager", "admin"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_LEAD_ID", "The lead ID is invalid");
  const parsed = activitySchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Activity note must contain 2 to 2,000 characters");
  try {
    const filter: Record<string, unknown> = { _id: req.params.id };
    if (req.auth!.role === "sales") filter.assignedTo = req.auth!.sub;
    const lead = await Lead.findOneAndUpdate(filter, { $push: { activities: { note: parsed.data.note, createdBy: req.auth!.sub } } }, { new: true })
      .populate("activities.createdBy", "name").lean();
    if (!lead) return fail(res, 404, "LEAD_NOT_FOUND", "Lead not found");
    res.status(201).json({ data: { lead } });
  } catch (error) { next(error); }
});
