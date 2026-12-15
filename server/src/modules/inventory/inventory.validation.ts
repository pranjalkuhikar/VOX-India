import { z } from "zod";

export const createInventorySchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i),
  quantityOnHand: z.number().int().min(0).max(10000000).default(0),
  reorderLevel: z.number().int().min(0).max(10000000).default(0),
  location: z.string().trim().max(120).optional().default(""),
});
export const adjustInventorySchema = z.object({
  delta: z.number().int().min(-1000000).max(1000000).refine(value => value !== 0),
  reason: z.string().trim().min(3).max(300),
});
export const inventoryQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  lowStock: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
