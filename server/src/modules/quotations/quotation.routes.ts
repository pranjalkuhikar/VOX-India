import { randomUUID } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { Lead } from "../leads/lead.model";
import { Product } from "../products/product.model";
import { Quotation, type QuotationDocument } from "./quotation.model";
import { calculateQuotationTotals } from "./quotation.calculation";
import { createQuotationSchema, quotationQuerySchema, updateQuotationStatusSchema } from "./quotation.validation";

export const quotationRouter = Router();
const staffRoles = ["sales", "operations", "manager", "admin"] as const;
const managers = ["manager", "admin"] as const;
const canManage = (role: string) => managers.includes(role as typeof managers[number]);
const fail = (res: import("express").Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

quotationRouter.use(requireAuth, requireRoles(...staffRoles));

quotationRouter.get("/", async (req, res, next) => {
  const parsed = quotationQuerySchema.safeParse(req.query);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Invalid quotation filters");
  try {
    const { status, leadId, page, limit } = parsed.data;
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (leadId) filter.lead = leadId;
    if (req.auth!.role === "sales") {
      const assignedLeads = await Lead.find({ assignedTo: req.auth!.sub }).distinct("_id");
      filter.lead = { $in: assignedLeads };
    }
    const [items, total] = await Promise.all([
      Quotation.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("lead", "customerName company assignedTo")
        .populate("createdBy", "name").lean(),
      Quotation.countDocuments(filter),
    ]);
    res.json({ data: { items, page, pageSize: limit, total } });
  } catch (error) { next(error); }
});

quotationRouter.post("/", requireRoles("sales", "manager", "admin"), async (req, res, next) => {
  const parsed = createQuotationSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Please check the quotation details");
  try {
    const leadFilter: Record<string, unknown> = { _id: parsed.data.leadId };
    if (req.auth!.role === "sales") leadFilter.assignedTo = req.auth!.sub;
    const lead = await Lead.findOne(leadFilter).select("_id");
    if (!lead) return fail(res, 404, "LEAD_NOT_FOUND", "Lead not found or not assigned to you");

    const requestedIds = parsed.data.items.map(item => item.productId);
    const uniqueIds = [...new Set(requestedIds)];
    const products = await Product.find({ _id: { $in: uniqueIds }, status: "active" })
      .select("_id name sku pricePaise").lean();
    if (products.length !== uniqueIds.length) {
      return fail(res, 400, "INVALID_PRODUCTS", "All quotation products must exist and be active");
    }
    const productById = new Map(products.map(product => [String(product._id), product]));
    const lineInputs = parsed.data.items.map(item => {
      const product = productById.get(item.productId)!;
      if (product.pricePaise === undefined) throw new Error("A selected product has no price");
      return { product, quantity: item.quantity, unitPricePaise: product.pricePaise };
    });
    const totals = calculateQuotationTotals(
      lineInputs.map(item => ({ quantity: item.quantity, unitPricePaise: item.unitPricePaise })),
      parsed.data.taxRateBps,
    );
    const year = new Date().getUTCFullYear();
    const quotationNumber = `VOX-${year}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const quotation = await Quotation.create({
      quotationNumber,
      lead: lead._id,
      items: lineInputs.map((item, index) => ({
        product: item.product._id,
        sku: item.product.sku,
        productName: item.product.name,
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        lineTotalPaise: totals.lineTotals[index],
      })),
      subtotalPaise: totals.subtotalPaise,
      taxRateBps: parsed.data.taxRateBps,
      taxPaise: totals.taxPaise,
      totalPaise: totals.totalPaise,
      validUntil: parsed.data.validUntil ? new Date(parsed.data.validUntil) : null,
      notes: parsed.data.notes,
      createdBy: req.auth!.sub,
    });
    res.status(201).json({ data: { quotation } });
  } catch (error) { next(error); }
});

quotationRouter.get("/:id", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_QUOTATION_ID", "The quotation ID is invalid");
  try {
    const quotation = await Quotation.findById(req.params.id)
      .populate({ path: "lead", select: "customerName company assignedTo" })
      .populate("createdBy", "name").lean();
    if (!quotation) return fail(res, 404, "QUOTATION_NOT_FOUND", "Quotation not found");
    const lead = quotation.lead as unknown as { assignedTo?: mongoose.Types.ObjectId } | null;
    if (req.auth!.role === "sales" && (!lead?.assignedTo || String(lead.assignedTo) !== req.auth!.sub)) {
      return fail(res, 404, "QUOTATION_NOT_FOUND", "Quotation not found");
    }
    res.json({ data: { quotation } });
  } catch (error) { next(error); }
});

quotationRouter.patch("/:id/status", requireRoles("sales", "manager", "admin"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_QUOTATION_ID", "The quotation ID is invalid");
  const parsed = updateQuotationStatusSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Invalid quotation status");
  try {
    const quotation = await Quotation.findById(req.params.id).populate("lead", "assignedTo");
    if (!quotation) return fail(res, 404, "QUOTATION_NOT_FOUND", "Quotation not found");
    const lead = quotation.lead as unknown as { assignedTo?: mongoose.Types.ObjectId };
    if (req.auth!.role === "sales" && String(lead.assignedTo) !== req.auth!.sub) {
      return fail(res, 404, "QUOTATION_NOT_FOUND", "Quotation not found");
    }
    const nextStatus = parsed.data.status;
    const allowed = quotation.status === "draft"
      ? nextStatus === "sent"
      : quotation.status === "sent" && ["accepted", "rejected", "expired"].includes(nextStatus);
    if (!allowed) return fail(res, 409, "INVALID_STATUS_TRANSITION", "This quotation status change is not allowed");
    quotation.status = nextStatus;
    await quotation.save();
    res.json({ data: { quotation } });
  } catch (error) { next(error); }
});
