import { z } from "zod";
import { DEALER_STATUSES } from "./dealer.model";

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");
export const createDealerSchema = z.object({
  code: z.string().trim().min(2).max(32).regex(/^[a-zA-Z0-9_-]+$/),
  name: z.string().trim().min(2).max(140),
  contactName: optionalText(100),
  email: z.string().trim().email().max(254).optional().or(z.literal("")).default(""),
  phone: optionalText(25),
  region: optionalText(100),
  address: optionalText(500),
  status: z.enum(DEALER_STATUSES).optional().default("active"),
  notes: optionalText(2000),
});
export const updateDealerSchema = createDealerSchema.partial().refine(value => Object.keys(value).length > 0, {
  message: "Provide at least one field to update",
});
export const dealerQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(DEALER_STATUSES).optional(),
  region: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
