import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../auth/auth.middleware";
import { Product } from "../products/product.model";
import { CustomerProject } from "./customer-project.model";
import { customerProjectSchema } from "./customer-project.validation";

export const customerProjectRouter = Router();
customerProjectRouter.use(requireAuth, requireRoles("customer"));

function estimateArea(input: { coverage: "floor" | "walls" | "ceiling"; lengthM: number; widthM: number; heightM: number; wastagePercent: number }) {
  const baseArea = input.coverage === "walls" ? 2 * (input.lengthM + input.widthM) * input.heightM : input.lengthM * input.widthM;
  return Number((baseArea * (1 + input.wastagePercent / 100)).toFixed(2));
}

customerProjectRouter.get("/", async (req, res, next) => {
  try {
    const projects = await CustomerProject.find({ customer: req.auth!.sub }).sort({ updatedAt: -1 }).populate("product", "name sku images").lean();
    res.json({ data: { projects } });
  } catch (error) { next(error); }
});

customerProjectRouter.post("/", async (req, res, next) => {
  const parsed = customerProjectSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check your project dimensions" } });
  try {
    let product = null;
    if (parsed.data.productId) {
      product = await Product.findOne({ _id: parsed.data.productId, status: "active" }).select("name");
      if (!product) return res.status(404).json({ error: { code: "PRODUCT_NOT_FOUND", message: "Choose an active product" } });
    }
    const estimatedAreaSqM = estimateArea(parsed.data);
    const project = await CustomerProject.create({
      customer: req.auth!.sub, name: parsed.data.name, spaceType: parsed.data.spaceType,
      coverage: parsed.data.coverage, lengthM: parsed.data.lengthM, widthM: parsed.data.widthM,
      heightM: parsed.data.heightM, wastagePercent: parsed.data.wastagePercent,
      estimatedAreaSqM, product: parsed.data.productId ?? null, productName: product?.name ?? "",
    });
    res.status(201).json({ data: { project } });
  } catch (error) { next(error); }
});

customerProjectRouter.delete("/:id", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: { code: "INVALID_PROJECT_ID", message: "The project ID is invalid" } });
  try {
    const result = await CustomerProject.deleteOne({ _id: req.params.id, customer: req.auth!.sub });
    if (!result.deletedCount) return res.status(404).json({ error: { code: "PROJECT_NOT_FOUND", message: "Project not found" } });
    res.json({ data: { deleted: true } });
  } catch (error) { next(error); }
});

export { estimateArea };
