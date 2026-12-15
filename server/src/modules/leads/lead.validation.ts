import { z } from "zod";
import { LEAD_PRIORITIES, LEAD_STATUSES } from "./lead.model";

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");
export const createLeadSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  company: optionalText(120),
  source: z.enum(["website", "phone", "email", "referral", "showroom", "other"]).optional().default("other"),
  interest: optionalText(160),
  assignedTo: z.string().regex(/^[a-f\\d]{24}$/i).optional(),
  priority: z.enum(LEAD_PRIORITIES).optional().default("normal"),
  nextFollowUpAt: z.string().datetime().optional().nullable(),
  notes: optionalText(2000),
});
export const updateLeadSchema = z.object({
  customerName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  phone: z.string().trim().max(25).optional(),
  company: z.string().trim().max(120).optional(),
  interest: z.string().trim().max(160).optional(),
  status: z.enum(LEAD_STATUSES).optional(),
  priority: z.enum(LEAD_PRIORITIES).optional(),
  assignedTo: z.string().regex(/^[a-f\\d]{24}$/i).optional(),
  nextFollowUpAt: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(2000).optional(),
}).refine(value => Object.keys(value).length > 0, { message: "Provide at least one field to update" });
export const leadQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(LEAD_STATUSES).optional(),
  assignedTo: z.string().regex(/^[a-f\\d]{24}$/i).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export const activitySchema = z.object({ note: z.string().trim().min(2).max(2000) });
