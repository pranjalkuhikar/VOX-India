import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { Dealer } from "./dealer.model";
import { createDealerSchema, dealerQuerySchema, updateDealerSchema } from "./dealer.validation";

export const dealerRouter = Router();
const managers = ["manager", "admin"] as const;
const fail = (res: import("express").Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

dealerRouter.use(requireAuth, requireRoles("sales", "operations", "manager", "admin"));

dealerRouter.get("/", async (req, res, next) => {
  const parsed = dealerQuerySchema.safeParse(req.query);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Invalid dealer filters");
  try {
    const { q, status, region, page, limit } = parsed.data;
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (region) filter.region = { $regex: region.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    if (q) filter.$or = ["name", "code", "contactName", "email", "region"].map(field => ({
      [field]: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
    }));
    const [items, total] = await Promise.all([
      Dealer.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Dealer.countDocuments(filter),
    ]);
    res.json({ data: { items, page, pageSize: limit, total } });
  } catch (error) { next(error); }
});

dealerRouter.post("/", requireRoles(...managers), async (req, res, next) => {
  const parsed = createDealerSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Please check the dealer details");
  try {
    const dealer = await Dealer.create({ ...parsed.data, createdBy: req.auth!.sub });
    res.status(201).json({ data: { dealer } });
  } catch (error) { next(error); }
});

dealerRouter.patch("/:id", requireRoles(...managers), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_DEALER_ID", "The dealer ID is invalid");
  const parsed = updateDealerSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Please check the dealer changes");
  try {
    const dealer = await Dealer.findByIdAndUpdate(req.params.id, { $set: parsed.data }, { new: true, runValidators: true }).lean();
    if (!dealer) return fail(res, 404, "DEALER_NOT_FOUND", "Dealer not found");
    res.json({ data: { dealer } });
  } catch (error) { next(error); }
});
