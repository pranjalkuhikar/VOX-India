import { z } from "zod";
import { ORDER_STATUSES } from "./order.model";

export const createOrderSchema = z.object({
  dealerId: z.string().regex(/^[a-f\d]{24}$/i),
  leadId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  items: z.array(z.object({
    productId: z.string().regex(/^[a-f\d]{24}$/i),
    quantity: z.number().int().min(1).max(100000),
  })).min(1).max(100),
  expectedDeliveryAt: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(2000).optional().default(""),
});
export const updateOrderSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  expectedDeliveryAt: z.string().datetime().optional().nullable(),
  trackingReference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
}).refine(value => Object.keys(value).length > 0, { message: "Provide at least one field to update" });
export const orderQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  dealerId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
