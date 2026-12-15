import { describe, expect, it } from "vitest";
import { createProductSchema, productQuerySchema, updateProductSchema } from "./product.validation";

const validProduct = {
  name: "Natural Oak Wall Panel",
  sku: "OAK-001",
  category: "interior-panels",
  description: "A durable decorative wall panel with a natural oak finish.",
};

describe("product validation", () => {
  it("accepts a valid product and applies safe defaults", () => {
    const result = createProductSchema.safeParse(validProduct);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe("draft");
      expect(result.data.images).toEqual([]);
    }
  });

  it("rejects negative prices and invalid image URLs", () => {
    const result = createProductSchema.safeParse({
      ...validProduct,
      pricePaise: -100,
      images: ["not-a-url"],
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid product categories", () => {
    expect(createProductSchema.safeParse({ ...validProduct, category: "furniture" }).success).toBe(false);
  });

  it("validates and defaults catalogue pagination", () => {
    const result = productQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toMatchObject({ page: 1, limit: 12 });
  });

  it("does not allow an empty product update", () => {
    expect(updateProductSchema.safeParse({}).success).toBe(false);
  });
});
