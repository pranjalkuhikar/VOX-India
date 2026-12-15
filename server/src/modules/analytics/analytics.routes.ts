import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { Lead } from "../leads/lead.model";
import { Quotation } from "../quotations/quotation.model";
import { Order } from "../orders/order.model";

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth, requireRoles("manager", "admin"));

export const analyticsQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export const parseAnalyticsDateOnly = (value: string) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
};

analyticsRouter.get("/overview", async (req, res, next) => {
  const parsed = analyticsQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Use valid from and to dates in YYYY-MM-DD format" } });

  const today = new Date();
  const defaultTo = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const defaultFrom = new Date(defaultTo);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29);
  const from = parsed.data.from ? parseAnalyticsDateOnly(parsed.data.from) : defaultFrom;
  const to = parsed.data.to ? parseAnalyticsDateOnly(parsed.data.to) : defaultTo;
  if (!from || !to || from > to) return res.status(400).json({ error: { code: "INVALID_DATE_RANGE", message: "The date range is invalid" } });
  const endExclusive = new Date(to);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  if ((endExclusive.getTime() - from.getTime()) / 86400000 > 366) {
    return res.status(400).json({ error: { code: "DATE_RANGE_TOO_LARGE", message: "Choose a date range of 366 days or less" } });
  }

  try {
    const leadDate = { createdAt: { $gte: from, $lt: endExclusive } };
    const quotationDate = { createdAt: { $gte: from, $lt: endExclusive } };
    const decisionDate = { customerDecisionAt: { $gte: from, $lt: endExclusive } };
    const [
      totalLeads, openLeads, wonLeads, lostLeads, leadsByStatus, leadOwners,
      quotesCreated, quotesSent, acceptedQuotes, rejectedQuotes, pendingQuotes,
      acceptedValue, pendingValue, employeeAccepted, productPerformance, dealerPerformance,
    ] = await Promise.all([
      Lead.countDocuments(leadDate),
      Lead.countDocuments({ ...leadDate, status: { $nin: ["won", "lost"] } }),
      Lead.countDocuments({ ...leadDate, status: "won" }),
      Lead.countDocuments({ ...leadDate, status: "lost" }),
      Lead.aggregate([{ $match: leadDate }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Lead.aggregate([
        { $match: leadDate },
        { $group: { _id: "$assignedTo", leads: { $sum: 1 }, won: { $sum: { $cond: [{ $eq: ["$status", "won"] }, 1, 0] } }, open: { $sum: { $cond: [{ $not: [{ $in: ["$status", ["won", "lost"]] }] }, 1, 0] } } } },
        { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
        { $project: { _id: 0, userId: "$_id", name: { $ifNull: ["$user.name", "Former team member"] }, leads: 1, won: 1, open: 1 } },
        { $sort: { leads: -1, name: 1 } },
      ]),
      Quotation.countDocuments(quotationDate),
      Quotation.countDocuments({ ...quotationDate, status: { $in: ["sent", "accepted", "rejected", "expired"] } }),
      Quotation.countDocuments({ ...decisionDate, status: "accepted" }),
      Quotation.countDocuments({ ...decisionDate, status: "rejected" }),
      Quotation.countDocuments({ status: "sent" }),
      Quotation.aggregate([{ $match: { ...decisionDate, status: "accepted" } }, { $group: { _id: null, valuePaise: { $sum: "$totalPaise" } } }]),
      Quotation.aggregate([{ $match: { status: "sent" } }, { $group: { _id: null, valuePaise: { $sum: "$totalPaise" } } }]),
      Order.aggregate([
        { $match: { createdAt: { $gte: from, $lt: endExclusive }, status: { $ne: "cancelled" } } },
        { $unwind: "$items" },
        { $group: { _id: { product: "$items.product", sku: "$items.sku", name: "$items.productName" },
          quantity: { $sum: "$items.quantity" }, revenuePaise: { $sum: "$items.lineTotalPaise" }, orders: { $sum: 1 } } },
        { $sort: { revenuePaise: -1 } }, { $limit: 20 },
        { $project: { _id: 0, productId: "$_id.product", sku: "$_id.sku", name: "$_id.name", quantity: 1, revenuePaise: 1, orders: 1 } },
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: from, $lt: endExclusive }, status: { $ne: "cancelled" } } },
        { $group: { _id: "$dealer", orders: { $sum: 1 }, revenuePaise: { $sum: "$subtotalPaise" } } },
        { $lookup: { from: "dealers", localField: "_id", foreignField: "_id", as: "dealer" } },
        { $unwind: { path: "$dealer", preserveNullAndEmptyArrays: true } },
        { $project: { _id: 0, dealerId: "$_id", name: { $ifNull: ["$dealer.name", "Unknown dealer"] },
          code: "$dealer.code", orders: 1, revenuePaise: 1 } },
        { $sort: { revenuePaise: -1 } }, { $limit: 20 },
      ]),
      Quotation.aggregate([
        { $match: { ...decisionDate, status: "accepted" } },
        { $lookup: { from: "leads", localField: "lead", foreignField: "_id", as: "lead" } },
        { $unwind: "$lead" },
        { $group: { _id: "$lead.assignedTo", acceptedValuePaise: { $sum: "$totalPaise" }, acceptedQuotes: { $sum: 1 } } },
      ]),
    ]);

    const employeeMap = new Map(employeeAccepted.map((item: { _id: unknown; acceptedValuePaise: number; acceptedQuotes: number }) => [String(item._id), item]));
    const employees = leadOwners.map((employee: { userId: unknown; name: string; leads: number; won: number; open: number }) => {
      const accepted = employeeMap.get(String(employee.userId));
      return { ...employee, acceptedQuotes: accepted?.acceptedQuotes ?? 0, acceptedValuePaise: accepted?.acceptedValuePaise ?? 0 };
    });
    const sentOrLater = quotesSent;
    res.json({ data: {
      range: { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) },
      leads: { total: totalLeads, open: openLeads, won: wonLeads, lost: lostLeads, conversionRate: totalLeads ? Number(((wonLeads / totalLeads) * 100).toFixed(1)) : 0, byStatus: leadsByStatus },
      quotations: {
        created: quotesCreated, sentOrLater: sentOrLater, accepted: acceptedQuotes, rejected: rejectedQuotes,
        pending: pendingQuotes, acceptanceRate: acceptedQuotes + rejectedQuotes ? Number(((acceptedQuotes / (acceptedQuotes + rejectedQuotes)) * 100).toFixed(1)) : 0,
        acceptedValuePaise: acceptedValue[0]?.valuePaise ?? 0, pendingValuePaise: pendingValue[0]?.valuePaise ?? 0,
      },
      employees,
      products: productPerformance,
      dealers: dealerPerformance,
      definitions: {
        leads: "Leads created in the selected date range; open, won and lost reflect their current status.",
        quotations: "Created and sent counts use quotation creation date; accepted and rejected use customer decision date. Pending is the current count of all sent quotations.",
        acceptedValue: "Current total value of quotations accepted by customers in the selected decision date range, in paise.",
        pendingValue: "Current total value of all quotations whose status is sent, in paise.",
        products: "Top 20 products by non-cancelled order revenue in the selected order creation date range. Values use order-time price snapshots.",
        dealers: "Top 20 dealers by non-cancelled order revenue in the selected order creation date range. Values use order-time price snapshots.",
      },
    } });
  } catch (error) { next(error); }
});
