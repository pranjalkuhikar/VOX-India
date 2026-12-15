import type { Types } from "mongoose";
import { Product } from "./product.model";
import { SHOWCASE_SEED_PRODUCTS } from "./showcase-seed.data";

function toSlug(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listPublicProducts(input: { q?: string; category?: string; page: number; limit: number }) {
  const filter: Record<string, unknown> = { status: "active" };
  if (input.category) filter.category = input.category;
  if (input.q) {
    const pattern = new RegExp(escapeRegex(input.q), "i");
    filter.$or = [{ name: pattern }, { description: pattern }, { sku: pattern }, { material: pattern }, { finish: pattern }];
  }
  const [products, total] = await Promise.all([
    Product.find(filter).select("-createdBy").sort({ createdAt: -1 }).skip((input.page - 1) * input.limit).limit(input.limit).lean(),
    Product.countDocuments(filter),
  ]);
  return { products, pagination: { page: input.page, limit: input.limit, total, pages: Math.ceil(total / input.limit) } };
}

export async function getPublicProduct(slug: string) {
  return Product.findOne({ slug, status: "active" }).select("-createdBy").lean();
}

export async function createProduct(input: {
  name: string; slug?: string; sku: string; category: string; description: string;
  material?: string; finish?: string; pricePaise?: number; images?: string[];
  status?: string;
}, createdBy: string) {
  const slug = input.slug || toSlug(input.name);
  const product = await Product.create({ ...input, slug, sku: input.sku.toUpperCase(), createdBy: createdBy as unknown as Types.ObjectId });
  return product.toObject();
}

export async function updateProduct(id: string, input: Record<string, unknown>) {
  if (typeof input.sku === "string") input.sku = input.sku.toUpperCase();
  return Product.findByIdAndUpdate(id, input, { new: true, runValidators: true }).select("-createdBy").lean();
}

export async function listAllProducts(limit = 50) {
  return Product.find({}).select("-createdBy").sort({ updatedAt: -1 }).limit(limit).lean();
}

export async function seedShowcaseProducts(createdBy: string) {
  let createdCount = 0;
  for (const item of SHOWCASE_SEED_PRODUCTS) {
    const exists = await Product.exists({ $or: [{ sku: item.sku }, { slug: item.slug }] });
    if (exists) continue;
    await Product.create({
      ...item,
      images: [...item.images],
      createdBy: createdBy as unknown as Types.ObjectId,
    });
    createdCount += 1;
  }
  const products = await listAllProducts(50);
  return { createdCount, products };
}
