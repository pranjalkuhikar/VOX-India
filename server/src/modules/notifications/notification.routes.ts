import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { Notification } from "./notification.model";

export const notificationRouter = Router();
notificationRouter.use(requireAuth, requireRoles("sales", "operations", "manager", "admin"));

const fail = (res: import("express").Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

notificationRouter.get("/", async (req, res, next) => {
  const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
  const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 20));
  try {
    const filter = { recipient: new mongoose.Types.ObjectId(req.auth!.sub) };
    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, readAt: null }),
    ]);
    res.json({ data: { items, total, unreadCount, page, pageSize: limit } });
  } catch (error) { next(error); }
});

notificationRouter.patch("/:id/read", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_NOTIFICATION_ID", "The notification ID is invalid");
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.auth!.sub },
      { $set: { readAt: new Date() } },
      { new: true },
    ).lean();
    if (!notification) return fail(res, 404, "NOTIFICATION_NOT_FOUND", "Notification not found");
    res.json({ data: { notification } });
  } catch (error) { next(error); }
});

notificationRouter.patch("/read-all", async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.auth!.sub, readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.json({ data: { updated: result.modifiedCount } });
  } catch (error) { next(error); }
});
