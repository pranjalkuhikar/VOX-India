import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { createProduct, getPublicProduct, listAllProducts, listPublicProducts, seedShowcaseProducts, updateProduct } from "./product.service";
import { createProductSchema, productQuerySchema, updateProductSchema } from "./product.validation";

export const productRouter = Router();

productRouter.get("/", async (req, res, next) => {
  const parsed = productQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid catalogue filters", details: parsed.error.flatten().fieldErrors } });
    return;
  }
  try {
    const result = await listPublicProducts(parsed.data);
    res.status(200).json({ data: result });
  } catch (error) { next(error); }
});

productRouter.get("/manage", requireAuth, requireRoles("admin", "manager"), async (_req, res, next) => {
  try {
    const products = await listAllProducts(50);
    res.status(200).json({ data: { products } });
  } catch (error) { next(error); }
});

productRouter.post("/seed-showcase", requireAuth, requireRoles("admin", "manager"), async (req, res, next) => {
  try {
    const result = await seedShowcaseProducts(req.auth!.sub);
    res.status(200).json({ data: result });
  } catch (error) { next(error); }
});

productRouter.get("/:slug", async (req, res, next) => {
  try {
    const product = await getPublicProduct(req.params.slug);
    if (!product) {
      res.status(404).json({ error: { code: "PRODUCT_NOT_FOUND", message: "This product could not be found" } });
      return;
    }
    res.status(200).json({ data: { product } });
  } catch (error) { next(error); }
});

productRouter.post("/", requireAuth, requireRoles("admin", "manager"), async (req, res, next) => {
  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check the product details", details: parsed.error.flatten().fieldErrors } });
    return;
  }
  try {
    const product = await createProduct(parsed.data, req.auth!.sub);
    res.status(201).json({ data: { product } });
  } catch (error) { next(error); }
});

productRouter.patch("/:id", requireAuth, requireRoles("admin", "manager"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: { code: "INVALID_PRODUCT_ID", message: "The product ID is invalid" } });
    return;
  }
  const parsed = updateProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check the product changes", details: parsed.error.flatten().fieldErrors } });
    return;
  }
  try {
    const product = await updateProduct(req.params.id, parsed.data);
    if (!product) {
      res.status(404).json({ error: { code: "PRODUCT_NOT_FOUND", message: "This product could not be found" } });
      return;
    }
    res.status(200).json({ data: { product } });
  } catch (error) { next(error); }
});
