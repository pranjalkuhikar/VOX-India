import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { User } from "../auth/user.model";
import { Lead } from "../leads/lead.model";
import { Quotation } from "./quotation.model";
import { notifyTeamQuotationDecision } from "../notifications/email.service";
import { createNotifications } from "../notifications/notification.service";

export const customerQuotationRouter = Router();
customerQuotationRouter.use(requireAuth, requireRoles("customer"));

const fail = (res: import("express").Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

async function ownedLeadIds(userId: string) {
  const user = await User.findById(userId).select("email isActive").lean();
  if (!user?.isActive || !user.email) return [];
  return Lead.find({ email: user.email }).distinct("_id");
}

customerQuotationRouter.get("/", async (req, res, next) => {
  try {
    const leadIds = await ownedLeadIds(req.auth!.sub);
    if (!leadIds.length) return res.json({ data: { items: [] } });
    const items = await Quotation.find({ lead: { $in: leadIds }, status: { $ne: "draft" } })
      .sort({ updatedAt: -1 })
      .populate("lead", "customerName company")
      .select("-revisions -createdBy")
      .lean();
    res.json({ data: { items } });
  } catch (error) { next(error); }
});

customerQuotationRouter.get("/:id", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_QUOTATION_ID", "The quotation ID is invalid");
  try {
    const leadIds = await ownedLeadIds(req.auth!.sub);
    const quotation = await Quotation.findOne({
      _id: req.params.id,
      lead: { $in: leadIds },
      status: { $ne: "draft" },
    }).populate("lead", "customerName company").select("-revisions -createdBy").lean();
    if (!quotation) return fail(res, 404, "QUOTATION_NOT_FOUND", "Quotation not found");
    res.json({ data: { quotation } });
  } catch (error) { next(error); }
});

customerQuotationRouter.patch("/:id/decision", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "INVALID_QUOTATION_ID", "The quotation ID is invalid");
  const parsed = z.object({
    decision: z.enum(["accepted", "rejected"]),
    reason: z.string().trim().max(500).optional().default(""),
  }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "VALIDATION_ERROR", "Choose accept or reject");
  try {
    const leadIds = await ownedLeadIds(req.auth!.sub);
    const user = await User.findById(req.auth!.sub).select("_id isActive name");
    if (!user?.isActive || !leadIds.length) return fail(res, 404, "QUOTATION_NOT_FOUND", "Quotation not found");
    const quotation = await Quotation.findOneAndUpdate(
      { _id: req.params.id, lead: { $in: leadIds }, status: "sent" },
      {
        $set: {
          status: parsed.data.decision,
          customerDecisionAt: new Date(),
          customerDecisionBy: user._id,
          customerDecisionReason: parsed.data.reason,
        },
      },
      { new: true, runValidators: true },
    ).populate("lead", "customerName company").select("-revisions -createdBy").lean();
    if (!quotation) return fail(res, 409, "QUOTATION_NOT_DECISIONABLE", "This quotation is not available for a customer decision");

    const leadId = (quotation.lead as unknown as { _id: mongoose.Types.ObjectId })._id;
    const lead = await Lead.findById(leadId).select("assignedTo");
    const originalQuotation = await Quotation.findById(quotation._id).select("createdBy").lean();
    const staffIds = [lead?.assignedTo, originalQuotation?.createdBy].filter(Boolean);
    const staff = staffIds.length ? await User.find({ _id: { $in: staffIds }, isActive: true }).select("email").lean() : [];
    void notifyTeamQuotationDecision({
      emails: staff.map(member => member.email),
      customerName: user.name,
      quotationNumber: quotation.quotationNumber,
      decision: parsed.data.decision,
      totalPaise: quotation.totalPaise,
    });
    const reasonSuffix = parsed.data.reason ? ` Reason: "${parsed.data.reason.slice(0, 200)}"` : "";
    void createNotifications({
      recipients: staffIds,
      type: parsed.data.decision === "accepted" ? "quotation_accepted" : "quotation_rejected",
      title: parsed.data.decision === "accepted" ? "Customer accepted a quotation" : "Customer rejected a quotation",
      message: `${user.name} ${parsed.data.decision} quotation ${quotation.quotationNumber}.${reasonSuffix}`.slice(0, 500),
      link: "/#quotations",
      entityId: quotation._id,
    }).catch(error => console.error("[notifications] could not create decision notification", error));
    res.json({ data: { quotation } });
  } catch (error) { next(error); }
});
