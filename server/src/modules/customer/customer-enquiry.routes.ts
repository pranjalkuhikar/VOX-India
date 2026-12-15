import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { User } from "../auth/user.model";
import { Lead } from "../leads/lead.model";
import { createNotifications } from "../notifications/notification.service";

export const customerEnquiryRouter = Router();
export const customerEnquirySchema = z.object({
  productName: z.string().trim().min(2).max(120),
  message: z.string().trim().max(2000).optional().default(""),
  phone: z.string().trim().max(25).optional().default(""),
});

customerEnquiryRouter.post("/", requireAuth, requireRoles("customer"), async (req, res, next) => {
  const parsed = customerEnquirySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check your enquiry details" } });
  try {
    const customer = await User.findById(req.auth!.sub).select("name email");
    if (!customer) return res.status(404).json({ error: { code: "CUSTOMER_NOT_FOUND", message: "Customer account not found" } });
    const assignee = await User.findOne({ isActive: true, role: "sales" }).sort({ createdAt: 1 }).select("_id")
      ?? await User.findOne({ isActive: true, role: { $in: ["manager", "admin"] } }).sort({ createdAt: 1 }).select("_id");
    if (!assignee) return res.status(503).json({ error: { code: "NO_SALES_TEAM", message: "The team cannot receive enquiries right now. Please try again later." } });
    const lead = await Lead.create({
      customerName: customer.name, email: customer.email, phone: parsed.data.phone,
      source: "website", interest: parsed.data.productName, notes: parsed.data.message,
      assignedTo: assignee._id, createdBy: customer._id,
    });
    const managers = await User.find({ isActive: true, role: { $in: ["manager", "admin"] } }).select("_id").lean();
    const preview = parsed.data.message ? ` — "${parsed.data.message.slice(0, 120)}"` : "";
    await createNotifications({
      recipients: [assignee._id, ...managers.map(m => m._id)],
      type: "lead_assigned",
      title: `New enquiry from ${customer.name}`,
      message: `${parsed.data.productName}${parsed.data.phone ? ` · ${parsed.data.phone}` : ""}${preview}`.slice(0, 500),
      link: "/#leads",
      entityId: lead._id,
    }).catch(() => {});
    res.status(201).json({ data: { enquiryId: lead._id, message: "Your enquiry was sent to the VOX One team." } });
  } catch (error) { next(error); }
});
