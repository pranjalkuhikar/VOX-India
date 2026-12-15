import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { Dealer } from "../dealers/dealer.model";
import { Lead } from "../leads/lead.model";
import { Product } from "../products/product.model";
import { Order } from "./order.model";
import { createOrderSchema, orderQuerySchema, updateOrderSchema } from "./order.validation";

export const orderRouter = Router();
const managers = ["manager", "admin"] as const;
const staff = ["sales", "operations", "manager", "admin"] as const;
const fail = (res: import("express").Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

orderRouter.use(requireAuth, requireRoles(...staff));

orderRouter.get("/", async (req, res, next) => {
  const parsed = orderQuerySchema.safeParse(req.query);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Invalid order filters");
  try {
    const { status, dealerId, page, limit } = parsed.data;
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (dealerId) filter.dealer = dealerId;
    if (req.auth!.role === "sales") filter.createdBy = req.auth!.sub;
    const [items, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("dealer", "code name region").populate("lead", "customerName email").populate("createdBy", "name").lean(),
      Order.countDocuments(filter),
    ]);
    res.json({ data: { items, page, pageSize: limit, total } });
  } catch (error) { next(error); }
});

orderRouter.post("/", requireRoles("sales", "operations", "manager", "admin"), async (req, res, next) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Please check the order details");
  try {
    const dealer = await Dealer.findOne({ _id: parsed.data.dealerId, status: "active" }).select("_id");
    if (!dealer) return fail(res, 400, "INVALID_DEALER", "Choose an active dealer");
    if (parsed.data.leadId) {
      const leadFilter: Record<string, unknown> = { _id: parsed.data.leadId };
      if (req.auth!.role === "sales") leadFilter.assignedTo = req.auth!.sub;
      const lead = await Lead.findOne(leadFilter).select("_id");
      if (!lead) return fail(res, 404, "LEAD_NOT_FOUND", "The linked lead was not found");
    }
    const productIds = [...new Set(parsed.data.items.map(item => item.productId))];
    const products = await Product.find({ _id: { $in: productIds }, status: "active" }).select("name sku pricePaise").lean();
    if (products.length !== productIds.length) return fail(res, 400, "INVALID_PRODUCTS", "Every order item must be an active product");
    const productMap = new Map(products.map(product => [String(product._id), product]));
    const items = parsed.data.items.map(item => {
      const product = productMap.get(item.productId)!;
      if (typeof product.pricePaise !== "number" || !Number.isSafeInteger(product.pricePaise)) {
        throw new Error(`Product ${product.sku} does not have a valid price`);
      }
      const lineTotalPaise = product.pricePaise * item.quantity;
      if (!Number.isSafeInteger(lineTotalPaise)) throw new Error("Order amount exceeds the supported limit");
      return { product: product._id, sku: product.sku, productName: product.name, quantity: item.quantity,
        unitPricePaise: product.pricePaise, lineTotalPaise };
    });
    const subtotalPaise = items.reduce((sum, item) => sum + item.lineTotalPaise, 0);
    if (!Number.isSafeInteger(subtotalPaise)) return fail(res, 400, "ORDER_TOTAL_TOO_LARGE", "The order total is too large");
    const orderNumber = `VOX-ORD-${new Date().getFullYear()}-${new mongoose.Types.ObjectId().toString().slice(-8).toUpperCase()}`;
    const order = await Order.create({
      orderNumber, dealer: dealer._id, lead: parsed.data.leadId ?? null, items, subtotalPaise,
      expectedDeliveryAt: parsed.data.expectedDeliveryAt ? new Date(parsed.data.expectedDeliveryAt) : null,
      notes: parsed.data.notes, createdBy: req.auth!.sub, updatedBy: req.auth!.sub,
    });
    res.status(201).json({ data: { order } });
  } catch (error) { next(error); }
});

orderRouter.patch("/:id", requireRoles(...managers, "operations"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_ORDER_ID", "The order ID is invalid");
  const parsed = updateOrderSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Please check the order changes");
  try {
    const current = await Order.findById(req.params.id);
    if (!current) return fail(res, 404, "ORDER_NOT_FOUND", "Order not found");
    if (parsed.data.status) {
      const allowed: Record<string, string[]> = {
        placed: ["confirmed", "cancelled"], confirmed: ["processing", "cancelled"],
        processing: ["dispatched", "cancelled"], dispatched: ["delivered"], delivered: [], cancelled: [],
      };
      if (!allowed[current.status]?.includes(parsed.data.status)) {
        return fail(res, 409, "INVALID_ORDER_TRANSITION", `Cannot move an order from ${current.status} to ${parsed.data.status}`);
      }
    }
    const update: Record<string, unknown> = { ...parsed.data, updatedBy: req.auth!.sub };
    if (parsed.data.expectedDeliveryAt !== undefined) update.expectedDeliveryAt = parsed.data.expectedDeliveryAt ? new Date(parsed.data.expectedDeliveryAt) : null;
    const order = await Order.findOneAndUpdate({ _id: req.params.id, status: current.status }, { $set: update }, { new: true, runValidators: true })
      .populate("dealer", "code name region").populate("lead", "customerName email").lean();
    if (!order) return fail(res, 409, "ORDER_CHANGED", "The order changed. Refresh and try again.");
    res.json({ data: { order } });
  } catch (error) { next(error); }
});
