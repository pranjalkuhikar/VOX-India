import { z } from "zod";
import { QUOTATION_STATUSES } from "./quotation.model";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
export const createQuotationSchema = z.object({
  leadId: objectId,
  items: z.array(z.object({
    productId: objectId,
    quantity: z.number().int().min(1).max(10000),
  })).min(1).max(100),
  taxRateBps: z.number().int().min(0).max(10000).optional().default(0),
  validUntil: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(2000).optional().default(""),
});
export const quotationQuerySchema = z.object({
  status: z.enum(QUOTATION_STATUSES).optional(),
  leadId: objectId.optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export const updateQuotationStatusSchema = z.object({
  status: z.enum(["sent", "accepted", "rejected", "expired"]),
});

export const reviseQuotationSchema = z.object({
  items: z.array(z.object({
    productId: objectId,
    quantity: z.number().int().min(1).max(10000),
  })).min(1).max(100),
  taxRateBps: z.number().int().min(0).max(10000).optional(),
  validUntil: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(2000).optional(),
  reason: z.string().trim().min(3).max(500),
});
