import { z } from "zod";
import { PRODUCT_CATEGORIES, PRODUCT_STATUSES } from "./product.model";

const slugSchema = z.string().trim().min(2).max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const skuSchema = z.string().trim().min(2).max(40).regex(/^[a-zA-Z0-9_-]+$/);

const imagePathSchema = z.string().trim().max(2048).refine(
  (value) => value.startsWith("/") || /^https?:\/\/.+/i.test(value),
  { message: "Provide a valid image URL or relative path" },
);

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema.optional(),
  sku: skuSchema,
  category: z.enum(PRODUCT_CATEGORIES),
  description: z.string().trim().min(10).max(3000),
  material: z.string().trim().max(120).optional().default(""),
  finish: z.string().trim().max(120).optional().default(""),
  pricePaise: z.number().int().safe().nonnegative().optional(),
  images: z.array(imagePathSchema).max(8).optional().default([]),
  status: z.enum(PRODUCT_STATUSES).optional().default("draft"),
});

export const updateProductSchema = createProductSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" },
);

export const productQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.enum(PRODUCT_CATEGORIES).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
