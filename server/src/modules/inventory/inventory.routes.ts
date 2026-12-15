import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { Product } from "../products/product.model";
import { Inventory } from "./inventory.model";
import { adjustInventorySchema, createInventorySchema, inventoryQuerySchema } from "./inventory.validation";

export const inventoryRouter = Router();
const managers = ["manager", "admin"] as const;
const staff = ["operations", "manager", "admin"] as const;
const fail = (res: import("express").Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

inventoryRouter.use(requireAuth, requireRoles("sales", "operations", "manager", "admin"));

inventoryRouter.get("/", async (req, res, next) => {
  const parsed = inventoryQuerySchema.safeParse(req.query);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Invalid inventory filters");
  try {
    const { q, lowStock, page, limit } = parsed.data;
    const filter: Record<string, unknown> = {};
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\    const { q, lowStock, page, limit } = parsed.data;
    const filter: Record<string, unknown> = {};");
      const products = await Product.find({ $or: ["name", "sku", "category"].map(field => ({
        [field]: { $regex: escaped, $options: "i" },
      })) }).select("_id").lean();
      filter.product = { $in: products.map(product => product._id) };
    }
    if (lowStock === "true") filter.$expr = { $lte: ["$quantityOnHand", "$reorderLevel"] };
    if (lowStock === "false") filter.$expr = { $gt: ["$quantityOnHand", "$reorderLevel"] };
    const items = await Inventory.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate({ path: "product", select: "name sku category status", match: q ? {
        $or: ["name", "sku", "category"].map(field => ({ [field]: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } })),
      } : {} }).lean();
    const visible = items.filter(item => item.product);
    const total = await Inventory.countDocuments(filter);
    res.json({ data: { items: visible, page, pageSize: limit, total } });
  } catch (error) { next(error); }
});

inventoryRouter.post("/", requireRoles(...managers), async (req, res, next) => {
  const parsed = createInventorySchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Please check the inventory details");
  try {
    const product = await Product.findOne({ _id: parsed.data.productId, status: "active" }).select("_id");
    if (!product) return fail(res, 404, "PRODUCT_NOT_FOUND", "Choose an active product");
    const inventory = await Inventory.create({
      product: product._id, quantityOnHand: parsed.data.quantityOnHand, reorderLevel: parsed.data.reorderLevel,
      location: parsed.data.location, createdBy: req.auth!.sub, updatedBy: req.auth!.sub,
      movements: parsed.data.quantityOnHand > 0 ? [{ delta: parsed.data.quantityOnHand, reason: "Initial stock", changedBy: req.auth!.sub }] : [],
    });
    res.status(201).json({ data: { inventory } });
  } catch (error) { next(error); }
});

inventoryRouter.post("/:productId/adjustments", requireRoles(...staff), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.productId)) return fail(res, 400, "INVALID_PRODUCT_ID", "The product ID is invalid");
  const parsed = adjustInventorySchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Provide a non-zero whole-number change and a reason");
  try {
    const inventory = await Inventory.findOneAndUpdate(
      { product: req.params.productId, $expr: { $gte: [{ $add: ["$quantityOnHand", parsed.data.delta] }, 0] } },
      { $inc: { quantityOnHand: parsed.data.delta }, $set: { updatedBy: req.auth!.sub },
        $push: { movements: { delta: parsed.data.delta, reason: parsed.data.reason, changedBy: req.auth!.sub, changedAt: new Date() } } },
      { new: true, runValidators: true },
    ).populate("product", "name sku category").lean();
    if (!inventory) {
      const exists = await Inventory.exists({ product: req.params.productId });
      return fail(res, exists ? 409 : 404, exists ? "INSUFFICIENT_STOCK" : "INVENTORY_NOT_FOUND",
        exists ? "This adjustment would make stock negative" : "No inventory record exists for this product");
    }
    res.json({ data: { inventory } });
  } catch (error) { next(error); }
});
